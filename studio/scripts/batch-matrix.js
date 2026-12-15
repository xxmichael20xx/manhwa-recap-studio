#!/usr/bin/env node
/**
 * Per-Batch Prompt Matrix Scaffolder, Validator, Splitter & Merger.
 *
 * Modes:
 *   node studio/scripts/batch-matrix.js scaffold <franchiseId> <episodeId> [--size 24]
 *   node studio/scripts/batch-matrix.js validate <patchFile>
 *   node studio/scripts/batch-matrix.js validate <franchiseId> <episodeId>
 *   node studio/scripts/batch-matrix.js split <franchiseId> <episodeId> [--size 24]
 *   node studio/scripts/batch-matrix.js merge <franchiseId> <episodeId> [--no-compile]
 */

import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'
import { PromptDnaCompiler } from '../server/services/promptDnaCompiler.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const STUDIO_ROOT = path.resolve(__dirname, '../..')

const COMBAT_BEATS = new Set(['PROBE', 'ESCALATION', 'DECISIVE_STRIKE'])

function resolveFranchiseDir(franchiseArg) {
  const root = path.join(STUDIO_ROOT, '01_Franchises')
  const exact = path.join(root, franchiseArg)
  if (fs.existsSync(exact)) return exact
  const match = fs.readdirSync(root).find(d => d.toLowerCase().startsWith(franchiseArg.toLowerCase()))
  return match ? path.join(root, match) : null
}

function resolveEpisodeDir(franchiseDir, episodeArg) {
  const exact = path.join(franchiseDir, episodeArg)
  if (fs.existsSync(exact)) return exact
  const match = fs.readdirSync(franchiseDir).find(d => d.toLowerCase().startsWith(episodeArg.toLowerCase()))
  return match ? path.join(franchiseDir, match) : null
}

function readJsonSafe(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch (_) {
    return fallback
  }
}

function sceneNum(id) {
  const m = String(id || '').match(/(\d+)/)
  return m ? parseInt(m[1], 10) : 0
}

function parseSceneBlocks(markdownText) {
  const blocks = []
  const re = /<scene\s+id="(IMG_\d+)"([^>]*)>([\s\S]*?)<\/scene>/gi
  let m
  while ((m = re.exec(markdownText)) !== null) {
    blocks.push({
      id: m[1].toUpperCase(),
      attrs: m[2],
      inner: m[3]
    })
  }
  return blocks
}

function formatLeanScene(block) {
  const cleanAttrs = block.attrs.replace(/\s+dna_hashes="[^"]*"/gi, '')
  const leanInner = block.inner.replace(/\s*<prompt>[\s\S]*?<\/prompt>/gi, '').trimEnd()
  return `<scene id="${block.id}"${cleanAttrs}>\n${leanInner}\n</scene>`
}

function findEntity(entities, rawKey = '') {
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
    (e.scriptAliases || []).some(a => a.toLowerCase() === clean)
  ) || null
}

function parseScriptScenes(scriptText) {
  const scenes = []
  const re = /(?:^|\n)\s*\[(IMG_\d+)\]\s*([\s\S]*?)(?=(?:\n\s*\[IMG_\d+\]|$))/gi
  let m
  while ((m = re.exec(scriptText)) !== null) {
    const id = m[1].toUpperCase()
    const raw = m[2]
    const comment = (raw.match(/<!--([\s\S]*?)-->/g) || []).join(' | ')
    const zoneM = comment.match(/ZONE:\s*([a-zA-Z0-9_.]+)/i)
    const stageM = comment.match(/STAGE:\s*([a-zA-Z_]+)/i)
    const beatM = comment.match(/BEAT:\s*([a-zA-Z_]+)/i)
    const actorM = comment.match(/ACTOR:\s*([^|>\n]+)/i)
    const castM = comment.match(/CAST:\s*\[([^\]]*)\]/i)
    const propsM = comment.match(/PROPS:\s*\[([^\]]*)\]/i)
    const hudM = raw.match(/<!--\s*HUD_TEXT:\s*([\s\S]*?)-->/i)
    const cleanNarration = raw
      .replace(/^#{1,6}\s+[^\n]+/gm, '')
      .replace(/^>\s+[^\n]+/gm, '')
      .replace(/\*\*(?:Runtime|Word Count|Visual Plates):\*\*.*$/gm, '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\[END OF .*?\]/gi, '')
      .replace(/---+/g, '')
      .replace(/\s+/g, ' ')
      .trim()

    scenes.push({
      id,
      num: sceneNum(id),
      zone: zoneM ? zoneM[1].trim() : '',
      stage: stageM ? stageM[1].trim().toLowerCase() : 'solo',
      beat: beatM ? beatM[1].trim().toUpperCase() : '',
      actor: actorM ? actorM[1].trim() : 'NONE',
      castRaw: castM ? castM[1].split(',').map(s => s.trim()).filter(Boolean) : [],
      propsRaw: propsM ? PromptDnaCompiler.parsePropBindings(propsM[1]) : [],
      hudText: hudM ? hudM[1].trim() : '',
      narrativeSync: cleanNarration
    })
  }
  return scenes
}

