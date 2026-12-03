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

/** Build the Google Flow Wave-of-6 system directive header matching PromptMatrixView.vue. */
function buildFlowDirectiveHeader({ collectionTitle, totalScenes, combatCount, format, refTokens, diegeticIds = [] }) {
  const calmCount = totalScenes - combatCount
  const styleLabel = format === '16:9'
    ? '16:9 Full-Bleed High-Fantasy Action Manhwa'
    : '9:16 Vertical Manhwa Webtoon'
  const aspectRule = format === '16:9'
    ? 'Sharp black ink linework, vibrant high-contrast 2D cel shading, horizontal 16:9 (1920x1080) single-panel full-bleed illustration.'
    : 'Sharp black ink linework, vibrant high-contrast 2D cel shading, vertical 9:16 illustration.'
  const refLine = refTokens.length > 0
    ? refTokens.map(r => `@{${r}}`).join(', ')
    : 'declared scene entity references'
  const textControlRule = diegeticIds.length > 0
    ? `Strictly ZERO speech bubbles, dialogue balloons, thought bubbles, comic SFX, Hangul (한글), or comic caption boxes. Diegetic RPG UI & environmental text (legible English stat panels, HP/MP bars, floating damage numbers, inventory grids, item cards, and loot/silver notifications) MUST be rendered clearly in [${diegeticIds.join(', ')}]; all other scenes MUST be 100% pure textless artwork.`
    : `Zero environmental text objects exist in this wave — enforce 100% PURE TEXTLESS ILLUSTRATION across all ${totalScenes} scenes in "${collectionTitle}" (zero speech bubbles, zero dialogue, zero SFX, zero Hangul, zero caption boxes, zero letters/numbers).`

  return `[COMMAND: GENERATE BY ${FLOW_WAVE_SIZE} -> RENAME -> ORGANIZE INTO COLLECTION]
MANDATE: Process ALL ${totalScenes} scenes in this prompt (max ${FLOW_WAVE_SIZE} scenes = <=18 ops): (1) Generate 1 standalone image per <scene> -> (2) Rename each generated image to its exact filename="..." attribute -> (3) Assign those renamed images into target collection "${collectionTitle}".

[SYSTEM DIRECTIVE: TARGET COLLECTION "${collectionTitle}" | WAVE SIZE: ${totalScenes} SCENES | GENERATE BY ${FLOW_WAVE_SIZE} -> RENAME -> COLLECTION]

STRICT OPERATIONAL DIRECTIVES FOR "${collectionTitle}" (EXECUTE IN THIS ORDER):
1. STEP 1 - GENERATE (${totalScenes} SCENES): Generate 1 standalone ${format === '16:9' ? '16:9' : '9:16'} image per <scene> node below.
2. STEP 2 - RENAME GENERATED FILES: Immediately rename every generated asset to match the exact filename="..." attribute of its <scene> node (e.g. IMG_021.jpg) without waiting for a "sync" command.
3. STEP 3 - ORGANIZE INTO TARGET COLLECTION: Create (if not present) and assign 100% of those renamed images into collection "${collectionTitle}".
4. SMART TEXT CONTROL (SCENE-LOCKED):
   - ${textControlRule}
   - Never render structural prompt words ("Top block", "Middle", "Bottom", "Environment") as visible caption boxes.
5. ANATOMY & ANTI-MORPHING ISOLATION:
   - Flawless human anatomy for character scenes: cleanly rendered hands with distinct individual fingers, clean wrist linework, natural shoulder posture.
   - Maintain crisp character face, hair color, bare/gloved hand accuracy, and right-hand weapon grip fidelity matching attached reference plates.
6. CONTEXT-AWARE CROWD & EXTRAS STAGING:
   - Strict focus on declared character_refs only; zero unrequested background crowds or random NPCs.
7. LITERAL ACTION FIDELITY (${calmCount} Calm/Dialogue vs ${combatCount} Combat/Duel Scenes):
   - Depict ONLY the exact posture, grip, and action written in each <scene>.
8. ART STYLE INVARIANT (${styleLabel}):
   - ${aspectRule}
   - Strictly NO 3D CGI, NO photorealism, NO Unreal/Blender shading, NO split panels, NO comic borders.
9. CHARACTER ENTITY REFERENCE MAPPING:
   - Always map @{Character Name} and @{Item Name} tags to their exact attached project reference plates: ${refLine}.`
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

/** Auto-select 12 diagnostic plates (10 hardest combat/prop/creature/damage + 2 HUD scenes = 2 Waves of 6). */
function selectDiagnosticSceneIds(matrixText, limit = 12) {
  const allMatches = [...matrixText.matchAll(/<scene\s+id="(IMG_\d+)"([\s\S]*?)<\/scene>/gi)]
  const scored = []
  for (const m of allMatches) {
    const id = m[1].toUpperCase()
    const parsed = extractSceneBlock(matrixText, id)
    if (!parsed) continue
    const block = m[0]
    const isHud = Boolean(parsed.hudText) || /System HUD Panel/i.test(block)
    let score = 0
    if (parsed.isCombat) score += 4
    if (parsed.itemRefs.length > 0) score += 3
    if (parsed.charRefs.length >= 2) score += 2
    if (/\b(?:torn|scar|crack|shatter|damaged|crater|rubble|creature|beast|wolf|boss|monster|fang|claw)\b/i.test(block)) score += 2
    scored.push({ id, isHud, score, num: parseInt(id.replace(/\D/g, ''), 10) })
  }
  const hudPick = scored.filter(s => s.isHud).slice(0, 2)
  const used = new Set(hudPick.map(s => s.id))
  const hardPick = scored
    .filter(s => !used.has(s.id))
    .sort((a, b) => b.score - a.score || a.num - b.num)
    .slice(0, Math.max(0, limit - hudPick.length))
  return [...hardPick, ...hudPick].sort((a, b) => a.num - b.num).map(s => s.id)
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
    : selectDiagnosticSceneIds(matrixText, 12)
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

  const waveChunks = []
  for (let i = 0; i < scenes.length; i += FLOW_WAVE_SIZE) {
    waveChunks.push(scenes.slice(i, i + FLOW_WAVE_SIZE))
  }

  const diegeticRe = /\b(?:hud\s+(?:panel|window|display|banner|toasts?)|status\s+(?:panel|window|tab|readout|screen|board)|inventory\s+(?:grid|tab|panel)|item\s+inspection\s+card|multiplier\s+(?:panel|window|tab|bar|readout)|(?:mana|cooldown)\s+strip|hp\s+bar|mp\s+bar|damage\s+(?:number|popup)|level\s+up\s+(?:banner|notification)|auto-loot|spatial\s+purse\s+readout|scoreboard)\b|\[(?:status|inventory|skills|level up|added to inventory)/i
  const headingTitle = customLabel
    ? `${customLabel} (${scenes.length} Scenes in ${waveChunks.length} Waves of <=${FLOW_WAVE_SIZE})`
    : isDiagnostic
      ? `Diagnostic Test Plates (${scenes.length} Scenes in ${waveChunks.length} Waves of <=${FLOW_WAVE_SIZE})`
      : `Fix & Re-Generate Waves (${scenes.length} Scenes in ${waveChunks.length} Waves of <=${FLOW_WAVE_SIZE})`
  const sections = [`# ${seriesLabel} ${epCode} — ${headingTitle}\n`]
  waveChunks.forEach((chunk, wIdx) => {
    const waveRefs = [...new Set(chunk.flatMap(s => [...s.charRefs, ...s.itemRefs]))]
    const diegeticIds = chunk.filter(s => Boolean(s.hudText) || diegeticRe.test(s.promptBody)).map(s => s.sceneId)
    const waveHeader = buildFlowDirectiveHeader({
      collectionTitle,
      totalScenes: chunk.length,
      combatCount: chunk.filter(s => s.isCombat).length,
      format: franchise.format || '16:9',
      refTokens: waveRefs,
      diegeticIds
    })
    const xmlBlocks = chunk.map(formatFlowSceneXml).join('\n\n')
    sections.push(`## Wave ${wIdx + 1} (${chunk.map(s => s.sceneId).join(', ')})\n\n\`\`\`xml\n${waveHeader}\n\n${xmlBlocks}\n\`\`\``)
  })

  if (scenes.length <= 24) {
    const fileList = scenes.map(s => `${s.sceneId}.jpg`).join(', ')
    sections.push(`## Optional 1-Turn Collection Move (${scenes.length} Files = ${scenes.length} Ops)\n\n\`\`\`text\n[COMMAND: MOVE TO COLLECTION ONLY (${scenes.length} FILES = ${scenes.length} OPS)]\nCreate collection "${collectionTitle}" (if not already created) and move these ${scenes.length} renamed images into "${collectionTitle}":\n${fileList}\n\`\`\``)
  }

  fs.writeFileSync(outPath, sections.join('\n\n') + '\n', 'utf8')
  console.log(`[EXPORTED] ${scenes.length} scene(s) (${waveChunks.length} wave(s) of <=${FLOW_WAVE_SIZE}) -> ${outPath}`)
  console.log(`  Scenes: ${scenes.map(s => s.sceneId).join(', ')}`)
}

main()
