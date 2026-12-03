#!/usr/bin/env node
/**
 * studio/scripts/audit-vision.js
 *
 * Mandatory 10-Plate Diagnostic Wave-of-6 Vision QA Gate (v1.0).
 * Replaces prose-only Vision QA with a signed machine-verified gate:
 *   --init-diagnostic : Selects up to 8 combat/multi-cast/prop/damage + 2 HUD plates,
 *                       exports Google Flow Waves via export-fix-batch.js, and scaffolds
 *                       vision_qa_diagnostic.json inside the episode folder.
 *   --check-gate      : (Default) Runs AntiSlopValidator.evaluateVisionQA() on
 *                       vision_qa_diagnostic.json and requires >= 90% (>= 9/10) pass.
 *
 * Usage:
 *   node studio/scripts/audit-vision.js <franchiseId> <episodeId> [--init-diagnostic|--check-gate] [--json]
 */

import { spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import { AntiSlopValidator } from '../server/services/antiSlopValidator.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../')

const args = process.argv.slice(2)
const initDiagnostic = args.includes('--init-diagnostic')
const jsonOnly = args.includes('--json')
const positional = args.filter(a => !a.startsWith('--'))

const franchiseId = positional[0]
const episodeId = positional[1]

if (!franchiseId || !episodeId) {
  console.error('Usage: node studio/scripts/audit-vision.js <franchiseId> <episodeId> [--init-diagnostic|--check-gate] [--json]')
  process.exit(1)
}

const epDir = path.resolve(projectRoot, '01_Franchises', franchiseId, episodeId)
const matrixPath = path.join(epDir, '02_Prompt_Matrix.md')
const diagnosticPath = path.join(epDir, 'vision_qa_diagnostic.json')

if (!fs.existsSync(epDir) || !fs.existsSync(matrixPath)) {
  console.error(`\x1b[31m[FATAL]\x1b[0m Episode directory or 02_Prompt_Matrix.md not found: ${epDir}`)
  process.exit(1)
}

function selectDiagnosticScenes(matrixText) {
  const scenes = []
  const sceneRe = /<scene\s+id="(IMG_\d+)"[^>]*>([\s\S]*?)<\/scene>/gi
  let m
  while ((m = sceneRe.exec(matrixText)) !== null) {
    const id = m[1].toUpperCase()
    const body = m[2]
    const charRefs = (body.match(/<character_refs>([\s\S]*?)<\/character_refs>/i)?.[1] || '').split(',').map(s => s.trim()).filter(Boolean)
    const itemRefs = (body.match(/<item_refs>([\s\S]*?)<\/item_refs>/i)?.[1] || '').split(',').map(s => s.trim()).filter(Boolean)
    const hudText = (body.match(/<hud_text>([\s\S]*?)<\/hud_text>/i)?.[1] || '').trim()
    const actionLayer = (body.match(/<action_layer>([\s\S]*?)<\/action_layer>/i)?.[1] || '').trim()
    const isCombat = /\b(?:slash|strike|lunge|clash|parry|smash|impact|dodge|bleed|torn|shatter)\b/i.test(actionLayer)
    const score = (isCombat ? 4 : 0) + (charRefs.length >= 2 ? 3 : 0) + (itemRefs.length > 0 ? 2 : 0) + (/torn|damaged|shattered|cracked/i.test(actionLayer) ? 2 : 0)
    scenes.push({ id, charRefs, itemRefs, hudText, isHud: Boolean(hudText), score })
  }

  const hudPick = scenes.filter(s => s.isHud).slice(0, 2)
  const hudSet = new Set(hudPick.map(s => s.id))
  const hardPick = scenes
    .filter(s => !hudSet.has(s.id))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10 - hudPick.length)

  return [...hardPick, ...hudPick].sort((a, b) => a.id.localeCompare(b.id))
}