function buildHudTextFromState(state = {}, franchise = {}) {
  if (!state || typeof state !== 'object') return ''
  if (franchise?.rpg_mechanics === false) {
    const parts = []
    if (state.realm) parts.push(String(state.realm))
    if (state.tier) parts.push(`TIER ${state.tier}`)
    return parts.join(' | ')
  }
  const parts = []
  const lvVal = state.level ?? state.lv
  if (lvVal !== undefined) parts.push(`LV ${lvVal}`)
  const hpCur = typeof state.hp === 'object' && state.hp !== null ? state.hp.current : state.hp
  const hpMax = typeof state.hp === 'object' && state.hp !== null ? state.hp.max : state.max_hp
  if (hpCur !== undefined && hpMax !== undefined) parts.push(`HP ${hpCur}/${hpMax}`)
  const mpCur = typeof state.mp === 'object' && state.mp !== null ? state.mp.current : state.mp
  const mpMax = typeof state.mp === 'object' && state.mp !== null ? state.mp.max : state.max_mp
  if (mpCur !== undefined && mpMax !== undefined) parts.push(`MP ${mpCur}/${mpMax}`)
  return parts.join(' | ')
}

function collectLockedStateClauses(entities, replayedStates) {
  const clauses = []
  for (const [entId, st] of Object.entries(replayedStates || {})) {
    const ent = entities[entId]
    if (!ent) continue
    if (st.attire_damage && /torn/i.test(String(st.attire_damage))) {
      clauses.push('torn jagged left uniform sleeve', 'torn left uniform sleeve', 'smooth intact right sleeve')
    }
    if (ent.state_lexicon && typeof ent.state_lexicon === 'object') {
      for (const [dim, map] of Object.entries(ent.state_lexicon)) {
        const val = st[dim]
        if (val && map[val]) {
          const phrase = typeof map[val] === 'string' ? map[val] : (map[val].phrase || map[val].dna_append || '')
          if (phrase && phrase.trim().length >= 8) {
            clauses.push(phrase.trim().toLowerCase())
          }
        }
      }
    }
  }
  return [...new Set(clauses)]
}

