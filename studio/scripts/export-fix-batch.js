#!/usr/bin/env node
/**
 * Fix / Re-Generation & Diagnostic Test Batch Exporter for Manhwa Recap Studio.
 * Exports targeted scene IDs from an episode's 02_Prompt_Matrix.md into a
 * Google Flow Wave-of-6 XML deck inside the operator's Downloads directory.
 *
 * Usage:
 *   node studio/scripts/export-fix-batch.js <franchiseId> <episodeId> <IMG_021,IMG_029|IMG_021-029> [--diagnostic] [--out <path>]
 */

import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import { FLOW_WAVE_SIZE, scrubFlowPrompt } from '../src/utils/flowSafetyHelper.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const STUDIO_ROOT = path.resolve(__dirname, '../..')

/** Resolve a franchise directory under 01_Franchises by exact folder name or prefix. */
function resolveFranchiseDir(franchiseArg) {
  const root = path.join(STUDIO_ROOT, '01_Franchises')
  const exact = path.join(root, franchiseArg)
  if (fs.existsSync(exact)) return exact
  const match = fs.readdirSync(root).find(d => d.toLowerCase().startsWith(franchiseArg.toLowerCase()))
  return match ? path.join(root, match) : null
}

/** Resolve an episode directory under a franchise by exact folder name or EPXX prefix. */
function resolveEpisodeDir(franchiseDir, episodeArg) {
  const exact = path.join(franchiseDir, episodeArg)
  if (fs.existsSync(exact)) return exact
  const match = fs.readdirSync(franchiseDir).find(d => d.toLowerCase().startsWith(episodeArg.toLowerCase()))
  return match ? path.join(franchiseDir, match) : null
}

/** Expand comma-separated scene IDs and inclusive ranges (e.g. "IMG_021,029-031") into sorted unique IDs. */
function parseTargetSceneIds(spec) {
  const ids = []
  const seen = new Set()
  const addId = num => {
    const tag = `IMG_${String(num).padStart(3, '0')}`
    if (!seen.has(tag)) {
      seen.add(tag)
      ids.push(tag)
    }
  }

  for (const rawPart of String(spec || '').split(',')) {
    const part = rawPart.trim()
    if (!part) continue
    const rangeMatch = part.match(/^(?:IMG_)?(\d+)\s*-\s*(?:IMG_)?(\d+)$/i)
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10)
      const end = parseInt(rangeMatch[2], 10)
      const lo = Math.min(start, end)
      const hi = Math.max(start, end)
      for (let n = lo; n <= hi; n++) addId(n)
      continue
    }
    const singleMatch = part.match(/^(?:IMG_)?(\d+)$/i)
    if (!singleMatch) {
      throw new Error(`Invalid scene selector "${part}". Use IMG_XXX or IMG_XXX-YYY.`)
    }
    addId(parseInt(singleMatch[1], 10))
  }
  return ids
}

/** Parse one <scene> XML block cleanly from 02_Prompt_Matrix.md. */
function extractSceneBlock(matrixText, sceneId) {
  const sceneRe = new RegExp(`<scene\\s+id="${sceneId}"([\\s\\S]*?)<\\/scene>`, 'i')
  const match = matrixText.match(sceneRe)
  if (!match) return null

  const fullBlock = match[0]
  const readTag = tag => {
    const tm = fullBlock.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i'))
    return tm ? tm[1].trim() : ''
  }

  const charRefs = readTag('character_refs').split(',').map(s => s.trim()).filter(Boolean)
  const itemRefs = readTag('item_refs').split(',').map(s => s.trim()).filter(Boolean)
  const hudText = readTag('hud_text')
  const actionLayer = readTag('action_layer')
  const promptBody = scrubFlowPrompt(readTag('prompt'))
  const stageMeta = (fullBlock.match(/<layout>([\s\S]*?)<\/layout>/i)?.[1] || '')
  const isCombat = /dynamic action plate|\bslice|\bslash|\bstrike|\bparry|\blunge|\bclash|\bcharge|\bimpact/i.test(`${stageMeta} ${actionLayer}`)

  return { sceneId, charRefs, itemRefs, hudText, promptBody, isCombat }
}

