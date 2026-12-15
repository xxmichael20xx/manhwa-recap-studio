#!/usr/bin/env node
/**
 * Pre-Draft Banned Words, Policy Triggers & Visual Grammar Card Generator.
 * Extracts live rules directly from audit-policy.js, antiSlopValidator.js,
 * franchise.json, vault/entities.json, and vault/zones.json so drafting
 * agents receive zero-drift constraints before Scene 1.
 *
 * Usage:
 *   node studio/scripts/print-draft-rules.js <franchiseId> [--write] [--out <path>]
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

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

/** Extract clean pipe-separated alternatives from a named regex constant in source text. */
function extractAlternationTokens(sourceText, keyName, maxItems = 24) {
  const lineRe = new RegExp(`${keyName}\\s*:\\s*/([^\\n]+?)/[gim]*`, 'm')
  const match = sourceText.match(lineRe)
  if (!match) return []
  return match[1]
    .replace(/\(\?<![^)]+\)|\(\?![^)]+\)|\(\?:/g, '')
    .replace(/\\b/g, ' ')
    .replace(/\\s\+/g, ' ')
    .replace(/[\\()[\]^$+*?{}]/g, '')
    .split('|')
    .map(s => s.trim())
    .filter(s => s.length >= 2)
    .slice(0, maxItems)
}

/** Extract literal single-word or short-phrase triggers from audit-policy.js replacements. */
function extractPolicyHazards(policySource) {
  const rows = []
  const re = /\{\s*pattern:\s*\/([^/]+)\/[gim]*,\s*replacement:\s*['"]([^'"]+)['"]\s*\}/g
  let m
  while ((m = re.exec(policySource)) !== null) {
    const rawPat = m[1].replace(/\\b/g, '').replace(/\\s\+/g, ' ').replace(/\(\?:([^)]+)\)/g, '$1').trim()
    if (rawPat.length <= 28 && !/[\\[*+?{}]/.test(rawPat)) {
      rows.push(`\`${rawPat}\` -> \`${m[2]}\``)
    }
  }
  return rows
}