function runScaffold(franchiseDir, epDir, size) {
  const scriptPath = path.join(epDir, '01_Episode_Script.md')
  if (!fs.existsSync(scriptPath)) {
    console.error(`[ERROR] Missing 01_Episode_Script.md: ${scriptPath}`)
    process.exit(1)
  }

  const franchise = readJsonSafe(path.join(franchiseDir, 'franchise.json'), {})
  const entities = readJsonSafe(path.join(franchiseDir, 'vault', 'entities.json'), {})
  const zones = readJsonSafe(path.join(franchiseDir, 'vault', 'zones.json'), {})
  const worldState = readJsonSafe(path.join(epDir, 'world_state.json'), {})
  const ledgerPath = path.join(epDir, 'state_events.jsonl')
  const ledgerEvents = fs.existsSync(ledgerPath)
    ? PromptDnaCompiler.parseLedgerEvents(fs.readFileSync(ledgerPath, 'utf8'))
    : []

  const existingHudById = new Map()
  const matrixPath = path.join(epDir, '02_Prompt_Matrix.md')
  if (fs.existsSync(matrixPath)) {
    for (const b of parseSceneBlocks(fs.readFileSync(matrixPath, 'utf8'))) {
      const hm = b.inner.match(/<hud_text>([\s\S]*?)<\/hud_text>/i)
      if (hm && hm[1].trim()) existingHudById.set(b.id, hm[1].trim())
    }
  }

  const scriptScenes = parseScriptScenes(fs.readFileSync(scriptPath, 'utf8'))
  if (scriptScenes.length === 0) {
    console.error('[ERROR] Zero [IMG_XXX] scenes found in 01_Episode_Script.md')
    process.exit(1)
  }

  const batchDir = path.join(epDir, 'batches')
  fs.mkdirSync(batchDir, { recursive: true })
  for (const oldFile of fs.readdirSync(batchDir)) {
    if (/^scaffold_B\d+\.json$/i.test(oldFile)) {
      fs.unlinkSync(path.join(batchDir, oldFile))
    }
  }

  const scaffolds = []
  let prevZoneId = null

  for (const sc of scriptScenes) {
    const zoneId = sc.zone
    const zoneObj = zones[zoneId] || {}
    const locEnt = Object.values(entities).find(
      e => e.kind === 'location' && (e.id === zoneId || (e.aliases || []).some(a => a.toLowerCase() === zoneId.toLowerCase()))
    )
    const zoneTokenName = locEnt
      ? locEnt.token.replace(/^@\{|\}$/g, '')
      : (zoneObj.name || zoneId.replace(/_/g, ' '))

    const resolvedCast = sc.castRaw.map(c => {
      const ent = findEntity(entities, c)
      return ent ? ent.name : c.replace(/^@\{?|\}?$/g, '').trim()
    }).filter(Boolean)

    const resolvedItems = sc.propsRaw.map(pb => {
      const ent = findEntity(entities, pb.prop)
      return ent ? ent.name : pb.prop
    }).filter(Boolean)

    const hasCombatBeat = COMBAT_BEATS.has(sc.beat)
    const isCombat = sc.stage === 'combat' || hasCombatBeat
    const tier = isCombat ? 'C' : ((sc.stage === 'establishing' || resolvedCast.length === 0) ? 'A' : 'B')
    const isAdjacentOrSame = !prevZoneId || prevZoneId === zoneId || (zones[prevZoneId]?.adjacent || []).includes(zoneId)
    const transition = isAdjacentOrSame ? 'adjacent' : 'cut'
    prevZoneId = zoneId

    const layout = franchise.format === '16:9' || !franchise.format
      ? `Tier ${tier}: Single-panel full-bleed horizontal cinematic plate`
      : (tier === 'A'
        ? 'Tier A: Single-panel full-bleed hero plate'
        : tier === 'C'
          ? 'Tier C: Three-panel dynamic vertical manhwa action strip'
          : 'Tier B: Dual-panel manhwa webtoon split strip')

    const replayedStates = PromptDnaCompiler.replayLedgerState(entities, zones, ledgerEvents, sc.num).entityStates || {}
    const hudDeclared = resolvedItems.some(p => /\b(?:hud|simulator\s+interface|system\s+hud\s+panel|status\s+panel|system\s+panel)\b/i.test(p))
    let hudText = sc.hudText || existingHudById.get(sc.id) || ''
    if (!hudText && hudDeclared) {
      const firstCastEnt = sc.castRaw.length > 0 ? findEntity(entities, sc.castRaw[0]) : null
      const actorState = (firstCastEnt && replayedStates[firstCastEnt.id]) || Object.values(replayedStates)[0] || {}
      hudText = buildHudTextFromState(actorState, franchise)
    }

    const characterRefs = [...new Set([...resolvedCast, zoneTokenName, ...resolvedItems])].filter(Boolean)
    const itemRefs = [...new Set(resolvedItems)].filter(Boolean)
    const lockedStateClauses = collectLockedStateClauses(entities, replayedStates)

    scaffolds.push({
      id: sc.id,
      zone: zoneId,
      tier,
      transition,
      stage: sc.stage,
      character_refs: characterRefs,
      item_refs: itemRefs,
      layout,
      hud_text: hudText,
      visual_literal: `${sc.actor} in ${zoneId.replace(/_/g, ' ')}.`,
      narrative_sync: sc.narrativeSync,
      locked_state_clauses: lockedStateClauses
    })
  }

  const written = []
  for (let i = 0; i < scaffolds.length; i += size) {
    const chunk = scaffolds.slice(i, i + size)
    const batchNum = String(Math.floor(i / size) + 1).padStart(2, '0')
    const fileName = `scaffold_B${batchNum}.json`
    fs.writeFileSync(path.join(batchDir, fileName), JSON.stringify(chunk, null, 2) + '\n', 'utf8')
    written.push(fileName)
  }

  console.log(`[SCAFFOLD] ${scaffolds.length} scene(s) -> ${written.length} manifest(s) in ${batchDir}:`)
  console.log(`  ${written.join(', ')}`)
}