if (initDiagnostic) {
  const matrixText = fs.readFileSync(matrixPath, 'utf-8')
  const selected = selectDiagnosticScenes(matrixText)
  if (selected.length === 0) {
    console.error('[ERROR] No scenes found in 02_Prompt_Matrix.md')
    process.exit(1)
  }

  const epMatch = episodeId.match(/^(EP\d+)/i)
  const epCode = epMatch ? epMatch[1].toUpperCase() : episodeId.toUpperCase()
  const outWavePath = path.join(os.homedir(), 'Downloads', `${epCode}_Diagnostic_10Plate_Wave.md`)
  const idsCsv = selected.map(s => s.id).join(',')

  const expRes = spawnSync(
    process.execPath,
    [path.join(__dirname, 'export-fix-batch.js'), franchiseId, episodeId, idsCsv, '--out', outWavePath],
    { cwd: projectRoot, encoding: 'utf-8' }
  )
  if (expRes.status !== 0) {
    console.error(expRes.stderr || expRes.stdout)
    process.exit(1)
  }

  const payload = {
    franchiseId,
    episodeId,
    status: 'pending_operator_inspection',
    diagnosticDeckPath: outWavePath,
    createdAt: new Date().toISOString(),
    minPassRatio: 0.9,
    plates: selected.map(s => ({
      id: s.id,
      expectedCharacterCount: s.charRefs.filter(r => !/harbor|market|highlands|apartment|promenade|hall|courtyard|sanctuary|vault|gate|emporium|archive|colosseum/i.test(r)).length,
      detectedText: false,
      characterCount: null,
      matchesZoneSurface: null,
      matchesEntityStates: null,
      extraLimbsOrMergedSleeves: false,
      propOwnershipErrors: false,
      floatingOrDuplicatedProps: false,
      wrongEffectColorOrShape: false,
      petPoseCollapse: false,
      notes: s.isHud ? 'Verify legible English HUD text & clean glass panel' : 'Verify anatomy, grip, damage & zone surface'
    }))
  }
  fs.writeFileSync(diagnosticPath, JSON.stringify(payload, null, 2), 'utf-8')

  if (jsonOnly) {
    console.log(JSON.stringify({ initialized: true, diagnosticPath, outWavePath, sceneIds: selected.map(s => s.id) }, null, 2))
  } else {
    console.log(`[INIT DIAGNOSTIC] Selected ${selected.length} plates -> ${outWavePath}`)
    console.log(`[SCAFFOLDED] ${diagnosticPath} (set characterCount, matchesZoneSurface, matchesEntityStates after Flow review, then set status="inspected").`)
  }
  process.exit(0)
}

if (!fs.existsSync(diagnosticPath)) {
  const msg = `Missing ${diagnosticPath}. Run with --init-diagnostic before exporting remaining episode waves.`
  if (jsonOnly) {
    console.log(JSON.stringify({ franchiseId, episodeId, passed: false, error: msg }, null, 2))
  } else {
    console.error(`\x1b[31m[GATE BLOCKED]\x1b[0m ${msg}`)
  }
  process.exit(1)
}

const diagnostic = JSON.parse(fs.readFileSync(diagnosticPath, 'utf-8'))
const plates = Array.isArray(diagnostic.plates) ? diagnostic.plates : []
const uninspected = plates.filter(p => p.characterCount === null || p.matchesZoneSurface === null || p.matchesEntityStates === null)

if (diagnostic.status === 'pending_operator_inspection' || uninspected.length > 0) {
  const msg = `Diagnostic wave pending inspection (${uninspected.length}/${plates.length} plates uninspected).`
  if (jsonOnly) {
    console.log(JSON.stringify({ franchiseId, episodeId, passed: false, status: diagnostic.status, uninspected: uninspected.map(p => p.id), error: msg }, null, 2))
  } else {
    console.error(`\x1b[33m[PENDING]\x1b[0m ${msg}`)
  }
  process.exit(1)
}

const qaReport = AntiSlopValidator.evaluateVisionQA(plates)
const passedCount = plates.length - qaReport.regenerateSceneIds.length
const passRatio = plates.length > 0 ? passedCount / plates.length : 0
const minRatio = typeof diagnostic.minPassRatio === 'number' ? diagnostic.minPassRatio : 0.9
const gatePassed = plates.length >= 10 ? (passRatio >= minRatio) : qaReport.passed

if (jsonOnly) {
  console.log(JSON.stringify({
    franchiseId,
    episodeId,
    passed: gatePassed,
    passedCount,
    totalPlates: plates.length,
    passRatio,
    regenerateSceneIds: qaReport.regenerateSceneIds,
    failureBreakdown: qaReport.failureBreakdown
  }, null, 2))
  process.exit(gatePassed ? 0 : 1)
}

console.log('='.repeat(78))
console.log('  MANHWA RECAP STUDIO — 10-PLATE DIAGNOSTIC VISION GATE (v1.0)')
console.log('='.repeat(78))
console.log(`Franchise : ${franchiseId}`)
console.log(`Episode   : ${episodeId}`)
console.log(`Result    : ${gatePassed ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m'} (${passedCount}/${plates.length} passed, min ${Math.round(minRatio * 100)}%)`)
if (qaReport.failureBreakdown.length > 0) {
  qaReport.failureBreakdown.forEach(f => console.log(`  - ${f.id}: ${f.reasons.join(', ')}`))
}
console.log('='.repeat(78))
process.exit(gatePassed ? 0 : 1)
