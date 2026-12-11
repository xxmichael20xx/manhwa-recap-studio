#!/usr/bin/env node
/**
 * studio/scripts/run-ep-pipeline.js
 *
 * Single-Command Chained Episodic QA & Compilation Pipeline Runner (v1.0).
 * Replaces 7 sequential LLM CLI turns with 1 deterministic execution (<2s).
 *
 * Pipeline Stages:
 *   1. extract-zones.js
 *   2. audit-script.js [--heal-headers]
 *   3. init-world-state.js
 *   4. compile-matrix.js (when --compile is passed)
 *   5. sanitize-matrix.js
 *   6. audit-policy.js --fix
 *   7. audit-matrix.js [--update-manifest] --json
 *
 * Usage:
 *   node studio/scripts/run-ep-pipeline.js <franchiseId> <episodeId> [--compile] [--heal-headers] [--update-manifest] [--json]
 */

import { spawn, spawnSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../')

const args = process.argv.slice(2)
const doCompile = args.includes('--compile')
const doHealHeaders = args.includes('--heal-headers')
const doUpdateManifest = !args.includes('--no-update-manifest')
const jsonOnly = args.includes('--json')
const positional = args.filter(a => !a.startsWith('--'))

const franchiseId = positional[0]
const episodeId = positional[1]

if (!franchiseId || !episodeId) {
  console.error('Usage: node studio/scripts/run-ep-pipeline.js <franchiseId> <episodeId> [--compile] [--heal-headers] [--update-manifest] [--json]')
  process.exit(1)
}

const runStep = (name, scriptName, extraArgs = []) => {
  const scriptPath = path.join(__dirname, scriptName)
  const start = Date.now()
  const res = spawnSync(process.execPath, [scriptPath, franchiseId, episodeId, ...extraArgs], {
    cwd: projectRoot,
    encoding: 'utf-8'
  })
  const elapsedMs = Date.now() - start
  return {
    name,
    script: scriptName,
    exitCode: res.status ?? 1,
    elapsedMs,
    stdout: (res.stdout || '').trim(),
    stderr: (res.stderr || '').trim()
  }
}

const steps = []

// Step 1: Extract Zones
steps.push(runStep('1. Spatial Boundary & Zone Extraction', 'extract-zones.js', ['--json']))

// Step 2: Script Audit (+ optional header & sticky prop healing)
const scriptArgs = ['--json']
if (doHealHeaders) scriptArgs.unshift('--heal-headers')
const scriptAuditStep = runStep('2. Episodic Script & Sticky Prop Audit', 'audit-script.js', scriptArgs)
steps.push(scriptAuditStep)

// Step 2b: Non-blocking Edge-TTS synthesis off critical path (when Stage 2->3 bridge runs without --compile)
if (!doCompile && !args.includes('--no-tts') && scriptAuditStep.exitCode === 0) {
  try {
    const fDir = fs.existsSync(path.join(projectRoot, '01_Franchises'))
      ? fs.readdirSync(path.join(projectRoot, '01_Franchises')).find(d => d.toLowerCase().startsWith(franchiseId.toLowerCase()))
      : null
    const eDir = fDir
      ? fs.readdirSync(path.join(projectRoot, '01_Franchises', fDir)).find(d => d.toLowerCase().startsWith(episodeId.toLowerCase()))
      : null
    const audioDir = (fDir && eDir)
      ? path.join(projectRoot, '01_Franchises', fDir, eDir, 'audio')
      : path.join(projectRoot, '01_Franchises', franchiseId, episodeId, 'audio')
    fs.mkdirSync(audioDir, { recursive: true })
    const logFd = fs.openSync(path.join(audioDir, 'tts-bg.log'), 'a')
    const ttsArgs = [path.join(__dirname, 'generate-tts.js'), franchiseId, episodeId]
    try {
      const fJsonPath = path.join(projectRoot, '01_Franchises', fDir || franchiseId, 'franchise.json')
      if (fs.existsSync(fJsonPath)) {
        const fj = JSON.parse(fs.readFileSync(fJsonPath, 'utf-8'))
        const pMs = fj.pacing?.scene_pause_ms ?? fj.pacing?.recommended_scene_pause_ms ?? (fj.pacing_profile === 'storyteller_velocity' ? 350 : 0)
        if (Number(pMs) > 0) ttsArgs.push('--scene-pause', String(Math.round(Number(pMs))))
      }
    } catch (_) {}
    const ttsProc = spawn(process.execPath, ttsArgs, {
      cwd: projectRoot,
      detached: true,
      stdio: ['ignore', logFd, logFd]
    })
    ttsProc.unref()
  } catch (_) {}
}

// Step 3: World State Scaffolder
const worldStateArgs = ['--json']
if (doCompile) worldStateArgs.unshift('--force')
steps.push(runStep('3. World State & Prop Continuity Windows', 'init-world-state.js', worldStateArgs))

// Step 3b: Mandatory Stage 2->3 Bridge (Scaffold 24-scene batch manifests)
steps.push({
  ...(() => {
    const start = Date.now()
    const res = spawnSync(process.execPath, [path.join(__dirname, 'batch-matrix.js'), 'scaffold', franchiseId, episodeId], {
      cwd: projectRoot,
      encoding: 'utf-8'
    })
    return {
      name: '3b. Matrix Batch Scaffold (Stage 2->3 Bridge)',
      script: 'batch-matrix.js',
      exitCode: res.status ?? 1,
      elapsedMs: Date.now() - start,
      stdout: (res.stdout || '').trim(),
      stderr: (res.stderr || '').trim()
    }
  })()
})

// Step 4: Optional Auto-Merge & Matrix Compilation
if (doCompile) {
  const fMatch = fs.existsSync(path.join(projectRoot, '01_Franchises'))
    ? fs.readdirSync(path.join(projectRoot, '01_Franchises')).find(d => d.toLowerCase().startsWith(franchiseId.toLowerCase()))
    : null
  const epMatch = fMatch
    ? fs.readdirSync(path.join(projectRoot, '01_Franchises', fMatch)).find(d => d.toLowerCase().startsWith(episodeId.toLowerCase()))
    : null
  const batchDir = (fMatch && epMatch) ? path.join(projectRoot, '01_Franchises', fMatch, epMatch, 'batches') : null
  const hasBatchFiles = batchDir && fs.existsSync(batchDir) && fs.readdirSync(batchDir).some(f => /^(?:patch_B\d+\.json|B\d+.*\.md)$/i.test(f))
  if (hasBatchFiles) {
    const start = Date.now()
    const mergeRes = spawnSync(process.execPath, [path.join(__dirname, 'batch-matrix.js'), 'merge', franchiseId, episodeId, '--no-compile'], {
      cwd: projectRoot,
      encoding: 'utf-8'
    })
    const mergeStep = {
      name: '4a. Batch Merge & Patch Validation',
      script: 'batch-matrix.js',
      exitCode: mergeRes.status ?? 1,
      elapsedMs: Date.now() - start,
      stdout: (mergeRes.stdout || '').trim(),
      stderr: (mergeRes.stderr || '').trim()
    }
    steps.push(mergeStep)
    if (mergeStep.exitCode !== 0) {
      console.error('\x1b[31m[ABORT]\x1b[0m Step 4a (batch-matrix.js merge) failed; skipping compile-matrix.js on stale matrix.')
      if (mergeStep.stderr) console.error(mergeStep.stderr)
      process.exit(1)
    }
  }
  steps.push(runStep('4. Deterministic 5-Layer Matrix Compilation', 'compile-matrix.js', ['--no-audit']))
}

// Step 5: Matrix Sanitiser
steps.push(runStep('5. Matrix Sanitiser & Sync Normaliser', 'sanitize-matrix.js', ['--json']))

// Step 6: Google Flow Policy Shield (--fix)
steps.push(runStep('6. Google Flow Policy Shield (--fix)', 'audit-policy.js', ['--fix', '--json']))

// Step 6.5: Deterministic Matrix Auto-Healer (0-token C14/C15/Header fixes)
const healStep = runStep('6b. Deterministic Matrix Auto-Healer', 'heal-matrix.js', ['--json'])
steps.push(healStep)
if (doCompile && /"healedHeaders"\s*:\s*[1-9]/.test(healStep.stdout || '')) {
  steps.push(runStep('6c. Re-Compile Matrix After Script Header Heal', 'compile-matrix.js', ['--no-audit']))
}

// Step 7: Pre-Flight Linter
const matrixArgs = ['--json']
if (doUpdateManifest) matrixArgs.unshift('--update-manifest')
const finalLinterStep = runStep('7. Deterministic Pre-Flight Linter', 'audit-matrix.js', matrixArgs)
steps.push(finalLinterStep)

// Step 8: Deterministic RPG State & HUD Ledger Auditor (skips cleanly on non-RPG franchises)
steps.push(runStep('8. RPG State & HUD Ledger Parity Audit', 'audit-rpg-ledger.js', ['--json']))

let linterReport = null
try {
  const jsonStart = finalLinterStep.stdout.indexOf('{')
  if (jsonStart !== -1) {
    linterReport = JSON.parse(finalLinterStep.stdout.slice(jsonStart))
  }
} catch (_) {}

/**
 * Deterministic Drama & Action-Handoff Proxy Gates (D-02 through D-08)
 * Reads BEAT: (or falls back to STAGE:) so existing 57 gates remain 100% compatible.
 */
function runDramaAndActionGates(plates, matrixScenes, prevEpZones, ledger) {
  const errors = []
  const COMBAT_BEATS = new Set(['PROBE', 'ESCALATION', 'DECISIVE_STRIKE'])

  // D-02: Arena Stagnation (>35% overlap with previous episode's primary zones)
  const overlapCount = plates.filter(p => prevEpZones.has(p.zone)).length
  if (plates.length > 0 && prevEpZones.size > 0 && overlapCount / plates.length > 0.35) {
    errors.push({ id: 'D-02', scene: 'GLOBAL', msg: `[D-02] Arena Stagnation: ${Math.round((overlapCount / plates.length) * 100)}% of plates reuse previous episode zones (max 35%).` })
  }

  // D-03: Reaction Bloat (>2 consecutive REACTION plates or Crowd-only shots without state change)
  let reactionStreak = 0
  for (const p of plates) {
    const isReaction = p.beat === 'REACTION' || (p.cast && p.cast.some(c => /crowd|bystander|spectator/i.test(c)))
    if (isReaction) {
      reactionStreak++
      if (reactionStreak > 2) {
        errors.push({ id: 'D-03', scene: p.imgTag, msg: `[D-03] Reaction Bloat at ${p.imgTag}: >2 consecutive reaction/crowd plates without consequence.` })
      }
    } else {
      reactionStreak = 0
    }
  }

  // D-04: Per-Fight Cost Verification (every DECISIVE_STRIKE cluster requires a preceding COST_PAID tag)
  let costSeenInArc = false
  let prevStrikeIdx = -1
  for (let i = 0; i < plates.length; i++) {
    if (/COST_PAID:/i.test(plates[i].rawComment)) {
      costSeenInArc = true
    }
    if (plates[i].beat === 'DECISIVE_STRIKE') {
      const isSameCluster = prevStrikeIdx !== -1 && (i - prevStrikeIdx <= 3) && plates[i].zone === plates[prevStrikeIdx]?.zone
      if (!isSameCluster && !costSeenInArc) {
        errors.push({ id: 'D-04', scene: plates[i].imgTag, msg: `[D-04] Effortless Win: Missing COST_PAID tag before DECISIVE_STRIKE (${plates[i].imgTag}).` })
      }
      prevStrikeIdx = i
      if (!isSameCluster) costSeenInArc = false
    }
  }

  // D-05: Cliffhanger Lock (Final 6 plates must include BEAT: HOOK_THREAT or STAGE: HOOK_THREAT)
  const finalPlates = plates.slice(-6)
  if (plates.length > 0 && !finalPlates.some(p => p.beat === 'HOOK_THREAT')) {
    errors.push({ id: 'D-05', scene: finalPlates[0]?.imgTag || 'END', msg: `[D-05] Clean Wrap-Up Violation: Final 6 plates lack a BEAT: HOOK_THREAT cliffhanger.` })
  }

  // D-06: Burn-List Check (Block burned arenas and antagonist types from Series_Bible.md)
  const burnedZones = new Set((ledger.burned_arenas || []).map(z => z.toLowerCase()))
  const burnedAntags = new Set((ledger.burned_antagonist_types || []).map(a => a.toLowerCase()))
  for (const p of plates) {
    if (p.zone && burnedZones.has(p.zone.toLowerCase())) {
      errors.push({ id: 'D-06', scene: p.imgTag, msg: `[D-06] Burned Arena reused at ${p.imgTag}: "${p.zone}" is banned for this Act.` })
    }
    if (p.actor && burnedAntags.has(p.actor.toLowerCase())) {
      errors.push({ id: 'D-06', scene: p.imgTag, msg: `[D-06] Burned Antagonist reused at ${p.imgTag}: "${p.actor}" is on cooldown.` })
    }
  }

  // D-07: Narrative-to-Matrix Bleed & RPG Telemetry Firewall (masking whitelisted <hud_text>)
  const narrativeBleedRegex = /\b(suddenly|then|afterward|before he could|before she could|begins to|about to|moments later|realizing|thinking|feeling|arrogantly|secretly|dealing \d+ damage|draining \d+ mana)\b/i
  const rpgActionBleedRegex = /(?:\b\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?x\b|\b\d+(?:\.\d+)?s\b|\bLv\.?\s*\d+\b|\b\d+\s*->\s*\d+\b|\+\d+\s+(?:STR|AGI|INT|VIT|DEX|HP|MP|DEF|ATK)\b)/i
  for (const scene of matrixScenes || []) {
    const hudVal = (scene.hudText || '').trim()
    const maskedPrompt = hudVal ? String(scene.promptText || '').split(hudVal).join(' ') : String(scene.promptText || '')
    const match = maskedPrompt.match(narrativeBleedRegex)
    if (match) {
      errors.push({ id: 'D-07', scene: scene.imgTag, msg: `[D-07] Narrative Bleed in Matrix at ${scene.imgTag}: Found unrenderable narrative token "${match[0]}". Replace with a static visual proxy.` })
      continue
    }
    if (scene.actionLayer) {
      const maskedAction = hudVal ? scene.actionLayer.split(hudVal).join(' ') : scene.actionLayer
      const rpgMatch = maskedAction.match(rpgActionBleedRegex)
      if (rpgMatch) {
        errors.push({ id: 'D-07', scene: scene.imgTag, msg: `[D-07] RPG Telemetry Bleed in <action_layer> at ${scene.imgTag}: "${rpgMatch[0]}" belongs strictly in <hud_text>/narration.` })
      }
    }
  }

  // D-08: Action-Verb Overload & Post-Combat DAMAGE_STATE Persistence (01_Episode_Script.md)
  const multiBeatRegex = /\b(and then|before quickly|then immediately|pivots and|dodges and|parries and)\b/i
  let lastZone = null
  let lastDamageState = ''

  for (const p of plates) {
    if (COMBAT_BEATS.has(p.beat)) {
      const chainMatch = p.text && p.text.match(multiBeatRegex)
      if (chainMatch) {
        errors.push({ id: 'D-08', scene: p.imgTag, msg: `[D-08] Multi-Beat Action Cramming at ${p.imgTag}: Sequential chain "${chainMatch[0]}" must be split into separate Wind-up / Impact / Aftermath plates.` })
      }
    }

    const currentDamage = (p.damageState || '').trim()
    const isUnpopulated = (p.cast && p.cast.length === 0) || /^(?:ESTABLISHING|PROP)$/i.test(p.beat || '')
    const isResetAllowed = /\b(?:heal|healed|repair|repaired|restored|cleared|bandaged|clean|cleaned|stowed)\b/i.test(`${p.text || ''} ${p.rawComment || ''}`)
    if (!isUnpopulated && p.zone === lastZone && lastDamageState && !currentDamage && !isResetAllowed) {
      errors.push({ id: 'D-08', scene: p.imgTag, msg: `[D-08] DAMAGE_STATE Dropped at ${p.imgTag} (${p.beat}): Previous damage ("${lastDamageState}") vanished in the same ZONE ("${p.zone}").` })
    }
    if (currentDamage) {
      lastDamageState = currentDamage
    } else if (isResetAllowed) {
      lastDamageState = ''
    }

    if (p.zone !== lastZone) {
      lastZone = p.zone
      lastDamageState = currentDamage
    }
  }

  return errors
}

function parseScriptPlates(scriptText) {
  const plates = []
  const clauseRegex = /(?:^|\n)\s*\[(IMG_\d+)\]\s*([\s\S]*?)(?=(?:\n\s*\[IMG_\d+\]|$))/gi
  let m
  while ((m = clauseRegex.exec(scriptText)) !== null) {
    const imgTag = m[1].toUpperCase()
    const raw = m[2]
    const comments = (raw.match(/<!--[\s\S]*?-->/g) || []).join(' ')
    const zoneM = comments.match(/ZONE:\s*([a-zA-Z0-9_.]+)/i)
    const stageM = comments.match(/STAGE:\s*([a-zA-Z_]+)/i)
    const beatM = comments.match(/BEAT:\s*([a-zA-Z_]+)/i)
    const actorM = comments.match(/ACTOR:\s*([^|>\n]+)/i)
    const castM = comments.match(/CAST:\s*\[([^\]]*)\]/i)
    const propsM = comments.match(/PROPS:\s*\[([^\]]*)\]/i)
    const dmgM = comments.match(/DAMAGE_STATE:\s*([^|>\n]+?)(?=\s*(?:\||-->|$))/i)
    const stage = stageM ? stageM[1].trim().toUpperCase() : 'UNKNOWN'
    const beat = beatM ? beatM[1].trim().toUpperCase() : stage
    plates.push({
      imgTag,
      zone: zoneM ? zoneM[1].trim() : '',
      stage,
      beat,
      actor: actorM ? actorM[1].trim() : '',
      cast: castM ? castM[1].split(',').map(s => s.trim()).filter(Boolean) : [],
      props: propsM ? propsM[1].split(',').map(s => s.trim()).filter(Boolean) : [],
      damageState: dmgM ? dmgM[1].trim() : '',
      rawComment: comments,
      text: raw.replace(/<!--[\s\S]*?-->/g, '').trim()
    })
  }
  return plates
}