function validatePatchFile(patchFilePath) {
  const absPatch = path.resolve(patchFilePath)
  if (!fs.existsSync(absPatch)) {
    console.error(`[FAIL] Patch file not found: ${absPatch}`)
    return false
  }

  const batchDir = path.dirname(absPatch)
  const epDir = path.dirname(batchDir)
  const franchiseDir = path.dirname(epDir)
  const baseName = path.basename(absPatch)
  const batchMatch = baseName.match(/patch_(B\d+)\.json/i)
  if (!batchMatch) {
    console.error(`[FAIL] Patch filename must match patch_BXX.json: ${baseName}`)
    return false
  }

  const scaffoldPath = path.join(batchDir, `scaffold_${batchMatch[1].toUpperCase()}.json`)
  if (!fs.existsSync(scaffoldPath)) {
    console.error(`[FAIL] Missing matching scaffold manifest: ${scaffoldPath}`)
    return false
  }

  const scaffold = readJsonSafe(scaffoldPath)
  const patch = readJsonSafe(absPatch)
  if (!Array.isArray(scaffold)) {
    console.error(`[FAIL] Invalid scaffold JSON: ${scaffoldPath}`)
    return false
  }
  if (!Array.isArray(patch)) {
    console.error(`[FAIL] ${baseName}: Patch must be a JSON array`)
    return false
  }

  const entities = readJsonSafe(path.join(franchiseDir, 'vault', 'entities.json'), {})
  const worldState = readJsonSafe(path.join(epDir, 'world_state.json'), {})
  const errors = []

  if (patch.length !== scaffold.length) {
    errors.push(`GLOBAL: Count mismatch (expected ${scaffold.length} scenes, got ${patch.length})`)
  }

  const scaffoldById = new Map(scaffold.map(s => [s.id.toUpperCase(), s]))
  const seenIds = new Set()

  // Build entity bare-name regexes for character/creature/item entities
  const bareChecks = []
  for (const ent of Object.values(entities)) {
    if (!ent || !['character', 'creature', 'item'].includes(ent.kind)) continue
    const names = [ent.name, ...(ent.scriptAliases || [])].filter(n => n && n.trim().length >= 4)
    for (const n of names) {
      const esc = n.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      bareChecks.push({ canonical: ent.name, re: new RegExp(`\\b${esc}\\b`, 'g') })
    }
  }

  const globalLockedClauses = new Set()
  for (const w of worldState?.damage_windows || []) {
    if (w.phrase) globalLockedClauses.add(String(w.phrase).trim().toLowerCase())
  }
  for (const c of worldState?.timeline_overrides?.character_conditions || []) {
    if (c.phrase) globalLockedClauses.add(String(c.phrase).trim().toLowerCase())
  }

  for (let idx = 0; idx < patch.length; idx++) {
    const entry = patch[idx]
    const rawId = String(entry?.id || '').toUpperCase().trim()
    if (!rawId) {
      errors.push(`INDEX_${idx}: Missing "id"`)
      continue
    }
    if (seenIds.has(rawId)) {
      errors.push(`${rawId}: Duplicate scene ID`)
      continue
    }
    seenIds.add(rawId)

    const scf = scaffoldById.get(rawId)
    if (!scf) {
      errors.push(`${rawId}: Unexpected scene ID not in ${path.basename(scaffoldPath)}`)
      continue
    }

    const lens = typeof entry.lens === 'string' ? entry.lens.trim() : ''
    const action = typeof entry.action_layer === 'string' ? entry.action_layer.trim() : ''

    if (!lens) errors.push(`${rawId}: Empty "lens"`)
    if (!action) errors.push(`${rawId}: Empty "action_layer"`)

    const placeholderRe = /(?:^|\s)(?:!|TBD|TODO)(?=\s|$|[.,;])|\.\.\./i
    if (placeholderRe.test(lens)) errors.push(`${rawId}: Placeholder token in "lens"`)
    if (placeholderRe.test(action)) errors.push(`${rawId}: Placeholder token in "action_layer"`)
    if (typeof entry.animation_prompt === 'string' && entry.animation_prompt.trim()) {
      if (placeholderRe.test(entry.animation_prompt)) errors.push(`${rawId}: Placeholder token in "animation_prompt"`)
    }
    if (entry.animation_priority !== undefined && entry.animation_priority !== null && String(entry.animation_priority).trim() !== '') {
      const normPrio = String(entry.animation_priority).trim().toUpperCase()
      if (!['PRIORITY_VIDEO', 'AMBIENT'].includes(normPrio)) {
        errors.push(`${rawId}: Invalid "animation_priority" "${entry.animation_priority}" (use PRIORITY_VIDEO or AMBIENT)`)
      }
    }

    // Check bare entity names outside @{...}
    const strippedAction = action.replace(/@\{[^}]+\}/g, ' ')
    for (const chk of bareChecks) {
      if (chk.re.test(strippedAction)) {
        errors.push(`${rawId}: Bare entity name "${chk.canonical}" must use @{${chk.canonical}} token`)
      }
      chk.re.lastIndex = 0
    }

    // Check duplicate outfit/sleeve-tear clauses already locked in world_state.json
    const actionLower = action.toLowerCase()
    const lockedList = [...new Set([...(scf.locked_state_clauses || []), ...globalLockedClauses])]
    for (const clause of lockedList) {
      if (clause.length >= 10 && actionLower.includes(clause)) {
        errors.push(`${rawId}: Duplicate locked world_state clause "${clause}" (auto-injected by compiler)`)
      }
    }
  }

  for (const scf of scaffold) {
    if (!seenIds.has(scf.id.toUpperCase())) {
      errors.push(`${scf.id}: Missing from ${baseName}`)
    }
  }

  if (errors.length > 0) {
    console.error(`[VALIDATE FAIL] ${baseName} (${errors.length} error(s)):`)
    for (const e of errors.slice(0, 20)) console.error(`  - ${e}`)
    return false
  }

  console.log(`[VALIDATE PASS] ${baseName}: ${patch.length}/${scaffold.length} scenes clean.`)
  return true
}