function main() {
  const args = process.argv.slice(2)
  const shouldWrite = args.includes('--write')
  const outIdx = args.indexOf('--out')
  const customOut = outIdx !== -1 ? args[outIdx + 1] : null
  const positional = args.filter((a, idx) => !a.startsWith('--') && (outIdx === -1 || idx !== outIdx + 1))

  const franchiseArg = positional[0]
  if (!franchiseArg) {
    console.error('Usage: node studio/scripts/print-draft-rules.js <franchiseId> [--write] [--out <path>]')
    process.exit(1)
  }

  const franchiseDir = resolveFranchiseDir(franchiseArg)
  if (!franchiseDir) {
    console.error(`[ERROR] Franchise not found: ${franchiseArg}`)
    process.exit(1)
  }

  const franchise = JSON.parse(fs.readFileSync(path.join(franchiseDir, 'franchise.json'), 'utf8'))
  const entitiesRaw = JSON.parse(fs.readFileSync(path.join(franchiseDir, 'vault/entities.json'), 'utf8'))
  const zonesRaw = JSON.parse(fs.readFileSync(path.join(franchiseDir, 'vault/zones.json'), 'utf8'))
  const validatorSrc = fs.readFileSync(path.join(STUDIO_ROOT, 'studio/server/services/antiSlopValidator.js'), 'utf8')
  const policySrc = fs.readFileSync(path.join(STUDIO_ROOT, 'studio/scripts/audit-policy.js'), 'utf8')

  const entities = Object.values(entitiesRaw)
  const chars = entities.filter(e => e.kind === 'character').map(e => e.token)
  const creatures = entities.filter(e => e.kind === 'creature').map(e => e.token)
  const weapons = entities.filter(e => e.kind === 'item' && e.placement === 'handheld').map(e => e.owner ? `${e.token} (owner: ${e.owner})` : e.token)
  const props = entities.filter(e => e.kind === 'item' && e.placement !== 'handheld').map(e => e.token)
  const zoneLines = Object.entries(zonesRaw).map(([id, z]) => `\`${id}\` (${z.lighting || 'day_sunlit'})`)

  const bannedCreatures = extractAlternationTokens(validatorSrc, 'creatureNounsRegex', 40)
  const bannedRoles = extractAlternationTokens(validatorSrc, 'roleAndVehicleNounsRegex', 35)
  const policyHazards = extractPolicyHazards(policySrc).filter(r => /blood|venom|powder|naked|cocked|15-year|10-year|bare |altar|anatomically/i.test(r)).slice(0, 16)

  const hudRule = franchise.rpg_mechanics === true
    ? '`rpg_mechanics: true` -> HUD scenes MUST include `<hud_text>` matching `state_events.jsonl` (`LV`/`HP`/`MP`).'
    : '`rpg_mechanics: false` -> NEVER emit `LV`/`HP`/`MP`/`EXP` stats; use world-native `<hud_text>` if needed.'

  const pacingProfile = franchise.pacing_profile || 'classic_runic'
  const isVelocity = pacingProfile === 'storyteller_velocity'
  const wpm = franchise.pacing?.tts_wpm_measured || 155
  const rawScenes = franchise.pacing?.scenes_per_episode || franchise.pacing?.target_scenes || 120
  const sceneRangeLabel = Array.isArray(rawScenes) ? rawScenes.join(' / ') : String(rawScenes)
  const nominalScenes = Array.isArray(rawScenes) ? rawScenes[Math.floor(rawScenes.length / 2)] : Number(rawScenes)
  const targetBatches = franchise.pacing?.target_batches || Math.ceil(nominalScenes / 24)
  const rawWords = franchise.pacing?.target_words_per_scene || (isVelocity ? [26, 28] : 39)
  const targetWordsLabel = Array.isArray(rawWords) ? `${rawWords[0]}–${rawWords[1]}` : String(rawWords)
  const maxWords = franchise.pacing?.max_words_per_scene || (isVelocity ? 34 : 45)
  const targetSec = franchise.pacing?.target_scene_seconds || (isVelocity ? 10.8 : 15)
  const maxSec = franchise.pacing?.max_scene_seconds || (isVelocity ? 15.5 : 20)
  const epsPerAct = Array.isArray(franchise.pacing?.episodes_per_act) ? franchise.pacing.episodes_per_act.join('–') : String(franchise.pacing?.episodes_per_act || 4)
  const minActMins = franchise.pacing?.min_act_minutes || 120
  const minMins = franchise.pacing?.min_episode_minutes || Math.round(minActMins / (Array.isArray(franchise.pacing?.episodes_per_act) ? franchise.pacing.episodes_per_act[franchise.pacing.episodes_per_act.length - 1] : 4))
  const pauseMs = franchise.pacing?.scene_pause_ms ?? franchise.pacing?.recommended_scene_pause_ms ?? (isVelocity ? 350 : 0)
  const wavesPerEp = Math.ceil(nominalScenes / 6)
  const isVertical = franchise.format === '9:16'
  const formatDesc = isVertical && franchise.tier_distribution?.target_ratios
    ? `\`9:16\` 3-tier vertical webtoon (Tier A: ${Math.round((franchise.tier_distribution.target_ratios.A || 0.25) * 100)}% single / Tier B: ${Math.round((franchise.tier_distribution.target_ratios.B || 0.45) * 100)}% dual-panel / Tier C: ${Math.round((franchise.tier_distribution.target_ratios.C || 0.30) * 100)}% three-panel)`
    : `\`${franchise.format || '16:9'}\` single-panel full-bleed`
  const pauseNote = pauseMs > 0 ? ` | **TTS Pause:** \`--scene-pause ${pauseMs}\` (${pauseMs}ms auto breath pause)` : ''
  const pacingLine = isVelocity
    ? `> **Pacing Profile (\`storyteller_velocity\`):** **${targetSec}s avg/scene (${targetWordsLabel}w, max ${maxWords}w / <= ${maxSec}s)** -> organic **${sceneRangeLabel} scenes/ep** (\`${targetBatches}\` x 24-scene batches) across **${epsPerAct} eps/Act** (**>= ${minActMins}m** compiled Act floor; \`~21–30m/ep\`).`
    : `> **Pacing Target (\`classic_runic\`):** **${targetSec}s avg/scene (~${targetWordsLabel}w/scene)** -> **${sceneRangeLabel} scenes** per ${minMins}-min episode (\`${targetBatches}\` x 24-scene batches; \`${wavesPerEp}\` Wave-of-6 cycles).`
  const maxI2v = (!Number.isNaN(Number(franchise.max_i2v_per_episode)) && Number(franchise.max_i2v_per_episode) > 0) ? Number(franchise.max_i2v_per_episode) : 24
  const i2vLine = franchise.hybrid_action_video === true
    ? `> **I2V Animated Clip Cap:** \`<= ${maxI2v}\` \`PRIORITY_VIDEO\` clips/ep (\`${Math.ceil(maxI2v / 6)}\` Wave(s) of 6, \`${maxI2v * 12}\` Flow credits; configurable via \`franchise.json max_i2v_per_episode\`).`
    : null
  const velocitySection = isVelocity
    ? [
        ``,
        `## 4. Storyteller Velocity Rules (Section E — Mandatory for \`${franchise.id}\`)`,
        `- **Conversational Recap Voice:** Narrate like an engaged human storyteller recapping a wild webtoon (2–3 crisp sentences <= 22w each; ZERO multi-title cast roll calls in one breath; ZERO dry treaty/legal walls).`,
        `- **Micro-Payoff Loop (Every 15–20 Scenes):** Land a concrete dopamine payoff (stolen skill, clever exploit, rival humiliated, tier breakthrough, or plot reversal) every 15–20 scenes; cap non-combat exposition/setup at <= 4 consecutive scenes.`,
        `- **EP01 Cold-Open Hook (Opt-In):** On EP01 ONLY, a 2–3 scene (~20s) premise-and-cheat hook is permitted before Minute 1 survival; EP02+ stay strictly linear.`,
        `- **Boss-Scoped COST_PAID:** Mandatory \`COST_PAID\` before \`DECISIVE_STRIKE\` on named bosses/rivals/leaders; crisp 3–6 scene breezy monster-farming sweeps are allowed between boss fights.`,
        `- **Visual Turnover:** Alternate shot scale/angle every 1–2 plates (wide -> tight 50mm/85mm reaction -> low-angle impact -> HUD punch) and compile with \`--sfx --impact-motion\`.`
      ]
    : []
  const card = [
    `# Safe Drafting & Visual Grammar Card — ${franchise.title}`,
    ``,
    `> **Format:** ${formatDesc} | **Voice:** \`${franchise.voice?.id || 'en-GB-RyanNeural'}\` (${wpm} wpm)${pauseNote}`,
    pacingLine,
    `> **Diagnostic Gate:** \`${Math.min(30, Math.max(12, Math.ceil((targetBatches * 3) / 6) * 6))}\` plates (\`3\` scenes per 24-scene batch, Wave-of-6 multiple).`,
    ...(i2vLine ? [i2vLine] : []),
    `> **RPG Contract:** ${hudRule}`,
    ``,
    `## 1. Approved Vault Tokens (Use ONLY These in CAST / PROPS / action_layer)`,
    `- **Characters (${chars.length}):** ${chars.slice(0, 12).join(', ')}${chars.length > 12 ? ` (+${chars.length - 12} more in vault/entities.json)` : ''}`,
    `- **Creatures (${creatures.length}):** ${creatures.join(', ') || 'NONE'}`,
    `- **Handheld Items (${weapons.length}):** ${weapons.join(', ') || 'NONE'}`,
    `- **Stationary Props (${props.length}):** ${props.join(', ') || 'NONE'}`,
    `- **Zones (${zoneLines.length}):** ${zoneLines.slice(0, 10).join(', ')}${zoneLines.length > 10 ? ` (+${zoneLines.length - 10} more)` : ''}`,
    ``,
    `## 2. Strictly Banned Action-Layer Words (Prevent Re-Audits)`,
    `- **Unvaulted Creatures (G09):** Zero bare nouns (${bannedCreatures.join(', ')}) — always use \`@{Entity Name}\`.`,
    `- **Unvaulted Roles/Mobs (G10):** Zero bare titles/crowds (${bannedRoles.join(', ')}) + zero \`figure\`, \`stranger\`, \`someone\`, \`crowd\`, \`two paces clear/apart\`.`,
    `- **Sequential Motion (FREEZE_FRAME):** Zero \`before fading\`, \`snaps into\`, \`turning into\`, \`entering briskly\`, \`in sudden alarm\`, \`smugly\`, \`nervously\`, \`thoughtfully\`.`,
    `- **Similes / Quotes / Numbers:** Zero \`like a\`, \`as if\`, quotation marks, dialogue attributions (\`says:\`), RPG math (\`+10%\`), or skill names.`,
    `- **Policy Safe Swaps (audit-policy):** ${policyHazards.join('; ')}`,
    ``,
    `## 3. Mandatory <action_layer> Grammar (Pass Critics in 1 Run)`,
    `- **Hand Lock Directly Beside Weapon:** Always write \`holding @{Weapon} in right hand\` / \`in left hand\` / \`with both gloved hands\` in the SAME clause as \`@{Weapon}\` (never mention an injured \`left arm\` next to a right-hand weapon without saying \`in right hand\`).`,
    `- **Blunt Staves:** Never use \`thrusts ... tip\`, \`tapered\`, or \`spear\` on blunt quarterstaves; write \`flat iron-capped end\`.`,
    `- **Multi-Cast Separation:** If \`CAST.length >= 3\`, use \`<lens>28mm wide multi-character ensemble framing</lens>\` (never \`two-shot\`) with explicit horizontal anchors (\`far left\`, \`center\`, \`far right\`).`,
    `- **Wearable Medallions/Rings:** Write \`wearing @{Medallion}\` unless physically holding it out.`,
    `- **Grounded Postures:** Kneeling/collapsed scenes MUST use \`35mm high-angle perspective looking down\` + \`grounded directly on floor\`.`,
    `- **Lighting Lock:** Never write \`night\`, \`stars\`, \`sunlit\`, or \`midnight-navy\` (use \`deep-navy\`) against a conflicting zone lighting mode.`,
    ...velocitySection
  ].join('\n')

  if (customOut || shouldWrite) {
    const dest = customOut
      ? path.resolve(customOut)
      : path.join(franchiseDir, '00_Draft_Rules_Card.md')
    fs.writeFileSync(dest, card + '\n', 'utf8')
    console.log(`[WRITTEN] ${dest}`)
  } else {
    console.log(card)
  }
}

main()
