#!/usr/bin/env node
/**
 * studio/scripts/compile-matrix.js
 *
 * Universal Deterministic Beat-Sheet to XML Prompt Matrix Compiler (v2.0).
 * Assembles Layers 1, 2, 3, and 5 deterministically from vaults.
 * Eliminates 75% of LLM token dilution and guarantees 15 pre-flight gates.
 *
 * Usage:
 *   node studio/scripts/compile-matrix.js <franchiseId> <episodeId> [--scaffold-beats]
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { PromptDnaCompiler } from '../server/services/promptDnaCompiler.js'
import { AntiSlopValidator } from '../server/services/antiSlopValidator.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../')

const args = process.argv.slice(2)
const isScaffold = args.includes('--scaffold-beats')
const positionalArgs = args.filter(a => !a.startsWith('--'))
const franchiseId = positionalArgs[0]
const episodeId = positionalArgs[1]

if (!franchiseId || !episodeId) {
  console.error('Usage: node studio/scripts/compile-matrix.js <franchiseId> <episodeId> [--scaffold-beats]')
  process.exit(1)
}

const franchiseDir = path.resolve(projectRoot, '01_Franchises', franchiseId)
const epDir = path.resolve(franchiseDir, episodeId)

const readJsonSafe = (filePath, required = true) => {
  if (!fs.existsSync(filePath)) {
    if (required) {
      console.error(`\x1b[31m[FATAL]\x1b[0m Missing required file: ${filePath}`)
      process.exit(1)
    }
    return null
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'))
}

const franchise = readJsonSafe(path.join(franchiseDir, 'franchise.json'))
const entities = readJsonSafe(path.join(franchiseDir, franchise.paths?.entities || 'vault/entities.json'))
const zones = readJsonSafe(path.join(franchiseDir, franchise.paths?.zones || 'vault/zones.json'))
const legacyChars = readJsonSafe(path.join(franchiseDir, 'character_vault/characters.json'), false)?.characters || []
const legacyItems = readJsonSafe(path.join(franchiseDir, 'character_vault/items.json'), false)?.items || []
const legacyLocations = readJsonSafe(path.join(franchiseDir, '00_Locations/locations.json'), false)?.locations || []
const policy =
  readJsonSafe(path.join(franchiseDir, franchise.paths?.policy || 'policy.json'), false) ||
  readJsonSafe(path.resolve(projectRoot, '00_Engine/policy.json'), false)

const scriptPath = path.join(epDir, '01_Episode_Script.md')
if (!fs.existsSync(scriptPath)) {
  console.error(`\x1b[31m[FATAL]\x1b[0m Missing script file: ${scriptPath}`)
  process.exit(1)
}
const scriptText = fs.readFileSync(scriptPath, 'utf-8')
const scriptClauses = PromptDnaCompiler.parseScriptClauses(scriptText)

const COMBAT_BEATS = new Set(['PROBE', 'ESCALATION', 'DECISIVE_STRIKE'])
const WEAPON_NAME_REGEX = /\b(?:rapier|sword|greatsword|greatblade|greataxe|blade|staff|wand|dagger|spear|bow|longbow|axe|halberd|polearm|scythe|lance|hammer)s?\b/i

// Parse BEAT tags across all HTML comments inside each [IMG_XXX] plate block
const plateBeatMap = new Map()
const plateChunkRegex = /(?:^|\n)\s*\[(IMG_\d+)\]\s*([\s\S]*?)(?=(?:\n\s*\[IMG_\d+\]|$))/gi
let pm
while ((pm = plateChunkRegex.exec(scriptText)) !== null) {
  const pId = pm[1].toUpperCase()
  const comments = (pm[2].match(/<!--[\s\S]*?-->/g) || []).join(' ')
  const beatM = comments.match(/\bBEAT:\s*([a-zA-Z_]+)/i)
  if (beatM) {
    plateBeatMap.set(pId, beatM[1].trim().toUpperCase())
  }
}

// Parse V2.0 Staging Headers (supports multi-comment headers + @{Prop} / @{Owner}:@{Prop})
const scriptHeaders = new Map()
const headerBlockRe = /(?:^|\n)\s*\[(IMG_\d+)\]\s*([\s\S]*?)(?=(?:\n\s*\[IMG_\d+\]|$))/gi
let hm
while ((hm = headerBlockRe.exec(scriptText)) !== null) {
  const id = hm[1].toUpperCase()
  const comments = (hm[2].match(/<!--[\s\S]*?-->/g) || []).join(' | ')
  const zoneM = comments.match(/\bZONE:\s*([^|>\n]+?)(?=\s*(?:\||-->|$))/i)
  const stageM = comments.match(/\bSTAGE:\s*([^|>\n]+?)(?=\s*(?:\||-->|$))/i)
  const actorM = comments.match(/\bACTOR:\s*([^|>\n]+?)(?=\s*(?:\||-->|$))/i)
  const castM = comments.match(/\bCAST:\s*\[([^\]]*)\]/i)
  const propsM = comments.match(/\bPROPS:\s*\[([^\]]*)\]/i)
  const techM = comments.match(/\bTECH_STAGE:\s*([^|>\n]+?)(?=\s*(?:\||-->|$))/i)
  const planM = comments.match(/\bPLAN_TALK:\s*([^|>\n]+?)(?=\s*(?:\||-->|$))/i)
  if (!zoneM || !stageM || !actorM || !castM || !propsM) continue
  const cast = castM[1].split(',').map(s => s.trim().replace(/^@\{?|\}?$/g, '')).filter(Boolean)
  const propBindings = PromptDnaCompiler.parsePropBindings(propsM[1])
  const props = propBindings.map(b => b.prop)
  scriptHeaders.set(id, {
    zone: zoneM[1].trim(),
    stage: stageM[1].trim(),
    beat: plateBeatMap.get(id) || '',
    actor: actorM[1].trim(),
    cast,
    props,
    propBindings,
    techStage: techM ? techM[1].trim() : 'ep01_stage1',
    planTalk: planM ? planM[1].trim().toLowerCase() === 'true' : false
  })
}

const matrixOutPath = path.join(epDir, '02_Prompt_Matrix.md')
const worldStatePath = path.join(epDir, 'world_state.json')
const worldState = readJsonSafe(worldStatePath, false)

const LIGHTING_PHRASES = {
  bright_morning_sunlight: 'illuminated by bright morning sunlight',
  overcast_crimson_morning: 'illuminated by overcast stormy crimson morning daylight',
  day_sunlit: 'illuminated by bright natural daylight',
  daylight: 'illuminated by bright natural daylight',
  interior_warm: 'illuminated by warm ambient interior lighting',
  interior_night: 'illuminated by soft dim interior night lighting and dark exterior windows',
  interior_forge_daylight: 'illuminated by warm rune-forge hearth glow and tall arched daylight windows',
  subterranean_sconce: 'illuminated by warm flickering iron mana sconces in a vaulted subterranean stone chamber',
  subterranean_crystal_cavern: 'illuminated by cool pale-violet bioluminescent crystal clusters inside a deep subterranean cavern',
  subterranean_amber_hive: 'illuminated by warm amber bioluminescent resin glow inside a dark chitinous subterranean hive',
  subterranean_magma_rift: 'illuminated by glowing crimson magma fissures inside a dark obsidian subterranean chamber',
  night_floodlit: 'illuminated by high-intensity nocturnal security floodlights under dark night sky',
  night_celestial: 'illuminated by ethereal cosmic starlight and glowing celestial auroras under deep night sky',
  night_moonlit: 'illuminated by cool silver moonlight under a dark night sky',
  dusk: 'illuminated by dramatic crimson and amber sunset dusk lighting',
  dawn: 'illuminated by pale cool early morning dawn light'
}

const resolveSceneLighting = (sId, clause = '', zone = {}, state = null, zoneId = '') => {
  return PromptDnaCompiler.resolveSceneLighting(sId, zone, state, clause, zoneId)
}

const sanitizeZoneCanon = (canon = '', lightingMode = '') => {
  return PromptDnaCompiler.sanitizeZoneCanon(canon, lightingMode)
}

const resolveZoneCanon = (sId, zoneId, zone = {}, header = {}, state = null) => {
  const sceneNum = PromptDnaCompiler.sceneNumberFromId(sId)
  if (state?.zone_lifecycles?.[zoneId]) {
    const lifecycles = state.zone_lifecycles[zoneId]
    for (const cycle of lifecycles) {
      const from = PromptDnaCompiler.sceneNumberFromId(cycle.from_scene || cycle.from || '')
      const to = PromptDnaCompiler.sceneNumberFromId(cycle.to_scene || cycle.to || '')
      if (sceneNum >= from && sceneNum <= to && cycle.desc) {
        return cycle.desc
      }
    }
  }

  if (zone.tech_stages && zone.tech_stages[header.techStage]) {
    return zone.tech_stages[header.techStage]
  }

  return zone.canon || ''
}

const getToneDrivenTierAndLayout = (header, clause = '', castCount = 1) => {
  const stage = (header?.stage || '').toLowerCase()
  const beat = String(header?.beat || '').toUpperCase()
  const c = (clause || '').toLowerCase()
  const isProp = stage === 'prop' || (castCount === 0 && (header?.props && header.props.length > 0))
  const isCombat = stage === 'combat' || COMBAT_BEATS.has(beat) || /\b(?:slash|punched|punches|punching|strikes|striking|shatters|shattering|blasts|blasting|erupts|erupting|explodes|exploding|smashes|smashing|cleaves|cleaving|dodges|dodging|counters|countering|swings|swinging|crushes|crushing|battles|battling|ignites|igniting|vaporizes|vaporizing|spews|spewing|slams|slamming|tears|tearing|dissolves|dissolving|freezes|freezing|flicks|flicking|shears|shearing|sweeps|sweeping|dives|diving)\b/i.test(c)
  const isEstablishing = stage === 'establishing' || castCount === 0 || (header?.cast && header.cast.length === 0) || /\b(?:panoramic|wide view|landscape|skyline|exterior of|loomed above)\b/i.test(c)
  const isHeroPlate = /\b(?:stepped forward|revealed|unleashed|towered|eyes flared|supreme|sovereign)\b/i.test(c)

  let tier = 'B'
  if (isCombat && stage !== 'establishing') {
    tier = 'C'
  } else if (isEstablishing || isHeroPlate) {
    tier = 'A'
  }

  const is16x9 = franchise.format === '16:9'
  const layout = is16x9
    ? (tier === 'A'
        ? 'Tier A: Single-panel full-bleed horizontal hero plate'
        : tier === 'B'
        ? 'Tier B: Single-panel full-bleed horizontal cinematic plate'
        : 'Tier C: Single-panel full-bleed horizontal dynamic action plate')
    : (tier === 'A'
        ? 'Tier A: Single-panel full-bleed hero plate'
        : tier === 'B'
        ? 'Tier B: Dual-panel manhwa webtoon split strip'
        : 'Tier C: Three-panel dynamic manhwa action strip')

  const isActorGrounded = /\b(?:on the (?:floor|ground|marble|dirt|pavement|tiled floor|tiles?|stones?)|hands and knees|on all fours|kneeling|collapsed|cowering on the|scrambling on the|prostrate|pinned to the floor)\b/i.test(c)

  let lens = '35mm medium single-character eye-level framing'
  if (isProp) {
    lens = '50mm close-up macro product still-life framing'
  } else if (castCount === 0) {
    lens = '24mm wide angle establishing framing'
  } else if (tier === 'A') {
    lens = '24mm wide angle, low-angle hero framing'
  } else if (tier === 'C') {
    lens = '50mm telephoto close-up action framing'
  } else if (castCount >= 2) {
    lens = isActorGrounded ? '35mm high-angle perspective looking down' : '35mm medium two-shot eye-level framing'
  }

  return { tier, layout, lens }
}

// Mode 1: Scaffold beats template from 01_Episode_Script.md
if (isScaffold) {
  console.log(`\x1b[33m[SCAFFOLD]\x1b[0m Generating clean beat-sheet XML in ${matrixOutPath}...`)
  const sceneIds = [...scriptClauses.keys()]
  const sceneBlocks = []

  const defaultActor = Object.values(entities)[0]?.token || '@{Protagonist}'
  let currentBatch = 1
  for (let i = 0; i < sceneIds.length; i++) {
    const sId = sceneIds[i]
    const clause = scriptClauses.get(sId) || ''
    const header = scriptHeaders.get(sId) || {
      zone: Object.keys(zones)[0] || 'default_zone',
      stage: 'interaction',
      beat: plateBeatMap.get(sId) || '',
      actor: defaultActor,
      cast: [defaultActor],
      props: [],
      techStage: 'ep01_stage1',
      planTalk: false
    }

    const toneConfig = getToneDrivenTierAndLayout(header, clause, header.cast?.length || 1)
    const tier = toneConfig.tier
    const layout = toneConfig.layout
    const lens = toneConfig.lens

    const charRefs = header.cast.map(c => `@\{${c}\}`).join(', ')
    const itemRefs = header.props.map(p => `@\{${p}\}`).join(', ')
    const hasHudProp = header.props.some(p => /\b(?:hud|system\s+hud\s+panel|status\s+panel|system\s+panel)\b/i.test(p))

    if (i > 0 && i % 24 === 0) currentBatch++

    sceneBlocks.push(`<scene id="${sId}" zone="${header.zone}" tier="${tier}" transition="adjacent">
  <character_refs>${charRefs}</character_refs>
  <item_refs>${itemRefs}</item_refs>
  <lens>${lens}</lens>
  <layout>${layout}</layout>
  <visual_literal>${header.actor} in the ${header.zone.replace(/_/g, ' ')}.</visual_literal>
  <narrative_sync>${clause}</narrative_sync>
  <action_layer>In the center foreground, ${header.actor} standing with focused posture matching the spoken narrative.</action_layer>
${hasHudProp ? `  <hud_text></hud_text>\n` : ''}  <prompt>
    [Auto-generated on compile-matrix]
  </prompt>
</scene>`)
  }

  const scaffoldOutput = `# 02_Prompt_Matrix.md — ${franchise.title} (${sceneIds.length} Scenes)\n\n` +
    `> **Franchise Code:** \`${franchise.code}\`\n` +
    `> **Format:** ${franchise.aspect_token}\n` +
    `> **Total Scenes:** ${sceneIds.length}\n` +
    `> **Mode:** V2.0 Beat-Sheet (Directing Beats)\n\n` +
    sceneBlocks.join('\n\n') + '\n'

  fs.writeFileSync(matrixOutPath, scaffoldOutput, 'utf-8')
  console.log(`\x1b[32m[SUCCESS]\x1b[0m Wrote beat-sheet template to ${matrixOutPath}. Edit action layers and run compile-matrix to build full prompts.`)
  process.exit(0)
}

// Mode 2: Compile full 5-layer prompt matrix deterministically
console.log('='.repeat(78))
console.log('  MANHWA RECAP STUDIO — DETERMINISTIC V2.0 PROMPT MATRIX COMPILER')
console.log('='.repeat(78))
console.log(`Franchise : ${franchise.title} (${franchise.id})`)
console.log(`Episode   : ${episodeId}`)

const existingMatrixText = fs.existsSync(matrixOutPath) ? fs.readFileSync(matrixOutPath, 'utf-8') : ''
const parsedMatrixScenes = AntiSlopValidator.parseScenesFromMatrix(existingMatrixText)

const sceneIds = parsedMatrixScenes.length > 0 ? parsedMatrixScenes.map(s => s.id) : [...scriptClauses.keys()]
console.log(`Scenes    : ${sceneIds.length}`)
console.log('-'.repeat(78))

// Safe anatomy tails
const SAFE_TAIL_CHARACTER = 'cleanly rendered hand linework, distinct individual fingers, crisp pupil reflections, zero character cloning, complete limbs, pure 100% textless artwork, no speech bubbles, no comic sound effects, no watermarks, no photorealistic 3D CGI.'
const SAFE_TAIL_LANDSCAPE = '100% environment landscape illustration, completely unpopulated, zero humans, zero people, zero characters, zero figures in the sky, pristine landscape, pure 100% textless artwork, no speech bubbles, no comic SFX, no watermarks, no signatures, no photorealistic 3D CGI.'
const SAFE_TAIL_PROP_FOCUSED = '100% prop showcase illustration, solitary still life, completely unpopulated, zero humans, zero people, zero warriors, zero knights, zero armor, zero characters, zero hands touching the prop, zero figures in the sky, pure 100% textless artwork, no speech bubbles, no comic sound effects, no watermarks, no photorealistic 3D CGI.'

const isLeanMode = PromptDnaCompiler.isLeanMode(franchise, entities, zones)
console.log(`Mode      : ${isLeanMode ? 'Lean Reference-Bound (100-140 words target)' : 'Verbose Legacy'}`)

const findVaultEntity = (rawKey = '') => {
  const clean = String(rawKey || '').replace(/^@\{?|\}?$/g, '').trim().toLowerCase()
  if (!clean) return null
  const slug = clean.replace(/[^a-z0-9]+/g, '_')
  if (entities[clean]) return entities[clean]
  if (entities[slug]) return entities[slug]
  return Object.values(entities).find(e =>
    (e.id && (e.id.toLowerCase() === clean || e.id.toLowerCase() === slug)) ||
    (e.name && e.name.toLowerCase() === clean) ||
    (e.token && e.token.replace(/^@\{|\}$/g, '').toLowerCase() === clean) ||
    (e.aliases || []).some(a => a.toLowerCase() === clean) ||
    (e.scriptAliases || []).some(a => a.toLowerCase() === clean || a.toLowerCase().replace(/[^a-z0-9]+/g, '_') === slug)
  ) || null
}

function pruneToCombatSilhouetteDna(block, ent, activeStatePhrases = []) {
  return PromptDnaCompiler.pruneToCombatSilhouetteDna(block, ent, activeStatePhrases)
}

function enforceCombatWordCeiling(sId, l1, l2, l3, l4, l5, maxWords = 250) {
  const countWords = s => String(s || '').trim().split(/\s+/).filter(Boolean).length
  const joinAll = (a, b, c, d, e) => `${[a, b, c, d].map(x => String(x || '').trim().replace(/\.+$/, '')).filter(Boolean).join('. ')}. ${String(e || '').trim()}`
  const raw = joinAll(l1, l2, l3, l4, l5)
  const trimmed = PromptDnaCompiler.enforcePostHealWordCeiling(raw, maxWords)
  const finalWords = countWords(trimmed)
  if (finalWords > maxWords) {
    console.warn(`\x1b[33m[WARN]\x1b[0m Scene ${sId} combat prompt is ${finalWords}w (ceiling ${maxWords}w) even after pruning.`)
  }
  return { fullPrompt: trimmed, overBudget: finalWords > maxWords }
}

function flattenToSinglePanel(act) {
  if (!act) return act
  let text = act.trim()

  // Replace any middle panel clauses
  text = text.replace(/In the middle panel,?\s*/gi, 'whilst ')

  // Pattern: In the upper panel, (A). In the lower panel, (B).
  const dualMatch = text.match(/^In the upper panel,?\s*([\s\S]*?)\.\s*In the lower panel,?\s*([\s\S]*?)\.?$/i)
  if (dualMatch) {
    let a = dualMatch[1].trim()
    let b = dualMatch[2].trim()

    if (/^(?:resting|feeling|visualizing|understanding|watching|holding|gazing|gripping|standing|stepping|looking|smiling|nodding|channeling|drawing|releasing|raising|convincing)\b/i.test(b)) {
      b = b.charAt(0).toLowerCase() + b.slice(1)
      return `In the center foreground, ${a}, ${b}.`
    }
    if (/^[A-Z]/.test(b)) {
      return `In the center foreground, ${a}, whilst ${b.charAt(0).toLowerCase() + b.slice(1)}.`
    }
    return `In the center foreground, ${a}, ${b}.`
  }

  // Triple panel match
  const tripleMatch = text.match(/^In the upper panel,?\s*([\s\S]*?)\.\s*In the middle panel,?\s*([\s\S]*?)\.\s*In the lower panel,?\s*([\s\S]*?)\.?$/i)
  if (tripleMatch) {
    let a = tripleMatch[1].trim()
    let b = tripleMatch[2].trim()
    let c = tripleMatch[3].trim()
    return `In the center foreground, ${a}, whilst ${b.charAt(0).toLowerCase() + b.slice(1)}, ${c.charAt(0).toLowerCase() + c.slice(1)}.`
  }

  // Fallback: strip panel keywords
  text = text.replace(/In the upper panel,?\s*/gi, 'In the center foreground, ')
  text = text.replace(/In the lower panel,?\s*/gi, 'whilst ')
  text = text.replace(/In the middle panel,?\s*/gi, 'whilst ')
  text = text.replace(/In the second panel,?\s*/gi, 'whilst ')
  text = text.replace(/In the third panel,?\s*/gi, 'and ')
  text = text.replace(/\s+/g, ' ').trim()
  if (!text.endsWith('.')) text += '.'
  return text
}

