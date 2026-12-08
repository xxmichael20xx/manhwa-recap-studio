#!/usr/bin/env node
/**
 * studio/scripts/audit-rpg-ledger.js
 *
 * Deterministic Scene-Level RPG State & HUD Ledger Auditor (v1.0).
 * Verifies:
 *   1. Cross-episode ledger continuity (EP_N.end_state -> EP_N+1.start_state)
 *   2. Scene-by-scene state_events.jsonl delta/set replay (non-negative pools/stats)
 *   3. Verbatim <hud_text> parity against replayed scene state (LV, HP, MP, EXP, Stats, Pools)
 *   4. Untagged HUD/System Panel UI leak detection in 02_Prompt_Matrix.md
 *
 * Usage:
 *   node studio/scripts/audit-rpg-ledger.js <franchiseId> <episodeId> [--json]
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  applyRpgStateMutation,
  cloneState,
  extractHudValues,
  resolveLedgerEpKey
} from './lib/rpgLedgerCore.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../')

const args = process.argv.slice(2)
const jsonOnly = args.includes('--json')
const positional = args.filter(a => !a.startsWith('--'))
const franchiseId = positional[0]
const episodeId = positional[1]

if (!franchiseId || !episodeId) {
  console.error('Usage: node studio/scripts/audit-rpg-ledger.js <franchiseId> <episodeId> [--json]')
  process.exit(1)
}

const franchiseDir = path.resolve(projectRoot, '01_Franchises', franchiseId)
const epDir = path.resolve(franchiseDir, episodeId)
const readJson = p => {
  if (!fs.existsSync(p)) return null
  try {
    return JSON.parse(fs.readFileSync(p, 'utf-8'))
  } catch {
    return null
  }
}

const franchise = readJson(path.join(franchiseDir, 'franchise.json')) || {}
const ledgerPath = path.join(franchiseDir, 'rpg_state_ledger.json')
const ledger = readJson(ledgerPath)
const stateEventsPath = path.join(epDir, franchise?.paths?.ledger || 'state_events.jsonl')
const matrixPath = path.join(epDir, '02_Prompt_Matrix.md')

const errors = []
const warnings = []

if (franchise.rpg_mechanics !== true && !ledger) {
  if (jsonOnly) {
    console.log(JSON.stringify({ franchiseId, episodeId, applicable: false, clean: true, errors: [], warnings: [] }, null, 2))
  } else {
    console.log(`[SKIP] ${franchiseId}/${episodeId}: Non-RPG franchise (rpg_mechanics !== true and no rpg_state_ledger.json).`)
  }
  process.exit(0)
}

if (franchise.rpg_mechanics === true && !ledger) {
  errors.push(`franchise.rpg_mechanics is true but rpg_state_ledger.json is missing at ${ledgerPath}`)
}

let epStartState = {}
let epEndTarget = null
if (ledger && ledger.episodes) {
  const { key: curKey, keys: epKeys, index: curIdx } = resolveLedgerEpKey(ledger.episodes, episodeId)
  if (!curKey) {
    errors.push(`Episode "${episodeId}" not declared in rpg_state_ledger.json episodes (must declare start_state & end_state)`)
  } else {
    const curEp = ledger.episodes[curKey] || {}
    epStartState = cloneState(curEp.start_state || {})
    epEndTarget = curEp.end_state || curEp.target_end_state || null

    if (curIdx > 0) {
      const prevKey = epKeys[curIdx - 1]
      const prevEnd = ledger.episodes[prevKey]?.end_state
      if (prevEnd && curEp.start_state) {
        const cs = curEp.start_state
        if ((cs.level || 0) < (prevEnd.level || 0)) {
          errors.push(`Cross-episode regression: ${curKey}.start_state.level (${cs.level}) < ${prevKey}.end_state.level (${prevEnd.level})`)
        }
        if ((cs.multiplier?.total_exp_earned || 0) < (prevEnd.multiplier?.total_exp_earned || 0)) {
          errors.push(`Cross-episode regression: ${curKey}.start_state.total_exp_earned < ${prevKey}.end_state`)
        }
        if ((cs.multiplier?.total_casts || 0) < (prevEnd.multiplier?.total_casts || 0)) {
          errors.push(`Cross-episode regression: ${curKey}.start_state.total_casts < ${prevKey}.end_state`)
        }
        for (const sk of ['STR', 'AGI', 'INT', 'VIT', 'DEX']) {
          const curVal = cs.stats?.[sk]
          const prevVal = prevEnd.stats?.[sk]
          if (curVal !== undefined && prevVal !== undefined && Number(curVal) < Number(prevVal)) {
            errors.push(`Cross-episode regression: ${curKey}.start_state.stats.${sk} (${curVal}) < ${prevKey}.end_state.stats.${sk} (${prevVal})`)
          }
        }
        for (const [poolKey, prevPoolVal] of Object.entries(prevEnd.pools || {})) {
          const curPoolVal = cs.pools?.[poolKey]
          if (ledger.strict_continuity === true && curPoolVal !== undefined && Number(curPoolVal) !== Number(prevPoolVal)) {
            errors.push(`Strict continuity mismatch: ${curKey}.start_state.pools.${poolKey} (${curPoolVal}) !== ${prevKey}.end_state (${prevPoolVal})`)
          }
        }
      }
    }
  }
}

// Replay state_events.jsonl
const ledgerEvents = []
if (fs.existsSync(stateEventsPath)) {
  const lines = fs.readFileSync(stateEventsPath, 'utf-8').split(/\r?\n/).filter(l => l.trim())
  for (const line of lines) {
    try {
      const ev = JSON.parse(line)
      if (typeof ev.s === 'number') ledgerEvents.push(ev)
    } catch {
      // ignore malformed lines handled by audit-script
    }
  }
  ledgerEvents.sort((a, b) => a.s - b.s)
}

const getStateAtScene = (sceneNum) => {
  const state = cloneState(epStartState)
  for (const ev of ledgerEvents) {
    if (ev.s > sceneNum) break
    if (ev.set && typeof ev.set === 'object') applyRpgStateMutation(state, ev.set, 'set')
    if (ev.delta && typeof ev.delta === 'object') applyRpgStateMutation(state, ev.delta, 'delta')
  }
  return state
}

// Validate negative pool/stat balances across events
let hasAnyRpgEvent = false
const runningState = cloneState(epStartState)
for (const ev of ledgerEvents) {
  const payload = ev.delta || ev.set
  if (!payload || typeof payload !== 'object') continue
  const rpgKeys = ['lv', 'level', 'exp', 'hp', 'max_hp', 'mp', 'max_mp', 'STR', 'AGI', 'INT', 'VIT', 'DEX', 'stats', 'pools', 'real_lifespan', 'bound_span', 'tradeable_span', 'harvested_lifespan', 'bound_chrono', 'tradeable_chrono', 'harvested_chrono', 'silver', 'currency']
  if (rpgKeys.some(k => Object.prototype.hasOwnProperty.call(payload, k))) {
    hasAnyRpgEvent = true
  }
  if (ev.set) applyRpgStateMutation(runningState, ev.set, 'set')
  if (ev.delta) applyRpgStateMutation(runningState, ev.delta, 'delta')

  for (const [poolKey, val] of Object.entries(runningState.pools || {})) {
    if (typeof val === 'number' && val < 0) {
      errors.push(`Scene IMG_${String(ev.s).padStart(3, '0')}: Negative pool balance "${poolKey}" = ${val}`)
    }
  }
  if (ev.action_type === 'trade' && ev.delta?.pools && (ev.delta.pools.bound_span || ev.delta.pools.harvested_lifespan || ev.delta.pools.bound_chrono || ev.delta.pools.harvested_chrono)) {
    errors.push(`Scene IMG_${String(ev.s).padStart(3, '0')}: Non-tradeable pool spent in "trade" event`)
  }
  if (ev.action_type === 'evolution' && ev.delta?.pools && ev.delta.pools.real_lifespan) {
    errors.push(`Scene IMG_${String(ev.s).padStart(3, '0')}: Real lifespan burned in "evolution" event (must burn harvested_chrono / harvested_lifespan)`)
  }
}

if (hasAnyRpgEvent && epEndTarget && epEndTarget.level !== undefined && runningState.level !== undefined) {
  if (Number(runningState.level) !== Number(epEndTarget.level)) {
    warnings.push(`Replayed state_events final level (${runningState.level}) differs from rpg_state_ledger end_state.level (${epEndTarget.level})`)
  }
}

// Validate 02_Prompt_Matrix.md <hud_text> and untagged HUD UI leaks
if (fs.existsSync(matrixPath)) {
  const matrixText = fs.readFileSync(matrixPath, 'utf-8')
  const sceneRe = /<scene\s+id="(IMG_\d+)"[^>]*>([\s\S]*?)<\/scene>/gi
  let m
  const UI_LEAK_RE = /\b(?:system\s+hud\s+panel|status\s+panel|status\s+window|level\s+up\s+banner|auto-loot\s+toast|item\s+inspection\s+card)\b/i
  while ((m = sceneRe.exec(matrixText)) !== null) {
    const sId = m[1].toUpperCase()
    const sNum = parseInt(sId.replace(/\D+/g, ''), 10)
    const body = m[2]
    const itemRefs = (body.match(/<item_refs>([\s\S]*?)<\/item_refs>/i)?.[1] || '').trim()
    const actionLayer = (body.match(/<action_layer>([\s\S]*?)<\/action_layer>/i)?.[1] || '').trim()
    const hudText = (body.match(/<hud_text>([\s\S]*?)<\/hud_text>/i)?.[1] || '').trim()

    if (franchise.rpg_mechanics === true && UI_LEAK_RE.test(actionLayer) && !hudText) {
      errors.push(`${sId}: <action_layer> references RPG HUD/UI without <hud_text> & @{System HUD Panel}`)
    }
    if (hudText && !/hud|status\s+panel|system\s+panel/i.test(itemRefs)) {
      warnings.push(`${sId}: Declares <hud_text> without a HUD/System Panel ref in <item_refs>`)
    }

    if (hudText && (ledger || hasAnyRpgEvent)) {
      const stateAtScene = getStateAtScene(sNum)
      const parsedHud = extractHudValues(hudText)
      if (parsedHud.lv !== undefined && stateAtScene.level !== undefined && parsedHud.lv !== Number(stateAtScene.level)) {
        errors.push(`${sId}: <hud_text> LV=${parsedHud.lv} disagrees with replayed ledger level=${stateAtScene.level}`)
      }
      if (parsedHud.hp !== undefined && stateAtScene.hp?.current !== undefined && parsedHud.hp !== Number(stateAtScene.hp.current)) {
        errors.push(`${sId}: <hud_text> HP=${parsedHud.hp} disagrees with replayed ledger hp.current=${stateAtScene.hp.current}`)
      }
      if (parsedHud.max_hp !== undefined && stateAtScene.hp?.max !== undefined && parsedHud.max_hp !== Number(stateAtScene.hp.max)) {
        errors.push(`${sId}: <hud_text> max_hp=${parsedHud.max_hp} disagrees with replayed ledger hp.max=${stateAtScene.hp.max}`)
      }
      if (parsedHud.mp !== undefined && stateAtScene.mp?.current !== undefined && parsedHud.mp !== Number(stateAtScene.mp.current)) {
        errors.push(`${sId}: <hud_text> MP=${parsedHud.mp} disagrees with replayed ledger mp.current=${stateAtScene.mp.current}`)
      }
      if (parsedHud.max_mp !== undefined && stateAtScene.mp?.max !== undefined && parsedHud.max_mp !== Number(stateAtScene.mp.max)) {
        errors.push(`${sId}: <hud_text> max_mp=${parsedHud.max_mp} disagrees with replayed ledger mp.max=${stateAtScene.mp.max}`)
      }
      for (const [sk, hVal] of Object.entries(parsedHud.stats)) {
        const lVal = stateAtScene.stats?.[sk]
        if (lVal !== undefined && hVal !== Number(lVal)) {
          errors.push(`${sId}: <hud_text> ${sk}=${hVal} disagrees with replayed ledger ${sk}=${lVal}`)
        }
      }
      for (const [pk, hVal] of Object.entries(parsedHud.pools)) {
        const lVal = stateAtScene.pools?.[pk]
        if (lVal !== undefined && Math.abs(hVal - Number(lVal)) > 0.001) {
          errors.push(`${sId}: <hud_text> ${pk}=${hVal} disagrees with replayed ledger ${pk}=${lVal}`)
        }
      }
    }
  }
}

const clean = errors.length === 0
if (jsonOnly) {
  console.log(JSON.stringify({ franchiseId, episodeId, applicable: true, clean, errors, warnings }, null, 2))
  process.exit(clean ? 0 : 1)
}

console.log('='.repeat(78))
console.log('  MANHWA RECAP STUDIO — DETERMINISTIC RPG STATE LEDGER AUDITOR (v1.0)')
console.log('='.repeat(78))
console.log(`Franchise : ${franchiseId}`)
console.log(`Episode   : ${episodeId}`)
console.log(`Status    : ${clean ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m'} (${errors.length} errors, ${warnings.length} warnings)`)
if (errors.length > 0) {
  errors.forEach(e => console.log(`  \x1b[31m[ERROR]\x1b[0m ${e}`))
}
if (warnings.length > 0) {
  warnings.forEach(w => console.log(`  \x1b[33m[WARN]\x1b[0m ${w}`))
}
console.log('='.repeat(78))
process.exit(clean ? 0 : 1)