/** Build lean per-message header (global rules live in Flow Agent Instructions). */
function buildFlowDirectiveHeader({ collectionTitle, totalScenes, diegeticIds = [], requiredElements = [] }) {
  const textLine = diegeticIds.length > 0
    ? `DIEGETIC TEXT WHITELIST: [${diegeticIds.join(', ')}] ONLY (all other scenes 100% pure textless)`
    : `DIEGETIC TEXT WHITELIST: NONE (100% pure textless across all ${totalScenes} scenes)`
  const elemLine = requiredElements.length > 0
    ? `\nREQUIRED FLOW ELEMENTS: [${requiredElements.join(', ')}] (verify exact names in Google Flow Elements tab before generating)`
    : ''

  return `TARGET COLLECTION: "${collectionTitle}" (create upfront if missing, pass collection_id directly into every generate_image call)${elemLine}
WAVE EXECUTION: ${totalScenes} scenes (process in waves of ${FLOW_WAVE_SIZE} -> rename each to filename="..." -> zero post-wave collection move)
${textLine}`
}

/** Serialize one <scene> block identically to entityMapper.js format. */
function formatFlowSceneXml(scene) {
  const filename = `${scene.sceneId}.jpg`
  let openTag = `<scene id="${scene.sceneId}" filename="${filename}"`
  if (scene.charRefs.length === 1) {
    openTag += ` character_ref="${scene.charRefs[0]}"`
  } else if (scene.charRefs.length > 1) {
    openTag += ` character_refs="${scene.charRefs.join(', ')}"`
  }
  if (scene.itemRefs.length === 1) {
    openTag += ` item_ref="${scene.itemRefs[0]}"`
  } else if (scene.itemRefs.length > 1) {
    openTag += ` item_refs="${scene.itemRefs.join(', ')}"`
  }
  openTag += '>'
  return `${openTag}\n# Filename: ${filename}\n${scene.promptBody}\n</scene>`
}

/** Auto-select dynamic per-batch stratified diagnostic plates (3 per 24-scene batch, rounded to Wave-of-6 multiple, floor 12 / cap 30). */
function selectDiagnosticSceneIds(matrixText, explicitLimit = null) {
  const allMatches = [...matrixText.matchAll(/<scene\s+id="(IMG_\d+)"([\s\S]*?)<\/scene>/gi)]
  const items = []
  for (const m of allMatches) {
    const id = m[1].toUpperCase()
    const parsed = extractSceneBlock(matrixText, id)
    if (!parsed) continue
    const block = m[0]
    const zoneMatch = block.match(/\bzone="([^"]+)"/i)
    const zone = zoneMatch ? zoneMatch[1] : ''
    const lensMatch = block.match(/<lens>([\s\S]*?)<\/lens>/i)
    const lens = lensMatch ? lensMatch[1].trim() : ''
    const isHud = Boolean(parsed.hudText) || /System HUD Panel/i.test(block)
    const isEstablishing = /establishing/i.test(lens) || (parsed.charRefs.length <= 1 && parsed.itemRefs.length === 0 && /completely unpopulated/i.test(block))
    const isMindscapeOrVfx = /void|crucible|wireframe|hologram|lightning|electric-blue|stone plating|earthen|molten ember|aura/i.test(block)
    const isEnsemble = parsed.charRefs.length >= 3 && !isHud
    const isPropFocus = !isHud && parsed.itemRefs.length > 0
    const isPortraitDamage = !isHud && !parsed.isCombat && /50mm|portrait|close-up/i.test(lens) && /tear|bruise|scar|battered|scorched|trickle/i.test(block)
    let score = 0
    if (parsed.isCombat) score += 4
    if (parsed.itemRefs.length > 0) score += 3
    if (parsed.charRefs.length >= 2) score += 2
    if (/\b(?:torn|scar|crack|shatter|damaged|crater|rubble|creature|beast|wolf|boss|monster|fang|claw|disarmed|severed)\b/i.test(block)) score += 2
    items.push({
      id,
      num: parseInt(id.replace(/\D/g, ''), 10),
      zone,
      itemKey: parsed.itemRefs.join('|'),
      isHud,
      isEstablishing,
      isMindscapeOrVfx,
      isEnsemble,
      isPropFocus,
      isPortraitDamage,
      isCombat: parsed.isCombat,
      score
    })
  }
  items.sort((a, b) => a.num - b.num)
  const batchCount = Math.max(1, Math.ceil(items.length / 24))
  const limit = explicitLimit || Math.min(30, Math.max(12, Math.ceil((batchCount * 3) / FLOW_WAVE_SIZE) * FLOW_WAVE_SIZE))

  const picked = []
  const used = new Set()
  const addPick = candidate => {
    if (!candidate || used.has(candidate.id) || picked.length >= limit) return false
    used.add(candidate.id)
    picked.push(candidate)
    return true
  }

  // Guarantee per-batch coverage across EVERY 24-scene batch (3 diverse archetypes per batch)
  const perBatch = Math.max(1, Math.floor(limit / batchCount))
  for (let b = 0; b < batchCount; b++) {
    const batchItems = items.slice(b * 24, (b + 1) * 24)
    if (batchItems.length === 0) continue
    let batchAdded = 0
    const pickBest = pred => {
      if (batchAdded >= perBatch || picked.length >= limit) return false
      const cand = batchItems
        .filter(s => !used.has(s.id) && pred(s))
        .sort((a, b2) => b2.score - a.score || a.num - b2.num)[0]
      if (addPick(cand)) {
        batchAdded++
        return true
      }
      return false
    }
    // Priority archetypes within each batch: (1) HUD or distinct prop, (2) Mindscape/VFX or ensemble, (3) hardest combat/portrait/establishing
    if (b === 0 || b === batchCount - 1) pickBest(s => s.isHud)
    pickBest(s => s.isMindscapeOrVfx && !s.isHud)
    pickBest(s => s.isEnsemble)
    pickBest(s => s.isPropFocus)
    pickBest(s => s.isCombat)
    pickBest(s => s.isPortraitDamage)
    pickBest(s => s.isEstablishing)
    while (batchAdded < perBatch && picked.length < limit) {
      if (!pickBest(() => true)) break
    }
  }

  // Fill any remaining Wave-of-6 rounding slots with highest-scoring unpicked scenes spread across the episode
  if (picked.length < limit) {
    const remaining = items.filter(s => !used.has(s.id)).sort((a, b) => b.score - a.score || a.num - b.num)
    for (const s of remaining) {
      if (picked.length >= limit) break
      addPick(s)
    }
  }

  return picked.sort((a, b) => a.num - b.num).map(s => s.id)
}

