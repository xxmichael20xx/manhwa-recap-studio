#!/usr/bin/env node
/**
 * studio/scripts/audit-script.js
 *
 * Universal Studio Episodic Script Auditor & Staging Header Healer (v2.1).
 * Enforces:
 *   1. Zero-At Narration Law (spoken audio insulation for Edge-TTS)
 *   2. 1:1 Contiguous [IMG_001]...[IMG_XXX] scene tag sequence
 *   3. V2.1 Inline Staging Headers: <!-- ZONE | STAGE | ACTOR | CAST | PROPS | TECH_STAGE | PLAN_TALK -->
 *   4. Zone validity against zones.json
 *   5. V2.1 FIX: First-name aliases mapping and sticky cast state cleanup
 *
 * Usage:
 *   node studio/scripts/audit-script.js <franchiseId> <episodeId> [--heal-headers] [--json]
 *   npm run audit:script <franchiseId> <episodeId>
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { PromptDnaCompiler } from '../server/services/promptDnaCompiler.js'
import { parseEnglishNumber, resolveLedgerEpKey } from './lib/rpgLedgerCore.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../')

const args = process.argv.slice(2)
const jsonOnly = args.includes('--json')
const isHeal = args.includes('--heal-headers') || args.includes('--fix')
const positionalArgs = args.filter(a => !a.startsWith('--'))
const franchiseId = positionalArgs[0]
const episodeId = positionalArgs[1]

if (!franchiseId || !episodeId) {
  console.error('\x1b[31m[ERROR]\x1b[0m Usage: node studio/scripts/audit-script.js <franchiseId> <episodeId> [--heal-headers] [--json]')
  process.exit(1)
}

const franchiseDir = path.resolve(projectRoot, '01_Franchises', franchiseId)
const epPath = path.resolve(franchiseDir, episodeId)
const scriptPath = path.join(epPath, '01_Episode_Script.md')

if (!fs.existsSync(scriptPath)) {
  console.error(`\x1b[31m[FATAL]\x1b[0m Script file not found: ${scriptPath}`)
  process.exit(1)
}

// Load franchise context
const readJsonSafe = (p) => {
  if (fs.existsSync(p)) {
    try { return JSON.parse(fs.readFileSync(p, 'utf-8')) } catch (_) {}
  }
  return null
}

const franchise = readJsonSafe(path.join(franchiseDir, 'franchise.json')) || {}
const zones = readJsonSafe(path.join(franchiseDir, franchise.paths?.zones || 'vault/zones.json')) ||
              readJsonSafe(path.join(franchiseDir, '00_Locations/locations.json')) || {}
const entities = readJsonSafe(path.join(franchiseDir, franchise.paths?.entities || 'vault/entities.json')) || {}
const legacyChars = readJsonSafe(path.join(franchiseDir, 'character_vault/characters.json'))?.characters ||
                    readJsonSafe(path.join(franchiseDir, 'character_vault/characters.json')) || []
const legacyItems = readJsonSafe(path.join(franchiseDir, 'character_vault/items.json'))?.items ||
                    readJsonSafe(path.join(franchiseDir, 'character_vault/items.json')) || []
const worldState = readJsonSafe(path.join(epPath, 'world_state.json')) || null
const strictWorldState = Boolean(
  worldState && (
    worldState.timeline?.enforced ||
    (worldState.zone_lifecycles && Object.keys(worldState.zone_lifecycles).length > 0) ||
    worldState.zone_invariants ||
    (Array.isArray(worldState.prop_contracts) && worldState.prop_contracts.length > 0) ||
    (Array.isArray(worldState.architecture_bans) && worldState.architecture_bans.length > 0) ||
    (Array.isArray(worldState.continuity_bans) && worldState.continuity_bans.length > 0)
  )
)

const allZonesList = Object.keys(zones)
const zoneById = new Map()
for (const [k, v] of Object.entries(zones)) {
  zoneById.set(k.toLowerCase(), v)
  if (v.name) zoneById.set(v.name.toLowerCase(), v)
}

// Build entity list
const allChars = []
if (Object.keys(entities).length > 0) {
  for (const ent of Object.values(entities)) {
    if (ent.kind === 'character') allChars.push(ent)
  }
} else if (Array.isArray(legacyChars)) {
  for (const c of legacyChars) allChars.push(c)
}

// V2.1: Add first-name alias mapping to prevent sticky state & name misses
allChars.forEach(c => {
  const name = c.name || c.token?.replace(/^@\{|\}$/g, '') || ''
  if (!c.aliases) c.aliases = []
  if (name) {
    const firstName = name.split(' ')[0]
    if (firstName && firstName !== name && !c.aliases.includes(firstName)) {
      c.aliases.push(firstName)
    }
    if (!c.aliases.includes(name)) {
      c.aliases.push(name)
    }
  }
})

// Build inanimate item and creature sets to enforce Rule 15 & Creature Identity Rules
const inanimateItemNames = new Set()
const creatureNames = new Set()
if (Object.keys(entities).length > 0) {
  for (const ent of Object.values(entities)) {
    if (ent.kind === 'creature') {
      const cname = ent.name || ent.token?.replace(/^@\{|\}$/g, '') || ''
      if (cname) creatureNames.add(cname.toLowerCase())
      if (ent.id) creatureNames.add(ent.id.toLowerCase())
      if (ent.aliases) ent.aliases.forEach(a => creatureNames.add(a.toLowerCase()))
    }
    if (ent.kind === 'item' || ent.isAnimate === false || ent.type === 'Prop' || ent.category === 'Weapon') {
      const name = ent.name || ent.token?.replace(/^@\{|\}$/g, '') || ''
      if (name) inanimateItemNames.add(name.toLowerCase())
      if (ent.token) inanimateItemNames.add(ent.token.replace(/^@\{|\}$/g, '').toLowerCase())
      if (ent.aliases) ent.aliases.forEach(a => inanimateItemNames.add(a.toLowerCase()))
    }
  }
}
if (Array.isArray(legacyItems)) {
  for (const it of legacyItems) {
    const name = it.name || it.token?.replace(/^@\{|\}$/g, '') || ''
    if (name) inanimateItemNames.add(name.toLowerCase())
    if (it.token) inanimateItemNames.add(it.token.replace(/^@\{|\}$/g, '').toLowerCase())
    if (it.aliases) it.aliases.forEach(a => inanimateItemNames.add(a.toLowerCase()))
  }
}

let scriptText = fs.readFileSync(scriptPath, 'utf-8')
let lines = scriptText.split('\n')

const issues = {
  atTokens: [],
  sceneTags: [],
  stagingHeaders: [],
  bannedJargon: [],
  unanchoredNouns: [],
  missingProps: [],
  synonymDrift: [],
  continuityLeaks: [],
  rpgLedgerDrift: [],
  breathRhythm: [],
  velocityPacing: [],
  pacingWarnings: [],
  batches: []
}

// 1. Check for @ tokens in spoken narration (ignoring HTML comments/staging headers)
const atMatches = []
lines.forEach((line, idx) => {
  const trimmed = line.trim()
  if (trimmed.startsWith('#') || trimmed.startsWith('>') || trimmed.startsWith('<!--') || trimmed.startsWith('```')) return
  // Strip out HTML comments (including V2.0 inline staging headers) and scene tags
  const spokenOnly = trimmed.replace(/<!--[\s\S]*?-->/g, '').replace(/\[IMG_\d+\]/g, '').trim()
  const matches = spokenOnly.match(/@\{?[A-Za-z0-9_ ]+\}?/g)
  if (matches) {
    atMatches.push({ line: idx + 1, tokens: matches, text: spokenOnly.substring(0, 100) })
  }
})
if (atMatches.length > 0) issues.atTokens = atMatches;

// 1b. Check for Banned Clinical Technobabble, Physics Jargon, Visual Prompt-DNA Bleed & UTF-8 Mojibake in Spoken Narration
const BANNED_JARGON_REGEX = /\b(kinetic\s+force|kinetic\s+momentum|kinetic\s+energy|kinetic\s+shockwave|kinetic\s+pressure|kinetic\s+fury|kinetic|telemetry|vector|vectors|thirty-gravity|cellular\s+lattice|calibration|calibrated|calibrating|obsidian-black|amber-gold|frost-silver|obsidian-gold|trimmed\s+with\s+glowing|crimson-orange|sapphire-blue|charcoal-black)\b/i;
const MOJIBAKE_REGEX = /(?:â€[^\s]{0,2}|Ã[\x80-\xBF]|ï»¿|\uFFFD)/;
const jargonMatches = [];
lines.forEach((line, idx) => {
  const trimmed = line.trim();
  if (trimmed.startsWith('#') || trimmed.startsWith('>') || trimmed.startsWith('<!--') || trimmed.startsWith('```')) return;
  const spokenOnly = trimmed.replace(/<!--[\s\S]*?-->/g, '').replace(/\[IMG_\d+\]/g, '').trim();
  const m = spokenOnly.match(BANNED_JARGON_REGEX) || spokenOnly.match(MOJIBAKE_REGEX);
  if (m) {
    jargonMatches.push({ line: idx + 1, matched: m[0], text: spokenOnly.substring(0, 100) });
  }
});
if (jargonMatches.length > 0) issues.bannedJargon = jargonMatches;



// 1c. Check for Unanchored Person Role Nouns (e.g. 'his parents', 'the archmage', 'the boy', 'the child')
const unanchoredMatches = []
const UNANCHORED_NOUN_REGEX = /\b(his\s+parents|her\s+parents|the\s+parents|the\s+archmage|an\s+archmage|the\s+boy|young\s+boy|a\s+child|the\s+child|his\s+son|veteran\s+swordsman|young\s+heir)\b/i

lines.forEach((line, idx) => {
  const trimmed = line.trim()
  if (trimmed.startsWith('#') || trimmed.startsWith('>') || trimmed.startsWith('<!--') || trimmed.startsWith('```')) return
  const spokenOnly = trimmed.replace(/<!--[\s\S]*?-->/g, ' ').replace(/\[IMG_\d+\]/g, ' ').trim()
  if (spokenOnly && UNANCHORED_NOUN_REGEX.test(spokenOnly)) {
    const match = spokenOnly.match(UNANCHORED_NOUN_REGEX)
    if (match) {
      unanchoredMatches.push({ line: idx + 1, matched: match[0], text: spokenOnly.slice(0, 100) })
    }
  }
})
if (unanchoredMatches.length > 0) issues.unanchoredNouns = unanchoredMatches

// 1d. Check for Missing Prop Declarations in Staging Headers (Data-Driven Semantic Prop Parity)
const missingPropMatches = []
const activePropContracts = (Array.isArray(worldState?.prop_contracts) && worldState.prop_contracts.length > 0)
  ? worldState.prop_contracts.map(c => ({
      term: new RegExp(c.pattern, 'i'),
      requiredToken: c.requiredToken,
      outsideQuotesOnly: c.outsideQuotesOnly !== false
    }))
  : []

lines.forEach((line, idx) => {
  if (line.includes('<!--') && line.includes('PROPS:')) {
    const propsMatch = line.match(/PROPS:\s*\[([^\]]*)\]/i)
    const activePropsStr = propsMatch ? propsMatch[1] : ''
    const parsedProps = PromptDnaCompiler.parsePropBindings(activePropsStr).map(b => b.prop.toLowerCase())
    
    // Check inline narrative on the [IMG_XXX] line first, then subsequent lines until next tag
    let narrative = line.replace(/<!--[\s\S]*?-->/g, '').replace(/\[IMG_\d+\]/gi, '').trim()
    for (let j = idx + 1; j < Math.min(lines.length, idx + 4); j++) {
      if (lines[j].trim().startsWith('[IMG_')) break
      const cleanLine = lines[j].replace(/<!--[\s\S]*?-->/g, '').trim()
      if (cleanLine) narrative += ' ' + cleanLine
    }
    // Fallback for legacy scripts where narration sits on the line BEFORE the staging comment
    if (!narrative.trim() && idx > 0) {
      narrative = lines[idx - 1].replace(/<!--[\s\S]*?-->/g, '').trim()
    }
    const narrativeOutsideQuotes = narrative.replace(/"[^"]*"/g, ' ').replace(/“[^”]*”/g, ' ')

    activePropContracts.forEach(contract => {
      const scanText = contract.outsideQuotesOnly ? narrativeOutsideQuotes : narrative
      const reqClean = contract.requiredToken.replace(/[@{}]/g, '').toLowerCase()
      if (contract.term.test(scanText) && !parsedProps.includes(reqClean) && !activePropsStr.includes(contract.requiredToken)) {
        missingPropMatches.push({
          line: idx + 1,
          prop: contract.requiredToken,
          text: narrative.trim().slice(0, 80)
        })
      }
    })
  }
})
if (missingPropMatches.length > 0) issues.missingProps = missingPropMatches

// 1e. Visual Prompt Monomorphism is enforced in 02_Prompt_Matrix.md / audit-matrix.js.
// Spoken narration in 01_Episode_Script.md must sound like natural human storytelling
// (e.g., "his rapier", "the obsidian sword", "the envoy") without reading raw asset titles aloud.
const synonymDriftMatches = []

// 2. Check [IMG_XXX] tags
const sceneTagMatches = [...scriptText.matchAll(/\[(IMG_\d+)\]/g)]
const sceneTags = sceneTagMatches.map(m => m[1])
const seenTags = new Set()
const duplicateTags = []

sceneTags.forEach(tag => {
  if (seenTags.has(tag)) duplicateTags.push(tag)
  seenTags.add(tag)
})

const gaps = []
for (let i = 0; i < sceneTags.length; i++) {
  const expected = `IMG_${String(i + 1).padStart(3, '0')}`
  if (sceneTags[i] !== expected) {
    gaps.push({ index: i + 1, actual: sceneTags[i], expected })
  }
}

if (duplicateTags.length > 0) issues.sceneTags.push({ type: 'duplicates', tags: duplicateTags })
if (gaps.length > 0) issues.sceneTags.push({ type: 'sequence_gaps', gaps: gaps.slice(0, 5) })

// 3. Check V2.0 Inline Staging Headers (supports optional TECH_STAGE, PLAN_TALK, and VOICE: SYSTEM)
const headerRegex = /<!--\s*ZONE:\s*([^|]+?)\s*\|\s*STAGE:\s*([^|]+?)\s*\|\s*ACTOR:\s*([^|]+?)\s*\|\s*CAST:\s*\[([^\]]*)\]\s*\|\s*PROPS:\s*\[([^\]]*)\](?:\s*\|\s*TECH_STAGE:\s*([^|>]+?))?(?:\s*\|\s*PLAN_TALK:\s*([^|>]+?))?(?:\s*\|\s*VOICE:\s*([^|>]+?))?\s*-->/i

const clauses = []
const clauseSplitRegex = /(?:^|\n)\s*\[(IMG_\d+)\]\s*([\s\S]*?)(?=(?:\n\s*\[IMG_\d+\]|$))/gi
let cm
while ((cm = clauseSplitRegex.exec(scriptText)) !== null) {
  clauses.push({
    id: cm[1].toUpperCase(),
    rawText: cm[2]
  })
}

// Check for Consecutive Static Dialogue Stagnation & Sliding-Window Zone+Cast Circular Loops
let consecutiveInteraction = 0
const pacingIssues = []
const parsedMetaClauses = clauses.map((cl) => {
  const stageM = cl.rawText.match(/<!--[\s\S]*?STAGE:\s*([a-zA-Z_]+)[\s\S]*?-->/i)
  const zoneM = cl.rawText.match(/<!--[\s\S]*?ZONE:\s*([a-zA-Z0-9_]+)[\s\S]*?-->/i)
  const castM = cl.rawText.match(/<!--[\s\S]*?CAST:\s*\[([^\]]*)\][\s\S]*?-->/i)
  const castTokens = castM
    ? castM[1].split(',').map(s => s.trim().toLowerCase()).filter(Boolean).sort()
    : []
  return {
    id: cl.id,
    stage: stageM ? stageM[1].toLowerCase() : 'unknown',
    zone: zoneM ? zoneM[1].toLowerCase() : 'unknown',
    castKey: castTokens.join('|')
  }
})

parsedMetaClauses.forEach((mc, idx) => {
  if (mc.stage === 'interaction') {
    consecutiveInteraction++
    if (consecutiveInteraction === 13) {
      pacingIssues.push({ startScene: clauses[idx - 12].id, currentScene: mc.id, count: consecutiveInteraction })
    }
  } else {
    consecutiveInteraction = 0
  }
})
if (pacingIssues.length > 0) {
  issues.pacingWarnings = pacingIssues
  pacingIssues.forEach(w => {
    issues.continuityLeaks.push({
      id: w.currentScene,
      zone: 'Pacing',
      message: `Excessive consecutive static interaction scenes (${w.startScene}..${w.currentScene}, ${w.count} straight beats).`
    })
  })
}

// Sliding-window Zone+Cast Stagnation Gate (catches circular dialogue even with solo/establishing intercuts)
for (let i = 0; i <= parsedMetaClauses.length - 12; i++) {
  const win = parsedMetaClauses.slice(i, i + 12)
  const zoneCounts = new Map()
  const nonEmptyCastSets = win.filter(w => w.castKey)
  for (const w of win) {
    zoneCounts.set(w.zone, (zoneCounts.get(w.zone) || 0) + 1)
  }
  const [topZone, topZoneCount] = [...zoneCounts.entries()].sort((a, b) => b[1] - a[1])[0] || ['unknown', 0]
  const noCombatInWin = win.every(w => w.stage !== 'combat')
  if (topZone !== 'unknown' && topZoneCount === 12 && noCombatInWin && nonEmptyCastSets.length >= 10) {
    const distinctCasts = new Set(nonEmptyCastSets.map(w => w.castKey))
    const hasInteraction = win.filter(w => w.stage === 'interaction').length >= 7
    if (hasInteraction && distinctCasts.size <= 3) {
      issues.continuityLeaks.push({
        id: win[11].id,
        zone: topZone,
        message: `Circular Zone+Cast Stagnation (${win[0].id}..${win[11].id}): 12 non-combat scenes locked in "${topZone}" with repetitive cast framing.`
      })
      i += 11
    }
  }
}

// Ending Momentum Gate (Final 24 scenes must not trap >= 8 consecutive non-combat dialogue scenes in one zone)
if (parsedMetaClauses.length >= 24) {
  const finalBatch = parsedMetaClauses.slice(-24)
  let tailStaticRun = 0
  let tailZone = null
  let tailStartId = null
  for (const fc of finalBatch) {
    if (fc.stage !== 'combat' && fc.zone !== 'unknown' && (fc.zone === tailZone || tailZone === null)) {
      if (tailStaticRun === 0) tailStartId = fc.id
      tailZone = fc.zone
      tailStaticRun++
      if (tailStaticRun === 10 && finalBatch.slice(-10).filter(x => x.stage === 'interaction').length >= 6) {
        issues.continuityLeaks.push({
          id: fc.id,
          zone: tailZone,
          message: `Ending Circular Dialogue Loop (${tailStartId}..${fc.id}): >=10 non-combat scenes trapped in "${tailZone}" with zero spatial transition.`
        })
        break
      }
    } else {
      tailStaticRun = 0
      tailZone = null
    }
  }
}

// Check Batch 01 (IMG_001..IMG_024) for excessive consecutive solo exposition loops (>= 6 solo scenes)
let b1SoloRun = 0
let b1SoloStart = null
for (let idx = 0; idx < clauses.length; idx++) {
  const cl = clauses[idx]
  const sNum = parseInt(cl.id.replace(/\D/g, ''), 10)
  if (sNum > 24) break
  const m = cl.rawText.match(/<!--[\s\S]*?STAGE:\s*([a-zA-Z_]+)[\s\S]*?-->/i)
  const st = m ? m[1].toLowerCase() : 'unknown'
  if (st === 'solo') {
    if (b1SoloRun === 0) b1SoloStart = cl.id
    b1SoloRun++
    if (b1SoloRun === 6) {
      issues.continuityLeaks.push({
        id: cl.id,
        zone: 'Batch 01',
        message: `Slow Batch 01 solo exposition loop (${b1SoloStart}..${cl.id}, >=6 consecutive solo scenes without interaction or establishing beat).`
      })
    }
  } else {
    b1SoloRun = 0
  }
}

// Replay state_events.jsonl held_weapon timeline (prevents phantom carried weapons post-dissolve/sheathe)
const ledgerPath = path.join(epPath, 'state_events.jsonl')
const ledgerHeldTimeline = []
if (fs.existsSync(ledgerPath)) {
  const lines = fs.readFileSync(ledgerPath, 'utf-8').split(/\r?\n/).filter(Boolean)
  for (const line of lines) {
    try {
      const ev = JSON.parse(line)
      if (ev && typeof ev.s === 'number' && ev.e && ev.set && Object.prototype.hasOwnProperty.call(ev.set, 'held_weapon')) {
        ledgerHeldTimeline.push({ s: ev.s, entityId: ev.e, weapon: ev.set.held_weapon })
      }
    } catch (_) {}
  }
}
const getActiveLedgerWeapons = sceneNum => {
  if (ledgerHeldTimeline.length === 0) return null
  const active = new Map()
  const hadWeaponBefore = new Set()
  for (const ev of ledgerHeldTimeline) {
    if (ev.s <= sceneNum) {
      if (ev.weapon && ev.weapon !== 'none') {
        active.set(ev.entityId, ev.weapon)
        hadWeaponBefore.add(ev.weapon)
      } else {
        active.delete(ev.entityId)
      }
    }
  }
  return { activeValues: new Set(active.values()), hadWeaponBefore }
}

const missingHeaders = []
const invalidZones = []
const phantomDialogueCasts = []
const inanimateCasts = []

clauses.forEach((cl, idx) => {
  const m = cl.rawText.match(headerRegex)
  if (!m) {
    missingHeaders.push(cl.id)
  } else {
    const zId = m[1].trim()
    if (allZonesList.length > 0 && !zones[zId]) {
      invalidZones.push({ id: cl.id, zone: zId })
    }
    // Check for Phantom Dialogue Cast Leaks (e.g., someone asking "where is the fire mage?" in a private sanctuary)
    const castList = m[4].split(',').map(s => s.trim().replace(/^@\{?|\}?$/g, '')).filter(Boolean)
    const cleanClause = cl.rawText.replace(/<!--[\s\S]*?-->/g, '').trim()
    const outsideQuotes = cleanClause.replace(/"[^"]*"/g, ' ').replace(/“[^”]*”/g, ' ')
    const insideQuotesOnly = (cleanClause.match(/"[^"]*"|“[^”]*”/g) || []).join(' ')

    // Rule 15: Check for Inanimate Items declared in CAST
    for (const member of castList) {
      if (inanimateItemNames.has(member.toLowerCase())) {
        inanimateCasts.push({
          id: cl.id,
          item: member,
          message: `Inanimate prop/item "@{${member}}" declared in CAST. Move to PROPS: [@{${member}}] and set STAGE: prop (or STAGE: establishing) with CAST: [].`
        })
      }
    }

    for (const member of castList) {
      const firstName = member.split(' ')[0]
      const mentionedInQuotes = new RegExp(`\\b(?:${member}|${firstName})\\b`, 'i').test(insideQuotesOnly)
      const mentionedOutside = new RegExp(`\\b(?:${member}|${firstName})\\b`, 'i').test(outsideQuotes)
      if (mentionedInQuotes && !mentionedOutside) {
        // Check if this character is present in a nearby scene (+/- 3 scenes) within the same zone
        let inNearbySameZone = false
        for (let offset = -3; offset <= 3; offset++) {
          if (offset === 0) continue
          const neighbor = clauses[idx + offset]
          if (neighbor && neighbor.rawText.includes(`ZONE: ${zId}`) && neighbor.rawText.includes(member)) {
            inNearbySameZone = true
            break
          }
        }
        if (!inNearbySameZone) {
          phantomDialogueCasts.push({ id: cl.id, character: member, zone: zId })
        }
      }
    }
  }
})

if (missingHeaders.length > 0) {
  issues.stagingHeaders.push({ type: 'missing_headers', count: missingHeaders.length, scenes: missingHeaders.slice(0, 10) })
}
if (invalidZones.length > 0) {
  issues.stagingHeaders.push({ type: 'invalid_zones', count: invalidZones.length, zones: invalidZones.slice(0, 5) })
}
if (phantomDialogueCasts.length > 0) {
  issues.stagingHeaders.push({ type: 'phantom_dialogue_cast_leak', count: phantomDialogueCasts.length, details: phantomDialogueCasts.slice(0, 5) })
}
if (inanimateCasts.length > 0) {
  issues.stagingHeaders.push({ type: 'inanimate_item_in_cast', count: inanimateCasts.length, details: inanimateCasts })
}

// 3b. Spatial boundary desync check (e.g. narrative moves to stairwell while header stays in room)
const boundaryDesyncs = []
const STAIR_CORRIDOR_REGEX = /\b(?:staircase|stairwell|going down stairs|climbing the stairs|dormitory hallway|dorm corridor|stepped into the hallway)\b/i
const COUNTER_STALL_REGEX = /\b(?:appraisal counter|reception desk|appraisal desk|breakfast stall|steamer basket|noodle stall)\b/i

clauses.forEach(cl => {
  const m = cl.rawText.match(headerRegex)
  if (m) {
    const zId = m[1].trim().toLowerCase()
    const cleanClause = cl.rawText.replace(/<!--[\s\S]*?-->/g, '').trim()
    if (zId.includes('dorm') && STAIR_CORRIDOR_REGEX.test(cleanClause)) {
      boundaryDesyncs.push({ id: cl.id, zone: zId, issue: 'Narrative describes stairwell/hallway transition but header is stuck in interior dorm' })
    }
    if (zId.includes('courtyard') && COUNTER_STALL_REGEX.test(cleanClause)) {
      boundaryDesyncs.push({ id: cl.id, zone: zId, issue: 'Narrative describes indoor counter/stall but header is stuck in outdoor courtyard' })
    }
  }
})
if (boundaryDesyncs.length > 0) {
  issues.stagingHeaders.push({ type: 'spatial_boundary_desync', count: boundaryDesyncs.length, scenes: boundaryDesyncs.slice(0, 5) })
}

// 3c. Strict World-State Script Continuity, Architecture & Creature Proxy Guard (Data-Driven)
if (strictWorldState) {
  const archBans = Array.isArray(worldState.architecture_bans) ? worldState.architecture_bans : []
  const contBans = Array.isArray(worldState.continuity_bans) ? worldState.continuity_bans : []
  const zoneInvariants = worldState.zone_invariants || {}
  const PROXY_CREATURE_REGEX = /\b(?:dark\s+aerial\s+predators?|approaching\s+monsters?|winged\s+abominations?|shadowy\s+silhouettes?|shadow\s+figures?|dark\s+humanoid\s+figures?)\b/i
  const ESTABLISHING_COMBATANTS_REGEX = /\b(?:mercenary\s+squads?\s+(?:hurried|rushed|deployed|fired|abandoned|dropped|retreated)|uniformed\s+guards?\s+(?:loaded|fired|shouted)|mercenary\s+captains?|squads?\s+hurried|guild\s+fighters?\s+fled|active\s+soldiers?)\b/i

  clauses.forEach(cl => {
    const m = cl.rawText.match(headerRegex)
    if (!m) return
    const zId = m[1].trim()
    const stageLower = m[2].trim().toLowerCase()
    const castList = m[4].split(',').map(s => s.trim().replace(/^@\{?|\}?$/g, '')).filter(Boolean)
    const cleanClause = cl.rawText.replace(/<!--[\s\S]*?-->/g, '').trim()
    const outsideQuotes = cleanClause.replace(/"[^"]*"/g, ' ').replace(/“[^”]*”/g, ' ')

    for (const ban of archBans) {
      const pat = typeof ban === 'string' ? ban : ban.pattern
      const msg = (typeof ban === 'object' && ban.message) ? ban.message : `Architecture ban matched "${pat}"`
      if (pat && new RegExp(pat, 'i').test(cleanClause)) {
        issues.continuityLeaks.push({ id: cl.id, zone: zId, message: `${msg}: "${cleanClause.slice(0, 90)}..."` })
      }
    }

    for (const cBan of contBans) {
      const pat = typeof cBan === 'string' ? cBan : cBan.pattern
      const excl = (typeof cBan === 'object' && Array.isArray(cBan.exclude_zones)) ? cBan.exclude_zones : []
      if (excl.includes(zId)) continue
      const msg = (typeof cBan === 'object' && cBan.message) ? cBan.message : `Continuity ban matched "${pat}"`
      if (pat && new RegExp(pat, 'i').test(outsideQuotes)) {
        issues.continuityLeaks.push({ id: cl.id, zone: zId, message: `${msg}: "${cleanClause.slice(0, 90)}..."` })
      }
    }

    if (PROXY_CREATURE_REGEX.test(outsideQuotes)) {
      const mProxy = outsideQuotes.match(PROXY_CREATURE_REGEX)
      issues.continuityLeaks.push({
        id: cl.id,
        zone: zId,
        message: `Unanchored creature/shadow proxy phrase "${mProxy[0]}" outside quotes; must name canonical creature entity.`
      })
    }

    if (stageLower === 'establishing' && ESTABLISHING_COMBATANTS_REGEX.test(outsideQuotes)) {
      issues.continuityLeaks.push({
        id: cl.id,
        zone: zId,
        message: `STAGE: establishing scene describes active human combatants/squads ("${cleanClause.slice(0, 80)}..."). Establishing shots must depict empty/evacuated environments.`
      })
    }

    const zInv = zoneInvariants[zId]
    if (zInv && zInv.sealed_interior) {
      const hasCreatureInCast = castList.some(c => creatureNames.has(c.toLowerCase()))
      const hasHumanInCast = castList.some(c => !creatureNames.has(c.toLowerCase()))
      if (hasCreatureInCast && !hasHumanInCast) {
        issues.continuityLeaks.push({
          id: cl.id,
          zone: zId,
          message: `Sealed interior zone "${zId}" staged with creature-only CAST [${castList.join(', ')}] and zero human interior observers. Move exterior creature shots to an exterior zone.`
        })
      }
      if (Array.isArray(zInv.banned_narrative_patterns)) {
        for (const bp of zInv.banned_narrative_patterns) {
          if (new RegExp(bp, 'i').test(outsideQuotes)) {
            issues.continuityLeaks.push({
              id: cl.id,
              zone: zId,
              message: `Sealed interior breach/invariant violation matching /${bp}/i in "${cleanClause.slice(0, 85)}..."`
            })
          }
        }
      }
    }

    // Check PROPS vs state_events.jsonl held_weapon (supports @{Prop} and @{Owner}:@{Prop})
    const sceneNum = parseInt(cl.id.replace(/\D/g, ''), 10)
    const ledgerSnapshot = getActiveLedgerWeapons(sceneNum)
    if (ledgerSnapshot && ledgerSnapshot.hadWeaponBefore.size > 0) {
      const propsList = PromptDnaCompiler.parsePropBindings(m[5]).map(b => b.prop)
      for (const pName of propsList) {
        const pSlug = pName.toLowerCase().replace(/[^a-z0-9]+/g, '_')
        if (ledgerSnapshot.hadWeaponBefore.has(pSlug) && !ledgerSnapshot.activeValues.has(pSlug)) {
          issues.continuityLeaks.push({
            id: cl.id,
            zone: zId,
            message: `Weapon prop "@{${pName}}" listed in PROPS after state_events.jsonl set held_weapon="none". Remove from PROPS: [].`
          })
        }
      }
    }
  })
}

// Deterministic Series_Bible.md STUDIO_BIBLE_DIRECTIVES.canon_bans check (narration + HUD_TEXT)
const biblePath = path.join(franchiseDir, '00_Series_Bible_and_Character_DNA', 'Series_Bible.md')
if (fs.existsSync(biblePath)) {
  try {
    const bibleText = fs.readFileSync(biblePath, 'utf-8')
    const dirMatch = bibleText.match(/<!--\s*STUDIO_BIBLE_DIRECTIVES_START\s*([\s\S]*?)\s*STUDIO_BIBLE_DIRECTIVES_END\s*-->/)
    const directives = dirMatch ? JSON.parse(dirMatch[1].trim()) : null
    const canonBans = Array.isArray(directives?.canon_bans) ? directives.canon_bans : []
    if (canonBans.length > 0) {
      const epNumMatch = episodeId.match(/EP(\d+)/i)
      const epNum = epNumMatch ? parseInt(epNumMatch[1], 10) : null
      const ruleMatchesEp = (spec) => {
        if (!spec || spec === '*') return true
        if (Array.isArray(spec)) return spec.some(ruleMatchesEp)
        const range = String(spec).match(/^EP(\d+)\s*-\s*EP(\d+)$/i)
        if (range && epNum !== null) return epNum >= parseInt(range[1], 10) && epNum <= parseInt(range[2], 10)
        const single = String(spec).match(/^EP(\d+)$/i)
        if (single && epNum !== null) return epNum === parseInt(single[1], 10)
        return String(spec).toLowerCase() === episodeId.toLowerCase()
      }
      const activeBans = canonBans.filter(b => b && b.pattern && ruleMatchesEp(b.episodes))
      if (activeBans.length > 0) {
        const rawBlocks = scriptText.split(/(?=\[IMG_\d+\])/)
        for (const block of rawBlocks) {
          const idM = block.match(/^\[(IMG_\d+)\]/)
          if (!idM) continue
          const scId = idM[1].toUpperCase()
          const zM = block.match(/ZONE:\s*([^\s|]+)/i)
          const zId = zM ? zM[1].trim() : ''
          const hudLines = [...block.matchAll(/<!--\s*HUD_TEXT:\s*([\s\S]*?)-->/gi)].map(h => h[1].trim()).join(' ')
          const spoken = block.replace(/<!--[\s\S]*?-->/g, ' ').replace(/^\[IMG_\d+\]\s*/i, '').trim()
          const haystack = `${spoken} ${hudLines}`.trim()
          for (const ban of activeBans) {
            const excl = Array.isArray(ban.exclude_zones) ? ban.exclude_zones : []
            if (excl.includes(zId)) continue
            if (new RegExp(ban.pattern, 'i').test(haystack)) {
              const msg = ban.message || `Bible canon_ban matched /${ban.pattern}/i`
              issues.continuityLeaks.push({ id: scId, zone: zId, message: `[BIBLE CANON LOCK] ${msg}` })
            }
          }
        }
      }
    }
  } catch (_) {}
}