function hydrateFromScaffoldsAndPatches(franchiseDir, epDir) {
  const batchDir = path.join(epDir, 'batches')
  const scaffoldFiles = fs.readdirSync(batchDir).filter(f => /^scaffold_B\d+\.json$/i.test(f)).sort()
  const patchFiles = fs.readdirSync(batchDir).filter(f => /^patch_B\d+\.json$/i.test(f)).sort()
  if (scaffoldFiles.length === 0 || patchFiles.length === 0) return null

  const scaffoldTags = scaffoldFiles.map(f => f.match(/scaffold_(B\d+)\.json/i)[1].toUpperCase())
  const patchTags = patchFiles.map(f => f.match(/patch_(B\d+)\.json/i)[1].toUpperCase())
  const missingPatches = scaffoldTags.filter(t => !patchTags.includes(t))
  const orphanPatches = patchTags.filter(t => !scaffoldTags.includes(t))
  if (missingPatches.length > 0 || orphanPatches.length > 0) {
    if (missingPatches.length > 0) console.error(`[FAIL] Missing patch manifest(s) for scaffold batches: ${missingPatches.join(', ')}`)
    if (orphanPatches.length > 0) console.error(`[FAIL] Orphan patch manifest(s) without scaffold: ${orphanPatches.join(', ')}`)
    process.exit(1)
  }

  const franchise = readJsonSafe(path.join(franchiseDir, 'franchise.json'), {})
  const allScenes = []

  for (const pf of patchFiles) {
    const absPatch = path.join(batchDir, pf)
    if (!validatePatchFile(absPatch)) {
      process.exit(1)
    }
    const m = pf.match(/patch_(B\d+)\.json/i)
    const batchTag = m[1].toUpperCase()
    const scaffold = readJsonSafe(path.join(batchDir, `scaffold_${batchTag}.json`), [])
    const patch = readJsonSafe(absPatch, [])
    const patchById = new Map(patch.map(p => [p.id.toUpperCase(), p]))

    const batchScenes = scaffold.map(scf => {
      const p = patchById.get(scf.id.toUpperCase())
      const resolvedHud = (p.hud_text || scf.hud_text || '').trim()
      const hudLine = resolvedHud ? `  <hud_text>${resolvedHud}</hud_text>\n` : ''
      const resolvedAnimPriority = (p.animation_priority || '').trim().toUpperCase()
      const resolvedAnimPrompt = (p.animation_prompt || '').trim()
      const animLines = (resolvedAnimPriority ? `  <animation_priority>${resolvedAnimPriority}</animation_priority>\n` : '') +
        (resolvedAnimPrompt ? `  <animation_prompt>${resolvedAnimPrompt}</animation_prompt>\n` : '')
      const resolvedVrOverlay = p.vr_overlay
        ? (typeof p.vr_overlay === 'string' ? p.vr_overlay.trim() : JSON.stringify(p.vr_overlay))
        : ''
      const vrOverlayLine = resolvedVrOverlay ? `  <vr_overlay>${resolvedVrOverlay}</vr_overlay>\n` : ''
      const resolvedTier = (p.tier && ['A', 'B', 'C'].includes(String(p.tier).toUpperCase())) ? String(p.tier).toUpperCase() : scf.tier
      const resolvedLayout = (franchise.format === '9:16')
        ? (resolvedTier === 'A'
          ? 'Tier A: Single-panel full-bleed hero plate'
          : resolvedTier === 'C'
            ? 'Tier C: Three-panel dynamic vertical manhwa action strip'
            : 'Tier B: Dual-panel manhwa webtoon split strip')
        : `Tier ${resolvedTier}: Single-panel full-bleed horizontal cinematic plate`
      const sceneXml = `<scene id="${scf.id}" zone="${scf.zone}" tier="${resolvedTier}" transition="${scf.transition}">\n` +
        `  <character_refs>${scf.character_refs.join(', ')}</character_refs>\n` +
        `  <item_refs>${scf.item_refs.join(', ')}</item_refs>\n` +
        `  <lens>${p.lens.trim()}</lens>\n` +
        `  <layout>${resolvedLayout}</layout>\n` +
        `  <visual_literal>${scf.visual_literal}</visual_literal>\n` +
        `  <narrative_sync>${scf.narrative_sync}</narrative_sync>\n` +
        `  <action_layer>${p.action_layer.trim()}</action_layer>\n` +
        `${hudLine}${animLines}${vrOverlayLine}  <prompt>\n  </prompt>\n</scene>`
      return { id: scf.id, xml: sceneXml }
    })

    const firstId = batchScenes[0].id
    const lastId = batchScenes[batchScenes.length - 1].id
    const mdName = `${batchTag}_${firstId}_to_${lastId}.md`
    const mdHeader = `# Batch ${batchTag.slice(1)} (${firstId} - ${lastId}, ${batchScenes.length} Scenes)\n\n<!-- Hydrated deterministically from scaffold_${batchTag}.json + patch_${batchTag}.json -->\n\n`
    fs.writeFileSync(path.join(batchDir, mdName), mdHeader + batchScenes.map(s => s.xml).join('\n\n') + '\n', 'utf8')
    allScenes.push(...batchScenes)
  }

  const matrixPath = path.join(epDir, '02_Prompt_Matrix.md')
  const headerMarkdown = [
    `# 02_Prompt_Matrix.md — ${franchise.title || path.basename(franchiseDir)} (${allScenes.length} Scenes)`,
    ``,
    `> **Franchise Code:** \`${franchise.code || 'FRAN'}\``,
    `> **Format:** ${franchise.aspect_token || 'horizontal 16:9 (1920x1080)'}`,
    `> **Total Scenes:** ${allScenes.length}`,
    `> **Compiled By:** Deterministic PromptDnaCompiler v2.0`,
    ``
  ].join('\n')

  fs.writeFileSync(matrixPath, `${headerMarkdown}\n${allScenes.map(s => s.xml).join('\n\n')}\n`, 'utf8')
  const prioCount = allScenes.filter(s => /<animation_priority>PRIORITY_VIDEO<\/animation_priority>/i.test(s.xml)).length
  const cfgI2v = Number(franchise.max_i2v_per_episode)
  const maxI2vCap = (!Number.isNaN(cfgI2v) && cfgI2v > 0) ? cfgI2v : 24
  if (prioCount > maxI2vCap) {
    console.warn(`[WARN] PRIORITY_VIDEO count (${prioCount}) exceeds ${maxI2vCap}-clip episode credit cap (${maxI2vCap * 12} Flow credits @ 12/clip). Trim lower-impact scenes to AMBIENT (or export-fix-batch.js --i2v-only will auto-cap at ${maxI2vCap}).`)
  }
  console.log(`[HYDRATED] ${allScenes.length} scene(s) from ${patchFiles.length} patch file(s) (PRIORITY_VIDEO=${prioCount}/${maxI2vCap}) -> ${matrixPath}`)
  return allScenes.length
}