function parseMatrixScenes(matrixText) {
  const scenes = []
  const sceneRegex = /<scene\s+id="(IMG_\d+)"[^>]*>([\s\S]*?)<\/scene>/gi
  let m
  while ((m = sceneRegex.exec(matrixText)) !== null) {
    const imgTag = m[1].toUpperCase()
    const body = m[2]
    const actionM = body.match(/<action_layer>([\s\S]*?)<\/action_layer>/i)
    const hudM = body.match(/<hud_text>([\s\S]*?)<\/hud_text>/i)
    const promptM = body.match(/<prompt>([\s\S]*?)<\/prompt>/i)
    const actionLayer = actionM ? actionM[1].trim() : ''
    const hudText = hudM ? hudM[1].trim() : ''
    const combined = `${actionLayer} ${promptM ? promptM[1] : ''}`.trim()
    scenes.push({ imgTag, actionLayer, hudText, promptText: combined })
  }
  return scenes
}

function parseNoveltyLedger(bibleText) {
  const ledger = { burned_arenas: [], burned_antagonist_types: [], burned_tropes: [], active_debts: [] }
  const blockM = bibleText.match(/ACT_NOVELTY_LEDGER:\s*([\s\S]*?)(?:```|$)/i)
  if (!blockM) return ledger
  const block = blockM[1]
  for (const key of Object.keys(ledger)) {
    const arrM = block.match(new RegExp(`${key}:\\s*\\[([^\\]]*)\\]`, 'i'))
    if (arrM && arrM[1].trim()) {
      ledger[key] = arrM[1].split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean)
    }
  }
  return ledger
}

// Step 8: Drama & Action-Handoff Proxy Gates (D-02..D-08)
const dramaStart = Date.now()
const franchiseDir = path.join(projectRoot, '01_Franchises', franchiseId)
const epDir = path.join(franchiseDir, episodeId)
const scriptPath = path.join(epDir, '01_Episode_Script.md')
const matrixPath = path.join(epDir, '02_Prompt_Matrix.md')
const biblePath = path.join(franchiseDir, '00_Series_Bible_and_Character_DNA', 'Series_Bible.md')

const plates = fs.existsSync(scriptPath) ? parseScriptPlates(fs.readFileSync(scriptPath, 'utf-8')) : []
const matrixScenes = fs.existsSync(matrixPath) ? parseMatrixScenes(fs.readFileSync(matrixPath, 'utf-8')) : []
const ledger = fs.existsSync(biblePath) ? parseNoveltyLedger(fs.readFileSync(biblePath, 'utf-8')) : { burned_arenas: [], burned_antagonist_types: [], burned_tropes: [], active_debts: [] }

const prevEpZones = new Set()
const epNumM = episodeId.match(/^EP(\d+)/i)
if (epNumM && parseInt(epNumM[1], 10) > 1 && fs.existsSync(franchiseDir)) {
  const prevPrefix = `EP${String(parseInt(epNumM[1], 10) - 1).padStart(2, '0')}_`
  const prevDirName = fs.readdirSync(franchiseDir).find(d => d.startsWith(prevPrefix))
  if (prevDirName) {
    const prevScriptPath = path.join(franchiseDir, prevDirName, '01_Episode_Script.md')
    if (fs.existsSync(prevScriptPath)) {
      const prevPlates = parseScriptPlates(fs.readFileSync(prevScriptPath, 'utf-8'))
      const zoneCounts = {}
      for (const pp of prevPlates) {
        if (pp.zone) zoneCounts[pp.zone] = (zoneCounts[pp.zone] || 0) + 1
      }
      const sortedZones = Object.entries(zoneCounts).sort((a, b) => b[1] - a[1])
      if (sortedZones[0]) prevEpZones.add(sortedZones[0][0])
    }
  }
}

const dramaErrors = runDramaAndActionGates(plates, matrixScenes, prevEpZones, ledger)
steps.push({
  name: '8. Drama & Action-Handoff Proxy Gates (D-02..D-08)',
  script: 'runDramaAndActionGates',
  exitCode: dramaErrors.length === 0 ? 0 : 1,
  elapsedMs: Date.now() - dramaStart,
  stdout: '',
  stderr: dramaErrors.map(e => e.msg).join('\n')
})

if (linterReport) {
  const baseCount = linterReport.gateCount ?? 57
  linterReport.gateCount = baseCount + 7
  if (dramaErrors.length > 0) {
    const grouped = {}
    for (const err of dramaErrors) {
      if (!grouped[err.id]) grouped[err.id] = []
      grouped[err.id].push(err.scene)
    }
    linterReport.failingGates = linterReport.failingGates || []
    for (const [id, failingScenes] of Object.entries(grouped)) {
      linterReport.failingGates.push({ id, failingScenes })
    }
    const totalFailing = linterReport.failingGates.length
    linterReport.overallScore = Math.max(0, Math.round(((linterReport.gateCount - totalFailing) / linterReport.gateCount) * 100))
    linterReport.isProductionReady = false
  }
}

const allPassed = steps.every(s => s.exitCode === 0) && (linterReport ? linterReport.isProductionReady : true)

if (jsonOnly) {
  console.log(JSON.stringify({
    franchiseId,
    episodeId,
    allPassed,
    overallScore: linterReport?.overallScore ?? null,
    gateCount: linterReport?.gateCount ?? 43,
    failingGates: linterReport?.failingGates ?? [],
    steps: steps.map(s => ({
      name: s.name,
      script: s.script,
      exitCode: s.exitCode,
      elapsedMs: s.elapsedMs
    }))
  }, null, 2))
  process.exit(allPassed ? 0 : 1)
}

console.log('='.repeat(78))
console.log('  MANHWA RECAP STUDIO — UNIFIED EPISODIC QA PIPELINE RUNNER (v1.0)')
console.log('='.repeat(78))
console.log(`Franchise : ${franchiseId}`)
console.log(`Episode   : ${episodeId}`)
console.log('-'.repeat(78))

for (const s of steps) {
  const badge = s.exitCode === 0 ? '\x1b[32m[PASS]\x1b[0m' : '\x1b[31m[FAIL]\x1b[0m'
  console.log(`${badge} ${s.name.padEnd(48)} (${s.elapsedMs}ms)`)
  if (s.exitCode !== 0 && s.stderr) {
    console.log(`    ↳ ${s.stderr.split('\n')[0]}`)
  }
}

console.log('-'.repeat(78))
if (linterReport) {
  console.log(`Linter Score : ${linterReport.overallScore}/100 (${linterReport.gateCount} Gates Audited)`)
  if (linterReport.failingGates?.length > 0) {
    console.log(`\x1b[31mFailing Gates (${linterReport.failingGates.length}):\x1b[0m`)
    for (const fg of linterReport.failingGates) {
      console.log(`  - ${fg.id}: ${fg.failingScenes.slice(0, 6).join(', ')}${fg.failingScenes.length > 6 ? ` (+${fg.failingScenes.length - 6} more)` : ''}`)
    }
  }
}
console.log('='.repeat(78))
process.exit(allPassed ? 0 : 1)