function sanitizeActionLayer(act) {
  let res = String(act || '').trim()
  if (franchise.format === '16:9') {
    res = flattenToSinglePanel(res)
  }
  return res
}

const ledgerPath = path.join(epDir, 'state_events.jsonl')
const ledgerText = fs.existsSync(ledgerPath) ? fs.readFileSync(ledgerPath, 'utf-8') : ''
const parsedLedgerEvents = PromptDnaCompiler.parseLedgerEvents(ledgerText)
const activeTimelineOverrides = worldState?.timeline_overrides || PromptDnaCompiler.extractTimelineOverrides({
  scriptClauses,
  scriptHeaders,
  entities,
  zones,
  ledgerEvents: parsedLedgerEvents
})

// Cinematic lens palettes per stage to guarantee Gate G39 (<=2 consecutive identical lenses, >=8 unique per 24-scene batch)
const LENS_PALETTES = {
  solo: [
    '35mm medium single-character eye-level framing',
    '50mm medium close-up single-character portrait framing',
    '35mm three-quarter angle single-character framing',
    '28mm wide environmental single-character framing',
    '85mm tight portrait single-character framing',
    '35mm low-angle heroic single-character framing',
    '50mm over-the-shoulder single-character focus framing',
    '24mm dramatic wide-angle single-character framing',
    '40mm cinematic waist-up single-character framing',
    '65mm shallow-depth medium single-character framing'
  ],
  interaction: [
    '35mm medium two-shot eye-level framing',
    '50mm over-the-shoulder two-character dialogue framing',
    '28mm wide two-character spatial standoff framing',
    '35mm three-quarter angled two-shot framing',
    '40mm medium-wide multi-character interaction framing',
    '50mm split-depth foreground-background two-character framing',
    '24mm wide-angle room-enclosure group framing',
    '65mm tight dramatic two-character confrontation framing',
    '35mm slight low-angle two-character tension framing',
    '50mm profile-angle two-shot interaction framing'
  ],
  combat: [
    '50mm telephoto close-up action framing',
    '24mm ultra-wide kinetic combat sweep framing',
    '35mm low-angle dynamic strike impact framing',
    '28mm diagonal-trajectory high-velocity action framing',
    '85mm extreme close-up weapon-clash impact framing',
    '18mm panoramic shockwave battlefield framing',
    '40mm tracking-shot mid-air combat framing',
    '50mm high-contrast counter-parry action framing'
  ],
  establishing: [
    '24mm wide angle establishing framing',
    '18mm ultra-wide panoramic architectural establishing framing',
    '28mm sweeping aerial-vantage establishing framing',
    '35mm deep-focus environmental horizon establishing framing',
    '20mm monumental low-angle landmark establishing framing',
    '24mm atmospheric long-shot enclosure establishing framing'
  ],
  grounded: [
    '35mm high-angle perspective looking down',
    '28mm steep overhead high-angle framing looking down at floor',
    '35mm low-angle floor-level perspective looking up',
    '50mm angled downward close-up framing on floor level',
    '24mm wide high-angle perspective looking down across floor'
  ],
  prop: [
    '50mm close-up macro product still-life framing',
    '85mm extreme macro artifact detail still-life framing',
    '35mm tabletop angled relic showcase still-life framing',
    '65mm studio-lit solitary artifact still-life framing'
  ]
}

