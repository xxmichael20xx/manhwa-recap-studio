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
  const animationPriority = (readTag('animation_priority') || '').toUpperCase()
  const animationPrompt = readTag('animation_prompt')
  const promptBody = scrubFlowPrompt(readTag('prompt'))
  const stageMeta = (fullBlock.match(/<layout>([\s\S]*?)<\/layout>/i)?.[1] || '')
  const isCombat = /dynamic action plate|\bslice|\bslash|\bstrike|\bparry|\blunge|\bclash|\bcharge|\bimpact/i.test(`${stageMeta} ${actionLayer}`)

  return { sceneId, charRefs, itemRefs, hudText, animationPriority, animationPrompt, promptBody, isCombat }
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

/** Format canonical Flow filename for a given version (v1 -> IMG_001.jpg, v2 -> IMG_001_v2.jpg). */
function formatFlowFilename(sceneId, version = 1) {
  const cleanId = String(sceneId || '').toUpperCase()
  const v = Math.max(1, Number(version || 1))
  return v > 1 ? `${cleanId}_v${v}.jpg` : `${cleanId}.jpg`
}

/** Read episode plate_versions.json ledger safely. */
function loadPlateVersions(episodeDir) {
  try {
    const vp = path.join(episodeDir, 'plate_versions.json')
    if (fs.existsSync(vp)) {
      const parsed = JSON.parse(fs.readFileSync(vp, 'utf8'))
      if (parsed && typeof parsed === 'object') return parsed
    }
  } catch (_) {}
  return {}
}

