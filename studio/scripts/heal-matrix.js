#!/usr/bin/env node
/**
 * studio/scripts/heal-matrix.js
 *
 * Deterministic Zero-Token Matrix & Staging Header Auto-Healer (v1.0).
 * Repairs mechanical 64-gate failures before audit-matrix.js runs:
 *   1. Auto-inject missing @{Owner}:@{Prop} staging headers from world_state.json
 *   2. Auto-sync C14 <hud_text> LV/HP/MP fields from state_events.jsonl (when rpg_mechanics === true)
 *   3. Auto-scrub C15 diffusion anti-slop traps without altering @{Entity Name} tokens
 *
 * Usage:
 *   node studio/scripts/heal-matrix.js <franchiseId> <episodeId> [--dry-run] [--json]
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { PromptDnaCompiler } from '../server/services/promptDnaCompiler.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../')

const args = process.argv.slice(2)
const isDryRun = args.includes('--dry-run')
const jsonOnly = args.includes('--json')
const positional = args.filter(a => !a.startsWith('--'))
const franchiseArg = positional[0]
const episodeArg = positional[1]

if (!franchiseArg || !episodeArg) {
  console.error('Usage: node studio/scripts/heal-matrix.js <franchiseId> <episodeId> [--dry-run] [--json]')
  process.exit(1)
}

function resolveDir(parentDir, arg) {
  const exact = path.join(parentDir, arg)
  if (fs.existsSync(exact)) return exact
  if (!fs.existsSync(parentDir)) return null
  const match = fs.readdirSync(parentDir).find(d => d.toLowerCase().startsWith(arg.toLowerCase()))
  return match ? path.join(parentDir, match) : null
}

function readJsonSafe(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback
  try { return JSON.parse(fs.readFileSync(filePath, 'utf-8')) } catch (_) { return fallback }
}

const franchiseDir = resolveDir(path.join(projectRoot, '01_Franchises'), franchiseArg)
if (!franchiseDir) {
  console.error(`[ERROR] Franchise not found: ${franchiseArg}`)
  process.exit(1)
}
const epDir = resolveDir(franchiseDir, episodeArg)
if (!epDir) {
  console.error(`[ERROR] Episode not found: ${episodeArg}`)
  process.exit(1)
}

const franchise = readJsonSafe(path.join(franchiseDir, 'franchise.json'), {})
const entities = readJsonSafe(path.join(franchiseDir, franchise.paths?.entities || 'vault/entities.json'), {})
const worldState = readJsonSafe(path.join(epDir, 'world_state.json'), {})
const scriptPath = path.join(epDir, '01_Episode_Script.md')
const matrixPath = path.join(epDir, '02_Prompt_Matrix.md')
const ledgerPath = path.join(epDir, 'state_events.jsonl')

const entById = new Map()
const entByToken = new Map()
for (const [k, ent] of Object.entries(entities)) {
  const idKey = (ent.id || k).toLowerCase()
  entById.set(idKey, ent)
  if (ent.token) entByToken.set(ent.token.toLowerCase(), ent)
  if (ent.name) entByToken.set(`@{${ent.name.toLowerCase()}}`, ent)
}

const diffs = []
let healedHeaders = 0
let healedHud = 0
let healedSlop = 0

// ---------------------------------------------------------------------------
// 1. Auto-inject missing @{Owner}:@{Prop} staging headers in 01_Episode_Script.md
// ---------------------------------------------------------------------------
let scriptText = fs.existsSync(scriptPath) ? fs.readFileSync(scriptPath, 'utf-8') : ''
let nextScriptText = scriptText

if (scriptText && Array.isArray(worldState?.prop_continuity_windows) && worldState.prop_continuity_windows.length > 0) {
  const headerRe = /(\[(IMG_\d+)\][^\n]*\n?\s*<!--\s*ZONE:[^|]+\|[^|]+\|[^|]+\|\s*CAST:\s*\[([^\]]*)\]\s*\|\s*PROPS:\s*\[)([^\]]*)(\][^>]*-->)/gi
  nextScriptText = scriptText.replace(headerRe, (full, prefix, rawId, castRaw, propsRaw, suffix) => {
    const sceneNum = parseInt(rawId.replace(/\D/g, ''), 10)
    const castList = castRaw.split(',').map(s => s.trim()).filter(Boolean)
    if (castList.length === 0) return full

    const activeWindows = worldState.prop_continuity_windows.filter(w => {
      const fromN = parseInt(String(w.from_scene || '').replace(/\D/g, ''), 10)
      const toN = parseInt(String(w.to_scene || '').replace(/\D/g, ''), 10)
      return !Number.isNaN(fromN) && !Number.isNaN(toN) && sceneNum >= fromN && sceneNum <= toN
    })
    if (activeWindows.length === 0) return full

    const currentProps = propsRaw.split(',').map(s => s.trim()).filter(Boolean)
    const updatedProps = [...currentProps]
    let changed = false

    for (const w of activeWindows) {
      const propEnt = w.prop_id ? entById.get(String(w.prop_id).toLowerCase()) : null
      const holderEnt = w.holder_id ? entById.get(String(w.holder_id).toLowerCase()) : null
      const propTok = propEnt?.token || w.prop_token || (w.prop_name ? `@{${w.prop_name}}` : null)
      const holderTok = holderEnt?.token || w.holder_token || (w.holder_name ? `@{${w.holder_name}}` : null)
      if (!propTok || !holderTok) continue

      const holderInCast = castList.some(c => c.toLowerCase() === holderTok.toLowerCase())
      if (!holderInCast) continue

      const boundForm = `${holderTok}:${propTok}`
      const existingIdx = updatedProps.findIndex(p => p.toLowerCase() === propTok.toLowerCase())
      const alreadyBound = updatedProps.some(p => p.toLowerCase() === boundForm.toLowerCase())

      if (existingIdx !== -1 && !alreadyBound) {
        updatedProps[existingIdx] = boundForm
        changed = true
      } else if (existingIdx === -1 && !alreadyBound && w.strict_auto_inject === true) {
        updatedProps.push(boundForm)
        changed = true
      }
    }

    if (!changed) return full
    healedHeaders++
    const nextPropStr = updatedProps.join(', ')
    diffs.push(`[HEADER] ${rawId.toUpperCase()}: PROPS [${propsRaw}] -> [${nextPropStr}]`)
    return `${prefix}${nextPropStr}${suffix}`
  })
}

// ---------------------------------------------------------------------------
// 2 & 3. Auto-sync C14 <hud_text> & Auto-scrub C15 anti-slop in 02_Prompt_Matrix.md
// ---------------------------------------------------------------------------
let matrixText = fs.existsSync(matrixPath) ? fs.readFileSync(matrixPath, 'utf-8') : ''
let nextMatrixText = matrixText

const ledgerText = fs.existsSync(ledgerPath) ? fs.readFileSync(ledgerPath, 'utf-8') : ''
const parsedLedgerEvents = ledgerText ? PromptDnaCompiler.parseLedgerEvents(ledgerText) : []

if (matrixText) {
  const sceneBlockRe = /<scene\s+id="(IMG_\d+)"[\s\S]*?<\/scene>/gi
  nextMatrixText = matrixText.replace(sceneBlockRe, (sceneBlock, rawId) => {
    const sId = rawId.toUpperCase()
    const sceneNum = parseInt(sId.replace(/\D/g, ''), 10)
    let healedBlock = sceneBlock

    // Pass 2: C14 <hud_text> sync when franchise.rpg_mechanics === true
    if (franchise.rpg_mechanics === true && parsedLedgerEvents.length > 0) {
      const hudMatch = healedBlock.match(/<hud_text>([\s\S]*?)<\/hud_text>/i)
      if (hudMatch && hudMatch[1].trim()) {
        const oldHud = hudMatch[1].trim()
        const { entityStates } = PromptDnaCompiler.replayLedgerState(entities, {}, parsedLedgerEvents, sceneNum)
        const mcState = Object.values(entityStates).find(st => st && (st.lv !== undefined || st.level !== undefined || st.hp !== undefined || st.mp !== undefined))
        if (mcState) {
          let newHud = oldHud
          const lvVal = mcState.level ?? mcState.lv
          if (lvVal !== undefined) {
            newHud = newHud.replace(/\b(LV\.?\s*:?\s*)\d+/i, `$1${lvVal}`)
          }
          const hpCur = typeof mcState.hp === 'object' && mcState.hp !== null ? mcState.hp.current : mcState.hp
          const hpMax = typeof mcState.hp === 'object' && mcState.hp !== null ? mcState.hp.max : mcState.max_hp
          if (hpCur !== undefined && hpMax !== undefined) {
            newHud = newHud.replace(/\b(HP\s*:?\s*)\d+\s*\/\s*\d+/i, `$1${hpCur}/${hpMax}`)
          }
          const mpCur = typeof mcState.mp === 'object' && mcState.mp !== null ? mcState.mp.current : mcState.mp
          const mpMax = typeof mcState.mp === 'object' && mcState.mp !== null ? mcState.mp.max : mcState.max_mp
          if (mpCur !== undefined && mpMax !== undefined) {
            newHud = newHud.replace(/\b(MP\s*:?\s*)\d+\s*\/\s*\d+/i, `$1${mpCur}/${mpMax}`)
          }
          if (newHud !== oldHud) {
            healedBlock = healedBlock.replace(`<hud_text>${hudMatch[1]}</hud_text>`, `<hud_text>${newHud}</hud_text>`)
            healedBlock = healedBlock.split(oldHud).join(newHud)
            healedHud++
            diffs.push(`[C14] ${sId}: synced <hud_text> "${oldHud}" -> "${newHud}"`)
          }
        }
      }
    }

    // Pass 3: C15 anti-slop deterministic scrub (protecting @{Entity Name} tokens)
    const scrubText = (txt) => {
      const tokens = []
      let masked = txt.replace(/@\{[^}]+\}/g, m => {
        tokens.push(m)
        return `__ENT_TOK_${tokens.length - 1}__`
      })
      const before = masked
      masked = masked
        .replace(/\bempty\s+(?:hip\s+)?(?:dagger\s+)?(?:sheaths?|scabbards?)\b/gi, 'bare leather waist belt with zero hip scabbards')
        .replace(/\b(with|and|of|in|on)\s+,/gi, ',')
      if (/\b(?:needles?|darts?|laser-needles?)\b/i.test(masked)) {
        masked = masked.replace(/\bin both hands\b/gi, 'in right hand')
      }
      if (masked === before) return txt
      return masked.replace(/__ENT_TOK_(\d+)__/g, (_, i) => tokens[Number(i)])
    }

    const actM = healedBlock.match(/<action_layer>([\s\S]*?)<\/action_layer>/i)
    if (actM) {
      const scrubbedAct = scrubText(actM[1])
      if (scrubbedAct !== actM[1]) {
        healedBlock = healedBlock.replace(`<action_layer>${actM[1]}</action_layer>`, `<action_layer>${scrubbedAct}</action_layer>`)
        healedSlop++
        diffs.push(`[C15] ${sId}: scrubbed <action_layer> anti-slop trap`)
      }
    }
    const promptM = healedBlock.match(/<prompt>([\s\S]*?)<\/prompt>/i)
    if (promptM) {
      let nextPrompt = scrubText(promptM[1])
      // Enforce <= 250w ceiling AFTER heal-matrix.js scrubs/appends on CAST.length >= 2 scenes
      const refsM = healedBlock.match(/<character_refs>([\s\S]*?)<\/character_refs>/i)
      const itemsM = healedBlock.match(/<item_refs>([\s\S]*?)<\/item_refs>/i)
      const itemSet = new Set((itemsM ? itemsM[1] : '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean))
      const charCount = (refsM ? refsM[1] : '').split(',').map(s => s.trim()).filter(r => {
        if (!r || itemSet.has(r.toLowerCase())) return false
        const ent = Object.values(entities).find(e => e.name?.toLowerCase() === r.toLowerCase() || e.id === r.toLowerCase())
        return Boolean(ent && (ent.kind === 'character' || ent.kind === 'creature'))
      }).length
      if (charCount >= 2) {
        const trimmed = PromptDnaCompiler.enforcePostHealWordCeiling(nextPrompt, 250)
        if (trimmed !== nextPrompt.trim()) {
          nextPrompt = `\n    ${trimmed}\n  `
        }
      }
      if (nextPrompt !== promptM[1]) {
        healedBlock = healedBlock.replace(`<prompt>${promptM[1]}</prompt>`, `<prompt>${nextPrompt}</prompt>`)
        healedSlop++
        diffs.push(`[C15] ${sId}: healed/trimmed <prompt>`)
      }
    }

    return healedBlock
  })
}

const scriptChanged = nextScriptText !== scriptText
const matrixChanged = nextMatrixText !== matrixText
const totalHealed = healedHeaders + healedHud + healedSlop

if (!isDryRun) {
  if (scriptChanged) fs.writeFileSync(scriptPath, nextScriptText, 'utf-8')
  if (matrixChanged) fs.writeFileSync(matrixPath, nextMatrixText, 'utf-8')
}

const summary = {
  franchiseId: path.basename(franchiseDir),
  episodeId: path.basename(epDir),
  dryRun: isDryRun,
  healedTotal: totalHealed,
  healedHeaders,
  healedHud,
  healedSlop,
  diffs
}

if (jsonOnly) {
  console.log(JSON.stringify(summary, null, 2))
} else {
  console.log(`[HEAL-MATRIX] ${summary.franchiseId}/${summary.episodeId} (${isDryRun ? 'DRY-RUN' : 'APPLIED'}): ${totalHealed} fix(es) [headers=${healedHeaders}, c14_hud=${healedHud}, c15_slop=${healedSlop}]`)
  if (diffs.length > 0) {
    diffs.slice(0, 20).forEach(d => console.log(`  - ${d}`))
    if (diffs.length > 20) console.log(`  ... +${diffs.length - 20} more`)
  }
}
process.exit(0)