function runSplit(epDir, size) {
  const matrixPath = path.join(epDir, '02_Prompt_Matrix.md')
  if (!fs.existsSync(matrixPath)) {
    console.error(`[ERROR] Missing 02_Prompt_Matrix.md: ${matrixPath}`)
    process.exit(1)
  }

  const raw = fs.readFileSync(matrixPath, 'utf8')
  const scenes = parseSceneBlocks(raw)
  if (scenes.length === 0) {
    console.error('[ERROR] Zero <scene> blocks found in 02_Prompt_Matrix.md')
    process.exit(1)
  }

  const batchDir = path.join(epDir, 'batches')
  fs.mkdirSync(batchDir, { recursive: true })
  for (const oldFile of fs.readdirSync(batchDir)) {
    if (/^B\d+.*\.md$/i.test(oldFile)) {
      fs.unlinkSync(path.join(batchDir, oldFile))
    }
  }

  const written = []
  for (let i = 0; i < scenes.length; i += size) {
    const chunk = scenes.slice(i, i + size)
    const batchNum = String(Math.floor(i / size) + 1).padStart(2, '0')
    const firstId = chunk[0].id
    const lastId = chunk[chunk.length - 1].id
    const fileName = `B${batchNum}_${firstId}_to_${lastId}.md`
    const filePath = path.join(batchDir, fileName)
    const header = `# Batch ${batchNum} (${firstId} - ${lastId}, ${chunk.length} Scenes)\n\n<!-- Edit ONLY <item_refs>, <lens>, <layout>, <narrative_sync>, <action_layer>, <hud_text>; run batch-matrix.js merge to recompile <prompt>. -->\n\n`
    fs.writeFileSync(filePath, header + chunk.map(formatLeanScene).join('\n\n') + '\n', 'utf8')
    written.push(fileName)
  }

  console.log(`[SPLIT] ${scenes.length} scene(s) -> ${written.length} batch file(s) in ${batchDir}:`)
  console.log(`  ${written.join(', ')}`)
}