/** Serialize one <scene> block identically to entityMapper.js format. */
function formatFlowSceneXml(scene) {
  const filename = scene.exportFilename || `${scene.sceneId}.jpg`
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

  const includeI2vIdx = args.indexOf('--include-i2v')
  const includeI2v = includeI2vIdx !== -1
  if (includeI2v) args.splice(includeI2vIdx, 1)

  const i2vOnlyIdx = args.indexOf('--i2v-only')
  const isI2vOnly = i2vOnlyIdx !== -1
  if (isI2vOnly) args.splice(i2vOnlyIdx, 1)

  const maxI2vIdx = args.indexOf('--max-i2v')
  let maxI2v = null
  if (maxI2vIdx !== -1) {
    const parsedMax = parseInt(args[maxI2vIdx + 1], 10)
    if (!Number.isNaN(parsedMax) && parsedMax > 0) maxI2v = parsedMax
    args.splice(maxI2vIdx, 2)
  }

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

  const verFlagIdx = args.indexOf('--version')
  let forcedVersion = null
  if (verFlagIdx !== -1) {
    const parsedVer = parseInt(args[verFlagIdx + 1], 10)
    if (!Number.isNaN(parsedVer) && parsedVer >= 1) forcedVersion = parsedVer
    args.splice(verFlagIdx, 2)
  }

  const srcColFlagIdx = args.indexOf('--source-collection')
  let customSourceCollection = null
  if (srcColFlagIdx !== -1) {
    customSourceCollection = args[srcColFlagIdx + 1]
    args.splice(srcColFlagIdx, 2)
  }

  const chunkFlagIdx = args.indexOf('--chunk-size')
  let customChunkSize = null
  if (chunkFlagIdx !== -1) {
    const parsedChunk = parseInt(args[chunkFlagIdx + 1], 10)
    if (!Number.isNaN(parsedChunk) && parsedChunk >= 1 && parsedChunk <= 12) customChunkSize = parsedChunk
    args.splice(chunkFlagIdx, 2)
  }

  const [franchiseArg, episodeArg, sceneSpec] = args
  if (!franchiseArg || !episodeArg || (!sceneSpec && !isDiagnostic && !isI2vOnly)) {
    console.error('Usage: node studio/scripts/export-fix-batch.js <franchiseId> <episodeId> <IMG_021,IMG_029|IMG_021-029> [--diagnostic] [--i2v-only] [--include-i2v] [--out <path>]')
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
  if (maxI2v === null) {
    const cfgMax = Number(franchise.max_i2v_per_episode)
    maxI2v = (!Number.isNaN(cfgMax) && cfgMax > 0) ? cfgMax : 24
  }
  const matrixText = fs.readFileSync(matrixPath, 'utf8')
  let targetIds = []
  if (sceneSpec) {
    targetIds = parseTargetSceneIds(sceneSpec)
  } else if (isI2vOnly) {
    const allMatches = [...matrixText.matchAll(/<scene\s+id="(IMG_\d+)"([\s\S]*?)<\/scene>/gi)]
    const allPriority = allMatches
      .map(m => m[1].toUpperCase())
      .filter(id => {
        const parsed = extractSceneBlock(matrixText, id)
        return parsed && parsed.animationPriority === 'PRIORITY_VIDEO' && Boolean(parsed.animationPrompt)
      })
    if (allPriority.length > maxI2v) {
      // Stratify evenly across the episode to honor the <= maxI2v Flow credit cap
      const step = allPriority.length / maxI2v
      const picked = []
      for (let k = 0; k < maxI2v; k++) {
        picked.push(allPriority[Math.min(allPriority.length - 1, Math.floor(k * step))])
      }
      targetIds = [...new Set(picked)]
      console.log(`[I2V CAP] Capped PRIORITY_VIDEO export to ${targetIds.length}/${allPriority.length} scenes (--max-i2v ${maxI2v}, <=${targetIds.length * 12} Flow credits)`)
    } else {
      targetIds = allPriority
    }
  } else {
    targetIds = selectDiagnosticSceneIds(matrixText)
  }
  if (targetIds.length === 0) {
    console.error('[ERROR] No valid scene IDs parsed.')
    process.exit(1)
  }

  const plateVersions = loadPlateVersions(episodeDir)
  const imagesDir = path.join(episodeDir, 'images')

  const scenes = []
  const missing = []
  const allRefSet = new Set()
  for (const id of targetIds) {
    const parsed = extractSceneBlock(matrixText, id)
    if (!parsed) {
      missing.push(id)
      continue
    }
    const existingOnDisk = ['jpg', 'jpeg', 'png', 'webp'].some(ext => fs.existsSync(path.join(imagesDir, `${id}.${ext}`)))
    const recordedVer = Number(plateVersions[id] || (existingOnDisk ? 1 : 0))
    const currentVer = Math.max(1, recordedVer)
    const nextFixVer = forcedVersion || Math.max(2, recordedVer + 1)
    parsed.currentVersion = currentVer
    parsed.currentFlowFilename = formatFlowFilename(id, currentVer)
    parsed.exportVersion = (isDiagnostic || isI2vOnly) ? currentVer : nextFixVer
    parsed.exportFilename = formatFlowFilename(id, parsed.exportVersion)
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
  const modeLabel = customLabel || (isI2vOnly ? 'Stage 2 I2V Animation' : (isDiagnostic ? 'Diagnostic Test' : `Fix ${stamp}`))
  const fileSlug = (customLabel || (isI2vOnly ? 'Stage2_I2V_Priority' : (isDiagnostic ? 'Diagnostic_Test' : 'Fix'))).replace(/\s+/g, '_')
  const collectionTitle = `${seriesLabel} ${epCode} - ${modeLabel} (${sceneSlug})`

  const outPath = customOut
    ? path.resolve(customOut)
    : path.join(os.homedir(), 'Downloads', `${epCode}_${fileSlug}_${sceneSlug}_${stamp}.md`)
  fs.mkdirSync(path.dirname(outPath), { recursive: true })

  const exportChunkSize = customChunkSize || 12
  const waveChunks = []
  for (let i = 0; i < scenes.length; i += exportChunkSize) {
    waveChunks.push(scenes.slice(i, i + exportChunkSize))
  }

  const diegeticRe = /\b(?:hud\s+(?:panel|window|display|banner|toasts?)|status\s+(?:panel|window|tab|readout|screen|board)|inventory\s+(?:grid|tab|panel)|item\s+inspection\s+card|multiplier\s+(?:panel|window|tab|bar|readout)|(?:mana|cooldown)\s+strip|hp\s+bar|mp\s+bar|damage\s+(?:number|popup)|level\s+up\s+(?:banner|notification)|auto-loot|spatial\s+purse\s+readout|scoreboard)\b|\[(?:status|inventory|skills|level up|added to inventory)/i
  const headingTitle = customLabel
    ? `${customLabel} (${scenes.length} Scenes in ${waveChunks.length} Blocks of <=${exportChunkSize})`
    : isI2vOnly
      ? `Stage 2 Priority I2V Animation Deck (${scenes.length} Clips — Post-Vision-Audit)`
      : isDiagnostic
        ? `Diagnostic Test Plates (${scenes.length} Scenes in ${waveChunks.length} Blocks of <=${exportChunkSize} — Static Images Only)`
        : `Fix & Re-Generate Blocks (${scenes.length} Scenes in ${waveChunks.length} Blocks of <=${exportChunkSize})`
  const sections = [`# ${seriesLabel} ${epCode} — ${headingTitle}\n`]
  if (!isI2vOnly) {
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
  }

  const animatedScenes = scenes.filter(s => Boolean(s.animationPrompt))
  const shouldEmitI2v = animatedScenes.length > 0 && (isI2vOnly || includeI2v)
  if (shouldEmitI2v) {
    const priorityCount = animatedScenes.filter(s => s.animationPriority === 'PRIORITY_VIDEO').length
    const ambientCount = animatedScenes.length - priorityCount
    const formatRatio = franchise.format === '9:16' ? '9:16 (1080x1920)' : '16:9 (1920x1080)'
    const formatAnimateXml = s => {
      const prio = s.animationPriority || 'AMBIENT'
      const srcFile = s.currentFlowFilename || `${s.sceneId}.jpg`
      const outVer = forcedVersion && forcedVersion > 1 ? `_v${forcedVersion}` : ''
      return `<animate id="${s.sceneId}" source="${srcFile}" output="${s.sceneId}${outVer}.mp4" priority="${prio}">\n${s.animationPrompt}\n</animate>`
    }
    sections.push(
      `---\n\n## Stage 2: Image-to-Video (I2V) Animation Prompts (${animatedScenes.length} Scenes — ${priorityCount} PRIORITY_VIDEO, ${ambientCount} AMBIENT)\n\n` +
      `> **Hybrid I2V Workflow (Post-Vision-Audit Only):** Upload each verified \`IMG_XXX.jpg\` (or latest \`IMG_XXX_v2.jpg\` / \`_v3.jpg\`) as the **Start Frame** in Google Flow (Veo / Image-to-Video, \`${formatRatio}\`, zero text morphing). Save rendered clips as \`IMG_XXX.mp4\` inside the episode \`clips/\` or \`images/\` folder — Studio \`videoService.js\` automatically prefers \`IMG_XXX.mp4\` over \`IMG_XXX.jpg\`.\n` +
      `> **Priority Guide:** Animate \`PRIORITY_VIDEO\` plates first. \`AMBIENT\` plates are optional subtle camera/atmosphere passes (Ken Burns fallback works cleanly on static \`.jpg\`).`
    )
    const i2vCollectionTitle = customLabel ? `${epCode} ${customLabel}` : `${epCode} Priority I2V`
    const priorityScenes = animatedScenes.filter(s => s.animationPriority === 'PRIORITY_VIDEO')
    const ambientScenes = animatedScenes.filter(s => s.animationPriority !== 'PRIORITY_VIDEO')
    const sourceCollectionTotal = priorityScenes.length > 0 ? priorityScenes.length : animatedScenes.length
    const sourceCollectionTitle = customSourceCollection || `${epCode} I2V Source Frames (${sourceCollectionTotal})`
    const outPattern = forcedVersion && forcedVersion > 1 ? `IMG_XXX_v${forcedVersion}.mp4` : 'IMG_XXX.mp4'
    const buildI2vHeader = list => `TARGET COLLECTION: "${i2vCollectionTitle}" (create upfront if missing, place every generated video clip directly into this collection)\nSOURCE COLLECTION: Use Start Frames strictly from "${sourceCollectionTitle}" (never grab older duplicates outside this collection)\nMODE: Stage 2 Image-to-Video (Veo / I2V) - ${formatRatio}\nDURATION: 8s continuous play-once motion (Veo default, zero looping)\nWAVE EXECUTION: ${list.length} clips (process in waves of ${FLOW_WAVE_SIZE} -> use source="IMG_XXX[_vN].jpg" as Start Frame -> rename each output video to output="${outPattern}" -> place into TARGET COLLECTION)\nSOURCE START FRAMES: [${list.map(s => s.currentFlowFilename || `${s.sceneId}.jpg`).join(', ')}]\nCONSISTENCY LOCK: 2D Korean manhwa living-illustration motion; strictly lock Start Frame character poses/faces/weapons and all existing UI text frozen in place; subtle camera push-in/drift only (zero orbits or pullbacks); firearms emit only a tiny brief cyan muzzle spark and thin pale-blue smoke wisp (zero flamethrower, zero sustained laser/lightning beam); zero added PVP top health bars, portraits, or VICTORY/CRITICAL HIT banners; zero model or shape morphing`
    const stagingTargets = priorityScenes.length > 0 ? priorityScenes : animatedScenes
    const stagingFileList = stagingTargets.map(s => s.currentFlowFilename || `${s.sceneId}.jpg`).join(', ')
    if (!customSourceCollection) {
      sections.push(
        `### Step 1: Stage I2V Source Frames (0 Credits — Run Once First)\n\n\`\`\`text\n` +
        `[COMMAND: ORGANIZE INTO COLLECTION ONLY - ZERO GENERATION, ZERO DELETION]\n` +
        `1. Create a new collection named "${sourceCollectionTitle}" (if it does not already exist).\n` +
        `2. Add ONLY ONE copy (strictly ${stagingTargets.length} images total) of each exact filename below into "${sourceCollectionTitle}":\n` +
        `   ${stagingFileList}\n` +
        `3. DUPLICATE TIE-BREAKER (CRITICAL):\n` +
        `   - Versioned filenames (e.g. IMG_165_v2.jpg, IMG_165_v3.jpg) are unique and MUST match their exact _vN suffix.\n` +
        `   - If any unversioned IMG_XXX.jpg filename still has duplicates in this project, ALWAYS pick the copy from the "Vision Fix" collection (or the most recently generated/uploaded copy).\n` +
        `   - Never add two copies for the same scene into "${sourceCollectionTitle}".\n` +
        `4. DO NOT delete any images and DO NOT generate any videos yet. Report the final count (${stagingTargets.length}/${stagingTargets.length}) and flag any missing or ambiguous filenames.\n` +
        `\`\`\``
      )
    } else {
      sections.push(`> **Source Frames Already Staged (0 Credits Saved):** Reuses existing Google Flow collection \`"${sourceCollectionTitle}"\` — skip Step 1 and paste Block 1 directly.`)
    }
    if (priorityScenes.length > 0) {
      const priorityBlocks = []
      for (let i = 0; i < priorityScenes.length; i += exportChunkSize) {
        priorityBlocks.push(priorityScenes.slice(i, i + exportChunkSize))
      }
      priorityBlocks.forEach((chunk, bIdx) => {
        sections.push(`### Step 2.${bIdx + 1}: Priority Action Video Clips — Block ${bIdx + 1}/${priorityBlocks.length} (${chunk.length} Clips: ${chunk[0].sceneId}–${chunk[chunk.length - 1].sceneId})\n\n\`\`\`xml\n${buildI2vHeader(chunk)}\n\n${chunk.map(formatAnimateXml).join('\n\n')}\n\`\`\``)
      })
    }
    if (ambientScenes.length > 0) {
      const ambientBlocks = []
      for (let i = 0; i < ambientScenes.length; i += exportChunkSize) {
        ambientBlocks.push(ambientScenes.slice(i, i + exportChunkSize))
      }
      ambientBlocks.forEach((chunk, bIdx) => {
        sections.push(`### Optional Ambient Clips — Block ${bIdx + 1}/${ambientBlocks.length} (${chunk.length} Clips: ${chunk[0].sceneId}–${chunk[chunk.length - 1].sceneId})\n\n\`\`\`xml\n${buildI2vHeader(chunk)}\n\n${chunk.map(formatAnimateXml).join('\n\n')}\n\`\`\``)
      })
    }
  } else if (animatedScenes.length > 0 && isDiagnostic) {
    const priorityCount = animatedScenes.filter(s => s.animationPriority === 'PRIORITY_VIDEO').length
    sections.push(
      `---\n\n> **Credit-Saver Gate (Stage 2 I2V Held Off):** \`${priorityCount}\` \`PRIORITY_VIDEO\` animation prompts in this diagnostic slice (and all \`168\` episode I2V prompts in \`02_Prompt_Matrix.md\`) are **intentionally held back** to save Google Flow video credits. Generate static \`.jpg\` plates first -> apply all episode plates in Studio -> pass \`/vision-audit\` -> then export the final Priority I2V deck via:\n` +
      `> \`node studio/scripts/export-fix-batch.js ${path.basename(franchiseDir)} ${path.basename(episodeDir)} --i2v-only\``
    )
  }

  fs.writeFileSync(outPath, sections.join('\n\n') + '\n', 'utf8')
  console.log(`[EXPORTED] ${scenes.length} scene(s) (${waveChunks.length} block(s) of <=${exportChunkSize}) -> ${outPath}`)
  console.log(`  Scenes: ${scenes.map(s => s.sceneId).join(', ')}`)
}

main()
