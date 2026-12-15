#!/usr/bin/env node
/**
 * studio/scripts/init-world-state.js
 *
 * Universal Studio Episodic World State Scaffolder & Consistency Lock (v1.0).
 * Generates an immutable world_state.json for an episode, locking:
 *   1. Timeline lighting modes (decoupled from static zone canons)
 *   2. Character wardrobe locks (preventing intra-episode outfit flipping)
 *   3. Prop container & form schemas (preventing prop morphing)
 *   4. Zone destruction lifecycles (preventing spatial amnesia after demolition)
 *
 * Usage:
 *   node studio/scripts/init-world-state.js <franchiseId> <episodeId> [--force] [--json]
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { PromptDnaCompiler } from '../server/services/promptDnaCompiler.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../')

const args = process.argv.slice(2)
const isForce = args.includes('--force')
const jsonOnly = args.includes('--json')
const positionalArgs = args.filter(a => !a.startsWith('--'))
const franchiseId = positionalArgs[0]
const episodeId = positionalArgs[1]

if (!franchiseId || !episodeId) {
  console.error('\x1b[31m[ERROR]\x1b[0m Usage: node studio/scripts/init-world-state.js <franchiseId> <episodeId> [--force] [--json]')
  process.exit(1)
}

const franchiseDir = path.resolve(projectRoot, '01_Franchises', franchiseId)
const epDir = path.resolve(franchiseDir, episodeId)
const scriptPath = path.join(epDir, '01_Episode_Script.md')
const worldStatePath = path.join(epDir, 'world_state.json')

if (!fs.existsSync(scriptPath)) {
  console.error(`\x1b[31m[FATAL]\x1b[0m Script file not found: ${scriptPath}`)
  process.exit(1)
}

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
const items = readJsonSafe(path.join(franchiseDir, 'character_vault/items.json'), false)?.items || []

const scriptText = fs.readFileSync(scriptPath, 'utf-8')
const scriptClauses = PromptDnaCompiler.parseScriptClauses(scriptText)

// Helper: resolve vault entity by id, name, token, or alias
const findEntity = (rawKey = '') => {
  const clean = String(rawKey || '').replace(/^@\{?|\}?$/g, '').trim().toLowerCase()
  if (!clean) return null
  const slug = clean.replace(/[^a-z0-9]+/g, '_')
  if (entities[clean]) return entities[clean]
  if (entities[slug]) return entities[slug]
  return Object.values(entities).find(e =>
    (e.id && (e.id.toLowerCase() === clean || e.id.toLowerCase() === slug)) ||
    (e.name && e.name.toLowerCase() === clean) ||
    (e.token && e.token.replace(/^@\{|\}$/g, '').toLowerCase() === clean) ||
    (e.aliases || []).some(a => a.toLowerCase() === clean)
  ) || null
}

// Parse Staging Headers (supports both @{Prop} and explicit inline @{Owner}:@{Prop})
const headerRegex = /\[(IMG_\d+)\][^\n]*\n?\s*<!--\s*ZONE:\s*([^|]+?)\s*\|\s*STAGE:\s*([^|]+?)\s*\|\s*ACTOR:\s*([^|]+?)\s*\|\s*CAST:\s*\[([^\]]*)\]\s*\|\s*PROPS:\s*\[([^\]]*)\]/gi
const scriptHeaders = new Map()
const activeCharacters = new Set()
const activeProps = new Set()
const activeZones = new Set()

let hm
while ((hm = headerRegex.exec(scriptText)) !== null) {
  const zone = hm[2].trim()
  const cast = hm[5].split(',').map(s => s.trim().replace(/^@\{?|\}?$/g, '')).filter(Boolean)
  const propBindings = PromptDnaCompiler.parsePropBindings(hm[6])
  const props = propBindings.map(b => b.prop)

  scriptHeaders.set(hm[1].toUpperCase(), {
    zone,
    stage: hm[3].trim(),
    actor: hm[4].trim(),
    cast,
    props,
    propBindings
  })

  if (zone) activeZones.add(zone)
  cast.forEach(c => activeCharacters.add(c))
  props.forEach(p => activeProps.add(p))
}

// 1. Detect timeline cues across scenes (respecting zone-level interior/subterranean lighting)
const sceneIds = [...scriptClauses.keys()]
const isLockedZoneLighting = lighting => PromptDnaCompiler.INTERIOR_OR_SUBTERRANEAN_LIGHTING.has(lighting) || /^(?:interior|subterranean|obsidian_void|void|mindscape|astral)/i.test(String(lighting || ''))

const firstExteriorScene = sceneIds.find(sId => {
  const zId = scriptHeaders.get(sId)?.zone
  const zLight = zId && zones[zId]?.lighting
  return zLight && !isLockedZoneLighting(zLight)
})
const firstZoneId = scriptHeaders.get(sceneIds[0])?.zone
const initialExteriorLighting = (firstExteriorScene && zones[scriptHeaders.get(firstExteriorScene)?.zone]?.lighting) ||
  (firstZoneId && zones[firstZoneId]?.lighting && !isLockedZoneLighting(zones[firstZoneId].lighting) ? zones[firstZoneId].lighting : null)

const timelineShifts = []
let currentLighting = initialExteriorLighting || 'bright_morning_sunlight'
let currentShiftStart = sceneIds[0] || 'IMG_001'
let detectedExteriorCue = false

// Mask registered character/entity proper names & aliases so surnames like "Vaelen Dusk" or "Lady Dawn" never trigger lighting shifts
const entityProperNames = Object.values(entities)
  .flatMap(e => [e.name, ...(Array.isArray(e.aliases) ? e.aliases : [])])
  .map(n => String(n || '').trim().toLowerCase())
  .filter(n => n.length >= 3)
  .sort((a, b) => b.length - a.length)
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const entityNameMaskRe = entityProperNames.length
  ? new RegExp(`\\b(?:${entityProperNames.map(escapeRe).join('|')})\\b`, 'gi')
  : null

for (let i = 0; i < sceneIds.length; i++) {
  const sId = sceneIds[i]
  const h = scriptHeaders.get(sId)
  const zLight = h?.zone && zones[h.zone]?.lighting
  if (zLight && isLockedZoneLighting(zLight)) {
    // Subterranean/interior/nocturnal zones retain their canonical zone lighting
    continue
  }

  const clause = scriptClauses.get(sId) || ''
  const cLower = entityNameMaskRe ? clause.toLowerCase().replace(entityNameMaskRe, ' ') : clause.toLowerCase()

  let detected = null
  if (/(?<!before\s)(?<!at\s)(?<!until\s)(?<!till\s)(?<!survive\s)(?<!by\s)\b(?:morning\s+sunlight|early\s+morning|sunrise|dawn|breakfast|waking\s+up)\b/i.test(cLower)) {
    detected = 'bright_morning_sunlight'
  } else if (/(?<!-)(?<!before\s)\b(?:night(?!\s+fell)|midnight(?!\s*-(?:navy|blue|indigo|black|purple))|evening\s+sky|dark\s+night|under\s+the\s+stars)\b/i.test(cLower)) {
    detected = 'night_floodlit'
  } else if (/\b(?:sunset|dusk|twilight)\b/i.test(cLower)) {
    detected = 'dusk'
  }

  if (detected) {
    detectedExteriorCue = true
    if (detected !== currentLighting) {
      if (i > 0) {
        timelineShifts.push({
          from_scene: currentShiftStart,
          to_scene: sceneIds[Math.max(0, i - 1)],
          lighting: currentLighting
        })
      }
      currentLighting = detected
      currentShiftStart = sId
    }
  }
}

if (sceneIds.length > 0 && timelineShifts.length > 0) {
  timelineShifts.push({
    from_scene: currentShiftStart,
    to_scene: sceneIds[sceneIds.length - 1],
    lighting: currentLighting
  })
}

const resolvedDefaultLighting = initialExteriorLighting ||
  (detectedExteriorCue ? currentLighting : (firstZoneId && zones[firstZoneId]?.lighting ? zones[firstZoneId].lighting : 'day_sunlit'))

// 2. Build wardrobe locks from entities
const wardrobeLocks = {}
for (const charName of activeCharacters) {
  const clean = charName.toLowerCase()
  const ent = Object.values(entities).find(e =>
    (e.name && e.name.toLowerCase() === clean) ||
    (e.id && e.id.toLowerCase() === clean) ||
    (e.token && e.token.toLowerCase().includes(clean))
  )

  if (ent) {
    const defaultOutfit = (ent.outfits && typeof ent.outfits.default === 'string') ? ent.outfits.default.trim() : ''
    const outfitMatch = (ent.dna || ent.dna_prompt_anchor || ent.visual_dna || '').match(/wearing ([^,.]+)/i)
    wardrobeLocks[ent.id || clean] = defaultOutfit || (outfitMatch ? outfitMatch[1].trim() : (ent.visual_dna ? ent.visual_dna.trim() : 'clean signature standard attire'))
  }
}

// 3. Build held props schemas
const heldProps = {}
// Always include registered items from character_vault/items.json active for this episode
if (Array.isArray(items)) {
  for (const it of items) {
    const itName = it.name || it.token?.replace(/[@{}]/g, '') || ''
    if (itName && (activeProps.has(itName) || (it.episodes && it.episodes.includes(episodeId)))) {
      const clean = it.id || itName.toLowerCase().replace(/[^a-z0-9_]/g, '_')
      heldProps[clean] = {
        canonical_name: itName,
        container: it.container !== undefined ? it.container : null,
        visual_form: it.visual_dna || it.description || it.dna || 'canonical prop artifact',
        notes: `Locked across all episode scenes: ${itName}.`
      }
    }
  }
}
for (const propName of activeProps) {
  const clean = propName.toLowerCase().replace(/[^a-z0-9_]/g, '_')
  const ent = Object.values(entities).find(e =>
    (e.name && e.name.toLowerCase() === propName.toLowerCase()) ||
    (e.id && e.id.toLowerCase() === clean)
  )

  heldProps[clean] = {
    canonical_name: propName,
    container: ent?.container !== undefined ? ent.container : null,
    visual_form: ent?.visual_dna || ent?.description || 'canonical prop artifact',
    notes: 'Locked across all episode scenes. Do not substitute with vials or bottles unless explicitly scripted.'
  }
}

// 4. Detect destruction milestones
const zoneLifecycles = {}
const DESTRUCTION_KEYWORDS = /\b(?:turned\s+into\s+fine\s+dust|reduced\s+to\s+fine\s+dust|vaporized|cratered\s+into\s+dust|demolished\s+to\s+dust|collapsed\s+into\s+rubble|flattened\s+into\s+a\s+crater)\b/i

for (let i = 0; i < sceneIds.length; i++) {
  const sId = sceneIds[i]
  const clause = scriptClauses.get(sId) || ''
  if (DESTRUCTION_KEYWORDS.test(clause)) {
    const header = Array.from(scriptHeaders?.entries?.() || []).find(([k]) => k === sId)?.[1]
    const zId = header?.zone || Object.keys(zones)[0]
    zoneLifecycles[zId] = [
      {
        from_scene: 'IMG_001',
        to_scene: sId,
        state: 'intact',
        desc: zones[zId]?.canon || 'intact structure'
      },
      {
        from_scene: sceneIds[Math.min(sceneIds.length - 1, i + 1)],
        to_scene: sceneIds[sceneIds.length - 1],
        state: 'pulverized_crater',
        desc: 'sunken pulverized crater of fine grey ash, exposed fractured foundation bedrock, zero standing columns'
      }
    ]
    break
  }
}

const ledgerPath = path.join(epDir, 'state_events.jsonl')
const ledgerText = fs.existsSync(ledgerPath) ? fs.readFileSync(ledgerPath, 'utf-8') : ''
const parsedLedgerEvents = PromptDnaCompiler.parseLedgerEvents(ledgerText)

// 5. Build prop_continuity_windows from contiguous scene spans (>= 2 scenes)
// Strict ownership priority: (1) inline @{Owner}:@{Prop}, (2) ent.owner, (3) state_events.jsonl held_weapon, (4) solo living actor fallback
const propContinuityWindows = []
const propRuns = new Map() // propName -> { startScene, lastScene, count, holderId }
const STATIONARY_NAME_RE = /\b(?:statue|pedestal|monolith|hud|panel|interface|altar|pillar|monument|stele|bench|formation|dummy|target|sedan)\b/i

for (let i = 0; i < sceneIds.length; i++) {
  const sId = sceneIds[i]
  const h = scriptHeaders.get(sId)
  const sceneNum = PromptDnaCompiler.sceneNumberFromId(sId)
  const { entityStates } = PromptDnaCompiler.replayLedgerState(entities, zones, parsedLedgerEvents, sceneNum)
  const livingCast = (h?.cast || []).filter(cName => {
    const cEnt = findEntity(cName)
    return !cEnt || (cEnt.kind !== 'location' && cEnt.kind !== 'item')
  })

  const rawActor = (h?.actor && h.actor !== 'NONE' ? h.actor : livingCast[0] || '').replace(/^@\{?|\}?$/g, '').trim()
  const actorEnt = findEntity(rawActor)
  const soloFallbackHolderId = livingCast.length === 1 && rawActor
    ? (actorEnt?.id || rawActor.toLowerCase().replace(/[^a-z0-9_]/g, '_'))
    : null

  const sceneBindingMap = new Map() // propName -> { holderId }
  for (const binding of h?.propBindings || []) {
    const propEnt = findEntity(binding.prop)
    // Skip stationary props and location entities
    if (propEnt?.placement === 'stationary' || propEnt?.kind === 'location') continue
    if (!propEnt && STATIONARY_NAME_RE.test(binding.prop)) continue

    const propSlug = propEnt?.id || binding.prop.toLowerCase().replace(/[^a-z0-9]+/g, '_')
    let resolvedHolderId = null

    // Priority 1: Explicit inline @{Owner}:@{Prop}
    if (binding.owner) {
      const ownerEnt = findEntity(binding.owner)
      resolvedHolderId = ownerEnt?.id || binding.owner.toLowerCase().replace(/[^a-z0-9_]/g, '_')
    }
    // Priority 2: Vault entity `owner`
    if (!resolvedHolderId && propEnt?.owner) {
      const ownerEnt = findEntity(propEnt.owner)
      resolvedHolderId = ownerEnt?.id || String(propEnt.owner).replace(/^@\{?|\}?$/g, '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_')
    }
    // Priority 3: state_events.jsonl `held_weapon`
    if (!resolvedHolderId) {
      const ledgerHolder = Object.entries(entityStates).find(([, st]) =>
        st.held_weapon && (st.held_weapon === propSlug || (propEnt?.id && st.held_weapon === propEnt.id))
      )?.[0]
      if (ledgerHolder) resolvedHolderId = ledgerHolder
    }
    // Priority 4: Solo living character fallback (only when prop has no vault owner)
    if (!resolvedHolderId && !propEnt?.owner && soloFallbackHolderId) {
      resolvedHolderId = soloFallbackHolderId
    }

    sceneBindingMap.set(binding.prop, { holderId: resolvedHolderId })
  }

  for (const [pName, run] of [...propRuns.entries()]) {
    const nextMeta = sceneBindingMap.get(pName)
    if (nextMeta && nextMeta.holderId === run.holderId) {
      run.lastScene = sId
      run.count++
      sceneBindingMap.delete(pName)
    } else {
      if (run.count >= 2 && run.holderId) {
        const pEnt = Object.values(entities).find(e => e && (e.name?.toLowerCase() === pName.toLowerCase() || e.id?.toLowerCase() === pName.toLowerCase()))
        propContinuityWindows.push({
          from_scene: run.startScene,
          to_scene: run.lastScene,
          holder_id: run.holderId,
          prop_id: pEnt?.id || pName.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
          prop_name: pEnt?.name || pName,
          prop_token: `@{${pEnt?.name || pName}}`
        })
      }
      propRuns.delete(pName)
    }
  }
  for (const [newProp, meta] of sceneBindingMap.entries()) {
    propRuns.set(newProp, { startScene: sId, lastScene: sId, count: 1, holderId: meta.holderId })
  }
}
for (const [pName, run] of propRuns.entries()) {
  if (run.count >= 2 && run.holderId) {
    const pEnt = Object.values(entities).find(e => e && (e.name?.toLowerCase() === pName.toLowerCase() || e.id?.toLowerCase() === pName.toLowerCase()))
    propContinuityWindows.push({
      from_scene: run.startScene,
      to_scene: run.lastScene,
      holder_id: run.holderId,
      prop_id: pEnt?.id || pName.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
      prop_name: pEnt?.name || pName,
      prop_token: `@{${pEnt?.name || pName}}`
    })
  }
}

// 6. Extract 6-Pillar Chronological State-Persistence Windows (timeline_overrides)
const timelineOverrides = PromptDnaCompiler.extractTimelineOverrides({
  scriptClauses,
  scriptHeaders,
  entities,
  zones,
  ledgerEvents: parsedLedgerEvents
})

// Data-driven attire/armor damage persistence strictly from explicit state_events.jsonl entries
const maxSceneNum = sceneIds.length > 0 ? PromptDnaCompiler.sceneNumberFromId(sceneIds[sceneIds.length - 1]) : 999
for (let idx = 0; idx < parsedLedgerEvents.length; idx++) {
  const evt = parsedLedgerEvents[idx]
  if (!evt.set?.attire_damage || evt.set.attire_damage === 'none') continue

  const sNum = Math.max(1, Number(evt.s) || 1)
  const dmg = String(evt.set.attire_damage).trim()
  const ent = entities[evt.e] || findEntity(evt.e)
  const targetEntId = ent?.id || evt.e

  const nextChange = parsedLedgerEvents.slice(idx + 1).find(n =>
    n.e === evt.e && n.set && Object.prototype.hasOwnProperty.call(n.set, 'attire_damage')
  )
  const endScene = nextChange ? Math.max(sNum, Number(nextChange.s) - 1) : maxSceneNum

  const already = timelineOverrides.character_conditions.some(
    c => c.entity_id === targetEntId && c.state === dmg && c.from_scene === sNum
  )
  if (already) continue

  const lexEntry = ent?.state_lexicon?.attire_damage?.[dmg]
  let dnaAppend = ''
  let stripPatterns = ['pristine', 'flawless']

  if (typeof lexEntry === 'string' && lexEntry.trim()) {
    dnaAppend = lexEntry.trim()
  } else if (lexEntry && typeof lexEntry === 'object') {
    dnaAppend = String(lexEntry.dna_append || lexEntry.phrase || '').trim()
    if (Array.isArray(lexEntry.strip_patterns) && lexEntry.strip_patterns.length > 0) {
      stripPatterns = lexEntry.strip_patterns
    } else if (Array.isArray(lexEntry.contradicts) && lexEntry.contradicts.length > 0) {
      stripPatterns = lexEntry.contradicts
    }
  }

  if (!dnaAppend) {
    // Neutral fallback derived strictly from evt.reason or human-readable damage slug (never hardcoded clothing)
    dnaAppend = evt.reason
      ? String(evt.reason).trim()
      : dmg.replace(/[_-]+/g, ' ').trim()
  }

  timelineOverrides.character_conditions.push({
    entity_id: targetEntId,
    from_scene: sNum,
    to_scene: endScene,
    state: dmg,
    dna_append: dnaAppend,
    strip_patterns: stripPatterns
  })
}
timelineOverrides.character_conditions.sort((a, b) => a.from_scene - b.from_scene)

const worldStateData = {
  episodeId,
  franchiseId,
  generatedAt: new Date().toISOString(),
  timeline: {
    enforced: true,
    respect_zone_lighting: true,
    default_lighting: resolvedDefaultLighting,
    timeline_shifts: timelineShifts.length > 1 ? timelineShifts : []
  },
  wardrobe_locks: wardrobeLocks,
  held_props: heldProps,
  prop_continuity_windows: propContinuityWindows,
  timeline_overrides: timelineOverrides,
  zone_invariants: {},
  zone_lifecycles: zoneLifecycles
}

if (fs.existsSync(worldStatePath) && !isForce) {
  if (jsonOnly) {
    console.log(fs.readFileSync(worldStatePath, 'utf-8'))
  } else {
    console.log(`\x1b[33m[INFO]\x1b[0m ${worldStatePath} already exists. Pass --force to overwrite.`)
  }
  process.exit(0)
}

fs.writeFileSync(worldStatePath, JSON.stringify(worldStateData, null, 2), 'utf-8')
if (jsonOnly) {
  console.log(JSON.stringify(worldStateData))
} else {
  const totalOverrides = Object.values(timelineOverrides).reduce((acc, arr) => acc + (arr?.length || 0), 0)
  console.log(`\x1b[32m[SUCCESS]\x1b[0m Generated immutable episodic state lock: ${worldStatePath}`)
  console.log(`  - Wardrobe Locks     : ${Object.keys(wardrobeLocks).length} characters`)
  console.log(`  - Held Props         : ${Object.keys(heldProps).length} props`)
  console.log(`  - Timeline Shifts    : ${timelineShifts.length} segments`)
  console.log(`  - 6-Pillar Overrides : ${totalOverrides} state windows`)
}