function runMerge(franchiseArg, episodeArg, franchiseDir, epDir, shouldCompile) {
  const batchDir = path.join(epDir, 'batches')
  const matrixPath = path.join(epDir, '02_Prompt_Matrix.md')
  if (!fs.existsSync(batchDir)) {
    console.error(`[ERROR] Missing batches/ folder: ${batchDir}`)
    process.exit(1)
  }

  const hydratedCount = hydrateFromScaffoldsAndPatches(franchiseDir, epDir)
  if (!hydratedCount) {
    const batchFiles = fs.readdirSync(batchDir).filter(f => /^B\d+.*\.md$/i.test(f)).sort()
    if (batchFiles.length === 0) {
      console.error(`[ERROR] Zero patch_B*.json or B*.md batch files found in ${batchDir}`)
      process.exit(1)
    }

    const existingById = new Map()
    let existingHeader = `# 02_Prompt_Matrix.md\n`
    if (fs.existsSync(matrixPath)) {
      const existingText = fs.readFileSync(matrixPath, 'utf8')
      const firstSceneIdx = existingText.indexOf('<scene ')
      if (firstSceneIdx > 0) existingHeader = existingText.slice(0, firstSceneIdx).trimEnd()
      for (const s of parseSceneBlocks(existingText)) {
        existingById.set(s.id, s)
      }
    }

    const mergedMap = new Map()
    for (const bf of batchFiles) {
      const content = fs.readFileSync(path.join(batchDir, bf), 'utf8')
      for (const s of parseSceneBlocks(content)) {
        if (!/<prompt>/i.test(s.inner)) {
          const oldPrompt = existingById.get(s.id)?.inner.match(/<prompt>[\s\S]*?<\/prompt>/i)?.[0] || '<prompt>\n  </prompt>'
          s.inner = `${s.inner.trimEnd()}\n  ${oldPrompt}`
        }
        mergedMap.set(s.id, s)
      }
    }

    const sorted = [...mergedMap.values()].sort((a, b) => sceneNum(a.id) - sceneNum(b.id))
    const serialized = sorted.map(s => `<scene id="${s.id}"${s.attrs}>\n${s.inner.trim()}\n</scene>`).join('\n\n')
    fs.writeFileSync(matrixPath, `${existingHeader}\n\n${serialized}\n`, 'utf8')
    console.log(`[MERGED] ${sorted.length} scene(s) from ${batchFiles.length} batch file(s) -> ${matrixPath}`)
  }

  if (shouldCompile) {
    const res = spawnSync(
      process.execPath,
      [path.join(__dirname, 'compile-matrix.js'), franchiseArg, episodeArg],
      { cwd: path.join(STUDIO_ROOT, 'studio'), stdio: 'inherit' }
    )
    process.exit(res.status ?? 0)
  }
}