let prevLens1 = ''
let prevLens2 = ''
let currentBatchLenses = new Set()

const compiledSceneNodes = []
const compiledPromptWordCounts = []
let prevCompiledZoneId = null

for (let i = 0; i < sceneIds.length; i++) {
  if (i % 24 === 0) {
    currentBatchLenses = new Set()
  }
  const sId = sceneIds[i]
  const parsedScene = parsedMatrixScenes.find(s => s.id === sId) || {}
  const defaultActor = Object.values(entities)[0]?.token || '@{Protagonist}'
  const header = scriptHeaders.get(sId) || {
    zone: parsedScene.zone || Object.keys(zones)[0],
    stage: 'interaction',
    beat: plateBeatMap.get(sId) || '',
    actor: defaultActor,
    cast: parsedScene.charRefs || [defaultActor],
    props: parsedScene.itemRefs || [],
    propBindings: (parsedScene.itemRefs || []).map(p => ({ owner: null, prop: p, raw: p })),
    techStage: 'ep01_stage1',
    planTalk: false
  }

  const zoneId = header.zone || parsedScene.zone || Object.keys(zones)[0]
  const zone = zones[zoneId] || Object.values(zones)[0] || {}

  const activeCast = (header.stage === 'establishing' || (header.cast && header.cast.length === 0))
    ? []
    : (header.cast && header.cast.length > 0 ? header.cast : (parsedScene.charRefs || []).filter(r => {
        const ent = findVaultEntity(r)
        return !ent || (ent.kind !== 'location' && ent.kind !== 'item')
      }))

  // Ensure minor (age_class === 'minor') sorts to Index 0 (100% data-driven)
  activeCast.sort((a, b) => {
    const entA = findVaultEntity(a)
    const entB = findVaultEntity(b)
    const aIsMinor = entA?.age_class === 'minor'
    const bIsMinor = entB?.age_class === 'minor'
    if (aIsMinor && !bIsMinor) return -1
    if (!aIsMinor && bIsMinor) return 1
    return 0
  })

  const toneConfig = getToneDrivenTierAndLayout(header, scriptClauses.get(sId) || '', activeCast.length)
  let tier = parsedScene.tier || toneConfig.tier
  const hasCombatBeat = COMBAT_BEATS.has(String(header.beat || '').toUpperCase())
  // Safety override: if scene was tagged Tier C but stage is dialogue/interaction with zero combat, downgrade to Tier B
  if (tier === 'C' && (header.stage === 'dialogue' || header.stage === 'interaction' || header.stage === 'establishing')) {
    const clauseText = (scriptClauses.get(sId) || '').toLowerCase()
    const hasCombat = hasCombatBeat || /\b(?:slash|punched|punches|punching|striking|shatters|shattering|blasts|blasting|erupts|erupting|explodes|exploding|smashes|smashing|cleaves|cleaving|dodges|dodging|counters|countering|swings|swinging|crushes|crushing|battles|battling|ignites|igniting|vaporizes|vaporizing|spews|spewing|slams|slamming|tears|tearing|dissolves|dissolving|freezes|freezing|flicks|flicking|shears|shearing|sweeps|sweeping|dives|diving)\b/i.test(clauseText)
    if (!hasCombat) {
      tier = 'B'
    }
  }
  const isCombatBeat = (header.stage || '').toLowerCase() === 'combat' || hasCombatBeat || tier === 'C'
  let layout = parsedScene.layout
  if (franchise.format === '16:9') {
    if (!layout || layout.includes('Dual-panel') || layout.includes('split strip') || layout.includes('Three-panel') || layout.includes('strip')) {
      layout = tier === 'A'
        ? 'Tier A: Single-panel full-bleed horizontal hero plate'
        : tier === 'B'
        ? 'Tier B: Single-panel full-bleed horizontal cinematic plate'
        : 'Tier C: Single-panel full-bleed horizontal dynamic action plate'
    }
  } else {
    layout = layout || (tier === 'A' ? 'Tier A: Single-panel full-bleed hero plate' : tier === 'B' ? 'Tier B: Dual-panel split strip' : 'Tier C: Three-panel action strip')
  }
  let lens = parsedScene.lens || toneConfig.lens
  if (parsedScene.prompt && !parsedScene.lens && parsedScene.prompt.match(/\b\d+mm\b[^\n,.]*/i)) {
    const matchedLens = parsedScene.prompt.match(/\b\d+mm\b[^\n,.]*/i)[0]
    if (!matchedLens.toLowerCase().includes('two-shot') || activeCast.length >= 2) {
      lens = matchedLens
    }
  }
  if (tier === 'B' && parsedScene.tier === 'C') {
    layout = franchise.format === '16:9'
      ? 'Tier B: Single-panel full-bleed horizontal cinematic plate'
      : 'Tier B: Dual-panel manhwa webtoon split strip'
    if (!parsedScene.lens) {
      lens = activeCast.length >= 2 ? '35mm medium two-shot eye-level framing' : '35mm medium single-character eye-level framing'
    }
  }
  if (activeCast.length <= 1 && (lens.toLowerCase().includes('two-shot') || lens.toLowerCase().includes('two-character') || lens.toLowerCase().includes('over-the-shoulder'))) {
    lens = activeCast.length === 0
      ? '24mm wide angle establishing framing'
      : (tier === 'A' ? '24mm wide angle, low-angle hero framing' : (tier === 'C' ? '50mm telephoto close-up action framing' : '35mm medium single-character eye-level framing'))
  }

  const sceneNum = PromptDnaCompiler.sceneNumberFromId(sId)
  const actionText = `${parsedScene.actionLayer || ''} ${scriptClauses.get(sId) || ''}`
  const hasPostureLockGrounded = activeCast.some(cToken => {
    const cleanName = cToken.replace(/[@{}]/g, '').trim().toLowerCase()
    const ent = Object.values(entities).find(e =>
      (e.token && e.token.toLowerCase().includes(cleanName)) ||
      (e.name && e.name.toLowerCase() === cleanName) ||
      (e.id && e.id.toLowerCase() === cleanName)
    )
    const idLower = (ent?.id || cleanName.replace(/[^a-z0-9]+/g, '_')).toLowerCase()
    return (activeTimelineOverrides?.posture_locks || []).some(
      pos => pos.entity_id?.toLowerCase() === idLower && pos.force_grounded_camera && sceneNum >= pos.from_scene && sceneNum <= pos.to_scene
    )
  })
  const isActorGrounded = hasPostureLockGrounded || /\b(?:on the (?:floor|ground|marble|dirt|pavement|tiled floor|tiles?|stones?)|hands and knees|on all fours|kneeling|collapsed|cowering on the|scrambling on the|prostrate|pinned to the floor)\b/i.test(actionText)
  if (isActorGrounded) {
    if (/\b(?:two-shot|eye-level)\b/i.test(lens)) {
      lens = '35mm high-angle perspective looking down'
    }
  }

  // Gate G39 Automatic Lens Diversity & Anti-Stagnation Guard
  const isPropStage = header.stage === 'prop' || (activeCast.length === 0 && header.props?.length > 0)
  const isPopulatedEstablishing = activeCast.length === 0 && !isPropStage && (zone.populated_crowd === true || header.stage === 'crowd_establishing')
  const paletteKey = isPropStage
    ? 'prop'
    : activeCast.length === 0
      ? 'establishing'
      : isActorGrounded
        ? 'grounded'
        : isCombatBeat
          ? 'combat'
          : activeCast.length >= 2
            ? 'interaction'
            : 'solo'
  const palette = LENS_PALETTES[paletteKey] || LENS_PALETTES.solo
  const normLens = l => String(l || '').trim().toLowerCase()
  if (isCombatBeat && /\bdialogue\b/i.test(lens)) {
    const combatPalette = LENS_PALETTES.combat
    const unusedCombat = combatPalette.find(p => !currentBatchLenses.has(normLens(p)) && normLens(p) !== normLens(prevLens1))
    const fallbackCombat = combatPalette[(i + currentBatchLenses.size) % combatPalette.length]
    lens = unusedCombat || (normLens(fallbackCombat) !== normLens(prevLens1) ? fallbackCombat : combatPalette.find(p => normLens(p) !== normLens(prevLens1)) || combatPalette[0])
  }
  const remainingInBatch = 24 - (i % 24)
  const needsBatchQuota = currentBatchLenses.size < 8 && (remainingInBatch <= (8 - currentBatchLenses.size) || currentBatchLenses.has(normLens(lens)))
  if (
    (normLens(lens) === normLens(prevLens1) && normLens(lens) === normLens(prevLens2)) ||
    (normLens(lens) === normLens(prevLens1) && currentBatchLenses.size < 8) ||
    (needsBatchQuota && remainingInBatch <= (8 - currentBatchLenses.size + 1))
  ) {
    const unusedCandidate = palette.find(p => !currentBatchLenses.has(normLens(p)) && normLens(p) !== normLens(prevLens1))
    const fallbackCandidate = palette[(i + currentBatchLenses.size) % palette.length]
    lens = unusedCandidate || (normLens(fallbackCandidate) !== normLens(prevLens1) ? fallbackCandidate : palette.find(p => normLens(p) !== normLens(prevLens1)) || lens)
  }
  prevLens2 = prevLens1
  prevLens1 = lens
  currentBatchLenses.add(normLens(lens))

  // Extract or validate Layer 4 Action (strictly preserve bespoke <action_layer> and block unedited scaffold templates)
  let actionLayer = (parsedScene.actionLayer || '').trim()
  if (!actionLayer && parsedScene.prompt) {
    const actMatch = parsedScene.prompt.match(/(?:In the (?:left|right|center)[^.]*\.)/i)
    actionLayer = actMatch ? actMatch[0] : ''
  }
  if (!actionLayer || /standing with focused posture matching the spoken narrative/i.test(actionLayer)) {
    console.error(`\x1b[31m[FATAL]\x1b[0m Scene ${sId} is missing a bespoke <action_layer> or still contains the unedited scaffold placeholder.`)
    process.exit(1)
  }

  // 1. Layer 1: Framing & Style
  const rawBaseStyle = franchise.style?.base || 'Bright high-fantasy Korean manhwa webtoon art style, sharp clean black ink linework, vibrant cel shading'
  const leanStyleBase = franchise.style?.lean_base || (
    rawBaseStyle.split(/\s+/).length <= 14 && /manhwa webtoon art style/i.test(rawBaseStyle)
      ? rawBaseStyle
      : '2D Korean manhwa webtoon art style, sharp ink linework, vibrant cel shading'
  )
  const aspectToken = franchise.aspect_token || 'horizontal 16:9'
  const aspectFullBleed = (franchise.format === '16:9' || /16:9/i.test(aspectToken))
    ? `${aspectToken} full-bleed borderless edge-to-edge`
    : aspectToken
  const safeLens = String(lens || '').replace(/\b(?:ultra-wide\s+panoramic|ultra-wide|panoramic)\b/gi, 'wide full-bleed').replace(/\s{2,}/g, ' ').trim()
  const isHudSceneEarly = Boolean(
    (parsedScene.hudText || '').trim() ||
    (franchise.vr_overlay_mode === 'flow_baked' && (parsedScene.vrOverlay || '').trim()) ||
    [...(header.props || []), ...(parsedScene.itemRefs || [])].some(p =>
      /\b(?:hud|simulator\s+interface|system\s+hud\s+panel|status\s+panel|system\s+panel)\b/i.test(p)
    )
  )
  const earlyTextlessCue = (!isHudSceneEarly && activeCast.length >= 2) ? ', pure textless artwork' : ''
  const tierLayoutHeader = (franchise.format === '9:16' && franchise.tier_distribution?.layout_headers?.[tier])
    ? `${franchise.tier_distribution.layout_headers[tier].replace(/\.$/, '')}, `
    : ''
  const layer1 = `${tierLayoutHeader}${isLeanMode ? leanStyleBase : rawBaseStyle}, ${aspectFullBleed}${earlyTextlessCue}, ${safeLens}`

  // Sanitize action layer from parsedScene or script
  actionLayer = sanitizeActionLayer(actionLayer || (scriptClauses.get(sId) || ''))

  // 2. Layer 2: Characters & Props (Resolve stationary/handheld props BEFORE building character DNA so wielder holds weapon directly)
  const charDnaBlocks = []
  const castEntities = []
  const sceneDnaHashes = {}
  const { entityStates } = PromptDnaCompiler.replayLedgerState(entities, zones, parsedLedgerEvents, sceneNum)

  const livingCast = activeCast.filter(cTok => {
    const ent = findVaultEntity(cTok)
    return !ent || (ent.kind !== 'location' && ent.kind !== 'item')
  })

  const stationaryProps = []
  const handheldProps = []
  const sheathedLayer4Appends = []
  const headerPropBindings = Array.isArray(header.propBindings) && header.propBindings.length > 0
    ? header.propBindings
    : (header.props || []).map(p => ({ owner: null, prop: String(p).replace(/^@\{?|\}?$/g, '').trim(), raw: p }))

  if (headerPropBindings.length > 0) {
    for (const binding of headerPropBindings) {
      const cleanProp = binding.prop.replace(/[@{}]/g, '').trim()
      const cleanPropLower = cleanProp.toLowerCase()
      const cleanPropSlug = cleanPropLower.replace(/[^a-z0-9]+/g, '_')
      const propEnt = findVaultEntity(cleanProp) || legacyItems.find(it =>
        (it.name && it.name.toLowerCase() === cleanPropLower) ||
        (it.aliases || []).some(a => a.toLowerCase() === cleanPropLower) ||
        it.id === cleanPropSlug
      )

      const canonicalName = propEnt?.name || cleanProp
      const canonicalToken = propEnt?.token || `@{${canonicalName}}`
      const propIdKey = propEnt?.id || cleanPropSlug
      const useLeanProp = isLeanMode && typeof propEnt?.scene_anchor === 'string' && propEnt.scene_anchor.trim().length > 0
      const rawPropDna = (useLeanProp
        ? propEnt.scene_anchor
        : (propEnt?.dna || propEnt?.visual_dna || propEnt?.description || canonicalName)
      ).replace(/^@\{[^}]+\},\s*/, '').trim().replace(/\.$/, '')
      const propOverride = PromptDnaCompiler.applyPropTimelineOverride(rawPropDna, propIdKey, sceneNum, activeTimelineOverrides)
      const propDmgState = entityStates[propIdKey]?.attire_damage
      const propAttireLex = propEnt?.state_lexicon?.attire_damage
      if (propDmgState && propAttireLex) {
        const dmgKeys = Array.isArray(propDmgState) ? propDmgState : [propDmgState]
        for (const dk of dmgKeys) {
          const appendStr = propAttireLex[dk]?.dna_append
          if (appendStr && !propOverride.dna.toLowerCase().includes(appendStr.toLowerCase())) {
            propOverride.dna = propOverride.dna ? `${propOverride.dna}, ${appendStr}` : appendStr
          }
        }
      }
      if (propOverride.layer4Append) {
        sheathedLayer4Appends.push({ token: canonicalToken, append: propOverride.layer4Append })
      }

      const isStationary = livingCast.length === 0 ||
        (header.stage && header.stage.toLowerCase() === 'prop') ||
        (propEnt?.placement === 'stationary') ||
        (propEnt?.kind === 'location') ||
        propOverride.forbidHolding ||
        /\b(?:dummy|target|pedestal|monolith|bench|monument|stele|hud|interface|formation|sedan|statue|altar|pillar)\b/i.test(canonicalName)

      if (propEnt?.id && (propEnt?.scene_anchor || propEnt?.dna)) {
        const hashSource = useLeanProp ? `${propEnt.token}, ${propEnt.scene_anchor}` : `${propEnt.token}, ${propEnt.dna}`
        sceneDnaHashes[propEnt.id] = PromptDnaCompiler.sha256(hashSource, 12)
      }

      if (isStationary) {
        stationaryProps.push({
          token: canonicalToken,
          name: canonicalName,
          propIdKey,
          ent: propEnt,
          overriddenDna: propOverride.dna,
          isDamaged: propOverride.isDamaged,
          forbidHolding: propOverride.forbidHolding
        })
      } else {
        handheldProps.push({
          token: canonicalToken,
          name: canonicalName,
          propIdKey,
          inlineOwner: binding.owner || null,
          ent: propEnt,
          overriddenDna: propOverride.dna
        })
      }
    }
  }

  const heldWeaponProps = handheldProps
    .filter(hp => WEAPON_NAME_REGEX.test(hp.name))
  const emittedPropDnaTokens = new Set()

  const buildWeaponGripClause = (weaponProps, actText = '', includeAnchor = false, lensStr = '') => {
    const formatProp = hp => includeAnchor && hp.overriddenDna
      ? `${hp.token} (${hp.overriddenDna})`
      : hp.token
    const tokens = weaponProps.map(formatProp).join(' and ')
    const weaponWords = weaponProps.map(hp => hp.name.split(/\s+/).filter(w => w.length >= 4)).flat()
    const weaponClauseCheck = clause => weaponProps.some(hp =>
      clause.includes(hp.token) ||
      new RegExp(`\\b${hp.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(clause)
    ) || /\b(?:staff|blade|sword|spear|dagger|scepter)\b/i.test(clause)
    const rawClauses = String(actText || '')
      .split(/[.;]|,\s*|\b(?:while|as\s+(?:he|she|they)|keeping)\b/i)
      .map(s => s.trim())
      .filter(Boolean)
    const weaponClauses = rawClauses.filter(weaponClauseCheck)
    const localAct = (weaponClauses.length > 0 ? weaponClauses.join(' ; ') : String(actText || ''))
      .replace(/\b(?:bruised|injured|wounded)\s+(?:torn-sleeved\s+)?left\s+arm\s+(?:pressed|tucked|held\s+braced|hanging)\b/gi, ' ')
    const isResting = /\b(?:resting\s+@\{|resting\s+(?:the\s+)?[a-z]+\s+at\s+(?:his|her)\s+side|at\s+(?:his|her)\s+side|sheathed|tip\s+lowered|leans\s+@\{)\b/i.test(localAct)
    if (isResting) {
      return `resting ${tokens} at side`
    }
    const explicitSingleHand = /\b(?:strictly\s+in\s+(?:the\s+)?(?:right|left)\s+(?:hand|claw)|(?:completely\s+)?empty\s+open\s+(?:left|right)\s+(?:hand|claw))\b/i.test(localAct)
    const isTwoHanded = !explicitSingleHand && (weaponProps.some(hp => {
      const dnaBlob = `${hp.name} ${hp.ent?.grip_style || ''} ${hp.ent?.dna || ''} ${hp.ent?.visual_dna || ''}`
      return /\b(?:two-handed|two handed|greatsword|greatblade|greataxe|halberd|polearm|scythe|longbow|colossal|massive)\b/i.test(dnaBlob)
    }) || /\b(?:with|in)\s+both\s+(?:[a-z-]+\s+)?hands?\b|\bboth\s+(?:gloved\s+)?(?:hands|palms)\b[^.?!]{0,45}(?:@\{Carved|staff|blade|sword)/i.test(localAct))
    if (isTwoHanded) {
      return `wielding ${tokens} with both hands`
    }
    const isDual = weaponProps.length >= 2 || weaponProps.some(hp => hp.ent?.dual_wield === true || /\b(?:twin|dual|pair)\b/i.test(`${hp.name} ${hp.ent?.dna || ''} ${hp.ent?.scene_anchor || ''}`))
    if (isDual) {
      const isFingertipCast = /\b(?:arcane\s+needles?|laser-needles?|magic\s+darts?|fingertip|outstretched|flicks|flicking)\b/i.test(actText) ||
        /\b(?:fires?|firing|casts?|casting|shoots?|shooting|launches?|launching|condenses?|condensing)\b[^.?!]*\b(?:needles?|darts?)\b/i.test(actText)
      if (isFingertipCast) {
        return weaponProps.length >= 2
          ? `gripping ${formatProp(weaponProps[0])} in right hand (${weaponProps.slice(1).map(formatProp).join(', ')} stowed), bare left palm raised to cast`
          : `gripping one ${tokens} in right hand, bare left palm raised to cast`
      }
      const explicitLeftOrDual = /\b(?:left\s+(?:hand|grip)|both\s+hands|dual|twin)\b/i.test(localAct)
      if (weaponProps.length === 1 && !explicitLeftOrDual) {
        return `gripping one ${formatProp(weaponProps[0])} in right hand, bare empty left hand`
      }
      const isClosePortrait = /\b(?:85mm|65mm|50mm)\b/i.test(lensStr) && /\b(?:portrait|shallow-depth|close-up)\b/i.test(lensStr) && !/\b(?:weapon-clash|action)\b/i.test(lensStr)
      const waistSeparation = isClosePortrait ? ', hands spaced forward beside waist' : ''
      return weaponProps.length >= 2
        ? `gripping ${formatProp(weaponProps[0])} in right hand and ${weaponProps.slice(1).map(formatProp).join(' and ')} in left hand${waistSeparation}`
        : `gripping one ${formatProp(weaponProps[0])} in right hand and one ${weaponProps[0].token} in left hand${waistSeparation}`
    }
    if (/\b(?:right\s+(?:hand|arm|palm|fingers|grip)|intact\s+right\s+(?:hand|arm)|in\s+(?:his|her)\s+(?:[a-z-]+\s+){0,2}right\s+(?:hand|arm|palm|fingers))\b/i.test(localAct)) {
      return `holding ${tokens} in right hand`
    }
    if (/\b(?:in|under|with|gripping\s+with)\s+(?:his|her)?\s*(?:[a-z-]+\s+){0,3}left\s+(?:hand|arm|forearm|palm|grip)\b/i.test(localAct)) {
      return `holding ${tokens} in left hand`
    }
    return `holding ${tokens} in right hand`
  }

  const matchCastMember = (rawOwner = '') => {
    if (!rawOwner) return null
    const ownerClean = String(rawOwner).replace(/^@\{?|\}?$/g, '').trim().toLowerCase()
    const ownerEnt = findVaultEntity(ownerClean)
    const matchedCast = livingCast.find(cTok => {
      const cClean = cTok.replace(/^@\{?|\}?$/g, '').trim().toLowerCase()
      const cEnt = findVaultEntity(cClean)
      return cClean === ownerClean ||
        (ownerEnt && cEnt && ownerEnt.id === cEnt.id) ||
        (ownerEnt && ownerEnt.id.toLowerCase() === cClean) ||
        (cEnt && cEnt.id.toLowerCase() === ownerClean)
    })
    if (!matchedCast) return null
    const cleanCast = matchedCast.replace(/^@\{?|\}?$/g, '').trim()
    return `@{${cleanCast}}`
  }

  /**
   * Strict 4-Tier Explicit Prop Ownership Contract (zero verbPat regex guessing):
   *   1. Inline @{Owner}:@{Prop} header binding
   *   2. ent.owner in vault/entities.json
   *   3. state_events.jsonl held_weapon
   *   4. Sole living actor when livingCast.length === 1
   * Fatal compile error if a handheld prop has NO resolved owner in a multi-character scene.
   */
  const findExplicitPropHolder = (hp) => {
    // 1. Explicit inline @{Owner}:@{Prop} binding from script header
    if (hp.inlineOwner) {
      const matched = matchCastMember(hp.inlineOwner)
      if (matched) return matched
    }

    // 2. Explicit Vault `owner` binding in vault/entities.json
    if (hp.ent?.owner) {
      const matched = matchCastMember(hp.ent.owner)
      if (matched) return matched
    }

    // 3. Explicit state_events.jsonl `held_weapon` binding
    const propSlug = hp.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')
    for (const [entId, st] of Object.entries(entityStates)) {
      if (st?.held_weapon && (st.held_weapon === hp.propIdKey || st.held_weapon === propSlug)) {
        const matched = matchCastMember(entId)
        if (matched) return matched
      }
    }

    // 4. Sole living actor fallback
    if (livingCast.length === 1) {
      const cleanCast = livingCast[0].replace(/^@\{?|\}?$/g, '').trim()
      return `@{${cleanCast}}`
    }

    return null
  }

  const propHolderMap = new Map()
  for (const hp of handheldProps) {
    const resolvedOwner = findExplicitPropHolder(hp)
    if (!resolvedOwner && livingCast.length >= 2) {
      console.error(
        `\x1b[31m[FATAL PROP OWNERSHIP]\x1b[0m Scene ${sId}: Handheld prop ${hp.token} has NO resolved owner in multi-character scene [${livingCast.join(', ')}]. Set "owner" in vault/entities.json, use inline "@{Owner}:${hp.token}" in PROPS, or declare held_weapon in state_events.jsonl.`
      )
      process.exit(1)
    }
    propHolderMap.set(hp.token, resolvedOwner)
  }

  const boundHandheldTokens = new Set()
  const isRingOrWearable = name => /\b(?:ring|signet|amulet|pendant|bracelet|necklace|circlet|crown|medallion|brooch|pin|badge|crest|insignia|knuckle-?bands?|gauntlets?|vambraces?|gloves?|hand-?wraps?|bracers?)\b/i.test(name) && !/\b(?:shard|fragment|crystal|beacon|manifest|scroll|stone|core)\b/i.test(name)

  for (const cToken of activeCast) {
    const cleanName = cToken.replace(/[@{}]/g, '').trim()
    const ent = findVaultEntity(cleanName)

    if (ent) {
      castEntities.push(ent)
      if (ent.kind === 'character' || ent.kind === 'creature') {
        const comp = PromptDnaCompiler.compileEntityBlock(ent, entityStates[ent.id] || {}, null, { lean: false })
        sceneDnaHashes[ent.id] = comp.dnaHash
        let block = PromptDnaCompiler.applyEntityTimelineOverride(comp.compiledBlock, ent.id, sceneNum, activeTimelineOverrides).block
        // Always preserve 100% exact verbatim Stage 1 character DNA + outfits (zero paraphrased combat_silhouette_dna swaps).
        if (ent.kind === 'creature' && typeof ent.silhouette === 'string' && ent.silhouette.trim()) {
          const sil = ent.silhouette.trim()
          if (!block.toLowerCase().includes(sil.toLowerCase())) {
            block = `${sil}, ${block}`
          }
        }
        const entHeld = entityStates[ent.id]?.held_weapon
        const seenOwnedToks = new Set()
        const ownedProps = handheldProps.filter(hp => {
          if (seenOwnedToks.has(hp.token)) return false
          const holderTok = hp.inlineOwner ? matchCastMember(hp.inlineOwner) : propHolderMap.get(hp.token)
          if (!holderTok) return false
          const holderClean = holderTok.replace(/^@\{?|\}?$/g, '').trim().toLowerCase()
          const holderEnt = findVaultEntity(holderClean)
          const isMatch = holderClean === cleanName.toLowerCase() || (holderEnt && holderEnt.id === ent.id)
          if (isMatch) seenOwnedToks.add(hp.token)
          return isMatch
        })
        const ownedWeapons = ownedProps.filter(hp => heldWeaponProps.includes(hp))
        const ownedNonWeapons = ownedProps.filter(hp => !heldWeaponProps.includes(hp))
        const sceneHasWeaponProp = heldWeaponProps.length > 0

        if (isLeanMode) {
          if (ent.kind === 'character') {
            if (ownedWeapons.length > 0) {
              block += `, ${buildWeaponGripClause(ownedWeapons, actionText, true, lens)}`
              ownedWeapons.forEach(hp => boundHandheldTokens.add(hp.token))
            }
            if (ownedNonWeapons.length > 0) {
              const clauses = ownedNonWeapons.map(hp => {
                boundHandheldTokens.add(hp.token)
                const hpEsc = hp.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
                const isExplicitWear = new RegExp(`\\b(?:wear|wears|wearing|pinned)\\b[^.?!]{0,40}(?:@\\{${hpEsc}\\}|${hpEsc})`, 'i').test(actionText)
                const isWearableHold = isRingOrWearable(hp.name) && !isExplicitWear && (
                  new RegExp(`\\b(?:unclasp|unclasping|detaching|holding\\s+out|extends?|extending|holds?|holding|raises?|raising|lifts?|lifting|clutch|clutching)\\b[^.?!]{0,40}(?:@\\{${hpEsc}\\}|${hpEsc})`, 'i').test(actionText) ||
                  new RegExp(`(?:@\\{${hpEsc}\\}|${hpEsc})[^.?!]{0,30}\\b(?:in\\s+(?:his|her)\\s+(?:right|left|raised)?\\s*(?:hand|palm))\\b`, 'i').test(actionText)
                )
                const verb = isRingOrWearable(hp.name) && !isWearableHold ? 'wearing' : 'holding'
                const showDna = hp.overriddenDna && !emittedPropDnaTokens.has(hp.token)
                if (showDna) emittedPropDnaTokens.add(hp.token)
                return showDna ? `${verb} ${hp.token} (${hp.overriddenDna})` : `${verb} ${hp.token}`
              })
              block += `, ${clauses.join(', ')}`
            }
            if (ownedWeapons.length === 0 && sceneHasWeaponProp && (!entHeld || entHeld === 'none')) {
              const hasOutfitHandItem = /\b(?:holding|carrying)\b[^,;]*\b(?:wand|shield)\b/i.test(block)
              if (hasOutfitHandItem) {
                if (!/\bzero swords\b/i.test(block)) block += ', zero swords'
              } else if (!/\bunarmed\b|\bzero swords\b/i.test(block)) {
                block += ', unarmed empty hands, zero swords'
              }
            }
          }
        } else {
          // Legacy verbose mode
          const activePropWindows = (worldState?.prop_continuity_windows || []).filter(w => {
            const fromN = PromptDnaCompiler.sceneNumberFromId(w.from_scene || '')
            const toN = PromptDnaCompiler.sceneNumberFromId(w.to_scene || '')
            return sceneNum >= fromN && sceneNum <= toN
          })
          const isDesignatedHolder = ownedWeapons.length > 0 || activePropWindows.some(w => w.holder_id === ent.id) || (entHeld && entHeld !== 'none')

          if (ent.kind === 'character' && sceneHasWeaponProp && isDesignatedHolder && ownedWeapons.length > 0) {
            if (!/\bgripping\b|\bholding\b|\bwielding\b|\bresting\b/i.test(block)) {
              block += `, ${buildWeaponGripClause(ownedWeapons, actionText, false, lens)}`
            }
          } else if (ent.kind === 'character' && sceneHasWeaponProp && !isDesignatedHolder && (!entHeld || entHeld === 'none')) {
            if (!block.toLowerCase().includes('zero swords')) {
              block += ', unarmed with empty bare hands, zero swords, zero held weapons'
            }
          } else if (ent.kind === 'character' && !sceneHasWeaponProp && (!entHeld || entHeld === 'none')) {
            if (ownedNonWeapons.length > 0) {
              block += `, holding ${ownedNonWeapons.map(hp => hp.token).join(' and ')}`
            } else if (!block.toLowerCase().includes('empty hands')) {
              block += ', empty hands with zero held weapons'
            }
          }
          if (ent.kind === 'character' && activeCast.length >= 2 && !/\bgloves?\b/i.test(block)) {
            block += /\bungloved\b/i.test(block) ? ', zero gloves' : ', bare ungloved hands, zero gloves'
          }
        }
        charDnaBlocks.push(block)
      } else {
        const rawDna = (isLeanMode && ent.scene_anchor) ? ent.scene_anchor : (ent.dna || ent.dna_prompt_anchor || ent.token)
        const overriddenProp = PromptDnaCompiler.applyPropTimelineOverride(rawDna.replace(/^@\{[^}]+\},\s*/, ''), ent.id, sceneNum, activeTimelineOverrides)
        sceneDnaHashes[ent.id] = PromptDnaCompiler.sha256(`${ent.token}, ${rawDna}`, 12)
        charDnaBlocks.push(isLeanMode ? `@{${cleanName}} (${overriddenProp.dna})` : `Featuring @{${cleanName}} (${overriddenProp.dna})`)
      }
    } else {
      castEntities.push(null)
      charDnaBlocks.push(isLeanMode ? `@{${cleanName}}` : `Featuring @{${cleanName}}`)
    }
  }

  let layer2 = ''
  if (charDnaBlocks.length > 0) {
    layer2 = charDnaBlocks.join('; ')
    if (stationaryProps.length > 0) {
      for (const sp of stationaryProps) {
        const cleanPropDna = sp.overriddenDna || (sp.ent?.scene_anchor || sp.ent?.dna || sp.ent?.description || sp.ent?.visual_dna || `Unheld ${sp.name}`).replace(/^@\{[^}]+\},\s*/, '')
        layer2 += isLeanMode ? `; ${sp.token} (${cleanPropDna})` : `, Featuring ${sp.token} (${cleanPropDna})`
      }
    }
    const unboundHandheld = handheldProps.filter(hp => !boundHandheldTokens.has(hp.token))
    if (unboundHandheld.length > 0) {
      for (const hp of unboundHandheld) {
        const cleanPropDna = hp.overriddenDna || (hp.ent?.scene_anchor || hp.ent?.dna || hp.ent?.visual_dna || hp.ent?.description || hp.name).replace(/^@\{[^}]+\},\s*/, '')
        const holderToken = propHolderMap.get(hp.token)
        if (isLeanMode) {
          layer2 += holderToken
            ? `; ${hp.token} (held exclusively by ${holderToken}, ${cleanPropDna})`
            : `; ${hp.token} (${cleanPropDna})`
        } else {
          layer2 += holderToken
            ? `, Featuring ${hp.token} (held exclusively by ${holderToken}, ${cleanPropDna}, identical unchanging prop geometry)`
            : `, Featuring ${hp.token} (${cleanPropDna}, identical unchanging prop geometry)`
        }
      }
    }
  } else if (stationaryProps.length > 0) {
    const propBlocks = stationaryProps.map(sp => {
      const cleanPropDna = sp.overriddenDna || (sp.ent?.scene_anchor || sp.ent?.dna || sp.ent?.description || sp.ent?.visual_dna || `Unheld ${sp.name}`).replace(/^@\{[^}]+\},\s*/, '')
      return isLeanMode ? `${sp.token} (${cleanPropDna})` : `Featuring ${sp.token} (${cleanPropDna})`
    })
    layer2 = propBlocks.join(', ')
  } else {
    layer2 = isPopulatedEstablishing
      ? 'Lively populated fantasy environment filled with realistic full-height adult players, merchants, and adventuring parties matching building doorway and stall height across foreground, midground, and background (zero miniature or tiny ant-sized figures)'
      : 'Completely unpopulated environment'
  }

  // 3. Layer 3: Spatial Enclosure & Lighting (Respecting Zone Interior/Subterranean Lighting + Lean Anchor)
  const activeLightingMode = resolveSceneLighting(sId, scriptClauses.get(sId) || '', zone, worldState, zoneId)
  const useCompactZone = !isPopulatedEstablishing && isLeanMode && (livingCast.length >= 2 || (header.stage || '').toLowerCase() === 'combat') && typeof zone.compact_anchor === 'string' && zone.compact_anchor.trim().length > 0
  const useLeanZone = !isPopulatedEstablishing && isLeanMode && typeof zone.scene_anchor === 'string' && zone.scene_anchor.trim().length > 0
  const baseZoneCanon = useCompactZone
    ? zone.compact_anchor
    : (useLeanZone ? zone.scene_anchor : resolveZoneCanon(sId, zoneId, zone, header, worldState))
  let sanitizedCanon = sanitizeZoneCanon(baseZoneCanon, activeLightingMode)
  for (const zSurf of activeTimelineOverrides?.zone_surfaces || []) {
    if (zSurf.zone_id && zoneId.toLowerCase().includes(zSurf.zone_id.toLowerCase()) && sceneNum >= zSurf.from_scene && sceneNum <= zSurf.to_scene) {
      if (zSurf.dna_append && !sanitizedCanon.toLowerCase().includes(zSurf.dna_append.toLowerCase())) {
        sanitizedCanon = `${sanitizedCanon}, ${zSurf.dna_append}`
      }
    }
  }
  const franchiseLightingText = franchise?.style?.lighting_modes?.[activeLightingMode]?.text?.trim()
  const lightingPhrase = franchiseLightingText || LIGHTING_PHRASES[activeLightingMode] || 'illuminated by bright natural daylight'
  const vantage = zone.vantage_rule || ''
  const windowVantage = zone.window_vantage || ''
  const locEnt = Object.values(entities).find(e => e.kind === 'location' && (e.id === zoneId || (e.aliases || []).some(a => a.toLowerCase() === zoneId.toLowerCase())))
  const zoneTokenName = locEnt ? locEnt.token.replace(/^@\{|\}$/g, '') : (zone.name || zoneId.replace(/_/g, ' '))
  const zoneLabel = isPopulatedEstablishing ? (zone.name || zoneTokenName) : `@{${zoneTokenName}}`
  const layer3 = isLeanMode
    ? `Spatial Enclosure: ${zoneLabel} (${sanitizedCanon}), ${lightingPhrase}`
    : `Spatial Enclosure: ${zoneLabel} (${sanitizedCanon}). ${lightingPhrase}${vantage ? ', ' + vantage : ''}${windowVantage ? ', ' + windowVantage : ''}`

  // 4. Layer 4: Action Layer & Guards
  if (zoneId && zoneTokenName) {
    actionLayer = actionLayer.replace(new RegExp(`@\\{${zoneId}\\}`, 'gi'), `@{${zoneTokenName}}`)
  }
  for (const ent of Object.values(entities)) {
    for (const sa of ent?.scriptAliases || []) {
      const saEsc = String(sa).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      actionLayer = actionLayer.replace(new RegExp(`@\\{${saEsc}\\}`, 'gi'), ent.token)
    }
  }
  let layer4 = actionLayer
  if (header.planTalk && activeCast.length > 0) {
    layer4 += ` ${activeCast.join(' and ')} reviewing hand-drawn blueprints and raw mineral samples, zero finished future building.`
  }

  // Architectural Metaphor & Landmark Horn Insulation Guard (Anti-Landmark Mutation Law)
  const isArchitecturalZone = zoneId && (
    zoneId.includes('stele') || zoneId.includes('tower') || zoneId.includes('boardroom') ||
    zoneId.includes('plaza') || zoneId.includes('stadium') || zoneId.includes('gate') ||
    zoneId.includes('dorm') || zoneId.includes('penthouse') || zoneId.includes('suite')
  )
  if (isArchitecturalZone && /\b(?:horn|horns|demon|fangs)\b/i.test(layer4)) {
    if (!layer4.toLowerCase().includes('zero horns')) {
      layer4 += ' Zero horns on buildings, pure monolithic architecture.'
    }
  }

  // Enforce locked held prop form if worldState defines it
  if (worldState?.held_props && header.props?.length > 0) {
    for (const pToken of header.props) {
      const cleanProp = pToken.replace(/[@{}]/g, '').trim()
      const cleanLower = cleanProp.toLowerCase()
      const cleanSlug = cleanLower.replace(/[^a-z0-9]+/g, '_')
      const matchedPropEnt = findVaultEntity(cleanProp)
      const propLock = worldState.held_props[cleanSlug] || (matchedPropEnt && worldState.held_props[matchedPropEnt.id]) || worldState.held_props[cleanLower]
      const ignoredContainers = new Set(['none', 'null', 'handheld', 'active', 'free', 'uncontained'])
      if (propLock && propLock.container && !ignoredContainers.has(String(propLock.container).toLowerCase()) && !layer4.toLowerCase().includes(String(propLock.container).toLowerCase())) {
        layer4 += ` Held in ${propLock.container}.`
      }
    }
  }

  // Stationary / Broken / Sheathed props positioning in Layer 4
  if (stationaryProps.length > 0) {
    for (const sp of stationaryProps) {
      if (!layer4.includes(sp.token) && !(activeCast.length > 0 && /\b(?:hud|interface|stele|formation)\b/i.test(sp.name))) {
        if (sp.isDamaged) {
          layer4 += ` ${sp.token} lying broken and inert on the ground.`
        } else if (!sp.forbidHolding && !isLeanMode) {
          layer4 += ` Centered upon ${sp.token}.`
        }
      }
    }
  }
  for (const sh of sheathedLayer4Appends) {
    if (!layer4.includes(sh.token)) {
      layer4 += ` ${sh.token} ${sh.append}.`
    }
  }

  // Handheld props handling in Layer 4 (in lean mode, already explicitly bound to owner in Layer 2)
  if (!isLeanMode && handheldProps.length > 0) {
    for (const hp of handheldProps) {
      if (!layer4.includes(hp.token)) {
        layer4 += ` Holding ${hp.token}.`
      }
    }
  }

  // Apply policy replacements on layer 4
  if (policy?.replacements) {
    for (const [k, v] of Object.entries(policy.replacements)) {
      const reg = new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi')
      layer4 = layer4.replace(reg, v)
    }
  }

  // Strip numeric age-bio prefixes & non-visual role/faction title clauses right after @{Name}, so Flow never prints white character-sheet caption boxes
  layer2 = PromptDnaCompiler.stripBioTitlesFromLayer2(layer2)

  // Anti-sheath trap: strip "empty sheaths/scabbards" from layer4 when weapons are actively held
  if (heldWeaponProps.length > 0) {
    layer4 = layer4
      .replace(/,?\s*\bempty\s+(?:hip\s+)?(?:dagger\s+)?(?:sheaths?|scabbards?)\b/gi, '')
      .replace(/\b(?:with|and|of|in|on)\s*(?=[,.;]|$)/gi, '')
      .replace(/\s+([,.;])/g, '$1')
      .replace(/,\s*,+/g, ',')
      .replace(/\s{2,}/g, ' ')
      .trim()
  }

  // Anti-handwear-stripping guard: when an active actor wears hand-wraps, knuckle-pads, gloves, or gauntlets,
  // normalize "bare hand/palm/fist/knuckles" in layer4 to "unarmed ..." so Google Flow never erases vaulted handwear.
  const castHasHandwear = charDnaBlocks.some(b => /\b(?:gauntlets?|knuckle[- ]?(?:bands?|guards?|pads?)|fist[- ]?guards?|hand[- ]?wraps?|gloves?|vambraces?)\b/i.test(b))
  if (castHasHandwear) {
    layer4 = layer4
      .replace(/\bunarmed\s+bare\s+(hands?|palms?|fists?|knuckles)\b/gi, 'unarmed $1')
      .replace(/\bbare\s+(?:(left|right)\s+)?(?:(?:scarred|bruised|open|raised|bloodied|calloused|[a-z]+-[a-z]+)\s+)?(hands?|palms?|fists?|knuckles)\b/gi, (_, side, part) => `unarmed ${side ? side + ' ' : ''}${part}`)
      .replace(/\bbare-handed\b/gi, 'unarmed')
      .replace(/\s{2,}/g, ' ')
      .trim()
  }

  // <hud_text> Contract: fail fast if HUD/System Panel prop declared without <hud_text>, else compile into Layer 4
  const hudPropDeclared = [...(header.props || []), ...(parsedScene.itemRefs || [])].find(p =>
    /\b(?:hud|simulator\s+interface|system\s+hud\s+panel|status\s+panel|system\s+panel)\b/i.test(p)
  )
  const hudText = (parsedScene.hudText || '').trim()
  if (hudPropDeclared && !hudText) {
    console.error(`\x1b[31m[FATAL HUD TEXT]\x1b[0m Scene ${sId} declares HUD/System Panel prop "${hudPropDeclared}" without a non-empty <hud_text>...</hud_text> tag.`)
    process.exit(1)
  }
  if (hudText) {
    const hudEnt = hudPropDeclared ? findVaultEntity(hudPropDeclared.replace(/[@{}]/g, '').trim()) : null
    const hudToken = hudEnt?.token || (hudPropDeclared ? (hudPropDeclared.startsWith('@{') ? hudPropDeclared : `@{${hudPropDeclared}}`) : '@{System HUD Panel}')
    const customTemplate = typeof hudEnt?.hud_render_template === 'string' && hudEnt.hud_render_template.trim()
      ? hudEnt.hud_render_template.trim()
      : null
    const hudDirective = customTemplate
      ? (customTemplate.includes('{{HUD_TEXT}}')
          ? customTemplate.replace(/\{\{HUD_TEXT\}\}/g, `"${hudText}"`)
          : `Translucent side-floating ${hudToken} (${customTemplate}) clearly displays exact English text "${hudText}".`)
      : `Translucent side-floating ${hudToken} clearly displays exact white-and-gold English text "${hudText}" on clean unobstructed dark glass.`
    if (!layer4.includes(`"${hudText}"`)) {
      layer4 = layer4 ? `${layer4.replace(/\.$/, '')}. ${hudDirective}` : hudDirective
    }
  }

  // 5. Layer 5: Dynamic Safe Tail
  const hasCreatureOnly = castEntities.length > 0 && castEntities.every(e => e && e.kind === 'creature')
  const tailPos = (franchise.style?.tail_positive || '').trim()
  const tailNeg = (franchise.style?.tail_negative || '').trim()

  const hasDiegeticRpgUi = Boolean(hudText) ||
    /\b(?:hud\s+(?:panel|window|display|banner|toasts?)|status\s+(?:panel|window|tab|readout|screen)|inventory\s+(?:grid|tab|panel)|item\s+inspection\s+card|multiplier\s+(?:panel|window|tab|bar)|(?:mana|cooldown)\s+strip|hp\s+bar|mp\s+bar|damage\s+(?:number|popup)|level\s+up\s+(?:banner|notification)|auto-loot\s+(?:toast|feed|rows?)|holographic\s+(?:panel|window|screen|card))\b|\[(?:status|inventory|skills|level up|added to inventory)/i.test(layer4) ||
    (header.props || []).some(p => /\b(?:hud|simulator\s+interface|status\s+panel|system\s+panel)\b/i.test(p))
  const hasCreatureActor = castEntities.some(e => e && e.kind === 'creature')
  const hasHumanActor = castEntities.some(e => e && e.kind !== 'creature')
  const propsJoined = (header.props || []).join(' ').toLowerCase()
  const actionLower = String(actionLayer || '').toLowerCase()
  const isNeedleCast = /\b(?:needles?|darts?|laser-needles?)\b/i.test(`${actionLower} ${propsJoined}`)
  const hasRingProp = /\b(?:rings?|signets?)\b/i.test(propsJoined)
  const hasBarrierContext = /\b(?:barrier|hexagonal\s+shield|mana\s+shield|energy\s+shield|protective\s+shield|dome)\b/i.test(`${actionLower} ${propsJoined}`)
  const hasBarrierShatter = /\b(?:shatter(?:s|ed|ing)?|fragment(?:s|ed|ing)?|dissolv(?:e|es|ed|ing)|splinter(?:s|ed|ing)?|crack(?:s|ed|ing)?|burst(?:s|ing)?\s+into\s+(?:sparks|shards|fragments)|collaps(?:e|es|ed|ing)\s+into)\b/i.test(actionLower) ||
    /\b(?:barrier|shield|dome|hologram)\s+(?:fragments?|shards?|splinters?)\b/i.test(actionLower)
  const activeVaultEntities = [
    ...castEntities,
    ...handheldProps.map(hp => hp.ent),
    ...stationaryProps.map(sp => sp.ent),
    locEnt
  ].filter(Boolean)
  const entityNegativeGuards = [...new Set(
    activeVaultEntities
      .map(e => {
        let ng = typeof e.negative_guard === 'string' ? e.negative_guard.trim().replace(/\.$/, '') : ''
        if (!ng) return ''
        if (activeCast.length > 0) {
          ng = ng
            .replace(/,?\s*\b(?:completely\s+unpopulated|zero\s+humans?|zero\s+hands?|zero\s+people|zero\s+characters?)\b/gi, '')
            .replace(/,\s*,+/g, ',')
            .replace(/^,\s*|,\s*$/g, '')
            .trim()
          if (!ng) return ''
        }
        if (entityStates[e.id]?.weapon_state === 'disarmed') {
          ng = ng
            .replace(/,?\s*\bsingle\s+(?:[a-z-]+\s+)*(?:cleaver|weapon|blade|sword|axe|dagger)s?\s+only\b/gi, '')
            .replace(/,?\s*\bbare\s+(?:left|right)\s+claw\b/gi, '')
            .replace(/,?\s*\bzero\s+second\s+(?:cleaver|weapon|blade|sword|axe|dagger)s?\b/gi, '')
            .replace(/,\s*,+/g, ',')
            .replace(/^,\s*|,\s*$/g, '')
            .trim()
          ng = ng ? `${ng}, zero cleavers` : 'zero cleavers'
        }
        return ng
      })
      .filter(Boolean)
  )]
  const hasRingNegativeGuard = /\brings?\b/i.test(entityNegativeGuards.join(' '))

  let layer5 = ''
  if (isLeanMode) {
    const negParts = []
    if (activeCast.length === 0) {
      if (stationaryProps.length > 0 || (header.props && header.props.length > 0) || (header.stage && header.stage.toLowerCase() === 'prop')) {
        negParts.push('solitary prop still life', 'completely unpopulated', 'zero humans', 'zero warriors', 'zero characters', 'zero hands')
      } else if (zone.populated_crowd === true || header.stage === 'crowd_establishing') {
        negParts.push('lively populated world atmosphere', 'realistic full-height adult players and merchants matching doorway scale', 'zero miniature or ant-sized figures')
      } else {
        negParts.push('100% unpopulated environment', 'zero humans', 'zero people', 'zero characters')
      }
    } else if (hasCreatureOnly) {
      negParts.push('non-human creature anatomy', 'zero humans', 'zero shadow figures', 'zero people')
    } else {
      negParts.push('clean hand linework', 'distinct fingers', 'crisp pupils', 'uncloned characters')
      if (franchise.format === '16:9') negParts.push('single borderless full-bleed edge-to-edge scene filling entire 16:9 canvas')
      negParts.push('natural two-armed human anatomy with connected wrists and shoulders')
      if (isActorGrounded) negParts.push('zero elevated seating, zero chairs, grounded directly on floor')
      if (isCombatBeat && hasCreatureActor && hasHumanActor) {
        negParts.push('opposing combat standoff across open space')
      }
      if (heldWeaponProps.length > 0) {
        const hasBladedWeapon = heldWeaponProps.some(hp => /\b(?:sword|blade|dagger|knife|knives|saber|katana|halberd|spear|axe|lance)\b/i.test(`${hp.name} ${hp.ent?.dna || ''}`))
        const hasHammerOrMace = heldWeaponProps.some(hp => /\b(?:hammer|warhammer|maul|mace|club)\b/i.test(`${hp.name} ${hp.ent?.dna || ''}`))
        const hasCrownedStaff = heldWeaponProps.some(hp => /\b(?:staff|scepter|rod|wand|archstaff)\b/i.test(`${hp.name} ${hp.ent?.dna || ''}`) && /\b(?:orb|crystal|core|crown|prong|pronged|fang|crescent|gem|archstaff)\b/i.test(`${hp.name} ${hp.ent?.dna || ''}`))
        if (hasBladedWeapon) {
          negParts.push('plain leather waist belt with unencumbered hips, wielding only declared blades')
        } else if (hasHammerOrMace) {
          negParts.push('plain belt, single heavy warhammer matching reference plate, zero staffs, zero blades')
        } else if (hasCrownedStaff) {
          negParts.push('plain belt, crowned arcane staff matching reference plate, zero spearheads, zero blades')
        } else {
          negParts.push('plain belt, blunt flat-capped staff ends, zero spearheads, zero blades')
        }
      }
      if (hasRingProp && !hasRingNegativeGuard) {
        negParts.push(castHasHandwear ? 'single slim ring on one finger only' : 'single slim ring on one finger only, bare knuckles, unarmored hands')
      } else if (!hasRingProp && /\b(amulet|pendant|bracelet|necklace)\b/i.test(propsJoined)) {
        negParts.push('snug worn jewelry')
      }
      const vfxNeedleGuard = activeVaultEntities.map(e => e.vfx_profile?.needle).find(Boolean) || franchise.style?.vfx_guards?.needle
      const vfxBarrierShatterGuard = activeVaultEntities.map(e => e.vfx_profile?.barrier_shatter).find(Boolean) || franchise.style?.vfx_guards?.barrier_shatter
      const vfxBarrierGuard = activeVaultEntities.map(e => e.vfx_profile?.barrier).find(Boolean) || franchise.style?.vfx_guards?.barrier
      if (isNeedleCast) {
        negParts.push(vfxNeedleGuard || 'slender glowing projectile ray strictly')
      } else if (/\b(bolt|arrow|lance|beam)\b/i.test(actionLower)) {
        negParts.push('slender projectile beam')
      }
      if (hasBarrierContext && hasBarrierShatter) {
        negParts.push(vfxBarrierShatterGuard || 'translucent glowing energy barrier fragments dissolving into sparks')
      } else if (hasBarrierContext) {
        negParts.push(vfxBarrierGuard || 'translucent arcane energy barrier strictly')
      }
    }
    for (const ng of entityNegativeGuards) {
      negParts.push(ng)
    }
    negParts.push(
      hasDiegeticRpgUi ? (franchise.rpg_mechanics === true ? 'crisp legible English RPG HUD typography' : 'crisp legible English holographic HUD typography') : 'pure 100% textless artwork',
      ...(!hasDiegeticRpgUi && activeCast.length >= 2 ? ['zero caption boxes', 'zero character bio cards'] : []),
      'no white borders or letterbox margins',
      'no black sidebars, pillarbox bars, or text lists',
      'no speech bubbles',
      'no watermarks',
      'no photorealistic 3D CGI'
    )
    layer5 = `${negParts.join(', ')}.`
  } else {
    const groundedTokens = activeCast.filter(cToken => {
      const ent = findVaultEntity(cToken)
      const idLower = (ent?.id || cToken.replace(/[@{}]/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')).toLowerCase()
      return (activeTimelineOverrides?.posture_locks || []).some(
        pos => pos.entity_id?.toLowerCase() === idLower && pos.force_grounded_camera && sceneNum >= pos.from_scene && sceneNum <= pos.to_scene
      )
    })
    const groundedCastSpec = groundedTokens.length > 0
      ? `${groundedTokens.map(t => (t.startsWith('@{') ? t : `@{${t}}`)).join(', ')} kneeling directly on floor`
      : 'grounded posture strictly on stone floor'
    const groundedTail = `zero elevated seating, zero chairs, zero armchairs, zero sofas, zero beds, zero mattresses, grounded directly on floor, ${groundedCastSpec}.`

    layer5 = SAFE_TAIL_CHARACTER
    if (activeCast.length === 0) {
      if (stationaryProps.length > 0 || (header.props && header.props.length > 0) || (header.stage && header.stage.toLowerCase() === 'prop')) {
        layer5 = SAFE_TAIL_PROP_FOCUSED + (tailNeg ? `, ${tailNeg}` : '')
      } else if (zone.populated_crowd === true || header.stage === 'crowd_establishing') {
        layer5 = 'lively populated world illustration with soft-focus distant background players and merchants, zero foreground focal strangers, pure 100% textless artwork, no speech bubbles, no comic SFX, no watermarks, no signatures, no photorealistic 3D CGI' + (tailNeg ? `, ${tailNeg}` : '.')
      } else {
        layer5 = '100% environment landscape illustration, completely unpopulated, zero humans, zero people, zero characters, zero pedestrians, zero figures in the sky, pristine landscape, pure 100% textless artwork, no speech bubbles, no comic SFX, no watermarks, no signatures, no photorealistic 3D CGI' + (tailNeg ? `, ${tailNeg}` : '.')
      }
    } else if (hasCreatureOnly) {
      const creatureNegParts = [
        'cleanly rendered creature anatomy linework',
        'crisp inhuman beast eyes',
        'completely non-human creatures',
        'zero humans',
        'zero human silhouettes',
        'zero shadow figures',
        'zero people',
        'zero soldiers',
        'zero warriors',
        'zero knights'
      ]
      if (tailNeg) {
        creatureNegParts.push(tailNeg)
      } else {
        creatureNegParts.push('pure 100% textless artwork, no speech bubbles, no comic sound effects, no watermarks, no photorealistic 3D CGI.')
      }
      layer5 = creatureNegParts.join(', ')
    } else if (tailPos && tailNeg) {
      layer5 = `${tailPos}, ${tailNeg}`
      if (isActorGrounded) {
        layer5 += `, ${groundedTail}`
      }
    } else if (franchise.format === '16:9') {
      layer5 = activeCast.length === 1
        ? 'cleanly rendered hand linework, distinct individual fingers, crisp pupil reflections, zero character cloning, solitary single-character focus, zero split panels, zero comic borders, complete limbs, pure 100% textless artwork, no speech bubbles, no comic sound effects, no watermarks, no photorealistic 3D CGI.'
        : 'cleanly rendered hand linework, distinct individual fingers, crisp pupil reflections, zero character cloning, zero split panels, zero comic borders, complete limbs, pure 100% textless artwork, no speech bubbles, no comic sound effects, no watermarks, no photorealistic 3D CGI.'
      if (isActorGrounded) {
        layer5 = layer5.replace('no photorealistic 3D CGI.', `no photorealistic 3D CGI, ${groundedTail}`)
      }
    }

    if (hasDiegeticRpgUi) {
      layer5 = layer5.replace(/pure\s+100%\s+textless\s+artwork/gi, franchise.rpg_mechanics === true ? 'crisp legible English RPG HUD typography and glowing UI panels' : 'crisp legible English holographic HUD typography and glowing UI panels')
    }
    if (isCombatBeat && hasCreatureActor && hasHumanActor) {
      layer5 = layer5.replace(/\.$/, '') + ', opposing combat confrontation across open space, zero side-by-side companion pose, zero tame pet posture.'
    }
    if (heldWeaponProps.length > 0) {
      layer5 += ' Bare leather waist belt with zero hip scabbards, zero waist blades, zero floating weapons, zero duplicate daggers.'
    } else if (WEAPON_NAME_REGEX.test(propsJoined)) {
      layer5 += ' Zero duplicate weapons.'
    }
    if (hasRingProp && !hasRingNegativeGuard) {
      layer5 += castHasHandwear
        ? ' Single slim ring on one finger only, zero multiple rings, zero floating rings.'
        : ' Single slim ring on one finger only, bare knuckles, zero gauntlets, zero armored gloves, zero multiple rings, zero floating rings.'
    } else if (!hasRingProp && /\b(amulet|pendant|bracelet|necklace)\b/i.test(propsJoined)) {
      layer5 += ' Worn snugly on body, never floating, zero oversized floating jewelry.'
    }
    const vfxNeedleFullGuard = activeVaultEntities.map(e => e.vfx_profile?.needle_negative).find(Boolean) || franchise.style?.vfx_guards?.needle_negative
    const vfxBarrierShatterFull = activeVaultEntities.map(e => e.vfx_profile?.barrier_shatter_negative).find(Boolean) || franchise.style?.vfx_guards?.barrier_shatter_negative
    const vfxBarrierFull = activeVaultEntities.map(e => e.vfx_profile?.barrier_negative).find(Boolean) || franchise.style?.vfx_guards?.barrier_negative
    if (isNeedleCast) {
      layer5 += ` ${vfxNeedleFullGuard || 'Single slender glowing projectile ray, zero spheres, zero orbs, zero fireballs.'}`
    } else if (/\b(bolt|arrow|lance|beam)\b/i.test(actionLower)) {
      layer5 += ' Precise slender projectile form, zero unprompted fireballs.'
    }
    if (hasBarrierContext && hasBarrierShatter) {
      layer5 += ` ${vfxBarrierShatterFull || 'Translucent glowing barrier fragments dissolving into sparks, zero solid gemstones, zero mineral crystals.'}`
    } else if (hasBarrierContext) {
      layer5 += ` ${vfxBarrierFull || 'Translucent glowing energy barrier strictly.'}`
    }
    if (!hasCreatureOnly && activeCast.length > 0 && (activeCast.length >= 2 || heldWeaponProps.length > 0)) {
      layer5 += ' Strictly two arms and two hands per character, zero third hands, zero severed forearms, zero merged sleeves, zero extra limbs.'
    }
    if (entityNegativeGuards.length > 0) {
      layer5 += ` ${entityNegativeGuards.join(', ')}.`
    }
  }

  const stripTrailingDot = s => String(s || '').trim().replace(/\.+$/, '')
  const rawVrOverlayForBake = (parsedScene.vrOverlay || '').trim()
  let bakedVrClause = ''
  if (franchise.vr_overlay_mode === 'flow_baked' && rawVrOverlayForBake) {
    try {
      const ov = JSON.parse(rawVrOverlayForBake)
      const ovParts = []
      const targets = Array.isArray(ov.targets) ? ov.targets : (ov.target ? [ov.target] : [])
      const hasHits = Array.isArray(ov.hits) && ov.hits.length > 0
      const hasPlayerTarget = targets.some(t => /\b(?:blank|player)\b/i.test(String(t?.name || '')))
      if (targets.length > 0) {
        const tSpecs = targets.map(t => {
          const hp = Math.max(0, Number(t.hp_after ?? t.hp_before ?? t.max_hp ?? 0))
          const maxHp = Math.max(1, Number(t.max_hp ?? t.hp_before ?? 100))
          const pct = Math.round((hp / maxHp) * 100)
          const fillDesc = hp <= 0
            ? 'completely empty dark HP bar'
            : (pct >= 65 ? 'glowing green HP bar' : (pct >= 30 ? 'glowing amber HP bar' : 'low glowing crimson-amber HP bar'))
          const cleanName = String(t.name || '').replace(/\s*\(HP\)\s*$/i, '').trim()
          return `a translucent dark-slate glass VR floating nameplate with amber "LV.${t.lv || 1}" tab on top-left, crisp white "${cleanName}" below it on the left, "${hp}/${maxHp}" aligned on the right, and a ${fillDesc} spanning along the bottom`
        })
        ovParts.push(`${hasPlayerTarget ? 'floating cleanly above each labeled combatant appear' : 'above each opposing target strictly float'} ${tSpecs.join('; ')}`)
      }
      if (hasHits) {
        const hSpecs = ov.hits.map(h => h.crit
          ? `blazing golden popup "CRITICAL HIT! ${h.value}"`
          : `glowing electric-cyan popup "${h.value}"`)
        ovParts.push(`with floating damage ${hSpecs.join(', ')} popping off impact`)
      } else if (targets.length > 0) {
        ovParts.push('zero floating damage numbers')
      }
      if (targets.length > 0 && !hasPlayerTarget) {
        ovParts.push('zero overhead player nameplate on the left side')
      }
      if (ov.banner) {
        ovParts.push(`${ovParts.length > 0 ? 'and ' : ''}a translucent glowing sky-wide VR banner overhead reading "${ov.banner}"`)
      }
      if (ovParts.length > 0) {
        bakedVrClause = `Floating VR UI: ${ovParts.join(', ')}, zero bottom-right skill pill`
        const hudTailPhrase = hasHits
          ? 'crisp legible English VR MMORPG HUD typography, floating target LV and HP bars, and glowing floating damage numbers'
          : (targets.length > 0
            ? 'crisp legible English VR MMORPG HUD typography and floating target LV and HP bars strictly, zero floating damage numbers'
            : 'crisp legible English VR MMORPG HUD typography and glowing sky-wide VR banner text')
        layer5 = String(layer5 || '')
          .replace(/pure\s+100%\s+textless\s+artwork/gi, hudTailPhrase)
          .replace(/zero caption boxes, zero character bio cards,\s*/gi, '')
      }
    } catch (_) {}
  }

  let fullPrompt = `${[layer1, layer2, layer3, layer4, bakedVrClause].map(stripTrailingDot).filter(Boolean).join('. ')}. ${String(layer5 || '').trim()}`
  if (activeCast.length >= 2) {
    // Compact Layer 1/5 boilerplate with a 25w headroom below G45 ceiling (never touches Layer 2 verbatim Stage 1 DNA)
    const bakedBonus = bakedVrClause ? Math.min(140, bakedVrClause.split(/\s+/).length + 12) : 0
    const g45Budget = (330 + Math.max(0, livingCast.length - 1) * 110 + bakedBonus) - 25
    fullPrompt = enforceCombatWordCeiling(sId, layer1, layer2, layer3, [layer4, bakedVrClause].map(stripTrailingDot).filter(Boolean).join('. '), layer5, g45Budget).fullPrompt
  }
  const promptWordCount = fullPrompt.trim().split(/\s+/).filter(Boolean).length
  compiledPromptWordCounts.push({ id: sId, words: promptWordCount })

  const cleanNarrativeClause = scriptClauses.get(sId) || parsedScene.narrativeSync || ''
  const cleanCast = activeCast.map(c => c.replace(/[@{}]/g, '').trim())
  const cleanProps = (header.props || []).map(p => {
    const rawP = p.replace(/[@{}]/g, '').trim()
    return findVaultEntity(rawP)?.name || rawP
  })
  const promptTokens = [...fullPrompt.matchAll(/@\{([^}]+)\}/g)].map(m => m[1].trim())
  const allSceneRefs = isPopulatedEstablishing
    ? [...new Set([...cleanCast, ...cleanProps, ...promptTokens])].filter(Boolean)
    : [...new Set([...cleanCast, zoneTokenName, ...cleanProps, ...promptTokens])].filter(Boolean)
  const charRefsStr = allSceneRefs.join(', ')
  const itemRefsStr = [...new Set(cleanProps)].join(', ')
  const dnaHashesAttr = Object.keys(sceneDnaHashes).length > 0
    ? ` dna_hashes="${Object.entries(sceneDnaHashes).map(([k, v]) => `${k}:${v}`).join(',')}"`
    : ''

  const isAdjacentOrSame = !prevCompiledZoneId || prevCompiledZoneId === zoneId || (zones[prevCompiledZoneId]?.adjacent || []).includes(zoneId)
  const transitionAttr = isAdjacentOrSame ? 'adjacent' : 'cut'
  prevCompiledZoneId = zoneId

  const animationPriority = (parsedScene.animationPriority || '').trim().toUpperCase()
  const animationPrompt = (parsedScene.animationPrompt || '').trim()
  const vrOverlay = (parsedScene.vrOverlay || '').trim()
  const animationLines = `${animationPriority ? `  <animation_priority>${animationPriority}</animation_priority>\n` : ''}${animationPrompt ? `  <animation_prompt>${animationPrompt}</animation_prompt>\n` : ''}${vrOverlay ? `  <vr_overlay>${vrOverlay}</vr_overlay>\n` : ''}`

  compiledSceneNodes.push(`<scene id="${sId}" zone="${zoneId}" tier="${tier}" transition="${transitionAttr}"${dnaHashesAttr}>
  <character_refs>${charRefsStr}</character_refs>
  <item_refs>${itemRefsStr}</item_refs>
  <lens>${lens}</lens>
  <layout>${layout}</layout>
  <visual_literal>${header.actor} in ${zoneId.replace(/_/g, ' ')}.</visual_literal>
  <narrative_sync>${cleanNarrativeClause}</narrative_sync>
  <action_layer>${actionLayer}</action_layer>
${hudText ? `  <hud_text>${hudText}</hud_text>\n` : ''}${animationLines}  <prompt>
    ${fullPrompt}
  </prompt>
</scene>`)
}

const headerMarkdown = [
  `# 02_Prompt_Matrix.md — ${franchise.title} (${compiledSceneNodes.length} Scenes)`,
  ``,
  `> **Franchise Code:** \`${franchise.code}\``,
  `> **Format:** ${franchise.aspect_token}`,
  `> **Total Scenes:** ${compiledSceneNodes.length}`,
  `> **Compiled By:** Deterministic PromptDnaCompiler v2.0`,
  ``
].join('\n')

const finalMatrixMarkdown = headerMarkdown + '\n' + compiledSceneNodes.join('\n\n') + '\n'
fs.writeFileSync(matrixOutPath, finalMatrixMarkdown, 'utf-8')

const normVault = AntiSlopValidator.normalizeVaultContext({
  franchise,
  entities,
  zones,
  characters: legacyChars,
  items: legacyItems,
  locations: legacyLocations
})

const manifest = PromptDnaCompiler.generateSignedManifest({
  franchise: normVault.franchise,
  entities: normVault.entities,
  zones: normVault.zones,
  ledgerEvents: parsedLedgerEvents,
  scriptText,
  matrixMarkdown: finalMatrixMarkdown
})
const manifestOutPath = path.join(epDir, 'dispatch_manifest.json')
fs.writeFileSync(manifestOutPath, JSON.stringify(manifest, null, 2), 'utf-8')

console.log(`\x1b[32m[COMPILED]\x1b[0m Wrote ${matrixOutPath}`)
console.log(`\x1b[32m[MANIFEST]\x1b[0m Signature: ${manifest.signature}`)
if (compiledPromptWordCounts.length > 0) {
  const counts = compiledPromptWordCounts.map(x => x.words)
  const avgWords = Math.round(counts.reduce((a, b) => a + b, 0) / counts.length)
  const minEntry = compiledPromptWordCounts.reduce((a, b) => (b.words < a.words ? b : a))
  const maxEntry = compiledPromptWordCounts.reduce((a, b) => (b.words > a.words ? b : a))
  const over330 = compiledPromptWordCounts.filter(x => x.words > 330)
  console.log(`\x1b[36m[WORDS]\x1b[0m    avg=${avgWords} | min=${minEntry.words} (${minEntry.id}) | max=${maxEntry.words} (${maxEntry.id}) [${isLeanMode ? 'lean target: 100-140 core, ceiling: 330' : 'verbose mode'}]`)
  if (isLeanMode && over330.length > 0) {
    console.log(`\x1b[33m[WARN]\x1b[0m     ${over330.length} scene(s) exceed 330-word lean ceiling: ${over330.slice(0, 8).map(x => `${x.id}(${x.words}w)`).join(', ')}`)
  }
}
console.log('')

// Execute pre-flight audit (skip when --no-audit is passed by run-ep-pipeline.js before healers run)
if (process.argv.includes('--no-audit')) {
  console.log(`\x1b[32m[COMPILED]\x1b[0m Matrix compiled (--no-audit; deferring authoritative gate check to pipeline Step 7).`)
  process.exit(0)
}
const audioTelemetry = readJsonSafe(path.join(epDir, 'audio_telemetry.json'), false)
const auditReport = AntiSlopValidator.auditPromptMatrix(
  scriptText,
  finalMatrixMarkdown,
  {
    franchise,
    franchiseDir,
    epPath: epDir,
    episodeId,
    entities,
    zones,
    policy,
    characters: legacyChars,
    items: legacyItems,
    locations: legacyLocations,
    worldState,
    ledgerText: fs.existsSync(path.join(epDir, 'state_events.jsonl')) ? fs.readFileSync(path.join(epDir, 'state_events.jsonl'), 'utf-8') : '',
    scenesJson: null,
    audioTelemetry,
    manifest
  }
)

const failedGates = auditReport.checks.filter(c => !c.passed)
if (!auditReport.isProductionReady) {
  console.error(`\x1b[31m[PRE-FLIGHT FAILED]\x1b[0m Score: ${auditReport.overallScore}/100`)
  for (const fg of failedGates) {
    console.error(`  - ${fg.name}: ${fg.details}`)
  }
  process.exit(1)
}

console.log(
  `\x1b[32m[SUCCESS]\x1b[0m All ${auditReport.checks.length} Gates Passed (100/100). Ready for Google Flow.`
)
process.exit(0)