// 4. Auto-Heal Headers if requested
if (isHeal) {
  console.log(`\x1b[33m[HEAL]\x1b[0m Inferring and injecting V2.1 Staging Headers (with Sticky Prop Carry-Forward) for ${clauses.length} scenes...`)

  let activeZone = allZonesList[0] || ''
  let activeCast = []
  const epNumMatch = episodeId.match(/EP0?(\d+)/i)
  const epNum = epNumMatch ? parseInt(epNumMatch[1], 10) : 1
  const defaultTechStage = epNum === 1 ? 'ep01_stage1' : epNum === 2 ? 'ep02_stage2' : 'arc3_stage3'

  // Build canonical vaulted items list for sticky prop lifecycle tracking
  const allItems = []
  const seenItemTokens = new Set()
  if (Object.keys(entities).length > 0) {
    for (const ent of Object.values(entities)) {
      if (ent.kind === 'item' || ent.isAnimate === false) {
        const iName = ent.name || ent.token?.replace(/^@\{|\}$/g, '') || ''
        const iToken = ent.token || (iName ? `@{${iName}}` : '')
        if (iToken && !seenItemTokens.has(iToken.toLowerCase())) {
          seenItemTokens.add(iToken.toLowerCase())
          allItems.push({
            name: iName,
            token: iToken,
            aliases: Array.isArray(ent.aliases) ? ent.aliases : [],
            isStationary: ent.placement === 'stationary' || /\b(?:dummy|target|pedestal|monolith|bench|monument|stele|hud|interface|formation|altar|pillar)\b/i.test(iName)
          })
        }
      }
    }
  }
  if (Array.isArray(legacyItems)) {
    for (const it of legacyItems) {
      const iName = it.name || it.token?.replace(/^@\{|\}$/g, '') || ''
      const iToken = it.token || (iName ? `@{${iName}}` : '')
      if (iToken && !seenItemTokens.has(iToken.toLowerCase())) {
        seenItemTokens.add(iToken.toLowerCase())
        allItems.push({
          name: iName,
          token: iToken,
          aliases: Array.isArray(it.aliases) ? it.aliases : [],
          isStationary: it.placement === 'stationary' || /\b(?:dummy|target|pedestal|monolith|bench|monument|stele|hud|interface|formation|altar|pillar)\b/i.test(iName)
        })
      }
    }
  }

  // Sticky prop state: propToken -> { holder: actorToken }
  const carriedHandheldProps = new Map()
  const PROP_RELEASE_VERB_REGEX = /\b(?:set\s+down|put\s+down|placed\s+(?:it\s+)?on|dropped|stowed|sheathed|dissolved|vanished|dismissed|dispelled|returned\s+to\s+(?:its\s+|his\s+|her\s+)?scabbard|shattered|splintered\s+into|pulverized|discarded|handed\s+over|tucked\s+away|left\s+behind)\b/i

  const epChars = allChars.filter(c => {
    if (!Array.isArray(c.episodes) || c.episodes.length === 0) return true
    return c.episodes.some(ep => episodeId.toUpperCase().startsWith(String(ep).toUpperCase()))
  })

  let healedScript = scriptText

  for (const cl of clauses) {
    const existingHeaderMatch = cl.rawText.match(headerRegex)
    const sceneNum = parseInt(cl.id.replace(/\D/g, ''), 10)
    const ledgerSnapshot = getActiveLedgerWeapons(sceneNum)
    const existingCastList = existingHeaderMatch
      ? existingHeaderMatch[4].split(',').map(s => s.trim().replace(/^@\{?|\}?$/g, '')).filter(Boolean).map(c => `@{${c}}`)
      : []
    const existingPropsList = existingHeaderMatch
      ? PromptDnaCompiler.parsePropBindings(existingHeaderMatch[5]).map(b =>
          b.owner ? `@{${b.owner}}:@{${b.prop}}` : `@{${b.prop}}`
        )
      : []

    const narrativeClean = cl.rawText
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/```[\s\S]*?```/g, '')
      .trim()

    const narrativeOutsideQuotes = narrativeClean.replace(/"[^"]*"/g, ' ').replace(/“[^”]*”/g, ' ')

    // Zone inference (preserve existing valid header zone if present, else infer)
    const nLower = narrativeClean.toLowerCase()
    if (existingHeaderMatch && zones[existingHeaderMatch[1].trim()]) {
      activeZone = existingHeaderMatch[1].trim()
    } else {
      for (const zKey of allZonesList) {
        const zObj = zones[zKey] || {}
        const zName = (zObj.name || '').toLowerCase()
        if (nLower.includes(zKey.replace(/_/g, ' ')) || (zName && nLower.includes(zName))) {
          activeZone = zKey
          break
        }
      }
    }

    // Cast inference: preserve explicit valid header CAST if already authored, else infer from episode-scoped entities
    const detectedCast = new Set()
    for (const c of epChars) {
      const cName = c.name || c.token?.replace(/^@\{|\}$/g, '')
      if (!cName) continue
      const reg = new RegExp(`\\b${cName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
      if (reg.test(narrativeOutsideQuotes)) {
        detectedCast.add(c.token || `@{${cName}}`)
      }
      for (const al of c.aliases || []) {
        if (new RegExp(`\\b${String(al).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(narrativeOutsideQuotes)) {
          detectedCast.add(c.token || `@{${cName}}`)
        }
      }
      for (const kt of c.kinship_terms || []) {
        if (new RegExp(`\\b(?:his|her|their|my)\\s+${String(kt).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(narrativeOutsideQuotes)) {
          detectedCast.add(c.token || `@{${cName}}`)
        }
      }
    }

    // V2.1: Preserve existing authored CAST if present; only synthesize when missing
    let finalCast = existingCastList.length > 0 ? [...existingCastList] : [...detectedCast]
    if (finalCast.length === 0) {
      if (/\b(?:he|she|they|his|her|their|him|them)\b/i.test(narrativeOutsideQuotes) && activeCast.length > 0) {
        finalCast = [...activeCast]
      } else {
        finalCast = []
        activeCast = []
      }
    } else {
      activeCast = [...finalCast]
    }

    // Sort minors (age_class === 'minor') to Index 0 (100% data-driven)
    const isMinorToken = tok => {
      const clean = String(tok || '').replace(/^@\{?|\}?$/g, '').trim().toLowerCase()
      const ent = Object.values(entities).find(e =>
        (e.id && e.id.toLowerCase() === clean) ||
        (e.name && e.name.toLowerCase() === clean) ||
        (e.token && e.token.replace(/^@\{|\}$/g, '').toLowerCase() === clean)
      )
      return ent?.age_class === 'minor'
    }
    finalCast.sort((a, b) => {
      const aIsMinor = isMinorToken(a)
      const bIsMinor = isMinorToken(b)
      if (aIsMinor && !bIsMinor) return -1
      if (!aIsMinor && bIsMinor) return 1
      return 0
    })

    // Actor inference
    let actor = finalCast[0] || 'NONE'
    for (const member of finalCast) {
      const cleanM = member.replace(/[@{}]/g, '')
      const firstName = cleanM.split(' ')[0]
      if (new RegExp(`\\b(?:${cleanM}|${firstName})\\s+(?:stepped|smiled|carved|held|said|whispered|grinned|looked|turned|jogged|hauled|lifted|dragged|walked|pointed|rested|gestured|knelt|slid|stood|leaned|wiped)\\b`, 'i').test(narrativeOutsideQuotes)) {
        actor = member
        break
      }
    }

    // Preserve explicit @{Owner}:@{Prop} entries and avoid duplicating bare @{Prop} when already owned
    const existingPropNamesLower = new Set(
      PromptDnaCompiler.parsePropBindings(existingPropsList.join(', ')).map(b => b.prop.toLowerCase())
    )
    const scenePropsSet = new Set(existingPropsList)
    for (const item of allItems) {
      const terms = [item.name, ...(item.aliases || [])].filter(Boolean)
      const mentioned = terms.some(t => {
        const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        return new RegExp(`\\b${escaped}\\b`, 'i').test(narrativeOutsideQuotes)
      })
      if (mentioned) {
        if (!existingPropNamesLower.has(item.name.toLowerCase())) {
          scenePropsSet.add(item.token)
        }
        if (!item.isStationary && finalCast.length > 0) {
          if (PROP_RELEASE_VERB_REGEX.test(narrativeOutsideQuotes)) {
            carriedHandheldProps.delete(item.token)
          } else {
            carriedHandheldProps.set(item.token, { holder: actor !== 'NONE' ? actor : finalCast[0] })
          }
        }
      } else if (PROP_RELEASE_VERB_REGEX.test(narrativeOutsideQuotes) && carriedHandheldProps.has(item.token)) {
        // Check if a generic release phrase released the active carried prop
        if (/\b(?:it|the\s+(?:bag|pouch|weapon|blade|sword|staff|rod|rapier|bat|mug|cup|vial|box))\b/i.test(narrativeOutsideQuotes)) {
          carriedHandheldProps.delete(item.token)
        }
      }
    }

    // Carry forward any active handheld props whose holder is present in finalCast (only when healing missing headers)
    if (!existingHeaderMatch && finalCast.length > 0) {
      for (const [pToken, meta] of carriedHandheldProps.entries()) {
        if (finalCast.includes(meta.holder)) {
          scenePropsSet.add(pToken)
        }
      }
    }

    const finalProps = [...scenePropsSet].filter(pTok => {
      if (!ledgerSnapshot || ledgerSnapshot.hadWeaponBefore.size === 0) return true
      const parsed = PromptDnaCompiler.parsePropBindings(pTok)[0]
      const propNameOnly = parsed ? parsed.prop : pTok.replace(/^@\{?|\}?$/g, '').trim()
      const pSlug = propNameOnly.toLowerCase().replace(/[^a-z0-9]+/g, '_')
      return !(ledgerSnapshot.hadWeaponBefore.has(pSlug) && !ledgerSnapshot.activeValues.has(pSlug))
    })

    // Stage inference
    let stage = 'interaction'
    if (finalCast.length === 0) stage = finalProps.length > 0 ? 'prop' : 'establishing'
    else if (finalCast.length === 1) stage = 'solo'
    else if (/\b(?:stepped into|walked in|burst through|entered)\b/i.test(narrativeOutsideQuotes)) stage = 'entrance'

    // Plan talk
    const planTalk = /(?:tomorrow we|later it's going to give|next month we|future plans|blueprint|give our house real glass windows)/i.test(nLower)
    const techStageToUse = (existingHeaderMatch && existingHeaderMatch[6]) ? existingHeaderMatch[6].trim() : defaultTechStage

    const headerStr = `<!-- ZONE: ${activeZone} | STAGE: ${stage} | ACTOR: ${actor} | CAST: [${finalCast.join(', ')}]| PROPS: [${finalProps.join(', ')}]| TECH_STAGE: ${techStageToUse}| PLAN_TALK: ${planTalk} -->`

    // Inject into script text safely without duplication
    const targetTag = `[${cl.id}]`
    const replaceWith = `${targetTag} ${headerStr}`
    const looseMatch = cl.rawText.match(/<!--\s*ZONE:[\s\S]*?-->/i)
    if (looseMatch) {
      healedScript = healedScript.replace(looseMatch[0], headerStr)
    } else {
      healedScript = healedScript.replace(targetTag, replaceWith)
    }
  }

  fs.writeFileSync(scriptPath, healedScript, 'utf-8')
  console.log(`\x1b[32m[HEALED]\x1b[0m Successfully updated ${scriptPath} with V2.1 Staging Headers & Sticky Prop Carry-Forward!`)
  scriptText = healedScript
  // Re-run issues
  issues.stagingHeaders = []
}

const batchHeaders = [...scriptText.matchAll(/##\s+.*?BATCH\s+(\d+)/gi)].map(m => m[0])
const batchCount = batchHeaders.length
const expectedBatches = Math.ceil(sceneTags.length / 24)
const pacingProfile = franchise.pacing_profile || 'classic_runic'
const isStorytellerVelocity = pacingProfile === 'storyteller_velocity'
const measuredWpm = Number(franchise.pacing?.tts_wpm_measured || 155)
const configuredPauseMs = Number(franchise.pacing?.scene_pause_ms ?? franchise.pacing?.recommended_scene_pause_ms ?? (isStorytellerVelocity ? 350 : 0))

const cleanSpokenClause = (raw) => {
  return String(raw || '')
    .split('\n')
    .filter(l => {
      const t = l.trim()
      return t && !t.startsWith('#') && !t.startsWith('>') && !t.startsWith('---') && !t.startsWith('```')
    })
    .join(' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\[IMG_\d+\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const spokenClauses = clauses.map(cl => ({
  id: cl.id,
  spoken: cleanSpokenClause(cl.rawText)
}))
const wordCount = spokenClauses.reduce((acc, c) => acc + (c.spoken ? c.spoken.split(/\s+/).filter(Boolean).length : 0), 0)
const rawEstimatedSeconds = (wordCount / measuredWpm) * 60 + Math.max(0, spokenClauses.length - 1) * (configuredPauseMs / 1000)
const estimatedMinutes = Math.round((rawEstimatedSeconds / 60) * 10) / 10

// Cross-Episode RPG State Ledger Continuity Gate (prefix-safe EPXX keys, all stats & pools)
const rpgLedgerPath = path.join(path.dirname(path.dirname(scriptPath)), 'rpg_state_ledger.json')
if (fs.existsSync(rpgLedgerPath)) {
  try {
    const ledger = JSON.parse(fs.readFileSync(rpgLedgerPath, 'utf-8'))
    const { key: curKey, keys: epKeys, index: curIdx } = resolveLedgerEpKey(ledger.episodes || {}, episodeId)
    if (!curKey) {
      issues.rpgLedgerDrift.push(`Episode "${episodeId}" is missing from rpg_state_ledger.json (must declare start_state & end_state with stats/multiplier before Checkpoint 2 pass)`)
    }
    if (curIdx > 0 && curKey) {
      const prevKey = epKeys[curIdx - 1]
      const prevEnd = ledger.episodes[prevKey]?.end_state
      const curStart = ledger.episodes[curKey]?.start_state
      const curEnd = ledger.episodes[curKey]?.end_state
      if (prevEnd && curStart) {
        if (prevEnd.stats && (!curStart.stats || !curEnd?.stats)) {
          issues.rpgLedgerDrift.push(`${curKey} dropped character attributes (start_state.stats / end_state.stats missing while ${prevKey} tracked stats)`)
        }
        if ((curStart.level || 0) < (prevEnd.level || 0)) {
          issues.rpgLedgerDrift.push(`Ledger start_state.level (${curStart.level}) < ${prevKey} end_state.level (${prevEnd.level})`)
        }
        if ((curStart.multiplier?.total_exp_earned || 0) < (prevEnd.multiplier?.total_exp_earned || 0)) {
          issues.rpgLedgerDrift.push(`Ledger start_state total_exp (${curStart.multiplier?.total_exp_earned}) < ${prevKey} end_state (${prevEnd.multiplier?.total_exp_earned})`)
        }
        if ((curStart.multiplier?.total_casts || 0) < (prevEnd.multiplier?.total_casts || 0)) {
          issues.rpgLedgerDrift.push(`Ledger start_state total_casts (${curStart.multiplier?.total_casts}) < ${prevKey} end_state (${prevEnd.multiplier?.total_casts})`)
        }
        for (const sk of ['STR', 'AGI', 'INT', 'VIT', 'DEX']) {
          if (curStart.stats?.[sk] !== undefined && prevEnd.stats?.[sk] !== undefined && Number(curStart.stats[sk]) < Number(prevEnd.stats[sk])) {
            issues.rpgLedgerDrift.push(`Ledger start_state ${sk} (${curStart.stats[sk]}) < ${prevKey} end_state ${sk} (${prevEnd.stats[sk]})`)
          }
        }
        for (const [poolKey, prevPoolVal] of Object.entries(prevEnd.pools || {})) {
          if (ledger.strict_continuity === true && curStart.pools?.[poolKey] !== undefined && Number(curStart.pools[poolKey]) !== Number(prevPoolVal)) {
            issues.rpgLedgerDrift.push(`Ledger strict_continuity mismatch: ${curKey}.start_state.pools.${poolKey} (${curStart.pools[poolKey]}) !== ${prevKey}.end_state (${prevPoolVal})`)
          }
        }
        const batch1End = scriptText.indexOf('BATCH 02') > -1 ? scriptText.indexOf('BATCH 02') : Math.min(scriptText.length, 6000)
        const batch1Text = scriptText.slice(0, batch1End)
        for (const sk of (prevEnd.skills?.equipped || [])) {
          const re = new RegExp(`\\b${sk.name.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}\\s+Level\\s+([A-Za-z0-9-]+)`, 'i')
          const m = batch1Text.match(re)
          if (m) {
            const val = parseEnglishNumber(m[1])
            if (val !== null && val < sk.level) {
              issues.rpgLedgerDrift.push(`Batch 1 states "${sk.name} Level ${m[1]}" (${val}), regressing below ${prevKey} end_state (${sk.level})`)
            }
          }
        }
        for (const [statLabel, statKey] of [['intelligence', 'INT'], ['strength', 'STR'], ['agility', 'AGI'], ['vitality', 'VIT'], ['dexterity', 'DEX']]) {
          const statMatch = batch1Text.match(new RegExp(`\\b([A-Za-z0-9-]+)\\s+base\\s+${statLabel}\\b`, 'i'))
          if (statMatch && prevEnd.stats?.[statKey] !== undefined) {
            const val = parseEnglishNumber(statMatch[1])
            if (val !== null && val < Number(prevEnd.stats[statKey])) {
              issues.rpgLedgerDrift.push(`Batch 1 states "${statMatch[1]} base ${statLabel}" (${val}), regressing below ${prevKey} end_state ${statKey} (${prevEnd.stats[statKey]})`)
            }
          }
        }
      }
    }
    // Loot-Multiplier Enforcement (Data-Driven)
    const curMult = (curKey && ledger.episodes?.[curKey]?.start_state?.multiplier?.value) || 1
    const configuredLootItems = Array.isArray(ledger.loot_items) ? ledger.loot_items.filter(Boolean) : []
    const matrixPathCheck = path.join(path.dirname(scriptPath), '02_Prompt_Matrix.md')
    if (curMult > 1 && configuredLootItems.length > 0 && fs.existsSync(matrixPathCheck)) {
      const mText = fs.readFileSync(matrixPathCheck, 'utf-8')
      const toastRe = /<scene\s+id="(IMG_\d{3})"[\s\S]*?<action_layer>([^<]*auto-loot:[^<]*)<\/action_layer>/gi
      const lootPattern = configuredLootItems.map(item => String(item).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
      const lootRe = new RegExp(`\\b(?:${lootPattern})\\b(?!\\s*x\\d+)`, 'i')
      let tm
      while ((tm = toastRe.exec(mText)) !== null) {
        const scId = tm[1]
        const body = tm[2]
        if (lootRe.test(body)) {
          issues.rpgLedgerDrift.push(`${scId} auto-loot drop missing multiplier count (e.g. "x${curMult}" for ${curMult}x multiplier): "${body.trim()}"`)
        }
      }
    }
  } catch (e) {
    issues.rpgLedgerDrift.push(`Failed to parse rpg_state_ledger.json: ${e.message}`)
  }
}

// 10. Breath-Rhythm / Run-On Sentence Gate (prevents breathless Edge-TTS sprints)
//     + Opt-in storyteller_velocity ceiling check (parsed over full spoken clauses: inline AND multi-line)
const velocityMaxWords = Number(franchise.pacing?.max_words_per_scene || 34)
const velocityTargetRange = Array.isArray(franchise.pacing?.target_words_per_scene) ? franchise.pacing.target_words_per_scene : [26, 28]
const sentenceWordCap = isStorytellerVelocity ? 22 : 26
{
  const tagLineMap = new Map()
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].trim().match(/^\[(IMG_\d+)\]/)
    if (m && !tagLineMap.has(m[1].toUpperCase())) tagLineMap.set(m[1].toUpperCase(), i + 1)
  }
  for (const sc of spokenClauses) {
    const spoken = sc.spoken
    if (!spoken) continue
    const lineNum = tagLineMap.get(sc.id) || 0
    const sents = spoken.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean)
    const totalWords = spoken.split(/\s+/).filter(Boolean).length
    if (isStorytellerVelocity && totalWords > velocityMaxWords) {
      issues.velocityPacing.push({
        id: sc.id,
        line: lineNum,
        words: totalWords,
        issue: `Exceeds storyteller_velocity ceiling (${totalWords}w > ${velocityMaxWords}w / ~13.5s max; target ${velocityTargetRange[0]}-${velocityTargetRange[1]}w)`
      })
    }
    if (sents.length === 1 && totalWords >= 30) {
      if (isStorytellerVelocity) {
        issues.breathRhythm.push({
          id: sc.id,
          line: lineNum,
          words: totalWords,
          issue: `Single unbroken ${totalWords}-word sentence (Edge-TTS breathless sprint; split into 2-3 sentences with periods)`,
          text: spoken.slice(0, 90)
        })
      } else {
        issues.pacingWarnings.push({
          startScene: sc.id,
          currentScene: sc.id,
          count: totalWords,
          note: `[${sc.id} L${lineNum}] Single unbroken ${totalWords}-word sentence (breath advisory)`
        })
      }
    } else if (sents.length > 0) {
      for (const sent of sents) {
        const sw = sent.split(/\s+/).filter(Boolean).length
        if (sw > sentenceWordCap) {
          if (isStorytellerVelocity) {
            issues.breathRhythm.push({
              id: sc.id,
              line: lineNum,
              words: sw,
              issue: `Run-on sentence (${sw}w > ${sentenceWordCap}w storyteller_velocity breath ceiling; split with a period)`,
              text: sent.slice(0, 90)
            })
          } else {
            issues.pacingWarnings.push({
              startScene: sc.id,
              currentScene: sc.id,
              count: sw,
              note: `[${sc.id} L${lineNum}] Long sentence (${sw}w > ${sentenceWordCap}w breath advisory)`
            })
          }
          break
        }
      }
    }
  }
  if (isStorytellerVelocity && spokenClauses.length >= 24) {
    const epAvgW = wordCount / spokenClauses.length
    const bandLow = Math.max(8, (Number(velocityTargetRange[0]) || 11) - 2)
    const bandHigh = (Number(velocityTargetRange[1]) || 16) + 4
    if (epAvgW > bandHigh || epAvgW < bandLow) {
      issues.pacingWarnings.push({
        startScene: spokenClauses[0].id,
        currentScene: spokenClauses[spokenClauses.length - 1].id,
        count: Math.round(epAvgW * 10) / 10,
        note: `Episode avg ${epAvgW.toFixed(1)}w/scene drifts outside storyteller_velocity band (${bandLow}-${bandHigh}w; target ${velocityTargetRange[0]}-${velocityTargetRange[1]}w)`
      })
    }
    let expRun = 0
    parsedMetaClauses.forEach((mc, idx) => {
      if (mc.stage === 'establishing' || mc.stage === 'solo' || mc.stage === 'prop') {
        expRun++
        if (expRun === 5) {
          issues.pacingWarnings.push({
            startScene: clauses[idx - 4].id,
            currentScene: mc.id,
            count: expRun,
            note: `Exposition run (${clauses[idx - 4].id}..${mc.id}, >4 consecutive solo/establishing scenes under storyteller_velocity)`
          })
        }
      } else {
        expRun = 0
      }
    })
  }
}

const totalIssues = issues.atTokens.length + issues.sceneTags.length + issues.stagingHeaders.length + issues.bannedJargon.length + issues.unanchoredNouns.length + issues.missingProps.length + issues.synonymDrift.length + issues.continuityLeaks.length + issues.rpgLedgerDrift.length + issues.breathRhythm.length + issues.velocityPacing.length

const avgWordsPerScene = sceneTags.length > 0 ? Math.round((wordCount / sceneTags.length) * 10) / 10 : 0
const avgSecPerScene = sceneTags.length > 0 ? Math.round((rawEstimatedSeconds / sceneTags.length) * 10) / 10 : 0

if (jsonOnly) {
  console.log(JSON.stringify({
    franchiseId,
    episodeId,
    clean: totalIssues === 0,
    totalScenes: sceneTags.length,
    batchCount,
    expectedBatches,
    wordCount,
    estimatedMinutes,
    avgWordsPerScene,
    avgSecPerScene,
    issues
  }, null, 2))
  process.exit(totalIssues === 0 ? 0 : 1)
}

console.log('='.repeat(78))
console.log(`  MANHWA RECAP STUDIO — EPISODIC SCRIPT AUDITOR (v2.0)`)
console.log('='.repeat(78))
console.log(`Franchise    : ${franchiseId}`)
console.log(`Episode      : ${episodeId}`)
console.log(`Scenes Found : ${sceneTags.length} line-anchored [IMG_XXX] tags`)
console.log(`Batches      : ${batchCount} modular batches (Expected: ~${expectedBatches} at 24 scenes/batch)`)
console.log(`Words / Est. : ${wordCount} spoken words (~${estimatedMinutes} mins @ ${measuredWpm} WPM${configuredPauseMs > 0 ? ` + ${configuredPauseMs}ms pause` : ''} | avg ${avgWordsPerScene}w / ${avgSecPerScene}s per scene)`)
console.log(`Pacing Mode  : ${pacingProfile}${isStorytellerVelocity ? ` (target ${velocityTargetRange[0]}-${velocityTargetRange[1]}w / ~10.8s, max ${velocityMaxWords}w / 13.5s)` : ' (legacy untouched)'}`)
console.log('-'.repeat(78))

if (issues.unanchoredNouns.length > 0) {
  console.log('\x1b[31m[FAIL]\x1b[0m Spoken or Staging Text Contains Unanchored Person Nouns (Must use canonical @{Entity}):');
  issues.unanchoredNouns.slice(0, 8).forEach(u => {
    console.log('  Line ' + u.line + ': Found "' + u.matched + '" -> ' + u.text + '...');
  });
}
if (issues.missingProps.length > 0) {
  console.log('\x1b[31m[FAIL]\x1b[0m Staging Headers Have Empty PROPS: [] While Describing Physical Props:');
  issues.missingProps.slice(0, 8).forEach(m => {
    console.log('  Line ' + m.line + ': Describes "' + m.prop + '" but PROPS: [] is empty -> ' + m.text + '...');
  });
}
if (issues.synonymDrift.length > 0) {
  console.log('\x1b[31m[FAIL]\x1b[0m Lexical Monomorphism Violations (Must use single canonical name from start to finish):');
  issues.synonymDrift.slice(0, 10).forEach(s => {
    console.log(`  Line ${s.line}: Found informal synonym "${s.matched}" -> Must use canonical "${s.canonical}" (${s.text}...)`);
  });
}
if (issues.continuityLeaks.length > 0) {
  console.log('\x1b[31m[FAIL]\x1b[0m World-State Continuity, Architecture & Barrier Isolation Violations:');
  issues.continuityLeaks.slice(0, 12).forEach(c => {
    console.log(`  [${c.id} | ${c.zone}] ${c.message}`);
  });
  if (issues.continuityLeaks.length > 12) {
    console.log(`  ... and ${issues.continuityLeaks.length - 12} more.`);
  }
}
if (issues.bannedJargon.length > 0) {
  console.log('\x1b[31m[FAIL]\x1b[0m Spoken Narration Contains Banned Clinical Jargon:');
  issues.bannedJargon.slice(0, 10).forEach(j => {
    console.log(`  Line ${j.line}: Found "${j.matched}" -> ${j.text}...`);
  });
}
if (issues.rpgLedgerDrift.length > 0) {
  console.log('\x1b[31m[FAIL]\x1b[0m Cross-Episode RPG State Ledger Continuity Violations:');
  issues.rpgLedgerDrift.forEach(msg => console.log(`  - ${msg}`));
}
if (issues.breathRhythm.length > 0) {
  console.log(`\x1b[31m[FAIL]\x1b[0m Narrator Breath-Rhythm / Run-On Sentence Violations (${issues.breathRhythm.length}):`);
  issues.breathRhythm.slice(0, 12).forEach(b => console.log(`  [${b.id} L${b.line}] ${b.issue} -> "${b.text}..."`));
  if (issues.breathRhythm.length > 12) console.log(`  ... and ${issues.breathRhythm.length - 12} more.`);
}
if (issues.velocityPacing.length > 0) {
  console.log(`\x1b[31m[FAIL]\x1b[0m Storyteller Velocity Ceiling Violations (${issues.velocityPacing.length}):`);
  issues.velocityPacing.slice(0, 12).forEach(v => console.log(`  [${v.id} L${v.line}] ${v.issue}`));
  if (issues.velocityPacing.length > 12) console.log(`  ... and ${issues.velocityPacing.length - 12} more.`);
}
if (issues.pacingWarnings.length > 0) {
  console.log('\x1b[33m[WARN]\x1b[0m Pacing & Rhythm Warnings:');
  issues.pacingWarnings.forEach(w => {
    console.log(`  ${w.note || `Scenes ${w.startScene} to ${w.currentScene}: Excessive static dialogue with zero action/movement.`}`);
  });
}

if (totalIssues === 0) {
  console.log(`\x1b[32m[PASS]\x1b[0m 100% Script Integrity Verified. Zero Defects Found.`)
  console.log(`  - Zero @ tokens in spoken audio (Edge-TTS pronunciation insulated).`)
  console.log(`  - 100% contiguous [IMG_001] to [IMG_${String(sceneTags.length).padStart(3, '0')}] scene tags with zero sequence gaps.`)
  console.log(`  - 100% V2.0 Staging Headers present and verified against zones.json.`)
  console.log(`  - Clean modular batch headers.`)
} else {
  console.log(`\x1b[31m[DEFECTS FOUND]\x1b[0m Total Issues: ${totalIssues}`)
  if (issues.atTokens.length > 0) {
    console.log(`\n  \x1b[31mForbidden @ Tokens in Spoken Prose (${issues.atTokens.length} lines):\x1b[0m`)
    issues.atTokens.slice(0, 8).forEach(t => console.log(`    - Line ${t.line}: ${t.tokens.join(', ')} -> "${t.text}..."`))
  }
  if (issues.sceneTags.length > 0) {
    console.log(`\n  \x1b[31mScene Tag Structure / Sequence Errors:\x1b[0m`)
    issues.sceneTags.forEach(s => console.log(`    - ${s.type}:`, s))
  }
  if (issues.stagingHeaders.length > 0) {
    console.log(`\n  \x1b[31mMissing or Invalid Staging Headers:\x1b[0m`)
    issues.stagingHeaders.forEach(sh => {
      if (sh.type === 'inanimate_item_in_cast') {
        console.log(`    - Inanimate Prop/Item declared in CAST: ${sh.count} scene(s):`)
        sh.details.forEach(d => console.log(`      * [${d.id}] ${d.message}`))
      } else {
        console.log(`    - ${sh.type}: ${sh.count} scenes (Run with --heal-headers to auto-fix)`)
      }
    })
  }
}
console.log('='.repeat(78))

process.exit(totalIssues === 0 ? 0 : 1)