function main() {
  const args = process.argv.slice(2)
  const sizeIdx = args.indexOf('--size')
  const batchSize = sizeIdx !== -1 ? Math.max(1, parseInt(args[sizeIdx + 1], 10) || 24) : 24
  const noCompile = args.includes('--no-compile')
  const positional = args.filter((a, idx) => !a.startsWith('--') && (sizeIdx === -1 || idx !== sizeIdx + 1))

  const [mode, arg1, arg2] = positional
  if (!mode || !['scaffold', 'validate', 'split', 'merge'].includes(mode)) {
    console.error('Usage: node studio/scripts/batch-matrix.js <scaffold|validate|split|merge> <franchiseId|patchFile> [episodeId] [--size 24] [--no-compile]')
    process.exit(1)
  }

  if (mode === 'validate' && arg1 && !arg2) {
    process.exit(validatePatchFile(arg1) ? 0 : 1)
  }

  if (!arg1 || !arg2) {
    console.error('Usage: node studio/scripts/batch-matrix.js <scaffold|validate|split|merge> <franchiseId> <episodeId>')
    process.exit(1)
  }

  const franchiseDir = resolveFranchiseDir(arg1)
  if (!franchiseDir) {
    console.error(`[ERROR] Franchise not found: ${arg1}`)
    process.exit(1)
  }
  const episodeDir = resolveEpisodeDir(franchiseDir, arg2)
  if (!episodeDir) {
    console.error(`[ERROR] Episode not found: ${arg2}`)
    process.exit(1)
  }

  if (mode === 'scaffold') {
    runScaffold(franchiseDir, episodeDir, batchSize)
  } else if (mode === 'validate') {
    const batchDir = path.join(episodeDir, 'batches')
    const scaffoldFiles = fs.existsSync(batchDir)
      ? fs.readdirSync(batchDir).filter(f => /^scaffold_B\d+\.json$/i.test(f)).sort()
      : []
    const patchFiles = fs.existsSync(batchDir)
      ? fs.readdirSync(batchDir).filter(f => /^patch_B\d+\.json$/i.test(f)).sort()
      : []
    if (patchFiles.length === 0) {
      console.error(`[FAIL] Zero patch_B*.json files found in ${batchDir}`)
      process.exit(1)
    }
    const scaffoldTags = scaffoldFiles.map(f => f.match(/scaffold_(B\d+)\.json/i)[1].toUpperCase())
    const patchTags = patchFiles.map(f => f.match(/patch_(B\d+)\.json/i)[1].toUpperCase())
    const missingPatches = scaffoldTags.filter(t => !patchTags.includes(t))
    const orphanPatches = patchTags.filter(t => !scaffoldTags.includes(t))
    if (missingPatches.length > 0 || orphanPatches.length > 0) {
      if (missingPatches.length > 0) console.error(`[FAIL] Missing patch manifest(s): ${missingPatches.join(', ')}`)
      if (orphanPatches.length > 0) console.error(`[FAIL] Orphan patch manifest(s): ${orphanPatches.join(', ')}`)
      process.exit(1)
    }
    const ok = patchFiles.every(pf => validatePatchFile(path.join(batchDir, pf)))
    process.exit(ok ? 0 : 1)
  } else if (mode === 'split') {
    runSplit(episodeDir, batchSize)
  } else {
    runMerge(arg1, arg2, franchiseDir, episodeDir, !noCompile)
  }
}

main()