function main() {
  const args = process.argv.slice(2)
  const diagFlagIdx = args.indexOf('--diagnostic')
  const isDiagnostic = diagFlagIdx !== -1
  if (isDiagnostic) args.splice(diagFlagIdx, 1)

  const labelFlagIdx = args.indexOf('--label')
  let customLabel = null
  if (labelFlagIdx !== -1) {
    customLabel = args[labelFlagIdx + 1]
    args.splice(labelFlagIdx, 2)
  }

  const outFlagIdx = args.indexOf('--out')
  let customOut = null
  if (outFlagIdx !== -1) {
    customOut = args[outFlagIdx + 1]
    args.splice(outFlagIdx, 2)
  }

  const [franchiseArg, episodeArg, sceneSpec] = args
  if (!franchiseArg || !episodeArg || (!sceneSpec && !isDiagnostic)) {
    console.error('Usage: node studio/scripts/export-fix-batch.js <franchiseId> <episodeId> <IMG_021,IMG_029|IMG_021-029> [--diagnostic] [--out <path>]')
    process.exit(1)
  }

  const franchiseDir = resolveFranchiseDir(franchiseArg)
  if (!franchiseDir) {
    console.error(`[ERROR] Franchise not found: ${franchiseArg}`)
    process.exit(1)
  }
  const episodeDir = resolveEpisodeDir(franchiseDir, episodeArg)
  if (!episodeDir) {
    console.error(`[ERROR] Episode not found: ${episodeArg}`)
    process.exit(1)
  }

  const matrixPath = path.join(episodeDir, '02_Prompt_Matrix.md')
  if (!fs.existsSync(matrixPath)) {
    console.error(`[ERROR] Missing matrix: ${matrixPath}`)
    process.exit(1)
  }

  const franchiseJsonPath = path.join(franchiseDir, 'franchise.json')
  const franchise = fs.existsSync(franchiseJsonPath)
    ? JSON.parse(fs.readFileSync(franchiseJsonPath, 'utf8'))
    : { format: '16:9' }
  const matrixText = fs.readFileSync(matrixPath, 'utf8')
  const targetIds = sceneSpec
    ? parseTargetSceneIds(sceneSpec)
    : selectDiagnosticSceneIds(matrixText)
  if (targetIds.length === 0) {
    console.error('[ERROR] No valid scene IDs parsed.')
    process.exit(1)
  }

  const scenes = []
  const missing = []
  const allRefSet = new Set()
  for (const id of targetIds) {
    const parsed = extractSceneBlock(matrixText, id)
    if (!parsed) {
      missing.push(id)
      continue
    }
    scenes.push(parsed)
    for (const r of [...parsed.charRefs, ...parsed.itemRefs]) allRefSet.add(r)
  }
  if (missing.length > 0) {
    console.error(`[ERROR] Scene(s) not found in 02_Prompt_Matrix.md: ${missing.join(', ')}`)
    process.exit(1)
  }

  const epMatch = path.basename(episodeDir).match(/^(EP\d+)/i)
  const epCode = epMatch ? epMatch[1].toUpperCase() : episodeArg.toUpperCase()
  const seriesMatch = path.basename(franchiseDir).match(/Series_(\d+)/i)
  const seriesLabel = seriesMatch ? `Series ${seriesMatch[1]}` : path.basename(franchiseDir)
  const now = new Date()
  const pad2 = n => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}_${pad2(now.getHours())}${pad2(now.getMinutes())}`
  const sceneSlug = scenes.length <= 4
    ? scenes.map(s => s.sceneId).join('_')
    : `${scenes[0].sceneId}_to_${scenes[scenes.length - 1].sceneId}`
  const modeLabel = customLabel || (isDiagnostic ? 'Diagnostic Test' : `Fix ${stamp}`)
  const fileSlug = (customLabel || (isDiagnostic ? 'Diagnostic_Test' : 'Fix')).replace(/\s+/g, '_')
  const collectionTitle = `${seriesLabel} ${epCode} - ${modeLabel} (${sceneSlug})`

  const outPath = customOut
    ? path.resolve(customOut)
    : path.join(os.homedir(), 'Downloads', `${epCode}_${fileSlug}_${sceneSlug}_${stamp}.md`)
  fs.mkdirSync(path.dirname(outPath), { recursive: true })

  const exportChunkSize = 12
  const waveChunks = []
  for (let i = 0; i < scenes.length; i += exportChunkSize) {
    waveChunks.push(scenes.slice(i, i + exportChunkSize))
  }

  const diegeticRe = /\b(?:hud\s+(?:panel|window|display|banner|toasts?)|status\s+(?:panel|window|tab|readout|screen|board)|inventory\s+(?:grid|tab|panel)|item\s+inspection\s+card|multiplier\s+(?:panel|window|tab|bar|readout)|(?:mana|cooldown)\s+strip|hp\s+bar|mp\s+bar|damage\s+(?:number|popup)|level\s+up\s+(?:banner|notification)|auto-loot|spatial\s+purse\s+readout|scoreboard)\b|\[(?:status|inventory|skills|level up|added to inventory)/i
  const headingTitle = customLabel
    ? `${customLabel} (${scenes.length} Scenes in ${waveChunks.length} Blocks of <=${exportChunkSize})`
    : isDiagnostic
      ? `Diagnostic Test Plates (${scenes.length} Scenes in ${waveChunks.length} Blocks of <=${exportChunkSize})`
      : `Fix & Re-Generate Blocks (${scenes.length} Scenes in ${waveChunks.length} Blocks of <=${exportChunkSize})`
  const sections = [`# ${seriesLabel} ${epCode} — ${headingTitle}\n`]
  waveChunks.forEach((chunk, wIdx) => {
    const diegeticIds = chunk.filter(s => Boolean(s.hudText) || diegeticRe.test(s.promptBody)).map(s => s.sceneId)
    const requiredElements = [...new Set(chunk.flatMap(s => [...(s.charRefs || []), ...(s.itemRefs || [])]).filter(Boolean))]
    const waveHeader = buildFlowDirectiveHeader({
      collectionTitle,
      totalScenes: chunk.length,
      diegeticIds,
      requiredElements
    })
    const xmlBlocks = chunk.map(formatFlowSceneXml).join('\n\n')
    sections.push(`## Block ${wIdx + 1} (${chunk.map(s => s.sceneId).join(', ')})\n\n\`\`\`xml\n${waveHeader}\n\n${xmlBlocks}\n\`\`\``)
  })

  fs.writeFileSync(outPath, sections.join('\n\n') + '\n', 'utf8')
  console.log(`[EXPORTED] ${scenes.length} scene(s) (${waveChunks.length} block(s) of <=${exportChunkSize}) -> ${outPath}`)
  console.log(`  Scenes: ${scenes.map(s => s.sceneId).join(', ')}`)
}

main()
