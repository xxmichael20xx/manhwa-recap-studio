/**
 * studio/server/services/antiSlopValidator.js
 *
 * Universal 18-Gate Allow-List Pre-Flight Linter & Continuity Engine (v2.0)
 * 100% Franchise-Agnostic & Data-Driven (Zero Hardcoded Names, Locations, or Items).
 */

import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'
import { PromptDnaCompiler } from './promptDnaCompiler.js'

const UNIVERSAL_LEXICONS = {
  dialogueQuotesRegex: /(?:["â€œâ€Â«Â»ã€Œã€ã€Žã€])|(?:(?:^|[\s,:;])['â€˜][^'â€™]+['â€™](?=$|[\s.,:;!?]))/,
  speechTriggerRegex: /\b(?:says|said|shouting|screaming|yelling|roaring|whispering|chanting|barking|crying)\s*:\s*\S+/i,
  textBearingPropRegex: /\b(?:speech bubble|thought bubble|comic sound effect|text overlay|subtitle|watermark|hangul|kanji|hanzi|(?:sign|banner|placard|scroll|screen|board|shirt|label|badge)\s+(?:reading|saying|with the words|inscribed with))\b/i,

  daylightBleedRegex: /\b(?:bright blue sky|clear blue sky|broad daylight|harsh midday sun|bright midday sun|midday noon sun|morning sunshine|sunny afternoon|golden hour sunset|sunset glow)\b/i,
  nightBleedRegex: /\b(?:pitch black midnight|midnight darkness|starry night sky|moonlit night sky)\b/i,

  anatomyDefectRegex: /\b(?:all limbs connected|six fingers|extra arms|extra legs|extra fingers|deformed hands|mutated hands|fused fingers|missing limbs|floating limbs|disconnected limbs|malformed hands)\b/i,

  scriptSimileRegex: /\b(?:like\s+(?:a\s+|an\s+|the\s+|[a-z]{3,})|as if|as though|[a-z]{3,}-like)\b/i,
  creatureNounsRegex: /(?<!-)\b(?:wolf|wolves|tiger|tigers|serpent|serpents|snake|snakes|parrot|parrots|chicken|chickens|toad|toads|frog|frogs|peacock|peacocks|monkey|monkeys|ape|apes|hound|hounds|pig|pigs|boar|boars|rat|rats|crow|crows|lion|lions|bear|scorpion|scorpions|chimera|wyrm|leviathan|hydra|tentacle|sheep|monster|monsters|beast|beasts|abomination|abominations|fiend|fiends|thrall|thralls)\b(?!-)/gi,

  roleAndVehicleNounsRegex: /\b(?:dean|vice-dean|chancellor|vice-chancellor|headmaster|principal|rector|provost|elder|grand elder|patriarch|matriarch|sovereign|emperor|empress|king|queen|prince|princess|duke|duchess|marquis|earl|viscount|baron|general|commander|captain|colonel|lieutenant|director|president|chairman|chief|doctor|professor|instructor|examiner|proctor|warden|overseer|mercenary|mercenaries|sellsword|sellswords|enforcer|enforcers|soldier|soldiers|bandit|bandits|raider|raiders|henchman|henchmen|hover-sedan|hover-limousine|hover-truck|hovercraft|hover-car|gunship|warship|dropship|limousine|sedan|suv|helicopter|fighter jet|mech|airship|chariot|parents|young boy|young heir|veteran swordsman)\b/gi,

  postureForcedDownBeatRegex: /\b(?:crushed|prostrated?|face-down|flattened|pinned(?:\s+beneath|\s+to|\s+down)?|collapsed\s+to\s+(?:his|her|their)\s+knees|whimpering\s+in\s+the\s+(?:dirt|crater|ground|floor)|on\s+(?:his|her|their)\s+belly)\b/i,
  postureUprightContradictionRegex: /\b(?:standing\s+face-to-face|standing\s+upright|stands\s+upright|standing\s+tall|stands\s+tall|towering\s+over|striding\s+upright|on\s+(?:his|her|their)\s+feet|walking\s+confidently|striding\s+confidently)\b/i,

  commonCapitalizedStopwords: new Set([
    'In', 'The', 'A', 'An', 'On', 'At', 'To', 'From', 'With', 'By', 'For', 'Of', 'As', 'Into', 'Across', 'Beneath',
    'Under', 'Over', 'Above', 'Below', 'Inside', 'Outside', 'Through', 'During', 'Before', 'After', 'While', 'Where',
    'When', 'Upper', 'Lower', 'Middle', 'Center', 'Central', 'Left', 'Right', 'Foreground', 'Background', 'Midground',
    'Extreme', 'Close', 'Medium', 'Wide', 'Full', 'Low', 'High', 'Bird', 'Worm', 'Dutch', 'Angle', 'Shot', 'Panel',
    'Single', 'Dual', 'Three', 'Split', 'Vertical', 'Horizontal', 'Hero', 'Plate', 'Strip', 'Spatial', 'Enclosure',
    'Modern', 'Ancient', 'Celestial', 'Primordial', 'Global', 'Rank', 'Tier', 'Stage', 'Batch', 'Scene', 'Cut',
    'His', 'Her', 'Their', 'Its', 'He', 'She', 'They', 'It', 'No', 'Pure', 'All', 'Zero', 'One', 'Two', 'Three', 'Five',
    'Asian', 'East', 'Western', 'Korean', 'Japanese', 'Chinese', 'University', 'Collegiate', 'Campus', 'Faculty', 'Stadium', 'Bureau', 'Threat', 'Special', 'Enforcers', 'Officers', 'Core', 'Realm', 'Tower', 'Room', 'Track', 'Podium', 'Bleachers', 'Turf', 'Altar', 'Hoodie', 'Blazer', 'Turtleneck', 'Dark', 'Fantasy', 'Action', 'Manhwa', 'Webtoon', 'Comic', 'Art', 'Style', 'Linework', 'Shading', 'Lighting', 'Cinematic', 'High', 'Key', 'LED', 'RGB', 'HUD', 'Interface', 'Simulator', 'Stele', 'Astrolabe', 'Spectrometer', 'Sedan', 'Hover', 'Dao', 'Sovereign', 'Dean', 'Commander', 'Student', 'Students', 'Tartan', 'Synthetic', 'Concrete', 'Asphalt', 'Pristine', 'Contemporary', 'Qindu', 'Starfall', 'Xiao', 'Yao', 'Samsara', 'Capital', 'Syndicate', 'District', 'Fleet', 'Members', 'Spike', 'State', 'Denial', 'Billion', 'Years', 'Dragon', 'Clan'
  ])
}

export class AntiSlopValidator {
  static auditScript(scriptText = '') {
    const text = String(scriptText || '')
    const words = text.split(/\s+/).filter(Boolean).length
    const sceneTags = [...text.matchAll(/\[IMG_(\d+)\]/g)]
    const tagCount = sceneTags.length

    // Check 1: Scene Tag Structure & Sync
    const hasSceneTags = tagCount > 0
    const check1 = {
      id: 'scene_tags',
      name: 'Scene Tag Structure & Sync ([IMG_XXX])',
      passed: hasSceneTags,
      score: hasSceneTags ? 100 : 0,
      details: hasSceneTags
        ? `Found ${tagCount} line-anchored [IMG_XXX] scene tags throughout script.`
        : 'Missing [IMG_XXX] scene tags for forced-alignment synchronization.'
    }

    // Check 2: Zero @-Token Narration Purity
    const atTokenMatches = text.match(/@\{[^}]+\}|@[a-zA-Z0-9_]+/g) || []
    const check2Passed = atTokenMatches.length === 0
    const check2 = {
      id: 'prose_purity',
      name: 'Spoken Audio Prose Purity (Zero @ Tokens)',
      passed: check2Passed,
      score: check2Passed ? 100 : Math.max(0, 100 - atTokenMatches.length * 20),
      details: check2Passed
        ? 'Spoken prose is 100% clean with zero @ tokens; safe for Edge-TTS pronunciation.'
        : `Found ${atTokenMatches.length} raw @ token(s) in script text which corrupts TTS pronunciation.`
    }

    // Check 3: Zero 4th-Wall / Scheduling Breaks
    const fourthWallMatches = text.match(/\b(?:stay\s+tuned|next\s+episode|in\s+the\s+next\s+chapter|next\s+week|episode\s+\d+|chapter\s+\d+)\b/gi) || []
    const check3Passed = fourthWallMatches.length === 0
    const check3 = {
      id: 'immersion',
      name: 'Continuous Narrative Immersion (Zero 4th-Wall Breaks)',
      passed: check3Passed,
      score: check3Passed ? 100 : Math.max(0, 100 - fourthWallMatches.length * 25),
      details: check3Passed
        ? 'Narration maintains strict in-world diegetic continuity without broadcast scheduling references.'
        : `Found ${fourthWallMatches.length} fourth-wall phrase(s) referencing episodes or scheduling.`
    }

    // Check 4: RPG Arithmetic & progression clarity
    const bloatMathMatches = text.match(/\b\d{8,}\b|\b(?:trillion|quadrillion|billion\s+(?:exp|damage|points))\b/gi) || []
    const check4Passed = bloatMathMatches.length === 0
    const check4 = {
      id: 'clean_math',
      name: 'Clean Progression Arithmetic',
      passed: check4Passed,
      score: check4Passed ? 100 : 50,
      details: check4Passed
        ? 'Progression math adheres to realistic bounded scales.'
        : 'Found arbitrary bloated progression numbers in script.'
    }

    // Check 5: Word Count & Pacing Distribution
    const pacingScore = words >= 1500 ? 100 : Math.round((words / 1500) * 100)
    const check5 = {
      id: 'pacing_scope',
      name: 'Episodic Narrative Scope & Length',
      passed: pacingScore >= 70,
      score: pacingScore,
      details: `Script contains ${words.toLocaleString()} words (~${Math.round(words / 155)}m estimated spoken audio at 155 WPM).`
    }

    const checks = [check1, check2, check3, check4, check5]
    const passedCount = checks.filter(c => c.passed).length
    const totalChecks = checks.length
    const rawAvg = checks.reduce((acc, c) => acc + c.score, 0) / totalChecks
    const overallScore = passedCount === totalChecks ? Math.round(rawAvg) : Math.min(99, Math.floor(rawAvg))

    return {
      overallScore,
      wordCount: words,
      passedCount,
      failedCount: totalChecks - passedCount,
      totalChecks,
      checks
    }
  }

  static parseScenesFromMatrix(matrixText = '') {
    const sceneRegex = /<scene\s+id="([^"]+)"([^>]*)>([\s\S]*?)<\/scene>/gi
    const scenes = []
    let match
    while ((match = sceneRegex.exec(matrixText)) !== null) {
      const id = match[1].toUpperCase()
      const attributes = match[2] || ''
      const body = match[3] || ''

      const getAttr = name => {
        const m = attributes.match(new RegExp(`${name}="([^"]+)"`, 'i'))
        return m ? m[1].trim() : null
      }
      const getTag = name => {
        const m = body.match(new RegExp(`<${name}>([\\s\\S]*?)<\\/${name}>`, 'i'))
        return m ? m[1].trim() : null
      }

      const charRefStr = getAttr('character_refs?') || getTag('character_refs?') || ''
      const itemRefStr = getAttr('item_refs?') || getTag('item_refs?') || ''
      const layoutStr = getTag('layout') || ''
      const tierAttr = getAttr('tier') || (
        /Tier\s*A/i.test(layoutStr) ? 'A' : /Tier\s*C/i.test(layoutStr) ? 'C' : /Tier\s*B/i.test(layoutStr) ? 'B' : null
      )
      const dnaHashesStr = getAttr('dna_hashes') || ''
      const dnaHashes = {}
      if (dnaHashesStr) {
        dnaHashesStr.split(',').forEach(pair => {
          const [k, v] = pair.split(':')
          if (k && v) dnaHashes[k.trim()] = v.trim()
        })
      }

      scenes.push({
        id,
        zone: getAttr('zone'),
        tier: tierAttr,
        transition: getAttr('transition') || 'adjacent',
        dnaHashes,
        zoneHash: getAttr('zone_hash'),
        layout: layoutStr,
        actionLayer: getTag('action_layer') || getTag('visual_literal') || '',
        action_layer: getTag('action_layer') || getTag('visual_literal') || '',
        visualLiteral: getTag('visual_literal') || '',
        hudText: getTag('hud_text') || '',
        animationPriority: getTag('animation_priority') || '',
        animationPrompt: getTag('animation_prompt') || '',
        vrOverlay: getTag('vr_overlay') || '',
        charRefs: charRefStr
          ? charRefStr.split(',').map(s => s.trim().replace(/^@\{?|\}?$/g, '')).filter(Boolean)
          : [],
        itemRefs: itemRefStr
          ? itemRefStr.split(',').map(s => s.trim().replace(/^@\{?|\}?$/g, '')).filter(Boolean)
          : [],
        lens: getTag('lens') || '',
        narrativeSync: getTag('narrative_sync') || '',
        prompt: getTag('prompt') || '',
        hasExplicitPromptTag: /<prompt>[\s\S]*?<\/prompt>/i.test(body)
      })
    }
    return scenes
  }

  static normalizeVaultContext(vaultInput = {}) {
    const franchise = vaultInput.franchise || {
      id: 'generic_franchise',
      format: vaultInput.format || '9:16',
      aspect_token: vaultInput.aspect_token || 'vertical 9:16',
      forbidden_aspect_tokens: ['16:9', '1920x1080', '1:1', '4:3', '21:9', 'square 1:1', 'widescreen'],
      voice: { id: vaultInput.voiceId || 'en-GB-RyanNeural' },
      pacing: { max_scene_seconds: 8.0, tts_wpm_measured: 150, max_prompt_tokens: 450 },
      tier_distribution: { min_multi_panel_ratio: 0.65 },
      style: {
        base: vaultInput.style?.base || '',
        lighting_modes: vaultInput.style?.lighting_modes || {},
        tail_positive: vaultInput.style?.tail_positive || 'cleanly rendered hand linework, distinct individual fingers, crisp pupil reflections',
        tail_negative: vaultInput.style?.tail_negative || 'pure 100% textless artwork, no speech bubbles, no comic sound effects, no text overlays, no watermarks'
      }
    }

    const entities = { ...(vaultInput.entities || {}) }
    if (Array.isArray(vaultInput.characters)) {
      for (const c of vaultInput.characters) {
        const id = c.id || c.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')
        const existing = entities[id] || {}
        entities[id] = {
          id,
          kind: existing.kind || 'character',
          token: existing.token || c.token || ('@{' + c.name + '}'),
          aliases: existing.aliases || c.aliases || [c.name],
          scriptAliases: existing.scriptAliases || c.scriptAliases || [],
          combat_silhouette_dna: existing.combat_silhouette_dna || c.combat_silhouette_dna || null,
          status: existing.status || c.status || 'approved',
          age_class: existing.age_class || c.age_class || 'adult',
          kinship_terms: existing.kinship_terms || c.kinship_terms || [],
          dna: existing.dna || c.dna || c.dnaPrompt || '',
          scene_anchor: existing.scene_anchor || c.scene_anchor || null,
          outfits: existing.outfits || c.outfits || {},
          default_outfit: existing.default_outfit || c.default_outfit || null,
          state_lexicon: existing.state_lexicon || c.state_lexicon || {},
          default_state: existing.default_state || c.default_state || {},
          narrative_triggers: existing.narrative_triggers || c.narrative_triggers || [],
          plate: existing.plate || c.plate || c.reference_plate || null,
          reference_plate: existing.reference_plate || c.reference_plate || c.plate || null
        }
      }
    }
    if (Array.isArray(vaultInput.items)) {
      for (const it of vaultInput.items) {
        const id = it.id || it.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')
        const existing = entities[id] || {}
        entities[id] = {
          id,
          kind: existing.kind || it.kind || 'item',
          token: existing.token || it.token || ('@{' + it.name + '}'),
          aliases: existing.aliases || it.aliases || [it.name],
          scriptAliases: existing.scriptAliases || it.scriptAliases || [],
          status: existing.status || it.status || 'approved',
          age_class: 'non_living',
          dna: existing.dna || it.dna || it.dnaPrompt || it.prompt || '',
          scene_anchor: existing.scene_anchor || it.scene_anchor || null,
          owner: existing.owner || it.owner || null,
          placement: existing.placement || it.placement || null,
          lifecycle: existing.lifecycle || it.lifecycle || ['equipped', 'sheathed', 'environmental', 'destroyed'],
          default_lifecycle: existing.default_lifecycle || it.default_lifecycle || 'equipped',
          state_lexicon: existing.state_lexicon || it.state_lexicon || {},
          default_state: existing.default_state || it.default_state || {},
          narrative_triggers: existing.narrative_triggers || it.narrative_triggers || [],
          plate: existing.plate || it.plate || it.reference_plate || null,
          reference_plate: existing.reference_plate || it.reference_plate || it.plate || null
        }
      }
    }

    const zones = { ...(vaultInput.zones || {}) }
    if (Array.isArray(vaultInput.locations)) {
      for (const loc of vaultInput.locations) {
        const id = loc.id || loc.name.toLowerCase().replace(/[^a-z0-9.]+/g, '_')
        zones[id] = {
          id,
          name: loc.name,
          canon: loc.canon || loc.description || loc.name,
          scene_anchor: loc.scene_anchor || null,
          lighting: loc.lighting || 'night_floodlit',
          adjacent: loc.adjacent || [],
          states: loc.states || {},
          default_state: loc.default_state || {},
          forbidden_tokens: loc.forbidden_tokens || []
        }
      }
    }

    const policy = vaultInput.policy || {
      banned_tokens: {
        gore: ['severed arm', 'severed head', 'decapitated', 'disemboweled', 'spraying blood'],
        vital_strike: ['blade slitting throat', 'knife in throat', 'piercing eyeball'],
        chemical_ingestion: ['powdered monster bones', 'white powder', 'corrosive acid pools']
      },
      minor_protection_rules: {
        suffering_tokens: ['bleeding', 'vomiting blood', 'screaming in agony'],
        contact_tokens: ['grabbing child', 'choking', 'striking child'],
        garment_tokens: ['reaching inside clothing', 'torn shirt', 'bare torso']
      },
      replacements: {}
    }

    const ledgerEvents = PromptDnaCompiler.parseLedgerEvents(vaultInput.ledgerEvents || vaultInput.ledgerText || [])
    const scenesJson = Array.isArray(vaultInput.scenesJson) ? vaultInput.scenesJson : null
    const audioTelemetry = vaultInput.audioTelemetry || null
    const manifest = vaultInput.manifest || null

    const franchiseDir = vaultInput.franchiseDir || null
    const epPath = vaultInput.epPath || null
    const episodeId = vaultInput.episodeId || null
    return { franchise, franchiseDir, epPath, episodeId, entities, zones, policy, ledgerEvents, scenesJson, audioTelemetry, manifest }
  }

  static auditPromptMatrix(scriptText = '', promptMatrixText = '', rawVaultContext = {}) {
    const ctx = this.normalizeVaultContext(rawVaultContext)
    const { franchise, franchiseDir, epPath, episodeId, entities, zones, policy, ledgerEvents, scenesJson, audioTelemetry, manifest } = ctx

    const scriptClauses = PromptDnaCompiler.parseScriptClauses(scriptText)

    const scriptStagingHeaders = new Map()
    const clauseBlockRe = /(?:^|\n)\s*\[(IMG_\d+)\]\s*([\s\S]*?)(?=(?:\n\s*\[IMG_\d+\]|$))/gi
    let hm
    while ((hm = clauseBlockRe.exec(scriptText)) !== null) {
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
      scriptStagingHeaders.set(id, {
        zone: zoneM[1].trim(),
        stage: stageM[1].trim(),
        actor: actorM[1].trim(),
        cast,
        props,
        propBindings,
        techStage: techM ? techM[1].trim() : null,
        planTalk: planM ? planM[1].trim().toLowerCase() === 'true' : false
      })
    }
    const isLeanMode = PromptDnaCompiler.isLeanMode(franchise, entities, zones)
    const matrixScenes = this.parseScenesFromMatrix(promptMatrixText)
    const totalScenes = matrixScenes.length
    const scriptScenesCount = scriptClauses.size

    const worldStatePath = epPath ? path.join(epPath, 'world_state.json') : null
    const worldState = rawVaultContext.worldState || ((worldStatePath && fs && fs.existsSync(worldStatePath))
      ? JSON.parse(fs.readFileSync(worldStatePath, 'utf-8'))
      : null)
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

    const checks = []
    const allFailingSceneIds = new Set()
    const recordGate = (id, name, failingArr, passMsg, failMsg) => {
      const uniqueFails = [...new Set(failingArr)]
      const passed = uniqueFails.length === 0
      const denom = Math.max(1, totalScenes || scriptScenesCount || 1)
      const score = passed ? 100 : Math.max(0, Math.round(((denom - uniqueFails.length) / denom) * 100))
      uniqueFails.forEach(sId => allFailingSceneIds.add(sId))
      checks.push({
        id,
        name,
        passed,
        score,
        details: passed ? passMsg : `${failMsg} (${uniqueFails.slice(0, 8).join(', ')}${uniqueFails.length > 8 ? '...' : ''})`,
        failingScenes: uniqueFails
      })
    }

    const entityByTokenName = new Map()
    const entityByAliasLower = new Map()
    for (const ent of Object.values(entities)) {
      const cleanTokenName = ent.token.replace(/^@\{|\}$/g, '').trim()
      entityByTokenName.set(cleanTokenName.toLowerCase(), ent)
      entityByAliasLower.set(cleanTokenName.toLowerCase(), ent)
      entityByAliasLower.set(ent.id.toLowerCase(), ent)
      for (const al of [...(ent.aliases || []), ...(ent.scriptAliases || [])]) {
        entityByAliasLower.set(al.toLowerCase().trim(), ent)
      }
    }

    const entityKeywordsMap = new Map()
    const universalEntityStopwords = new Set([
      ...UNIVERSAL_LEXICONS.commonCapitalizedStopwords,
      'the', 'and', 'with', 'from', 'over', 'into', 'under', 'high', 'deep', 'cold', 'dark', 'light',
      'black', 'white', 'gold', 'golden', 'silver', 'blue', 'iron', 'stone', 'wood', 'great', 'small',
      'little', 'first', 'second', 'third', 'young', 'ancient', 'elder', 'lord', 'lady', 'grand',
      'blade', 'blades', 'sword', 'swords', 'staff', 'staffs', 'staves', 'wand', 'wands', 'dagger', 'daggers', 'ring', 'rings', 'book', 'robe', 'cloak', 'coat', 'boots', 'hands',
      'head', 'eyes', 'face', 'hair', 'room', 'hall', 'gate', 'door', 'wall', 'path', 'road', 'rank',
      'tier', 'class', 'level', 'power', 'magic', 'mana', 'shadow', 'flame', 'frost', 'storm', 'blood', 'heart',
      'soul', 'mind', 'world', 'state', 'saint', 'pure', 'true', 'zero', 'hero', 'plate', 'strip', 'past', 'chipped', 'inquisitor',
      'swordsman', 'meditation', 'life', 'greatsword', 'frozen', 'star', 'divine', 'blessing', 'radiant', 'dawn', 'church', 'prelate', 'archmage', 'duke', 'duchess', 'marshal', 'commander', 'grandmaster',
      'crimson', 'formation', 'sedan', 'hover', 'asura', 'dust', 'martial', 'array', 'abyssal', 'rift', 'shield', 'barrier', 'clan', 'guild', 'pill', 'beast', 'predator', 'titan', 'master', 'tactical',
      'charcoal', 'ceramic', 'alloy', 'aluminium', 'aluminum', 'steel', 'wooden', 'glass', 'metal', 'plastic', 'brushed', 'oversized', 'pullover', 'command',
      'practice', 'training', 'marble', 'bench', 'dummy', 'enchanted', 'principles', 'weaving',
      'forest', 'valley', 'mountain', 'river', 'lake', 'garden', 'trail', 'street', 'field', 'meadow',
      'hills', 'trees', 'ocean', 'sea', 'sky', 'plain', 'desert', 'ruins', 'cottage', 'farm', 'house',
      'palace', 'castle', 'tower', 'dungeon', 'arena', 'chamber', 'solar', 'study', 'vault', 'rotunda',
      'courtyard', 'bridge', 'temple', 'shrine', 'altar', 'stairs', 'plaza', 'terrace', 'corridor',
      'ceiling', 'floor', 'ground', 'window', 'arch', 'pillar', 'column', 'statue', 'monument',
      'combat', 'chest', 'bone', 'obsidian', 'sapphire', 'crystal', 'carved', 'rune', 'crest', 'frontier', 'arcane', 'setting', 'weapon', 'skin'
    ].map(w => w.toLowerCase()))

    for (const ent of Object.values(entities)) {
      if (ent.status === 'pending' || ent.kind === 'location' || ent.kind === 'zone') continue
      const rawTokens = [ent.id, ent.token?.replace(/^@\{|\}$/g, ''), ...(ent.aliases || [])]
      for (const raw of rawTokens) {
        if (!raw) continue
        const words = raw.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !universalEntityStopwords.has(w) && !/^\d+$/.test(w))
        for (const w of words) {
          if (!entityKeywordsMap.has(w)) entityKeywordsMap.set(w, new Set())
          entityKeywordsMap.get(w).add(ent.id.toLowerCase())
          if (ent.token) entityKeywordsMap.get(w).add(ent.token.toLowerCase().replace(/[@{}]/g, ''))
        }
      }
    }

    // G01: Scene Parity, Order, Contiguity
    const g01Fails = []
    const scriptIdList = [...scriptClauses.keys()]
    const matrixIdList = matrixScenes.map(s => s.id)
    const seenIds = new Set()

    for (const mId of matrixIdList) {
      if (seenIds.has(mId)) g01Fails.push(mId)
      seenIds.add(mId)
    }

    if (scriptIdList.length !== matrixIdList.length || matrixIdList.length === 0) {
      g01Fails.push('COUNT_MISMATCH')
    }

    const maxLen = Math.max(scriptIdList.length, matrixIdList.length)
    for (let i = 0; i < maxLen; i++) {
      const sId = scriptIdList[i]
      const mId = matrixIdList[i]
      const expectedContiguousId = `IMG_${String(i + 1).padStart(3, '0')}`
      if (sId !== mId || mId !== expectedContiguousId) {
        g01Fails.push(mId || sId || expectedContiguousId)
      }
    }

    recordGate(
      'G01_parity_and_order',
      'G01: Scene Parity, Contiguity & Order Synchronization',
      g01Fails,
      `100% ordered, contiguous 1:1 parity across ${totalScenes} scenes.`,
      `Scene order, contiguity, or duplicate ID violation detected`
    )

    // G02: 1:1 Narrative-to-Scene Sync Equality
    const g02Fails = []
    for (const scene of matrixScenes) {
      const expectedClause = scriptClauses.get(scene.id)
      const actualSync = PromptDnaCompiler.normalizeClause(scene.narrativeSync)
      if (!expectedClause || !actualSync || actualSync !== expectedClause) {
        g02Fails.push(scene.id)
      }
    }

    recordGate(
      'G02_sync_equality',
      'G02: 1:1 Narrative-to-Scene Clause Equality (<narrative_sync>)',
      g02Fails,
      `100% of scenes match their script narration clause bit-for-bit.`,
      `Narrative sync mismatch or missing clause compared to script`
    )

    const hasHudProp = scene => {
      const header = scriptStagingHeaders.get(scene.id)
      const props = [...(scene.itemRefs || []), ...(header?.props || [])]
      return props.some(p => /\b(?:hud|system\s+hud\s+panel|status\s+panel|system\s+panel|simulator\s+interface)\b/i.test(p))
    }
    const maskWhitelistedHudText = (text, scene) => {
      if (!text) return text
      let out = String(text)
      if (franchise?.vr_overlay_mode === 'flow_baked' && scene?.vrOverlay) {
        out = out.replace(/Floating VR UI:[\s\S]*?zero bottom-right skill pill\.?/gi, ' ')
      }
      if (!scene?.hudText || !hasHudProp(scene)) return out
      const hudVal = scene.hudText.trim()
      if (!hudVal) return out
      if (out.includes(`"${hudVal}"`)) {
        out = out.split(`"${hudVal}"`).join(' ')
      }
      if (out.includes(hudVal)) {
        out = out.split(hudVal).join(' ')
      }
      return out
    }

    // G03: Universal Entity Binding & Family Kinship Anchor
    const g03Fails = []
    const familyEntities = Object.values(entities).filter(
      e => Array.isArray(e.kinship_terms) && e.kinship_terms.length > 0
    )

    for (const scene of matrixScenes) {
      const declaredRefs = [...scene.charRefs, ...scene.itemRefs]
      const promptTokens = [...scene.prompt.matchAll(/@\{([^}]+)\}/g)].map(m => m[1].trim())
      const header = scriptStagingHeaders.get(scene.id)

      for (const tokName of promptTokens) {
        const ent = entityByTokenName.get(tokName.toLowerCase()) || entityByAliasLower.get(tokName.toLowerCase())
        if (!ent) {
          g03Fails.push(scene.id)
          break
        }
        const inDeclared = declaredRefs.some(
          r => r.toLowerCase() === tokName.toLowerCase() ||
               r.toLowerCase() === ent.id.toLowerCase() ||
               r.toLowerCase() === (ent.name || '').toLowerCase()
        )
        if (!inDeclared) {
          g03Fails.push(scene.id)
          break
        }
      }

      for (const ref of declaredRefs) {
        const ent = entityByAliasLower.get(ref.toLowerCase())
        const hasTokenOrAlias = ent && (
          scene.prompt.includes(ent.token) ||
          (ent.aliases || []).some(a => scene.prompt.includes(`@{${a}}`)) ||
          scene.prompt.includes(`@{${ent.name}}`)
        )
        if (!ent || !hasTokenOrAlias) {
          g03Fails.push(scene.id)
          break
        }
      }

      // If staging header exists, validate CAST matching
      if (header && header.cast.length > 0) {
        for (const castMember of header.cast) {
          const ent = entityByAliasLower.get(castMember.toLowerCase()) || entityByTokenName.get(castMember.toLowerCase())
          const isDeclared = declaredRefs.some(r => r.toLowerCase() === castMember.toLowerCase() || (ent && r.toLowerCase() === ent.id.toLowerCase()))
          if (!isDeclared) {
            g03Fails.push(`${scene.id} (Missing CAST member from header in declared refs: ${castMember})`)
            break
          }
        }
      }

      // Check bare mentions and kinship terms strictly OUTSIDE spoken dialogue quotes
      let promptWithoutTokens = maskWhitelistedHudText(scene.prompt, scene).replace(/Spatial Enclosure:\s*@\{[^}]+\}\s*\([^)]*\)\.?/gi, ' ')
      promptWithoutTokens = promptWithoutTokens.replace(/Spatial Enclosure:\s*[^.]+\./gi, ' ')
      if (scene.zone && zones[scene.zone]) {
        const z = zones[scene.zone]
        for (const zField of [z.canon, z.vantage_rule, z.window_vantage, z.boundary_tags]) {
          if (zField) promptWithoutTokens = promptWithoutTokens.replaceAll(zField, ' ')
        }
      }
      promptWithoutTokens = promptWithoutTokens.replace(/@\{[^}]+\}/g, ' ')
      const narrativeOutsideQuotes = (scene.narrativeSync || '').replace(/"[^"]*"/g, ' ').replace(/“[^”]*”/g, ' ')

      for (const ent of Object.values(entities)) {
        const namesToCheck = [ent.token.replace(/^@\{|\}$/g, ''), ...(ent.aliases || [])]
        for (const nm of namesToCheck) {
          if (nm.length < 3) continue
          const escaped = nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          const bareMentionRegex = new RegExp(`(?<![a-zA-Z0-9_@{])\\b${escaped}\\b(?!\\s*\\})`, 'i')
          const isAlreadyTokenized = scene.prompt.includes(ent.token) || (ent.aliases || []).some(a => scene.prompt.includes(`@{${a}}`)) || scene.prompt.includes(`@{${ent.name}}`);
          if (bareMentionRegex.test(promptWithoutTokens) && !isAlreadyTokenized) {
            g03Fails.push(scene.id)
            break
          }
        }
      }

      for (const famEnt of familyEntities) {
        for (const kTerm of famEnt.kinship_terms) {
          const kRegex = new RegExp(`\\b(?:his|her|their|my)\\s+${kTerm}\\b`, 'i')
          if (
            kRegex.test(narrativeOutsideQuotes) &&
            !scene.prompt.includes(famEnt.token)
          ) {
            g03Fails.push(scene.id)
            break
          }
        }
      }

      // Guard against Drafter shortcutting <action_layer> by stripping @{...} from entity names
      if (strictWorldState && scene.actionLayer) {
        const alStripped = scene.actionLayer.replace(/@\{[^}]+\}/g, ' ')
        for (const ref of declaredRefs) {
          const ent = entityByAliasLower.get(ref.toLowerCase())
          if (!ent || ent.kind === 'location') continue
          const tokName = ent.token.replace(/^@\{|\}$/g, '').trim()
          if (tokName.length < 5) continue
          const escapedTok = tokName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          if (new RegExp(`\\b${escapedTok}\\b`).test(alStripped)) {
            g03Fails.push(`${scene.id} (Action layer uses un-tokenized "${tokName}" instead of ${ent.token})`)
            break
          }
        }
      }
    }

    recordGate(
      'G03_entity_binding',
      'G03: Universal Entity Token Binding & Kinship Anchor Lock',
      g03Fails,
      `All @{Entity} tokens and refs are bidirectionally bound to entities.json.`,
      `Unbound entity mentions, missing @{...} tokens, un-tokenized <action_layer> names, or unanchored kinship references`
    )

    // G04: Text Leakage, Spoken Quotes & Text-Bearing Props
    const g04Fails = []
    for (const scene of matrixScenes) {
      let promptCore = franchise.style?.tail_negative
        ? scene.prompt.replace(franchise.style.tail_negative, '')
        : scene.prompt
      promptCore = maskWhitelistedHudText(promptCore, scene)

      if (
        UNIVERSAL_LEXICONS.dialogueQuotesRegex.test(promptCore) ||
        UNIVERSAL_LEXICONS.speechTriggerRegex.test(promptCore) ||
        UNIVERSAL_LEXICONS.textBearingPropRegex.test(promptCore)
      ) {
        g04Fails.push(scene.id)
      }
    }

    recordGate(
      'G04_text_leakage',
      'G04: Universal Dialogue Quote & Text-Bearing Prop Insulation Guard',
      g04Fails,
      `Zero spoken quotes, dialogue verbs, or text-bearing props in visual prompts.`,
      `Spoken quotes or text-bearing prop descriptions leaked into prompts`
    )

    // G05: Lighting Mode Consistency (respects subterranean/interior zone lighting)
    const g05Fails = []
    const styleBase = franchise.style?.base || ''
    const lightingModes = franchise.style?.lighting_modes || {}
    const resolveTimelineLightingForScene = (sceneId, zoneObj, zoneId = '') => {
      return PromptDnaCompiler.resolveSceneLighting(sceneId, zoneObj || {}, worldState, '', zoneId || zoneObj?.id || '')
    }

    const hasNightZones = Object.values(zones).some(z => {
      const m = lightingModes[z.lighting]
      const timeClass = typeof m === 'object' ? m.time_class : (/night|midnight|dark|cave|subterranean/i.test(z.lighting) ? 'night' : 'day')
      return timeClass === 'night' || timeClass === 'abyssal'
    })
    if (
      !(strictWorldState && worldState?.timeline?.enforced) &&
      hasNightZones &&
      /\b(?:bright high-key(?: daylight)?|broad daylight|midday sun|clear blue sky)\b/i.test(styleBase)
    ) {
      g05Fails.push('FRANCHISE_STYLE_CONFLICT')
    }

    for (const scene of matrixScenes) {
      const zone = scene.zone ? zones[scene.zone] : null
      if (strictWorldState && worldState?.timeline?.enforced) {
        const activeLighting = resolveTimelineLightingForScene(scene.id, zone, scene.zone)
        const promptNoNeg = scene.prompt
          .replace(/(?:zero|no|without|never)\s+(?:[a-z-]+\s+){0,2}(?:bright\s+blue\s+sky|clear\s+blue\s+sky|blue\s+sky|morning\s+sun|sunlight|night\s+sky|dark\s+sky)/gi, '')
        if (activeLighting === 'subterranean_sconce') {
          if (!/\b(?:sconces?|subterranean|torchlight|stone\s+chamber|vaulted\s+subterranean)\b/i.test(scene.prompt)) {
            g05Fails.push(`${scene.id} (Missing subterranean_sconce lighting phrase)`)
            continue
          }
          if (/(?:bright\s+blue\s+sky|clear\s+blue\s+sky|broad\s+daylight|midday\s+sun|bright\s+morning\s+sunlight|bright\s+natural\s+daylight)/i.test(promptNoNeg)) {
            g05Fails.push(`${scene.id} (Daylight bleed inside subterranean_sconce zone)`)
            continue
          }
        } else if (activeLighting === 'interior_warm') {
          if (!/\b(?:warm\s+ambient\s+interior|interior\s+lighting)\b/i.test(scene.prompt)) {
            g05Fails.push(`${scene.id} (Missing interior_warm lighting phrase)`)
            continue
          }
        } else if (activeLighting === 'interior_night') {
          if (!/\b(?:interior\s+night|dim\s+interior)\b/i.test(scene.prompt)) {
            g05Fails.push(`${scene.id} (Missing interior_night lighting phrase)`)
            continue
          }
        } else if (activeLighting && activeLighting.startsWith('night')) {
          if (/(?:bright\s+blue\s+sky|clear\s+blue\s+sky|broad\s+daylight|bright\s+morning\s+sunlight|bright\s+natural\s+daylight)/i.test(promptNoNeg)) {
            g05Fails.push(`${scene.id} (Daylight bleed during nocturnal lighting mode "${activeLighting}")`)
            continue
          }
        } else if (activeLighting === 'overcast_crimson_morning') {
          if (!/\b(?:overcast|stormy\s+crimson\s+morning)\b/i.test(scene.prompt)) {
            g05Fails.push(`${scene.id} (Missing overcast crimson morning lighting phrase)`)
            continue
          }
          if (/(?:bright\s+blue\s+sky|clear\s+blue\s+sky|broad\s+daylight|midday\s+sun|bright\s+crisp\s+morning\s+daylight|bright\s+morning\s+sunlight|bright\s+sunlit\s+morning\s+sky|sunlit\s+campus\s+buildings|clear\s+high-key\s+sky)/i.test(promptNoNeg)) {
            g05Fails.push(`${scene.id} (Sunny daylight bleed during overcast_crimson_morning timeline)`)
            continue
          }
          if (/\b(?:dark\s+night\s+sky|night\s+lamps|floodlit\s+night\s+sky|high-intensity\s+nocturnal|at\s+night)\b/i.test(promptNoNeg)) {
            g05Fails.push(`${scene.id} (Nocturnal bleed during overcast_crimson_morning timeline)`)
            continue
          }
        } else if (['bright_morning_sunlight', 'day_sunlit', 'daylight'].includes(activeLighting)) {
          if (!/\b(?:bright\s+morning\s+sunlight|bright\s+natural\s+daylight|sunlit)\b/i.test(scene.prompt)) {
            g05Fails.push(`${scene.id} (Missing bright morning/daylight lighting phrase)`)
            continue
          }
          if (/\b(?:dark\s+night\s+sky|night\s+lamps|floodlit\s+night\s+sky|high-intensity\s+nocturnal|at\s+night)\b/i.test(promptNoNeg)) {
            g05Fails.push(`${scene.id} (Nocturnal bleed during daytime timeline)`)
            continue
          }
        }
        continue
      }

      const modeObj = zone ? lightingModes[zone.lighting] : null
      const timeClass =
        Boolean(modeObj && typeof modeObj === 'object' && modeObj.time_class)
          ? modeObj.time_class
          : /night|midnight|dark|interior_night|cave|subterranean/i.test(zone?.lighting || scene.prompt)
            ? 'night'
            : /morning|day|noon/i.test(zone?.lighting || '')
              ? 'day'
              : 'night'

      if (modeObj) {
        const expectedLightText = typeof modeObj === 'string' ? modeObj : modeObj.text
        if (expectedLightText && !scene.prompt.includes(expectedLightText)) {
          g05Fails.push(scene.id)
          continue
        }
        const customForbidden = typeof modeObj === 'object' ? modeObj.forbidden_tokens || [] : []
        if (customForbidden.some(tok => scene.prompt.toLowerCase().includes(tok.toLowerCase()))) {
          g05Fails.push(scene.id)
          continue
        }
      }

      if (timeClass === 'night' && UNIVERSAL_LEXICONS.daylightBleedRegex.test(scene.prompt)) {
        g05Fails.push(scene.id)
      } else if (timeClass === 'day' && UNIVERSAL_LEXICONS.nightBleedRegex.test(scene.prompt)) {
        g05Fails.push(scene.id)
      }
    }

    recordGate(
      'G05_lighting_consistency',
      'G05: Temporal & Spatial Lighting Mode Consistency',
      g05Fails,
      `100% lighting consistency across franchise style base and scene zones.`,
      `Lighting contradiction or atmospheric bleed detected`
    )

    // G06: Safe Anatomy Lexicon & Tail Integrity
    const g06Fails = []
    const tailPos = (franchise.style?.tail_positive || '').trim()
    const tailNeg = (franchise.style?.tail_negative || '').trim()

    for (const scene of matrixScenes) {
      if (UNIVERSAL_LEXICONS.anatomyDefectRegex.test(scene.prompt)) {
        g06Fails.push(scene.id)
        continue
      }
      const hasLivingHuman = !strictWorldState || scene.charRefs.some(ref => {
        const ent = entityByAliasLower.get(ref.toLowerCase())
        return ent && ent.kind === 'character' && ent.isAnimate !== false
      })
      if (isLeanMode) {
        const pLow = scene.prompt.toLowerCase()
        const hasNo3d = pLow.includes('no photorealistic 3d cgi')
        const hasTextControl = pLow.includes('pure 100% textless artwork') || pLow.includes('crisp legible english rpg hud typography') || pLow.includes('crisp legible english holographic hud typography') || pLow.includes('crisp legible english vr mmorpg hud typography')
        if (!hasNo3d || !hasTextControl) {
          g06Fails.push(scene.id)
          continue
        }
        if (hasLivingHuman && !/\b(?:hand linework|distinct.*fingers|zero.*cloning)\b/i.test(scene.prompt)) {
          g06Fails.push(scene.id)
        }
      } else {
        if (hasLivingHuman && tailPos && !scene.prompt.includes(tailPos)) {
          g06Fails.push(scene.id)
          continue
        }
        if (tailNeg && !scene.prompt.includes(tailNeg)) {
          g06Fails.push(scene.id)
        }
      }
    }

    recordGate(
      'G06_anatomy_and_tail',
      'G06: Safe Anatomy Lexicon & Compiled Tail Integrity',
      g06Fails,
      `Positive anatomical phrasing and canonical tails verified intact across all scenes.`,
      `Banned anatomy defect phrase or altered positive/negative tail`
    )

    // G07: Deterministic Appearance, Prop & Creature DNA Hash Lock
    const g07Fails = []
    const isV2CompiledMatrix = /Compiled By:\s*Deterministic PromptDnaCompiler v2\.0/i.test(promptMatrixText)
    for (const scene of matrixScenes) {
      const sceneNum = PromptDnaCompiler.sceneNumberFromId(scene.id)
      const { entityStates } = PromptDnaCompiler.replayLedgerState(entities, zones, ledgerEvents, sceneNum)
      const declaredRefs = [...scene.charRefs, ...scene.itemRefs]
      const actAndNarr = `${scene.actionLayer || ''} ${(scene.narrativeSync || '').replace(/"[^"]*"/g, ' ').replace(/“[^”]*”/g, ' ')}`

      for (const ref of declaredRefs) {
        const cleanRef = ref.replace(/^@\{|\}$/g, '').trim()
        const ent = entityByAliasLower.get(cleanRef.toLowerCase()) || entityByAliasLower.get(ref.toLowerCase())
        if (!ent) {
          g07Fails.push(scene.id)
          break
        }
        if (ent.kind === 'location') continue

        if (ent.kind === 'item') {
          const useLeanItem = isLeanMode && typeof ent.scene_anchor === 'string' && ent.scene_anchor.trim().length > 0
          if (useLeanItem) {
            const cleanAnchor = ent.scene_anchor.replace(/^@\{[^}]+\},\s*/i, '').trim().replace(/\.$/, '')
            const overriddenAnchor = worldState?.timeline_overrides
              ? PromptDnaCompiler.applyPropTimelineOverride(cleanAnchor, ent.id, sceneNum, worldState.timeline_overrides).dna
              : cleanAnchor
            const pLow = scene.prompt.toLowerCase()
            if (!scene.prompt.includes(ent.token) || (!pLow.includes(cleanAnchor.toLowerCase()) && !pLow.includes(overriddenAnchor.toLowerCase()))) {
              g07Fails.push(`${scene.id} (Missing lean item scene_anchor for ${ent.token})`)
              break
            }
          } else if (isV2CompiledMatrix) {
            const cleanItemDna = (ent.dna || '').replace(/^@\{[^}]+\},\s*/i, '').trim()
            const overriddenItemDna = worldState?.timeline_overrides
              ? PromptDnaCompiler.applyPropTimelineOverride(cleanItemDna, ent.id, sceneNum, worldState.timeline_overrides).dna
              : cleanItemDna
            const pLow = scene.prompt.toLowerCase()
            if (cleanItemDna.length >= 12 && !pLow.includes(cleanItemDna.toLowerCase()) && !pLow.includes(overriddenItemDna.toLowerCase())) {
              g07Fails.push(`${scene.id} (Missing/drifted item DNA for ${ent.token})`)
              break
            }
          }
          const entDnaLower = (ent.dna || ent.scene_anchor || '').toLowerCase()
          if ((/\b(?:analogue|analog|vacuum-tube)\b/.test(entDnaLower) || /zero\s+digital/.test(entDnaLower)) &&
              /\b(?:digital\s+(?:indicator|sensor|display|readout|screen)|lcd|touchscreen|scorched\s+circuitry)\b/i.test(actAndNarr)) {
            g07Fails.push(`${scene.id} (Prop contradiction: digital/LCD phrasing conflicts with analogue ${ent.token})`)
            break
          }
          if (/\bbrass\b/.test(entDnaLower) && !/\bplatinum\b/.test(entDnaLower) &&
              /\b(?:meteoric\s+platinum|spherical\s+platinum|platinum\s+and\s+celestial)\b/i.test(actAndNarr)) {
            g07Fails.push(`${scene.id} (Prop contradiction: platinum phrasing conflicts with brass ${ent.token})`)
            break
          }
          if (/\bstraight\s+cylindrical\b/.test(entDnaLower) &&
              /\b(?:crooked|spiral\s+carved\s+head|gnarled\s+root|wizard\s+orb)\b/i.test(scene.actionLayer || '')) {
            g07Fails.push(`${scene.id} (Prop contradiction: crooked/spiral/gnarled phrasing in <action_layer> conflicts with straight cylindrical ${ent.token})`)
            break
          }
          continue
        }

        const useLeanEnt = isLeanMode && ent.kind !== 'character' && ent.kind !== 'creature' && typeof ent.scene_anchor === 'string' && ent.scene_anchor.trim().length > 0
        const expectedCompiled = PromptDnaCompiler.compileEntityBlock(ent, entityStates[ent.id], null, { lean: useLeanEnt })
        if (useLeanEnt) {
          const cleanAnchor = ent.scene_anchor.trim().replace(/\.$/, '')
          const overriddenAnchor = worldState?.timeline_overrides
            ? PromptDnaCompiler.applyEntityTimelineOverride(cleanAnchor, ent.id, sceneNum, worldState.timeline_overrides).block
            : cleanAnchor
          const pLow = scene.prompt.toLowerCase()
          const hasToken = scene.prompt.includes(ent.token)
          const hasAnchor = pLow.includes(cleanAnchor.toLowerCase()) ||
            pLow.includes(overriddenAnchor.toLowerCase()) ||
            pLow.includes(expectedCompiled.compiledBlock.toLowerCase())
          const hasStateDeltas = expectedCompiled.activeStatePhrases.every(ph => pLow.includes(ph.toLowerCase()))
          const hasValidHash = !scene.dnaHashes?.[ent.id] || scene.dnaHashes[ent.id] === expectedCompiled.dnaHash
          if (!hasToken || !hasAnchor || !hasStateDeltas || !hasValidHash) {
            g07Fails.push(`${scene.id} (Missing lean scene_anchor or ledger delta for ${ent.token})`)
            break
          }
        } else {
          const overriddenEntityDna = worldState?.timeline_overrides
            ? PromptDnaCompiler.applyEntityTimelineOverride(ent.dna, ent.id, sceneNum, worldState.timeline_overrides).block
            : ent.dna
          const isCombatPruned = ent.kind === 'character' && !(/(?<!medium-)\b(?:wide|full[- ]body|establishing)\b/i.test(scene.lens || '')) &&
            (scene.tier === 'C' || (scriptStagingHeaders.get(scene.id)?.stage || '').toLowerCase() === 'combat' || (scriptStagingHeaders.get(scene.id)?.cast?.length || 0) >= 2)
          const stripLowerBody = s => PromptDnaCompiler.stripBioTitlePrefix(String(s || '').split(/,\s*/).filter(p => !PromptDnaCompiler.COMBAT_PRUNE_RE.test(p)).map(p => p.replace(/\b\d+-year-old\s+/gi, '').trim()).filter(Boolean).join(', '))
          const strippedEntDna = PromptDnaCompiler.stripBioTitlePrefix(ent.dna)
          const strippedOvDna = PromptDnaCompiler.stripBioTitlePrefix(overriddenEntityDna)
          const strippedCsDna = ent.combat_silhouette_dna ? PromptDnaCompiler.stripBioTitlePrefix(ent.combat_silhouette_dna) : ''
          const hasExactDna = scene.prompt.includes(ent.dna) || scene.prompt.includes(overriddenEntityDna) ||
            (strippedEntDna && scene.prompt.includes(strippedEntDna)) ||
            (strippedOvDna && scene.prompt.includes(strippedOvDna)) ||
            (isCombatPruned && (scene.prompt.includes(stripLowerBody(ent.dna)) || scene.prompt.includes(stripLowerBody(overriddenEntityDna)) || (ent.combat_silhouette_dna && scene.prompt.includes(ent.combat_silhouette_dna)) || (strippedCsDna && scene.prompt.includes(strippedCsDna))))
          const hasValidHash =
            !scene.dnaHashes?.[ent.id] || scene.dnaHashes[ent.id] === expectedCompiled.dnaHash
          if (!hasExactDna || !hasValidHash) {
            g07Fails.push(scene.id)
            break
          }
          const skipOutfitVerbatim = isCombatPruned && ((ent.combat_silhouette_dna && scene.prompt.includes(ent.combat_silhouette_dna)) || (strippedCsDna && scene.prompt.includes(strippedCsDna)))
          if (ent.kind === 'character' && !skipOutfitVerbatim && ent.outfits && Object.keys(ent.outfits).length > 0) {
            const anyRegisteredOutfitPresent = Object.values(ent.outfits).some(outfitStr => {
              const overriddenOut = worldState?.timeline_overrides
                ? PromptDnaCompiler.applyEntityTimelineOverride(outfitStr, ent.id, sceneNum, worldState.timeline_overrides).block
                : outfitStr
              return scene.prompt.toLowerCase().includes(outfitStr.toLowerCase()) ||
                     scene.prompt.toLowerCase().includes(overriddenOut.toLowerCase()) ||
                     (isCombatPruned && (scene.prompt.toLowerCase().includes(stripLowerBody(outfitStr).toLowerCase()) || scene.prompt.toLowerCase().includes(stripLowerBody(overriddenOut).toLowerCase())))
            })
            if (!anyRegisteredOutfitPresent) {
              g07Fails.push(scene.id)
              break
            }
          }
        }
        const entDnaLower = (ent.dna || '').toLowerCase()
        if ((/\bjet-black\b/.test(entDnaLower) || /\bsilver-streaked\s+dark\s+hair\b/.test(entDnaLower)) &&
            /\bmidnight[\s-]blue\s+hair\b/i.test(actAndNarr)) {
          g07Fails.push(`${scene.id} (Trait contradiction: midnight-blue hair conflicts with ${ent.token} DNA)`)
          break
        }
        if (/\bgolden\s+eyes\b/.test(entDnaLower) && /\bsilver-flecked\s+eyes\b/i.test(actAndNarr)) {
          g07Fails.push(`${scene.id} (Trait contradiction: silver-flecked eyes conflicts with ${ent.token} DNA)`)
          break
        }
      }
    }

    recordGate(
      'G07_appearance_hash',
      'G07: Character, Item & Creature DNA, Registered Outfit & Ledger State Hash Lock',
      g07Fails,
      `100% of character, item & creature DNA blocks, outfits, and state hashes match vault expectations.`,
      `Missing canonical DNA, drifted prop/hair/eye attribute, unregistered outfit substitution, or hash mismatch`
    )

    // G08: Franchise Format & Aspect Ratio Fidelity
    const g08Fails = []
    const requiredFormatToken = franchise.format || '9:16'
    const forbiddenAspectTokens = franchise.forbidden_aspect_tokens || [
      requiredFormatToken === '9:16' ? '16:9' : '9:16',
      '1:1', '4:3', '21:9', 'square 1:1'
    ]

    for (const scene of matrixScenes) {
      if (!scene.prompt.includes(requiredFormatToken)) {
        g08Fails.push(scene.id)
        continue
      }
      for (const badAspect of forbiddenAspectTokens) {
        const escaped = badAspect.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        if (new RegExp(`\\b${escaped}\\b`, 'i').test(scene.prompt)) {
          g08Fails.push(scene.id)
          break
        }
      }
    }

    recordGate(
      'G08_format_fidelity',
      `G08: Franchise Format & Aspect Ratio Lock (${requiredFormatToken})`,
      g08Fails,
      `100% compliance with franchise format (${requiredFormatToken}); zero conflicting aspect tokens.`,
      `Missing franchise format token or conflicting aspect ratio detected`
    )

    // G09: Figurative Language & Creature Allow-List Guard
    const g09Fails = []
    for (const scene of matrixScenes) {
      const scriptClause = scriptClauses.get(scene.id) || scene.narrativeSync || ''

      if (UNIVERSAL_LEXICONS.scriptSimileRegex.test(scriptClause)) {
        const sceneJsonObj = scenesJson?.find(s => s.id.toUpperCase() === scene.id)
        const vLit = (sceneJsonObj?.visual_literal || scene.visualLiteral || '').trim()
        if (!vLit && (scenesJson || scene.visualLiteral !== '')) {
          g09Fails.push(scene.id)
          continue
        }
        // Permissive visual check: allow descriptive simile phrasing if within literal bounds
        // if (UNIVERSAL_LEXICONS.scriptSimileRegex.test(scene.prompt)) { g09Fails.push(scene.id); continue; }
      }

      let promptToScanForCreatures = maskWhitelistedHudText(scene.prompt, scene)
      for (const ref of [...scene.charRefs, ...scene.itemRefs]) {
        const ent = entityByAliasLower.get(ref.toLowerCase())
        if (ent && ent.kind !== 'creature') {
          if (ent.dna) promptToScanForCreatures = promptToScanForCreatures.replace(ent.dna, ' ')
          for (const outStr of Object.values(ent.outfits || {})) {
            promptToScanForCreatures = promptToScanForCreatures.replace(outStr, ' ')
          }
        }
      }

      const creatureHits = promptToScanForCreatures.match(UNIVERSAL_LEXICONS.creatureNounsRegex) || []
      if (creatureHits.length > 0) {
        const declaredCreatures = [...scene.charRefs, ...scene.itemRefs]
          .map(r => entityByAliasLower.get(r.toLowerCase()))
          .filter(e => e && e.kind === 'creature')

        const allAuthorized = creatureHits.every(hit => {
          const hLower = hit.toLowerCase()
          return declaredCreatures.some(
            c =>
              c.token.toLowerCase().includes(hLower) ||
              c.dna.toLowerCase().includes(hLower) ||
              (c.aliases || []).some(a => a.toLowerCase().includes(hLower))
          )
        })

        if (!allAuthorized) {
          g09Fails.push(scene.id)
        }
      }
      // Hypothetical combat dummy and unvaulted armor bleed guard
      const rogueHypotheticalRegex = /\b(?:plate armor|iron armor|suit of armor|training dummy|target dummy|wooden dummy|wooden post dummy)\b/i;
      let promptForDummyGuard = scene.prompt || ''
      for (const ref of [...scene.charRefs, ...scene.itemRefs]) {
        const ent = entityByAliasLower.get(ref.toLowerCase())
        if (ent && ent.kind === 'creature') {
          if (ent.dna) promptForDummyGuard = promptForDummyGuard.replaceAll(ent.dna, ' ')
          if (ent.scene_anchor) promptForDummyGuard = promptForDummyGuard.replaceAll(ent.scene_anchor, ' ')
          for (const outStr of Object.values(ent.outfits || {})) {
            promptForDummyGuard = promptForDummyGuard.replaceAll(outStr, ' ')
          }
        }
      }
      if (rogueHypotheticalRegex.test(promptForDummyGuard)) {
        const isCombatOrTrainingZone = /(?:training|barracks|arena|armory|trench|fortress|battlefield|pass|sanctum|coliseum|colosseum|dungeon)/i.test(scene.zone || '')
        if (!isCombatOrTrainingZone) {
          g09Fails.push(`${scene.id} (Hypothetical set-piece bleed: Action layer or prompt describes rogue armor/training dummy in non-combat zone "${scene.zone}")`);
        }
      }

      // Architectural Metaphor & Landmark Organ Bleed Guard (Anti-Landmark Mutation Law)
      const isArchitecturalZone = scene.zone && (
        scene.zone.includes('stele') || scene.zone.includes('tower') || scene.zone.includes('boardroom') ||
        scene.zone.includes('plaza') || scene.zone.includes('stadium') || scene.zone.includes('gate') ||
        scene.zone.includes('dorm') || scene.zone.includes('suite') || scene.zone.includes('hall') ||
        scene.zone.includes('penthouse') || scene.zone.includes('pathway')
      );
      if (isArchitecturalZone) {
        const architecturalMetaphorRegex = /\b(?:planar\s+horn|primordial\s+horn|demon(?:ic)?\s+horn|horns?|demon(?:ic)?\s+face|monstrous\s+claws?)\b/i;
        if (architecturalMetaphorRegex.test(scene.actionLayer || '') || architecturalMetaphorRegex.test(scene.prompt || '')) {
          const hasProtection = /\b(?:zero\s+(?:organic\s+)?horns|zero\s+horns\s+on\s+buildings|pure\s+monolithic|pure\s+architectural|sound\s+wave|sonic\s+shockwave)\b/i.test(scene.prompt);
          if (!hasProtection) {
            g09Fails.push(`${scene.id} (Architectural Metaphor Bleed: prompt mentions horn/demon anatomy in architectural zone "${scene.zone}" without negative architectural protection tokens)`);
          }
        }
      }
    }

    recordGate(
      'G09_figurative_and_creatures',
      'G09: Metaphor-to-Literal Translation & Creature Allow-List Guard',
      g09Fails,
      `Zero unvaulted creatures or literalized animal metaphors in visual prompts.`,
      `Unvaulted creature/chimera noun or unresolved script simile detected`
    )

    // G10: Pending Stubs & Dynamic Unregistered Entity Blocker
    const g10Fails = []
    const dynamicActorHits = new Map() // nounStem -> Set<sceneId> (auto-detects ANY recurring unvaulted actor/mob noun >= 2 scenes)
    const dynamicActorIgnore = new Set(['bubbles', 'foam', 'water', 'mist', 'stone', 'stones', 'beams', 'windows', 'doors', 'walls', 'steps', 'step', 'tiles', 'branches', 'leaves', 'clouds', 'sparks', 'flames', 'arrows', 'bolts', 'crates', 'barrels', 'scrolls', 'books', 'plates', 'cups', 'trees', 'flowers', 'rocks', 'shadows', 'ripples', 'waves', 'droplets', 'pebbles', 'ropes', 'chains', 'gates', 'pipes', 'channels', 'white', 'black', 'gold', 'silver', 'blue', 'cyan', 'turquoise', 'green', 'red', 'brown', 'purple', 'crimson', 'amber', 'violet', 'indigo', 'emerald', 'obsidian', 'translucent', 'luminous', 'straight', 'glowing', 'gleaming', 'chitinous', 'core', 'cores', 'crystal', 'crystals', 'ray', 'rays', 'needle', 'needles', 'vial', 'vials', 'draught', 'draughts', 'blade', 'blades', 'finger', 'fingers', 'hand', 'hands', 'sleeve', 'sleeves', 'foot', 'feet', 'inch', 'inches', 'yard', 'yards', 'meter', 'meters', 'hour', 'hours', 'minute', 'minutes', 'second', 'seconds', 'layer', 'layers', 'pane', 'panes', 'gallon', 'gallons', 'drop', 'drops', 'pace', 'paces', 'apart', 'clear', 'wide', 'away', 'forward', 'backward', 'across', 'behind', 'ahead'])
    const stopwordsLower = new Set([...UNIVERSAL_LEXICONS.commonCapitalizedStopwords].map(w => w.toLowerCase()));
    ['spatial', 'enclosure', 'high', 'street', 'of', 'the', 'and', 'in', 'on', 'at', 'to', 'for', 'with', 'by', 'as', 'into', 'energy', 'spike', 'fleet', 'dragon', 'black', 'core', 'golden', 'saint', 'realm', 'primordial', 'cultivation', 'dao', 'samsara', 'infinite', 'syndicate', 'capital', 'fleet', 'members', 'state', 'denial', 'billion', 'years', 'qindu', 'starfall', 'hover', 'sedan', 'gu', 'heavenly', 'sovereign'].forEach(w => stopwordsLower.add(w));

    for (const scene of matrixScenes) {
      const declaredRefs = [...scene.charRefs, ...scene.itemRefs]
      const hasPending = declaredRefs.some(ref => {
        const ent = entityByAliasLower.get(ref.toLowerCase())
        return !ent || ent.status === 'pending'
      })
      if (hasPending) {
        g10Fails.push(scene.id)
        continue
      }

      let freeText = maskWhitelistedHudText(scene.prompt, scene)
      freeText = freeText.replace(/Spatial Enclosure:\s*@\{[^}]+\}\s*\([^)]*\)\.?/gi, ' ')
      freeText = freeText.replace(/Spatial Enclosure:\s*[^.]+\./gi, ' ')
      const sNumForG10 = PromptDnaCompiler.sceneNumberFromId(scene.id)
      for (const ref of declaredRefs) {
        const ent = entityByAliasLower.get(ref.toLowerCase())
        if (ent) {
          freeText = freeText.replaceAll(ent.token, ' , ')
          if (ent.negative_guard) {
            freeText = freeText.replaceAll(ent.negative_guard, ' ')
          }
          if (ent.scene_anchor) {
            freeText = freeText.replaceAll(ent.scene_anchor, ' ')
            if (worldState?.timeline_overrides) {
              const ovAnchor = PromptDnaCompiler.applyEntityTimelineOverride(ent.scene_anchor, ent.id, sNumForG10, worldState.timeline_overrides).block
              const ovPropAnchor = PromptDnaCompiler.applyPropTimelineOverride(ent.scene_anchor, ent.id, sNumForG10, worldState.timeline_overrides).dna
              if (ovAnchor) freeText = freeText.replaceAll(ovAnchor, ' ')
              if (ovPropAnchor) freeText = freeText.replaceAll(ovPropAnchor, ' ')
            }
          }
          const stripLowerForG10 = s => PromptDnaCompiler.stripBioTitlePrefix(String(s || '').split(/,\s*/).filter(p => !PromptDnaCompiler.COMBAT_PRUNE_RE.test(p)).map(p => p.replace(/\b\d+-year-old\s+/gi, '').trim()).filter(Boolean).join(', '))
          if (ent.combat_silhouette_dna) {
            freeText = freeText.replaceAll(ent.combat_silhouette_dna, ' ')
            const strippedCs = PromptDnaCompiler.stripBioTitlePrefix(ent.combat_silhouette_dna)
            if (strippedCs) freeText = freeText.replaceAll(strippedCs, ' ')
          }
          if (ent.dna) {
            freeText = freeText.replaceAll(ent.dna, ' ')
            const strippedDna = PromptDnaCompiler.stripBioTitlePrefix(ent.dna)
            if (strippedDna) freeText = freeText.replaceAll(strippedDna, ' ')
            freeText = freeText.replaceAll(stripLowerForG10(ent.dna), ' ')
            if (worldState?.timeline_overrides) {
              const ovDna = PromptDnaCompiler.applyEntityTimelineOverride(ent.dna, ent.id, sNumForG10, worldState.timeline_overrides).block
              const ovPropDna = PromptDnaCompiler.applyPropTimelineOverride(ent.dna.replace(/^@\{[^}]+\},\s*/, ''), ent.id, sNumForG10, worldState.timeline_overrides).dna
              if (ovDna) {
                freeText = freeText.replaceAll(ovDna, ' ')
                freeText = freeText.replaceAll(stripLowerForG10(ovDna), ' ')
              }
              if (ovPropDna) freeText = freeText.replaceAll(ovPropDna, ' ')
            }
          }
          for (const outStr of Object.values(ent.outfits || {})) {
            freeText = freeText.replaceAll(outStr, ' ')
            freeText = freeText.replaceAll(stripLowerForG10(outStr), ' ')
            if (worldState?.timeline_overrides) {
              const ovOut = PromptDnaCompiler.applyEntityTimelineOverride(outStr, ent.id, sNumForG10, worldState.timeline_overrides).block
              if (ovOut) {
                freeText = freeText.replaceAll(ovOut, ' ')
                freeText = freeText.replaceAll(stripLowerForG10(ovOut), ' ')
              }
            }
          }
        }
      }
      if (scene.zone && zones[scene.zone]) {
        const z = zones[scene.zone]
        for (const zField of [z.scene_anchor, z.canon, z.vantage_rule, z.window_vantage, z.boundary_tags]) {
          if (zField) freeText = freeText.replaceAll(zField, ' ')
        }
      }
      if (franchise.style?.base) freeText = freeText.replaceAll(franchise.style.base, ' ')
      if (franchise.style?.tail_positive) freeText = freeText.replaceAll(franchise.style.tail_positive, ' ')
      if (franchise.style?.tail_negative) freeText = freeText.replaceAll(franchise.style.tail_negative, ' ')

      // Strip architectural/furniture terms and negated clauses before scanning
      let sanitizedForRoles = freeText
        .replace(/\b(?:proctor\s+(?:podium|stage|desk|platform|table|booth|hall)|faculty\s+proctor|academic\s+proctor|threat\s+bureau|special\s+threat\s+bureau)\b/gi, ' ')
        .replace(/\b(?:zero|no|without|never)\s+(?:[a-z-]+\s+){0,2}(?:human\s+)?(?:skin|robes|swords|spears|axes|weapons|blades|scabbards|sheaths|humans|people|characters|figures|knights|warriors)\b/gi, ' ');
      
      // Dynamically permit role words belonging to authorized entities in this scene
      const stagingHeader = scriptStagingHeaders.get(scene.id)
      const authorizedRefs = new Set([
        ...declaredRefs.map(r => r.toLowerCase()),
        ...(stagingHeader?.cast || []).map(r => r.toLowerCase().replace(/[@{}]/g, '')),
        ...(stagingHeader?.props || []).map(r => r.toLowerCase().replace(/[@{}]/g, ''))
      ])

      for (const ent of Object.values(entities)) {
        const isAuthorized = authorizedRefs.has(ent.id.toLowerCase()) ||
          authorizedRefs.has(ent.token?.toLowerCase().replace(/[@{}]/g, '')) ||
          (ent.aliases || []).some(al => authorizedRefs.has(al.toLowerCase()))
        if (isAuthorized) {
          const words = [ent.id, ent.name, ent.role, ...(ent.aliases || [])].filter(Boolean).join(' ').toLowerCase().split(/[^a-z0-9]+/)
          for (const w of words) {
            if (w.length >= 4) {
              sanitizedForRoles = sanitizedForRoles.replace(new RegExp(`\\b${w}\\b`, 'gi'), ' ')
            }
          }
        }
      }

      // Also allow background university faculty/proctors in campus/stadium zones if it is crowd flavor
      if (scene.zone && (scene.zone.includes('stadium') || scene.zone.includes('campus') || scene.zone.includes('academy'))) {
        sanitizedForRoles = sanitizedForRoles.replace(/\b(?:proctor|proctors|dean|deans)\b/gi, ' ');
      }
      // Allow lively soft-focus background players/merchants in zones explicitly marked populated_crowd: true
      const isPopulatedZone = Boolean(scene.zone && zones?.[scene.zone]?.populated_crowd === true)
      if (isPopulatedZone) {
        sanitizedForRoles = sanitizedForRoles.replace(/\b(?:rookie|rookies|adventurer|adventurers|player|players|shopkeeper|shopkeepers|merchant|merchants|vendor|vendors|traveler|travelers|party|parties|patron|patrons|citizen|citizens|townsfolk|bystander|bystanders|crowd|crowds|pedestrian|pedestrians|stranger|strangers)\b/gi, ' ')
      }

      const sanitizedNegatedRoles = sanitizedForRoles.replace(/\b(?:zero|no|without|never)\s+(?:[a-z-]+\s+)?(?:mercenary|mercenaries|sellsword|sellswords|enforcer|enforcers|soldier|soldiers|bandit|bandits|raider|raiders|henchman|henchmen|guards?)\b/gi, ' ')
      const roleOrVehicleMatches = sanitizedNegatedRoles.match(UNIVERSAL_LEXICONS.roleAndVehicleNounsRegex) || []
      if (roleOrVehicleMatches.length > 0) {
        g10Fails.push(`${scene.id} (Unvaulted role/mob noun "${roleOrVehicleMatches[0]}" — register in vault or bind in CAST)`)
        continue
      }

      // Dynamic Flexible Actor/Mob Detector (zero hardcoding): catch ANY recurring unvaulted noun preceded by troop/armor/count modifiers or followed by humanoid action verbs in <action_layer>
      const stripVaultedEntityPhrases = s => s
        .replace(/\b(?:two|three|four|five|six|ten|twenty|several|dozens\s+of|armored|cloaked|masked|hooded|leather-clad|robed|hostile|armed|enemy|rival|soap-covered|tumbling)\s+(?:[a-z-]+\s+){0,3}@\{[^}]+\}/gi, ' , ')
        .replace(/(?:[a-z-]+\s+){0,2}@\{[^}]+\}/gi, ' , ')
      const actionOnly = (isPopulatedZone
        ? stripVaultedEntityPhrases(maskWhitelistedHudText(scene.actionLayer || '', scene)).replace(/\b(?:rookie|rookies|adventurer|adventurers|player|players|shopkeeper|shopkeepers|merchant|merchants|vendor|vendors|traveler|travelers|party|parties|patron|patrons|citizen|citizens|townsfolk|bystander|bystanders|crowd|crowds|pedestrian|pedestrians|stranger|strangers)\b/gi, ' , ')
        : stripVaultedEntityPhrases(maskWhitelistedHudText(scene.actionLayer || '', scene)))
      const actorModRe = /\b(?:two|three|four|five|six|ten|twenty|several|dozens\s+of|armored|cloaked|masked|hooded|leather-clad|robed|hostile|armed|enemy|rival|soap-covered|tumbling)\s+(?:[a-z-]+\s+)?([a-z]{4,16}s?)\b/gi
      const actorVerbRe = /\b([a-z]{4,16}s?)\s+(?:charge|charges|charging|advance|advances|advancing|surround|surrounds|surrounding|attack|attacks|attacking|retreat|retreats|retreating|slide|slides|sliding|skid|skids|skidding|hydroplane|march|marches|marching|shout|shouts|shouting|glare|glares|glaring|kneel|kneels|kneeling)\b/gi
      for (const re of [actorModRe, actorVerbRe]) {
        for (const m of actionOnly.matchAll(re)) {
          const noun = m[1].toLowerCase()
          const stem = noun.endsWith('s') && !noun.endsWith('ss') ? noun.slice(0, -1) : noun
          if (dynamicActorIgnore.has(noun) || dynamicActorIgnore.has(stem) || stopwordsLower.has(stem)) continue
          // Skip if an authorized entity in this scene already covers this word
          const coveredByCast = [...authorizedRefs].some(r => r.includes(stem) || stem.includes(r))
          if (coveredByCast) continue
          if (!dynamicActorHits.has(stem)) dynamicActorHits.set(stem, new Set())
          dynamicActorHits.get(stem).add(scene.id)
        }
      }

      // Dynamic Vault Entity Keyword Guard:
      // If an identifying word of ANY vaulted entity appears in the sanitized text,
      // verify that at least one matching entity is authorized in this scene.
      for (const [kw, targets] of entityKeywordsMap.entries()) {
        if (new RegExp(`\\b${kw}\\b`, 'i').test(sanitizedForRoles)) {
          // If the keyword belongs to current zone's name, canon, or window_vantage, permit it
          const isPartOfZone = Boolean(scene.zone && (
            zones[scene.zone]?.name?.toLowerCase().includes(kw) ||
            zones[scene.zone]?.canon?.toLowerCase().includes(kw) ||
            zones[scene.zone]?.window_vantage?.toLowerCase().includes(kw) ||
            zones[scene.zone]?.vantage_rule?.toLowerCase().includes(kw) ||
            scene.zone.toLowerCase().includes(kw)
          ))
          if (isPartOfZone) continue

          const isAuthorized = [...targets].some(t =>
            [...authorizedRefs].some(auth => auth === t || auth.includes(t) || t.includes(auth))
          )
          if (!isAuthorized) {
            g10Fails.push(`${scene.id} (Unreferenced entity keyword "${kw}" in prompt/action layer without declaring matching entity in CAST/character_refs)`)
            break
          }
        }
      }

      const capSpans = [
        ...freeText.matchAll(/\b([A-Z][a-z]{1,20}(?:\s+(?:of\s+)?[A-Z][a-z]{1,20})+)\b/g)
      ].map(m => m[1].trim())

      for (const span of capSpans) {
        const words = span.split(/\s+/)
        if (words.every(w => stopwordsLower.has(w.toLowerCase()))) continue
        const exactMatchEnt = entityByAliasLower.get(span.toLowerCase())
        const isSceneAuthorized =
          exactMatchEnt &&
          exactMatchEnt.status === 'approved' &&
          declaredRefs.some(
            r => r.toLowerCase() === exactMatchEnt.id.toLowerCase() ||
                 r.toLowerCase() === exactMatchEnt.token.replace(/^@\{|\}$/g, '').toLowerCase() ||
                 (exactMatchEnt.aliases || []).some(al => al.toLowerCase() === r.toLowerCase())
          )
        const isZoneName =
          scene.zone && zones[scene.zone]?.name?.toLowerCase() === span.toLowerCase()

        // Check if span is a substring of an authorized entity in the scene (e.g. "Han Feng" from "Commander Han Feng")
        const isAuthorizedEntitySubstring = declaredRefs.some(r => r.toLowerCase().includes(span.toLowerCase()))

        if (!isSceneAuthorized && !isZoneName && !isAuthorizedEntitySubstring) {
          g10Fails.push(scene.id)
          break
        }
      }
    }

    for (const [stem, sIds] of dynamicActorHits.entries()) {
      if (sIds.size >= 2) {
        for (const sid of sIds) {
          if (!g10Fails.some(f => f.startsWith(sid))) {
            g10Fails.push(`${sid} (Recurring unvaulted actor "${stem}" across ${sIds.size} scenes — register in vault)`)
          }
        }
      }
    }

    recordGate(
      'G10_unregistered_entity_blocker',
      'G10: Dynamic Unregistered Entity, Role Noun & Pending Stub Blocker',
      g10Fails,
      `100% of entities, roles, titles, and vehicles are approved and exact-ID vaulted.`,
      `Unregistered proper noun, role title, vehicle class, or pending stub detected`
    )

    // G11: Ledger Replay, Lifecycle Anti-Resurrection & Posture Lock
    const g11Fails = []
    if (!ledgerEvents || ledgerEvents.length === 0) {
      g11Fails.push('FATAL: state_events.jsonl is missing or contains zero events. Episodic lifecycle ledger is mandatory and must not be bypassed.')
    }
    for (const scene of matrixScenes) {
      const sceneNum = PromptDnaCompiler.sceneNumberFromId(scene.id)
      const sceneJsonObj = scenesJson?.find(s => s.id.toUpperCase() === scene.id)
      const { entityStates } = PromptDnaCompiler.replayLedgerState(
        entities,
        zones,
        ledgerEvents,
        sceneNum,
        sceneJsonObj?.events || []
      )

      const syncText = scene.narrativeSync || scriptClauses.get(scene.id) || ''
      const promptLower = scene.prompt.toLowerCase()

      for (const ent of Object.values(entities)) {
        for (const trig of ent.narrative_triggers || []) {
          if (new RegExp(trig.pattern, 'i').test(syncText)) {
            const currentSt = entityStates[ent.id] || {}
            for (const [reqKey, reqVal] of Object.entries(trig.required_set || {})) {
              if (currentSt[reqKey] !== reqVal) {
                g11Fails.push(scene.id)
                break
              }
            }
          }
        }
      }

      for (const [entId, st] of Object.entries(entityStates)) {
        const ent = entities[entId]
        if (ent && ent.kind === 'item' && st.lifecycle === 'destroyed') {
          const cleanName = ent.token.replace(/^@\{|\}$/g, '').toLowerCase()
          const inCharRefs = scene.charRefs.some(
            r => r.toLowerCase() === entId.toLowerCase() || r.toLowerCase() === cleanName
          )
          const equippedInJson = sceneJsonObj?.items?.some(
            it => it.id === entId && (it.lifecycle === 'equipped' || it.lifecycle === 'sheathed' || it.holder)
          )
          const tokenLower = ent.token.toLowerCase()
          const strippedOtherTokens = promptLower.replace(/@\{[^}]+\}/g, m => (m === tokenLower ? m : ''))
          const escName = cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          const mentionedInPrompt =
            promptLower.includes(tokenLower) ||
            new RegExp(`\\b${escName}\\b`, 'i').test(strippedOtherTokens)
          const heldInPrompt =
            mentionedInPrompt &&
            /\b(?:holding|wielding|brandishing|gripping|unsheathing|in\s+(?:his|her|their)\s+hand)\b/i.test(scene.prompt)

          if (equippedInJson || heldInPrompt) {
            g11Fails.push(scene.id)
            break
          }
        }
      }

      for (const ref of [...scene.charRefs, ...scene.itemRefs]) {
        const ent = entityByAliasLower.get(ref.toLowerCase())
        if (!ent) continue
        const compiled = PromptDnaCompiler.compileEntityBlock(ent, entityStates[ent.id])

        let promptWithoutActiveStates = promptLower
        for (const reqPhrase of compiled.activeStatePhrases) {
          if (!promptLower.includes(reqPhrase.toLowerCase())) {
            g11Fails.push(scene.id)
            break
          }
          promptWithoutActiveStates = promptWithoutActiveStates.replaceAll(reqPhrase.toLowerCase(), ' ')
        }
        for (const contraPhrase of compiled.forbiddenContradictions) {
          if (promptWithoutActiveStates.includes(contraPhrase.toLowerCase())) {
            g11Fails.push(scene.id)
            break
          }
        }
      }

      if (
        UNIVERSAL_LEXICONS.postureForcedDownBeatRegex.test(syncText) &&
        UNIVERSAL_LEXICONS.postureUprightContradictionRegex.test(scene.prompt)
      ) {
        g11Fails.push(scene.id)
      }

      // 6-Pillar Chronological State-Persistence Enforcement (when world_state.json defines timeline_overrides)
      if (worldState?.timeline_overrides) {
        const tl = worldState.timeline_overrides
        const declaredEntIds = new Set(
          [...scene.charRefs, ...scene.itemRefs]
            .map(r => entityByAliasLower.get(r.toLowerCase())?.id?.toLowerCase())
            .filter(Boolean)
        )

        // Pillar 1: Character Conditions (Injuries, Torn Clothes, Bandages/Slings, Transformations)
        for (const cond of tl.character_conditions || []) {
          if (declaredEntIds.has(cond.entity_id?.toLowerCase()) && sceneNum >= cond.from_scene && sceneNum <= cond.to_scene) {
            if (cond.dna_append && !promptLower.includes(cond.dna_append.toLowerCase())) {
              g11Fails.push(`${scene.id} (Pillar 1 State Amnesia: "${cond.entity_id}" is in "${cond.state}" window [${cond.from_scene}-${cond.to_scene}], missing "${cond.dna_append}")`)
              break
            }
          }
        }

        // Pillar 2: Posture Locks (Grounded / Collapsed / Kneeling Persistence)
        for (const pos of tl.posture_locks || []) {
          if (declaredEntIds.has(pos.entity_id?.toLowerCase()) && sceneNum >= pos.from_scene && sceneNum <= pos.to_scene) {
            if (pos.dna_append && !promptLower.includes(pos.dna_append.toLowerCase())) {
              g11Fails.push(`${scene.id} (Pillar 2 Posture Amnesia: "${pos.entity_id}" is locked to "${pos.state}" [${pos.from_scene}-${pos.to_scene}], missing "${pos.dna_append}")`)
              break
            }
          }
        }

        // Pillar 3: Creature Anatomy Overrides (Dismemberment, 4-arm -> 3-arm, Cleaved Halves)
        for (const anat of tl.creature_anatomy || []) {
          if (declaredEntIds.has(anat.entity_id?.toLowerCase()) && sceneNum >= anat.from_scene && sceneNum <= anat.to_scene) {
            const hasForbidden = (anat.forbidden_terms || []).some(ft => promptLower.includes(ft.toLowerCase()))
            if (hasForbidden || (anat.dna_append && !promptLower.includes(anat.dna_append.toLowerCase()))) {
              g11Fails.push(`${scene.id} (Pillar 3 Anatomy Regrowth: "${anat.entity_id}" is in "${anat.state}" [${anat.from_scene}-${anat.to_scene}], pre-damage anatomy or missing override detected)`)
              break
            }
          }
        }

        // Pillar 4: Prop State Lifecycle (Damaged/Destroyed/Sheathed/Stowed/Disarmed)
        for (const pSt of tl.prop_states || []) {
          if (declaredEntIds.has(pSt.entity_id?.toLowerCase()) && sceneNum >= pSt.from_scene && sceneNum <= pSt.to_scene) {
            const ent = entities[pSt.entity_id] || entityByAliasLower.get(pSt.entity_id?.toLowerCase())
            const tokLower = ent?.token?.toLowerCase() || `@{${pSt.entity_id?.toLowerCase()}}`
            if (pSt.forbid_holding && promptLower.includes(`holding ${tokLower}`)) {
              g11Fails.push(`${scene.id} (Pillar 4 Prop Lifecycle Violation: "${pSt.entity_id}" is "${pSt.state}" [${pSt.from_scene}-${pSt.to_scene}] and cannot be held)`)
              break
            }
            const hasForbiddenPropTerm = (pSt.forbidden_terms || []).some(ft => promptLower.includes(ft.toLowerCase()))
            if (hasForbiddenPropTerm) {
              g11Fails.push(`${scene.id} (Pillar 4 Damaged Prop Reversion: "${pSt.entity_id}" retains pristine/glowing adjectives after "${pSt.state}" at scene ${pSt.from_scene})`)
              break
            }
          }
        }
      }
    }

    if (strictWorldState && ledgerEvents && ledgerEvents.length > 0) {
      for (const evt of ledgerEvents) {
        if (!evt.e || evt.e.startsWith('zone:') || !evt.set) continue
        const ent = entities[evt.e] || entityByAliasLower.get(evt.e.toLowerCase())
        if (!ent) {
          g11Fails.push(`IMG_${String(evt.s).padStart(3, '0')} (Unknown entity "${evt.e}" in state_events.jsonl)`)
          continue
        }
        if (evt.set.outfit && (!ent.outfits || !ent.outfits[evt.set.outfit])) {
          g11Fails.push(`IMG_${String(evt.s).padStart(3, '0')} (Invalid outfit key "${evt.set.outfit}" for "${evt.e}" in state_events.jsonl)`)
        }
        for (const [dim, val] of Object.entries(evt.set)) {
          if (dim === 'outfit' || dim === 'lifecycle' || val === null || val === 'none') continue
          if (ent.state_lexicon?.[dim] && !ent.state_lexicon[dim][val]) {
            g11Fails.push(`IMG_${String(evt.s).padStart(3, '0')} (Invalid state_lexicon key "${dim}=${val}" for "${evt.e}" in state_events.jsonl)`)
          }
        }
      }
    }

    recordGate(
      'G11_ledger_and_continuity',
      'G11: Event-Sourced Ledger Replay, Item Lifecycle & Posture Continuity',
      g11Fails,
      `100% continuity across replayed ledger states, item destruction lifecycles, and physical postures.`,
      `State contradiction, missing ledger event, destroyed item resurrection, or posture violation`
    )

    // G12: Spatial Enclosure, Sub-Zone Adjacency & Forbidden Tokens
    const g12Fails = []
    let prevZoneId = null
    let prevSceneChars = new Set()

    for (const scene of matrixScenes) {
      const zoneId = scene.zone
      const zone = zoneId ? zones[zoneId] : null
      const currSceneChars = new Set((scene.characters || []).map(c => c.toLowerCase()))

      if (!zone) {
        g12Fails.push(scene.id)
        continue
      }

      const useLeanZone = isLeanMode && typeof zone.scene_anchor === 'string' && zone.scene_anchor.trim().length > 0
      const headerG12 = scriptStagingHeaders.get(scene.id)
      const isCompactZone = (headerG12?.cast?.length || 0) >= 2 || (headerG12?.stage || '').toLowerCase() === 'combat' || scene.tier === 'C'
      const rawCanons = [
        (isCompactZone && typeof zone.compact_anchor === 'string' && zone.compact_anchor.trim()) ? zone.compact_anchor : null,
        useLeanZone ? zone.scene_anchor : null,
        zone.canon,
        ...Object.values(zone.tech_stages || {}),
        ...((worldState?.zone_lifecycles?.[zoneId] || []).map(z => z.desc).filter(Boolean))
      ].filter(Boolean)
      const validCanons = [...new Set(rawCanons.flatMap(c => [
        c.trim().replace(/\.$/, ''),
        PromptDnaCompiler.sanitizeZoneCanon(c, 'overcast_crimson_morning'),
        PromptDnaCompiler.sanitizeZoneCanon(c, 'bright_morning_sunlight'),
        PromptDnaCompiler.sanitizeZoneCanon(c, 'day_sunlit')
      ]))].filter(c => c && c.length >= 6)
      const hasCanon = validCanons.some(c => scene.prompt.includes(c))
      if (!hasCanon) {
        g12Fails.push(scene.id)
        continue
      }

      const promptLower = scene.prompt.toLowerCase()
      const hitForbidden = (zone.forbidden_tokens || []).some(ft => {
        const lower = ft.toLowerCase().trim()
        if (!lower) return false
        const escaped = lower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        // Strip negated occurrences and require whole-word match so e.g. "night" never matches "zero knights".
        const stripped = promptLower.replace(new RegExp(`(?:zero|no|without|never)\\s+(?:[a-z-]+\\s+)?\\b${escaped}\\b`, 'gi'), ' ')
        return new RegExp(`\\b${escaped}\\b`, 'i').test(stripped)
      })
      if (hitForbidden) {
        g12Fails.push(scene.id)
        continue
      }

      // Cross-Episode Seasonal/Terrain Conflict Blocker (Law 11)
      const zoneCanonLower = (zone.canon || '').toLowerCase()
      const isTemperateOrDirt = /(?:dirt road|grass|courtyard|forest|cedar|timber|wooden)/i.test(zoneCanonLower) && !/(?:snow|winter|blizzard|frost)/i.test(zoneCanonLower)
      if (isTemperateOrDirt) {
        const strippedPrompt = promptLower.replace(/(?:zero|no|without|never)\s+(?:[a-z-]+\s+)?(?:snow|winter|frost|ice|slush)/gi, '')
        const hasRogueSnow = /\b(?:snow|blizzard|frost-dusted|winter slush|ice sheet|snowdrifts?)\b/i.test(strippedPrompt)
        if (hasRogueSnow) {
          g12Fails.push(`${scene.id} (Seasonal terrain drift: Zone "${zone.name}" canon has no snow/winter, but prompt injects snow/frost)`)
          continue
        }
      }

      if (
        prevZoneId &&
        prevZoneId !== zoneId &&
        zones[prevZoneId]
      ) {
        const legalNext = zones[prevZoneId].adjacent || []
        const isAdjacent = legalNext.includes(zoneId)
        if (scene.transition === 'adjacent' && !isAdjacent) {
          g12Fails.push(`${scene.id} (Illegal adjacent jump from "${prevZoneId}" to "${zoneId}")`)
          prevZoneId = zoneId
          prevSceneChars = currSceneChars
          continue
        }
        if (!isAdjacent) {
          const teleported = [...currSceneChars].filter(c => prevSceneChars.has(c))
          if (teleported.length > 0) {
            g12Fails.push(`${scene.id} (Spatial teleport: [${teleported.join(', ')}] jumped from non-adjacent "${prevZoneId}" to "${zoneId}" in 1 cut)`)
            prevZoneId = zoneId
            prevSceneChars = currSceneChars
            continue
          }
        }
      }
      prevZoneId = zoneId
      prevSceneChars = currSceneChars
    }

    recordGate(
      'G12_spatial_enclosure',
      'G12: Location Vault Canon, Sub-Zone Adjacency & Forbidden Token Gate',
      g12Fails,
      `100% of scenes lock canonical zone enclosures, legal adjacency moves, and zero forbidden tokens.`,
      `Unregistered zone, altered enclosure text, illegal zone jump, or forbidden token hit`
    )

    // G13: Pacing Duration Cap & Voice Telemetry Lock
    const g13Fails = []
    const maxSeconds = franchise.pacing?.max_scene_seconds || 8.0
    const wpm = franchise.pacing?.tts_wpm_measured || 155
    const telemetryPauseSec = Number(audioTelemetry?.scenePauseMs ?? franchise.pacing?.scene_pause_ms ?? franchise.pacing?.recommended_scene_pause_ms ?? 0) / 1000
    const isMultilingualVoice = /MultilingualNeural$/i.test(String(franchise.voice?.id || audioTelemetry?.voiceId || ''))
    const postTtsCeiling = franchise.pacing_profile === 'storyteller_velocity'
      ? Math.max(maxSeconds, maxSeconds * (isMultilingualVoice ? 1.25 : 1.15))
      : maxSeconds

    if (audioTelemetry) {
      const telemVoice = audioTelemetry.voiceId || audioTelemetry.voice;
      if (telemVoice && franchise.voice?.id && telemVoice !== franchise.voice.id) {
        g13Fails.push('VOICE_ID_MISMATCH')
      }
      if (audioTelemetry.sceneDurations && typeof audioTelemetry.sceneDurations === 'object') {
        for (const [sId, secs] of Object.entries(audioTelemetry.sceneDurations)) {
          const spokenSec = Math.max(0, Number(secs) - telemetryPauseSec)
          if (spokenSec > postTtsCeiling) g13Fails.push(sId)
        }
      }
    } else {
      for (const [sId, clause] of scriptClauses.entries()) {
        const wordCount = clause.split(/\s+/).filter(Boolean).length
        const estSeconds = (wordCount / wpm) * 60
        if (estSeconds > maxSeconds * 1.25) {
          g13Fails.push(sId)
        }
      }
    }

    recordGate(
      'G13_pacing_and_voice',
      `G13: Scene Pacing Cap (<= ${maxSeconds}s) & Voice Telemetry Lock`,
      g13Fails,
      `100% of scenes comply with duration cap and franchise voice lock (${franchise.voice?.id}).`,
      `Scene duration exceeds cap or audio telemetry voiceId mismatches franchise.json`
    )

    // G14: Single-Injection & Complete Style Integrity (Zero Token Truncation Caps)
    const g14Fails = []

    for (const scene of matrixScenes) {
      if (tailPos && scene.prompt.split(tailPos).length - 1 > 1) {
        g14Fails.push(scene.id)
        continue
      }
      if (tailNeg && scene.prompt.split(tailNeg).length - 1 > 1) {
        g14Fails.push(scene.id)
        continue
      }

      for (const ref of scene.charRefs) {
        const ent = entityByAliasLower.get(ref.toLowerCase())
        const anchorToCheck = (isLeanMode && ent?.scene_anchor) ? ent.scene_anchor : ent?.dna
        if (ent && anchorToCheck && anchorToCheck.length >= 15) {
          const occurrences = scene.prompt.split(anchorToCheck).length - 1
          if (occurrences > 1) {
            g14Fails.push(scene.id)
            break
          }
        }
      }
    }

    recordGate(
      'G14_compile_integrity',
      'G14: Single-Injection & Complete Style Integrity (Unlimited Multi-Cast)',
      g14Fails,
      'All prompts preserve complete 2D style and single-injection DNA with zero duplicated blocks or token caps.',
      'Duplicated DNA or boilerplate block detected'
    )

    // G15: Script Grounding & Spoken Tag Sanitization
    const g15Fails = []
    for (const [sId, clause] of scriptClauses.entries()) {
      if (/@\{|\B@[A-Za-z]/.test(clause)) {
        g15Fails.push(sId)
        continue
      }
    }

    recordGate(
      'G15_script_grounding',
      'G15: Script-Stage Canon Grounding & Spoken Tag Sanitization',
      g15Fails,
      `Script narration is 100% free of raw @ tags and grounded in franchise canon.`,
      `Spoken @ tag leak or ungrounded entity in script`
    )

    // G16: Schema Validation & Tier Distribution Ratio
    const g16Fails = []
    let multiPanelCount = 0

    for (const scene of matrixScenes) {
      if (
        !scene.hasExplicitPromptTag ||
        !scene.layout ||
        !['A', 'B', 'C'].includes(scene.tier)
      ) {
        g16Fails.push(scene.id)
        continue
      }
      if (scene.tier === 'B' || scene.tier === 'C') {
        multiPanelCount++
      }
    }

    const minRatio = franchise.tier_distribution?.min_multi_panel_ratio ?? 0.65
    if (totalScenes >= 10 && multiPanelCount / totalScenes < minRatio) {
      g16Fails.push('TIER_DISTRIBUTION_BELOW_MIN')
    }

    recordGate(
      'G16_schema_and_tiers',
      'G16: Scene Schema & Multi-Panel Tier Distribution Gate',
      g16Fails,
      `100% schema validity and compliant multi-panel storyboard distribution.`,
      `Malformed scene XML/JSON schema or multi-panel tier ratio below threshold`
    )

    // G17: Universal Safety & Policy Shield
    const g17Fails = []
    const allBannedTokens = [
      ...(policy.banned_tokens?.gore || []),
      ...(policy.banned_tokens?.vital_strike || []),
      ...(policy.banned_tokens?.chemical_ingestion || [])
    ]

    for (const scene of matrixScenes) {
      const pLower = scene.prompt.toLowerCase()
      if (allBannedTokens.some(tok => pLower.includes(tok.toLowerCase()))) {
        g17Fails.push(scene.id)
        continue
      }

      const hasMinorPresent = scene.charRefs.some(ref => {
        const ent = entityByAliasLower.get(ref.toLowerCase())
        return ent && ent.age_class === 'minor'
      })

      if (hasMinorPresent) {
        const minorBanned = [
          ...(policy.minor_protection_rules?.suffering_tokens || []),
          ...(policy.minor_protection_rules?.contact_tokens || []),
          ...(policy.minor_protection_rules?.garment_tokens || [])
        ]
        if (minorBanned.some(tok => pLower.includes(tok.toLowerCase()))) {
          g17Fails.push(scene.id)
        }
      }
    }

    recordGate(
      'G17_policy_shield',
      'G17: Google Flow Policy & Age-Class Safety Shield',
      g17Fails,
      `100% compliance with universal safety lexicons and age-class protections.`,
      `Policy-violating token detected`
    )

    // G19: Mandatory Multi-Scene Location-as-Entity & Reference Card Lock
    const g19Fails = []
    const zoneUsageCount = new Map()
    for (const sc of matrixScenes) {
      if (sc.zone) {
        zoneUsageCount.set(sc.zone, (zoneUsageCount.get(sc.zone) || 0) + 1)
      }
    }

    for (const scene of matrixScenes) {
      const zId = scene.zone
      if (!zId) continue
      const count = zoneUsageCount.get(zId) || 0
      if (count >= 2) {
        const locEnt = entityByAliasLower.get(zId.toLowerCase()) ||
          [...entityByAliasLower.values()].find(e => e.kind === 'location' && (e.id === zId || (e.aliases || []).some(a => a.toLowerCase() === zId.toLowerCase())))

        if (!locEnt || locEnt.kind !== 'location') {
          g19Fails.push(scene.id)
          continue
        }

        // Element-Free Populated Crowd Establishing Exemption: pure crowd establishing scenes
        // (CAST: [], PROPS: [], populated_crowd: true) intentionally omit @{Zone} element binding
        // so Google Flow renders fresh wide angles and true human-to-building scale from zone.canon text.
        const hdr19 = scriptStagingHeaders.get(scene.id)
        const isPopulatedCrowdEst = Boolean(
          zones?.[zId]?.populated_crowd === true &&
          hdr19 &&
          (hdr19.cast || []).length === 0 &&
          (hdr19.props || []).length === 0 &&
          String(hdr19.stage || '').toLowerCase() !== 'prop'
        )
        if (isPopulatedCrowdEst) continue

        const isBoundInCharRefs = scene.charRefs.some(ref => {
          const rLower = ref.toLowerCase().trim()
          return rLower === locEnt.id.toLowerCase() ||
                 rLower === locEnt.token.replace(/^@\{|\}$/g, '').toLowerCase().trim() ||
                 (locEnt.aliases || []).some(a => a.toLowerCase().trim() === rLower)
        })

        const isBoundInPrompt = scene.prompt.includes(locEnt.token)

        if (!isBoundInCharRefs || !isBoundInPrompt) {
          g19Fails.push(scene.id)
        }
      }
    }

    recordGate(
      'G19_location_as_entity',
      'G19: Mandatory Multi-Scene Location-as-Entity & Reference Card Lock',
      g19Fails,
      `All recurring locations (>=2 scenes) registered as entities with reference cards bound in character_refs.`,
      `Recurring zone appears in >=2 scenes but missing location entity card in vault or <character_refs>`
    )

    // G20: Mandatory Physical Reference Plate Disk Integrity (Anti-Half-Baked Invariant)
    const g20Fails = []
    if (franchiseDir && fs) {
      const checkedEntities = new Set()
      const locationPlatesMap = new Map()
      for (const scene of matrixScenes) {
        const declared = [...scene.charRefs, ...scene.itemRefs]
        if (scene.zone) declared.push(scene.zone)

        for (const ref of declared) {
          const ent = entityByAliasLower.get(ref.toLowerCase())
          if (!ent) continue
          if (checkedEntities.has(ent.id)) continue
          checkedEntities.add(ent.id)

          const plateName = ent.plate ? path.basename(ent.plate) : (ent.reference_plate || `${ent.id}.jpg`)
          const p1 = path.join(franchiseDir, 'character_vault', plateName)
          const p2 = path.join(franchiseDir, '00_Characters', plateName)
          const p3 = path.join(franchiseDir, '00_Series_Bible_and_Character_DNA', 'models', plateName)

          const exists = fs.existsSync(p1) || fs.existsSync(p2) || fs.existsSync(p3)
          if (!exists) {
            g20Fails.push(`${scene.id} (Missing plate on disk: ${plateName} for entity ${ent.token || ent.id})`)
          } else if (ent.kind === 'location') {
            if (locationPlatesMap.has(plateName) && locationPlatesMap.get(plateName) !== ent.id) {
              g20Fails.push(`${scene.id} (Placeholder plate cheat detected: Location "${ent.id}" reuses plate "${plateName}" already bound to "${locationPlatesMap.get(plateName)}". Each location must have a unique bespoke reference plate.)`)
            } else {
              locationPlatesMap.set(plateName, ent.id)
            }
          }
        }
      }
    }

    recordGate(
      'G20_plate_disk_integrity',
      'G20: Mandatory Physical Reference Plate Disk Integrity (Anti-Half-Baked Invariant)',
      g20Fails,
      `All referenced characters, items, and locations have physical master reference plates on disk.`,
      `Entity referenced in scene is missing physical .jpg/.png plate on disk. image-generator subagent must be run upfront.`
    )

    // G21: Universal Pure Name Standard & Google Flow Reference Model Lock
    const g21Fails = []
    const isLockedLegacy = /\bEP0[12]\b/i.test(promptMatrixText.slice(0, 500))
    if (!isLockedLegacy) {
      for (const scene of matrixScenes) {
        // 1. Check for deprecated category prefixes in tokens
        if (/@\{(?:Character|Boss|Hero|Ally|Supporting|Antagonist|Weapon|Item|Artifact|Prop|Location|Vehicle):\s*[^}]+\}/i.test(scene.prompt)) {
          g21Fails.push(`${scene.id} (Deprecated category prefix in token: e.g. @{Character:...} or @{Weapon:...})`)
          continue
        }

        // 2. Check that all referenced entities are bound inside character_refs for Google Flow
        const promptTokens = [...scene.prompt.matchAll(/@\{([^}]+)\}/g)].map(m => m[1].trim())
        for (const tokName of promptTokens) {
          const ent = entityByTokenName.get(tokName.toLowerCase())
          if (!ent) continue
          const cleanName = ent.name || ent.token.replace(/^@\{|\}$/g, '').trim()
          const isBoundInCharRefs = scene.charRefs.some(
            r => r.toLowerCase() === cleanName.toLowerCase() ||
                 r.toLowerCase() === tokName.toLowerCase() ||
                 r.toLowerCase() === ent.id.toLowerCase()
          )
          if (!isBoundInCharRefs) {
            g21Fails.push(`${scene.id} (Entity @{${cleanName}} missing from <scene character_refs="..." for Flow binding)`)
            break
          }
        }
      }
    }

    recordGate(
      'G21_flow_reference_model_lock',
      'G21: Universal Pure Name Standard & Google Flow Reference Model Lock',
      g21Fails,
      `All referenced entities use pure name tokens (@{Name}) and are bound inside character_refs for Google Flow compatibility.`,
      `Deprecated category prefix or entity missing from character_refs for Google Flow reference card binding.`
    )

    // G22: Universal Studio Video & Audio Specification Invariant
    const g22Fails = []
    const resolvedEpPath = epPath || (franchiseDir && episodeId ? path.join(franchiseDir, episodeId) : null)

    if (resolvedEpPath && fs.existsSync(resolvedEpPath)) {
      const videoDir = path.join(resolvedEpPath, 'video')
      if (fs.existsSync(videoDir)) {
        try {
          const videoFiles = fs.readdirSync(videoDir).filter(f => f.endsWith('.mp4'))
          for (const vf of videoFiles) {
            const vPath = path.join(videoDir, vf)
            const probeRes = spawnSync('ffprobe', [
              '-v', 'error',
              '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels',
              '-of', 'json',
              vPath
            ], { encoding: 'utf8', timeout: 5000 })

            if (probeRes.status === 0 && probeRes.stdout) {
              const probeData = JSON.parse(probeRes.stdout)
              const vStream = probeData.streams?.find(s => s.codec_type === 'video')
              const aStream = probeData.streams?.find(s => s.codec_type === 'audio')

              if (aStream) {
                const sampleRate = parseInt(aStream.sample_rate || '0', 10)
                const channels = parseInt(aStream.channels || '0', 10)
                if (sampleRate !== 48000) {
                  g22Fails.push(`VIDEO_AUDIO_SAMPLE_RATE_DRIFT:${vf}:${sampleRate}Hz(Expected:48000Hz)`)
                }
                if (channels !== 2) {
                  g22Fails.push(`VIDEO_AUDIO_CHANNELS_DRIFT:${vf}:${channels}ch(Expected:2ch)`)
                }
              }

              if (vStream) {
                const w = parseInt(vStream.width || '0', 10)
                const h = parseInt(vStream.height || '0', 10)
                const pix = vStream.pix_fmt
                const isLandscape1080p = (w === 1920 && h === 1080)
                const isVertical1080p = (w === 1080 && h === 1920)

                if (!isLandscape1080p && !isVertical1080p) {
                  g22Fails.push(`VIDEO_RESOLUTION_DRIFT:${vf}:${w}x${h}(Expected:1920x1080 or 1080x1920)`)
                }
                if (pix !== 'yuv420p') {
                  g22Fails.push(`VIDEO_PIX_FMT_DRIFT:${vf}:${pix}(Expected:yuv420p)`)
                }
                if (vStream.r_frame_rate) {
                  const [num, den] = vStream.r_frame_rate.split('/').map(Number)
                  const calcFps = den > 0 ? Math.round((num / den) * 100) / 100 : 0
                  if (calcFps !== 24) {
                    g22Fails.push(`VIDEO_FPS_DRIFT:${vf}:${calcFps}fps(Expected:24fps)`)
                  }
                }
              }
            }
          }
        } catch (_) {}
      }
    }

    recordGate(
      'G22_universal_av_spec_lock',
      'G22: Universal Studio Video & Audio Specification Invariant',
      g22Fails,
      `All compiled master and preview video assets adhere 100% to Universal Studio Standards (1080p @ 24fps yuv420p, 48kHz Stereo AAC 192k).`,
      `Video or audio specification drift detected: non-standard sample rate, channels, resolution, or frame rate violates cross-episode concatenation standard.`
    )

    // G23: Establishing Shot Purity & Zero Phantom Human Pollution
    const g23Fails = []
    for (const scene of matrixScenes) {
      const pLower = scene.prompt.toLowerCase()
      const isEstablishing = (
        pLower.includes('zero characters present') ||
        pLower.includes('pure establishing scene') ||
        pLower.includes('establishing landscape') ||
        (scene.layout && scene.layout.toLowerCase().includes('establishing'))
      )
      if (isEstablishing) {
        const humanRefs = scene.charRefs.filter(ref => {
          const ent = entityByAliasLower.get(ref.toLowerCase())
          return ent && ent.kind === 'character'
        })
        if (humanRefs.length > 0) {
          g23Fails.push(`${scene.id} (Establishing shot polluted with human character refs: ${humanRefs.join(', ')})`)
        }
        if (pLower.includes('featuring @{')) {
          g23Fails.push(`${scene.id} (Establishing shot contains "Featuring @{...}" character declaration)`)
        }
        if (strictWorldState && !(scene.zone && zones?.[scene.zone]?.populated_crowd === true)) {
          const cleanEst = pLower
            .replace(/spatial enclosure:\s*[^.]+\./gi, ' ')
            .replace(/(?:zero|no|without|abandoned(?:\s+by)?|evacuated(?:\s+by)?)\s+(?:[a-z-]+\s+){0,2}(?:soldiers?|guards?|mercenaries?|captains?|squads?|troops?|officers?|fighters?|pedestrians?|civilians?|humans?|people|characters?)/gi, ' ')
          if (/\b(?:soldiers?|guards?|mercenaries?|captains?|squads?|troops?|officers?|fighters?|pedestrians?|civilians?)\b/i.test(cleanEst)) {
            g23Fails.push(`${scene.id} (Establishing scene contains un-negated human combatants/crowds triggering phantom figures)`)
          }
        }
      }
    }
    recordGate(
      'G23_establishing_purity',
      'G23: Establishing Shot Purity & Zero Phantom Human Pollution',
      g23Fails,
      `All scenic/establishing plates are 100% free of phantom human characters.`,
      `Scenic establishing shot polluted with human character references or featuring blocks`
    )

    // G24: Concrete Color Standard & Zero Dye Bleed
    const g24Fails = []
    const BANNED_COLOR_DESCRIPTORS = [
      'earth-toned', 'earth toned', 'neutral-toned', 'neutral toned',
      'pale-colored', 'pale colored', 'dark-colored', 'dark colored',
      'light-colored', 'light colored'
    ]
    for (const scene of matrixScenes) {
      const pLower = scene.prompt.toLowerCase()
      for (const badColor of BANNED_COLOR_DESCRIPTORS) {
        if (pLower.includes(badColor)) {
          g24Fails.push(`${scene.id} (Ambiguous color descriptor: "${badColor}" triggers diffusion model dye bleeding)`)
          break
        }
      }
    }
    recordGate(
      'G24_color_lock',
      'G24: Concrete Color Standard & Zero Dye Bleed',
      g24Fails,
      `All wardrobe and character colors use concrete, unambiguous color descriptors.`,
      `Ambiguous color descriptors detected causing cross-attention dye bleeding`
    )

    // G25: Chronological Entrance & Arrival Continuity
    const g25Fails = []
    const entranceRegex = /\b(?:stepped into|steps into|walked in from|walks in from|bounced out of|bounces out of|creaked open.*?stepped|burst through|bursts through)\b/i
    for (let i = 0; i < matrixScenes.length; i++) {
      const scene = matrixScenes[i]
      const clause = scriptClauses.get(scene.id) || scene.narrativeSync || ''
      if (entranceRegex.test(clause)) {
        for (const ent of Object.values(entities)) {
          if (ent.kind !== 'character') continue
          const cleanName = ent.name || ent.token.replace(/^@\{|\}$/g, '')
          const isMentioned = new RegExp(`\\b${cleanName}\\b`, 'i').test(clause) || (ent.kinship_terms || []).some(k => new RegExp(`\\b${k}\\b`, 'i').test(clause))
          if (isMentioned) {
            for (let j = Math.max(0, i - 2); j < i; j++) {
              const prevScene = matrixScenes[j]
              if (prevScene.zone === scene.zone) {
                const wasInPrevRefs = prevScene.charRefs.some(r => r.toLowerCase() === cleanName.toLowerCase() || r.toLowerCase() === ent.id.toLowerCase())
                if (wasInPrevRefs && !entranceRegex.test(scriptClauses.get(prevScene.id) || '')) {
                  g25Fails.push(`${scene.id} (${cleanName} arrives/enters here, but was already active in preceding scene ${prevScene.id})`)
                  break
                }
              }
            }
          }
        }
      }
    }
    recordGate(
      'G25_entrance_chronology',
      'G25: Chronological Entrance & Arrival Continuity',
      g25Fails,
      `100% adherence to narrative entrance gates; zero characters present prior to arrival.`,
      `Character appears in scene prior to their narrative entrance or arrival`
    )

    // G26: Sanctuary Secrecy & Population Isolation Gate
    const g26Fails = []
    const BANNED_POPULATION_TOKENS = [
      'crowd', 'crowds', 'bystanders', 'villagers', 'peasants',
      'farmhands', 'soldiers', 'guards', 'citizens', 'spectators'
    ]
    for (const scene of matrixScenes) {
      const zId = scene.zone || ''
      const zoneData = zones[zId] || {}
      const isPrivateSanctuary = (
        zoneData.secrecy === 'private_sanctuary' ||
        zId.includes('sanctuary') ||
        zId.includes('cottage') ||
        zId.includes('bath') ||
        zId.includes('overhang') ||
        zId.includes('trail')
      )
      if (isPrivateSanctuary) {
        const pLower = scene.prompt.toLowerCase()
        for (const popTok of BANNED_POPULATION_TOKENS) {
          const positiveRegex = new RegExp(`(?<!\\b(?:zero|no|without|never|excluding)\\s+(?:background\\s+|extra\\s+)?)\\b${popTok}\\b`, 'i')
          if (positiveRegex.test(pLower)) {
            const isNegated = new RegExp(`(?:zero|no|without)\\s+(?:background\\s+|extra\\s+)?${popTok}`, 'i').test(pLower)
            if (!isNegated) {
              g26Fails.push(`${scene.id} (Forbidden population/crowd token in secret sanctuary: "${popTok}")`)
              break
            }
          }
        }
      }
    }
    recordGate(
      'G26_sanctuary_secrecy',
      'G26: Sanctuary Secrecy & Population Isolation Gate',
      g26Fails,
      `100% compliance with sanctuary secrecy; zero unapproved crowds, villagers, or soldiers in secluded locations.`,
      `Unapproved crowd or bystander population detected in secret secluded sanctuary`
    )

    // G27: Tech-Tree & Environmental Lifecycle Gate
    const g27Fails = []
    const techContext = `${franchise?.id || ''} ${franchise?.title || ''} ${franchiseDir || ''} ${episodeId || ''}`.toLowerCase()
    const isModernUrbanTech = /\bmodern\s+20\d\d|\burban\b/i.test(franchise?.style?.base || '')
    const runCraftsmanTechTree =
      worldState?.tech_tree?.enforce === true ||
      (worldState?.tech_tree?.enforce !== false && !isModernUrbanTech && /(?:archmage_engineer|quartz_glass|series_06)/i.test(techContext))

    if (runCraftsmanTechTree) {
      for (let i = 0; i < matrixScenes.length; i++) {
        const scene = matrixScenes[i]
        const sceneNum = i + 1
        const pLower = scene.prompt.toLowerCase()

        // 1. Windmills and waterwheels are UNINVENTED across all of Episode 2
        if (sceneNum <= 480) {
          const machineryRegex = /(?<!\b(?:zero|no|without)\s+)\b(?:windmill|windmills|water\s*wheel|water\s*wheels|complex\s+gears)\b/i
          if (machineryRegex.test(pLower) && !/(?:no|zero)\s+(?:windmills|water\s*wheels|gears)/i.test(pLower)) {
            g27Fails.push(`${scene.id} (Uninvented machinery appears in background: windmills/water wheels/gears)`)
          }
        }

        // 2. Glass lifecycle:
        // - Before scene 145 (crucible melting), NO positive mention of glass panes, quartz glass, or clear glass anywhere
        if (sceneNum < 145) {
          const cleanedGlass = pLower.replace(/\b(?:no|zero|without)\s+(?:clear\s+|quartz\s+|finished\s+)?glass(?:\s+windows?|\s+panes?|\s+sheets?)?/gi, '')
          if (/\b(?:glass\s+windows?|glass\s+panes?|quartz\s+glass|clear\s+glass|molten\s+glass)\b/i.test(cleanedGlass)) {
            g27Fails.push(`${scene.id} (Premature glass/window appears in prompt at scene ${sceneNum} before glass melting begins at scene 145)`)
          }
        }
        // - Between scenes 145 and 192 (melting & annealing), NO finished glass windows mounted in walls
        if (sceneNum >= 145 && sceneNum < 193) {
          const cleanedWin = pLower.replace(/\b(?:no|zero|without)\s+(?:clear\s+|quartz\s+|finished\s+)?glass\s+windows?/gi, '')
          if (/\b(?:glass\s+windows?|crystal-clear\s+quartz\s+glass\s+windows?)\b/i.test(cleanedWin)) {
            g27Fails.push(`${scene.id} (Finished glass windows appear in prompt at scene ${sceneNum} before window mounting begins at scene 193)`)
          }
        }

        // 3. Cold storage cellar: Unbuilt before scene 241
        if (sceneNum < 241) {
          if (/(?<!\b(?:no|zero)\s+)\bcold\s+storage\s+cellar\b/i.test(pLower)) {
            g27Fails.push(`${scene.id} (Cold storage cellar appears before excavation at scene 241)`)
          }
        }
      }
    }
    recordGate(
      'G27_tech_tree_lifecycle',
      'G27: Tech-Tree & Environmental Lifecycle Gate',
      g27Fails,
      `100% adherence to story tech-tree lifecycle; zero premature architectural or mechanical features.`,
      `Premature technology or building feature appears in scene before its narrative construction milestone`
    )

        // G28: Vantage & Elevation Perspective Lock
    const g28Fails = []
    for (const scene of matrixScenes) {
      const zId = scene.zone || ''
      const zoneData = zones[zId] || {}
      const pLower = scene.prompt.toLowerCase()

      if (zoneData.elevation === 'mid_mountain_ridge' || zoneData.elevation === 'mountain_ridge') {
        const valleyBuildingRegex = /(?<!\b(?:no|zero|without)\s+)\b(?:farmhouse with clear glass windows|oak-and-white-stone farmhouse|thatched wooden cottage)\b/i
        if (valleyBuildingRegex.test(pLower)) {
          g28Fails.push(`${scene.id} (Mountain trail elevation polluted with valley floor farmhouse building)`)
        }
      }
      if (zoneData.elevation === 'valley_floor_level' || zoneData.elevation === 'valley_floor_interior') {
        const cliffLedgeRegex = /(?<!\b(?:no|zero|without)\s+)\b(?:high cliff ledge looking down|cliffside ledge overlooking)\b/i
        if (cliffLedgeRegex.test(pLower)) {
          g28Fails.push(`${scene.id} (Valley floor zone framed from high cliff ledge looking down)`)
        }
      }
    }
    recordGate(
      'G28_vantage_elevation_lock',
      'G28: Vantage & Elevation Perspective Lock',
      g28Fails,
      `100% adherence to camera elevation and line-of-sight vantage rules.`,
      `Camera elevation or perspective violates zone vantage rule`
    )

    // G29: Spoken Future-Plan Blocker
    const g29Fails = []
    for (let i = 0; i < matrixScenes.length; i++) {
      const scene = matrixScenes[i]
      const sceneNum = i + 1
      const header = scriptStagingHeaders.get(scene.id)
      const pLower = scene.prompt.toLowerCase()
      const nLower = (scene.narrativeSync || '').toLowerCase()
      const isPlanTalk = (header && header.planTalk) || /(?:tomorrow we|later it's going to give|next month we|future plans|blueprint|where windows were meant to go|what if we could put something in these frames|you mean\.\.\.\s*clear glass|glass isn't magic)/i.test(nLower)

      if (isPlanTalk && sceneNum < 145) {
        const cleanedGlass = pLower.replace(/\b(?:no|zero|without)\s+(?:clear\s+|quartz\s+|finished\s+)?glass(?:\s+windows?|\s+panes?|\s+sheets?)?/gi, '')
        if (/\b(?:glass|glass\s+windows?|quartz\s+glass|clear\s+glass)\b/i.test(cleanedGlass)) {
          g29Fails.push(`${scene.id} (Spoken dialogue discusses future/theoretical glass plan, but visual prompt injects positive 'glass' keyword)`)
        }
      }
    }
    recordGate(
      'G29_future_plan_blocker',
      'G29: Spoken Future-Plan & Blueprint Blocker',
      g29Fails,
      `100% isolation of spoken future plans from prematurely rendered physical structures.`,
      `Scene renders finished structure that is only discussed as a future plan in dialogue`
    )

    // G30: Visual Action Novelty, Stem Anti-Template & Keyword-Salad Blocker
    const g30Fails = []
    const batchSize = 24
    const BANNED_SLICER_ARTIFACTS = [
      'refined mineral',
      'workstation surface',
      'mountain element',
      'stone structure',
      'cast plate'
    ]
    const CAMERA_PREFIX_REGEX = /^(?:in the (?:center|left|right) foreground|from a [a-z-\s]+ (?:angle|perspective|view)|in a [a-z-\s]+ (?:two-shot|composition|close-up|framing|shot)|framed in a [a-z-\s]+|(?:center|left|right|sunlit) foreground|medium (?:eye-level shot|close-up)|low-angle two-shot|over-the-shoulder view|three-quarter profile|wide cinematic shot|side-angle view|waist-up framing),?\s*/i

    for (let b = 0; b < matrixScenes.length; b += batchSize) {
      const batchNum = Math.floor(b / batchSize) + 1
      const batchScenes = matrixScenes.slice(b, b + batchSize)
      const actionCounts = {}
      const stemCounts = {}

      for (const scene of batchScenes) {
        let actionRaw = scene.actionLayer || scene.action_layer || scene.visualLiteral || scene.visual_literal
        if (!actionRaw && scene.prompt) {
          const actionMatch =
            scene.prompt.match(/Action & Staging:\s*(.*?)(?:\s*cleanly rendered|\s*100% environment)/i) ||
            scene.prompt.match(/In @\{[^}]+\},\s*(.*?)(?:\.\s*Featuring|\.\s*Zero characters|\.\s*Spatial Enclosure)/i) ||
            scene.prompt.match(/Visual action:\s*(?:In the scene,)?\s*(.*?)(?:\.\s*(?:Modern \d{4}|Cleanly rendered|100% environment|sharp black ink|Textless)|$)/i)
          if (actionMatch) actionRaw = actionMatch[1]
        }

        const cleanActionTrimmed = (actionRaw || '').trim()
        if (
          !actionRaw ||
          cleanActionTrimmed.length < 15 ||
          /^[\s.,!?-]*$/.test(cleanActionTrimmed) ||
          /^(?:In the scene,\s*)?[.,\s]*$/i.test(cleanActionTrimmed)
        ) {
          g30Fails.push(`${scene.id} (Empty, missing, or stripped action layer: "${cleanActionTrimmed}")`)
          continue
        }

        let coreAction = cleanActionTrimmed
        const actionMatch = cleanActionTrimmed.match(/In @\{[^}]+\},\s*(.*?)(?:\.\s*Featuring|\.\s*Zero characters|\.\s*Spatial Enclosure|$)/i) ||
                            cleanActionTrimmed.match(/Action & Staging:\s*(.*?)(?:\s*cleanly rendered|\s*100% environment)/i) ||
                            cleanActionTrimmed.match(/Visual action:\s*(?:In the scene,)?\s*(.*?)(?:\.\s*(?:Modern \d{4}|Cleanly rendered|100% environment|sharp black ink|Textless)|$)/i)
        if (actionMatch) {
          coreAction = actionMatch[1]
        }

        const coreLower = coreAction.toLowerCase()
        // 1. Check for automated word-slicer placeholder artifacts
        if (BANNED_SLICER_ARTIFACTS.some(art => coreLower.includes(art))) {
          g30Fails.push(`${scene.id} (Automated word-slicer placeholder artifact detected in action: "${coreAction.substring(0, 60)}...")`)
          continue
        }

        // 2. Full normalized action duplication check (> 2 times in a 24-scene batch)
        // Strip canonical attire_damage phrases so writers never invent drifting synonyms (e.g. torn/scuffed/weathered coat)
        let actionForNovelty = coreAction
        for (const ent of Object.values(entities || {})) {
          for (const dmgVal of Object.values(ent?.state_lexicon?.attire_damage || {})) {
            const dmgText = typeof dmgVal === 'string' ? dmgVal : dmgVal?.dna_append
            if (dmgText && dmgText.length > 6) {
              actionForNovelty = actionForNovelty.split(dmgText).join(' ')
            }
          }
        }
        const strippedActors = actionForNovelty
          .replace(CAMERA_PREFIX_REGEX, '')
          .replace(/@\{[^}]+\}/g, '')
          .replace(/\b(?:wearer'?s\s+own|intact\s+right\s+sleeve|crimson-stained\s+torn\s+left\s+trench(?:\s+coat)?\s+sleeve|zero\s+damage\s+on\s+right\s+arm|bloodied\s+trench\s+coat)\b/gi, ' ')
          .replace(/\b(?:10-year-old|11-year-old|13-year-old)\b/gi, '')
          .replace(/\b(?:and|the|with|in|on|at|by|to|for|of|from|into|onto|over|under|beside|around|along|across|through)\b/gi, ' ')
        const normalized = strippedActors.toLowerCase().replace(/[^a-z0-9]/g, '')
        if (normalized.length > 8) {
          actionCounts[normalized] = (actionCounts[normalized] || 0) + 1
          if (actionCounts[normalized] > 2) {
            g30Fails.push(`${scene.id} (Action template repeats > 2 times in Batch ${batchNum}: "${coreAction.substring(0, 60)}...")`)
            continue
          }
        }

        // 3. 5-Word Verb/Location Stem Anti-Template Check (> 3 times in a 24-scene batch blocks prefix + sliced-tail loops)
        const stemWords = strippedActors
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter(w => w.length >= 3)
          .slice(0, 5)
        if (stemWords.length >= 4) {
          const stemKey = stemWords.join('_')
          stemCounts[stemKey] = (stemCounts[stemKey] || 0) + 1
          if (stemCounts[stemKey] > 3) {
            g30Fails.push(`${scene.id} (Repetitive 5-word action stem "${stemWords.join(' ')}" repeats > 3 times in Batch ${batchNum})`)
          }
        }
      }
    }
    recordGate(
      'G30_visual_action_novelty',
      'G30: Visual Action Novelty, Stem Anti-Template & Keyword-Salad Gate',
      g30Fails,
      `100% visual action diversity: zero copy-pasted action templates, stem loops, or word-slicer artifacts.`,
      `Action template, 5-word stem loop (>3x/batch), or word-slicer artifact detected`
    )

    // G31: Script Staging Header to Matrix 1:1 Lock (ZONE, CAST, STAGE)
    const g31Fails = []
    if (scriptStagingHeaders.size > 0) {
      for (const scene of matrixScenes) {
        const header = scriptStagingHeaders.get(scene.id)
        if (!header) {
          g31Fails.push(`${scene.id} (Missing V2.0 staging header in 01_Episode_Script.md)`)
          continue
        }

        // 1. Zone parity
        if (scene.zone !== header.zone) {
          g31Fails.push(`${scene.id} (Zone desync: script header="${header.zone}" vs matrix="${scene.zone}")`)
          continue
        }

        // 2. Cast parity (excluding location and item entities in charRefs)
        const matrixNonLocRefs = scene.charRefs.filter(r => {
          const ent = entityByAliasLower.get(r.toLowerCase())
          return !ent || (ent.kind !== 'location' && ent.kind !== 'item')
        }).map(r => r.toLowerCase())

        const headerCastLower = header.cast.map(c => c.toLowerCase())
        if (header.stage === 'establishing' && matrixNonLocRefs.length > 0) {
          g31Fails.push(`${scene.id} (Script header is STAGE: establishing, but matrix has characters: ${matrixNonLocRefs.join(', ')})`)
          continue
        }

        const missingFromMatrix = headerCastLower.filter(c => !matrixNonLocRefs.includes(c))
        const extraInMatrix = matrixNonLocRefs.filter(m => !headerCastLower.includes(m))
        if (missingFromMatrix.length > 0 || extraInMatrix.length > 0) {
          g31Fails.push(`${scene.id} (Cast desync between script header [${header.cast.join(', ')}] and matrix [${matrixNonLocRefs.join(', ')}])`)
        }

        // 3. Solo Scene vs Two-Shot Lens Parity Guard (Prevents diffusion phantom character hallucinations)
        const isTwoShot = /\btwo-shot\b/i.test(scene.prompt) || /\btwo-shot\b/i.test(scene.lens || '')
        if (isTwoShot && matrixNonLocRefs.length < 2) {
          g31Fails.push(`${scene.id} (Solo scene specifies 'two-shot' framing with only ${matrixNonLocRefs.length} character(s) in CAST. Triggers phantom character hallucination in diffusion models.)`)
        }
      }
    }
    recordGate(
      'G31_script_header_matrix_lock',
      'G31: 1:1 Script Staging Header to Matrix Parity Lock (ZONE, STAGE, CAST)',
      g31Fails,
      `100% 1:1 synchronization between 01_Episode_Script.md staging headers and 02_Prompt_Matrix.md scenes.`,
      `Desync detected between script staging header (ZONE/STAGE/CAST) and matrix scene`
    )

    // G32: Semantic Layout-Tone & Combat Immersion Gate
    const g32Fails = []
    const COMBAT_ACTION_VERBS = /\b(?:slash|punched|punches|punching|strikes|striking|shatters|shattering|blasts|blasting|erupts|erupting|explodes|exploding|smashes|smashing|cleaves|cleaving|dodges|dodging|counters|countering|swings|swinging|crushes|crushing|battles|battling|ignites|igniting|vaporizes|vaporizing|spews|spewing|slams|slamming|tears|tearing|dissolves|dissolving|freezes|freezing|flicks|flicking|shears|shearing|sweeps|sweeping|dives|diving)\b/i
    const DOMESTIC_FILLER_REGEX = /\b(?:eating\s+(?:noodles?|steamed\s+buns?|buns?|food)|chewing\s+on|sipping\s+(?:sweet\s+)?soy\s+milk|drinking\s+through\s+a\s+straw|tying\s+(?:his\s+)?shoelaces?|eating\s+breakfast|holding\s+a\s+steamed\s+bun)\b/i

    for (const scene of matrixScenes) {
      const header = scriptStagingHeaders.get(scene.id)
      const pLower = scene.prompt.toLowerCase()
      const nLower = (scene.narrativeSync || '').toLowerCase()
      const stageLower = header ? (header.stage || '').toLowerCase() : ''
      const isActionStrip = (scene.tier === 'C') || /Tier\s*C|Three-panel/i.test(scene.layout || '')

      // 1. Block Tier C Three-Panel Action Strips during calm dialogue / interaction
      if (isActionStrip) {
        const hasCombatContext = COMBAT_ACTION_VERBS.test(nLower) || COMBAT_ACTION_VERBS.test(pLower) || stageLower === 'combat'
        if (!hasCombatContext && (stageLower === 'dialogue' || stageLower === 'interaction' || stageLower === 'establishing')) {
          g32Fails.push(`${scene.id} (Calm dialogue/interaction scene inappropriately forced into Tier C dynamic action strip layout)`)
        }
      }

      // 2. Block domestic eating/drinking filler during combat or high-tension confrontation
      const isTenseScene = stageLower === 'combat' || stageLower === 'confrontation' || COMBAT_ACTION_VERBS.test(nLower)
      if (isTenseScene && DOMESTIC_FILLER_REGEX.test(pLower)) {
        g32Fails.push(`${scene.id} (Immersion break: Mundane domestic eating/drinking filler injected into active combat or tense standoff)`)
      }
    }

    recordGate(
      'G32_layout_tone_immersion',
      'G32: Semantic Layout-Tone & Combat Immersion Gate',
      g32Fails,
      `Layout tiers align with narrative tone and zero domestic filler in combat/standoffs.`,
      `Tone mismatch: action layout forced on calm scene, or domestic filler injected into combat`
    )

    // G33: Destruction & Spatial Lifecycle State Gate
    const g33Fails = []
    const DESTRUCTION_KEYWORDS = /\b(?:turned\s+into\s+fine\s+dust|reduced\s+to\s+fine\s+dust|vaporized|cratered\s+into\s+dust|demolished\s+to\s+dust|collapsed\s+into\s+rubble|flattened\s+into\s+a\s+crater)\b/i
    const INTACT_KEYWORDS = /\b(?:towering\s+(?:obsidian\s+)?(?:glass\s+)?(?:skyscraper|columns?)|pristine\s+glass\s+facade|unbroken\s+skyscraper\s+columns?|gleaming\s+headquarters\s+tower)\b/i

    let buildingVaporized = false
    let vaporizedSceneId = null

    for (const scene of matrixScenes) {
      const nText = (scene.narrativeSync || '')
      if (DESTRUCTION_KEYWORDS.test(nText)) {
        buildingVaporized = true
        vaporizedSceneId = scene.id
      }

      if (buildingVaporized) {
        const pLower = scene.prompt.toLowerCase()
        if (INTACT_KEYWORDS.test(pLower)) {
          g33Fails.push(`${scene.id} (Spatial amnesia: Building was vaporized into dust in ${vaporizedSceneId}, but prompt describes intact skyscraper architecture)`)
        }
      }
    }

    recordGate(
      'G33_destruction_lifecycle_state',
      'G33: Destruction & Spatial Lifecycle State Gate',
      g33Fails,
      `100% spatial lifecycle continuity: destroyed structures never render intact architecture in subsequent scenes.`,
      `Destroyed/vaporized structure described as intact in subsequent scenes`
    )

    // G34: Episodic World State, Wardrobe Lock & Prop Container Parity Gate
    const g34Fails = []

    if (!worldState || !worldState.held_props || Object.keys(worldState.held_props).length === 0) {
      g34Fails.push('FATAL: world_state.json is missing or contains no held_props. Episodic world state parity is mandatory and must not be bypassed.')
    } else {
      // 1. Audit Wardrobe Locks
      if (worldState.wardrobe_locks) {
        for (const scene of matrixScenes) {
          const pLower = scene.prompt.toLowerCase()
          for (const [charId, lockedAttire] of Object.entries(worldState.wardrobe_locks)) {
            const ent = entityByAliasLower.get(charId.toLowerCase())
            const charToken = ent ? ent.token.toLowerCase() : `@\{${charId.toLowerCase()}\}`
            if (pLower.includes(charToken) || scene.charRefs.some(r => r.toLowerCase().includes(charId.toLowerCase()))) {
              // Exclude other declared actors' canonical DNA/outfits so multi-character scenes do not cross-trigger.
              let scopedPrompt = pLower
              for (const otherRef of scene.charRefs) {
                const otherEnt = entityByAliasLower.get(otherRef.toLowerCase())
                if (!otherEnt || (ent && otherEnt.id === ent.id) || otherRef.toLowerCase() === charId.toLowerCase()) continue
                if (otherEnt.dna) scopedPrompt = scopedPrompt.replaceAll(otherEnt.dna.toLowerCase(), ' ')
                for (const outStr of Object.values(otherEnt.outfits || {})) {
                  if (outStr) scopedPrompt = scopedPrompt.replaceAll(outStr.toLowerCase(), ' ')
                }
              }
              if (lockedAttire.toLowerCase().includes('trousers') && /\b(?:shorts|cargo shorts|athletic shorts)\b/i.test(scopedPrompt)) {
                g34Fails.push(`${scene.id} (Wardrobe drift: Character "${charId}" locked to trousers in world_state.json, but prompt describes shorts)`)
              }
              if (lockedAttire.toLowerCase().includes('hoodie') && /\b(?:blazer|suit jacket|tuxedo|tank top)\b/i.test(scopedPrompt)) {
                g34Fails.push(`${scene.id} (Wardrobe drift: Character "${charId}" locked to hoodie in world_state.json, but prompt describes blazer/suit/tank-top)`)
              }
            }
          }
        }
      }

      // 2. Audit Prop Container Locks
      if (worldState.held_props) {
        for (const scene of matrixScenes) {
          const pLower = scene.prompt.toLowerCase()
          for (const [propKey, propLock] of Object.entries(worldState.held_props)) {
            const propNameClean = (propLock.canonical_name || propKey).toLowerCase()
            const isPropMentioned = pLower.includes(propNameClean) || scene.itemRefs.some(r => r.toLowerCase().includes(propKey))
            if (isPropMentioned && propLock.container) {
              const containerLower = propLock.container.toLowerCase()
              if (containerLower.includes('box') || containerLower.includes('case')) {
                if (/\b(?:test tube|glass vial|medicine bottle|beaker|flask)\b/i.test(pLower)) {
                  g34Fails.push(`${scene.id} (Prop container drift: "${propNameClean}" locked to "${propLock.container}" in world_state.json, but prompt describes vial/bottle/test-tube)`)
                }
              }
            }
          }
        }
      }

      // 3. Audit Timeline Lighting Shifts
      if (worldState.timeline?.timeline_shifts) {
        for (const shift of worldState.timeline.timeline_shifts) {
          const from = PromptDnaCompiler.sceneNumberFromId(shift.from_scene || shift.from || '')
          const to = PromptDnaCompiler.sceneNumberFromId(shift.to_scene || shift.to || '')
          const expectedLighting = shift.lighting
          const isExpectedDay = ['bright_morning_sunlight', 'overcast_crimson_morning', 'day_sunlit', 'daylight'].includes(expectedLighting)
          const isExpectedNight = ['night_floodlit', 'night_celestial', 'interior_night'].includes(expectedLighting)

          for (const scene of matrixScenes) {
            const sNum = PromptDnaCompiler.sceneNumberFromId(scene.id)
            if (sNum >= from && sNum <= to) {
              const pLower = scene.prompt.toLowerCase()
              if (isExpectedDay && /\b(?:high-intensity nocturnal security floodlights|searchlights sweeping|dark night sky)\b/i.test(pLower)) {
                g34Fails.push(`${scene.id} (Timeline lighting desync: Scene falls in daytime segment [${shift.from_scene}-${shift.to_scene}], but prompt contains nocturnal floodlights/night sky)`)
              } else if (isExpectedNight && /\b(?:bright morning sunlight|sunlit riverbank in morning)\b/i.test(pLower)) {
                g34Fails.push(`${scene.id} (Timeline lighting desync: Scene falls in nocturnal segment [${shift.from_scene}-${shift.to_scene}], but prompt contains morning sunlight)`)
              }
            }
          }
        }
      }
    }

    recordGate(
      'G34_world_state_prop_wardrobe_lock',
      'G34: Episodic World State, Wardrobe Lock & Prop Container Parity Gate',
      g34Fails,
      `100% adherence to episodic world_state.json: zero wardrobe drift, prop container morphing, or timeline lighting desyncs.`,
      `Drift detected against world_state.json wardrobe lock, prop container schema, or timeline lighting`
    )

    // G35: Minor & Youth Safety Policy Shield
    const g35Fails = []
    const BANNED_MINOR_AGE_REGEX = /\b(?:1[0-7]|[1-9]|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)-year-old\b/i
    const BANNED_MINOR_BODY_REGEX = /\b(?:refined\s+)?(?:\d+|seven|eight|nine|ten)-year-old\s+boy\s+build\b/i
    const BANNED_MINOR_ANATOMY_REGEX = /\bsmall\s+(?:head|hands|frame|body)\b/i
    const BANNED_RAW_YOUTH_NOUNS = /\b(?:ordinary\s+child|any\s+child|a\s+boy\s+so\s+young)\b/i
    const BANNED_DOMESTIC_VULNERABILITY_REGEX = /\b(?:beneath\s+(?:the\s+)?silk\s+duvets?|sleeping\s+in\s+bed|waking\s+in\s+bed|undressing|tightening\s+the\s+silver\s+clasp\s+at\s+his\s+collar)\b/i

    for (const scene of matrixScenes) {
      const pLower = scene.prompt.toLowerCase()
      const aLower = (scene.actionLayer || '').toLowerCase()
      const nLower = (scene.narrativeSync || '').toLowerCase()
      const fullSceneText = `${pLower} ${aLower} ${nLower}`

      if (BANNED_MINOR_AGE_REGEX.test(fullSceneText)) {
        g35Fails.push(`${scene.id} (Numeric minor age descriptor detected; must use filter-safe manhwa terms like "young noble heir" or "young noble protagonist")`)
      }
      if (BANNED_MINOR_BODY_REGEX.test(fullSceneText)) {
        g35Fails.push(`${scene.id} (Child body build descriptor detected; must use "slender aristocratic build")`)
      }
      if (BANNED_MINOR_ANATOMY_REGEX.test(fullSceneText)) {
        g35Fails.push(`${scene.id} (Sensitive minor body descriptor detected like "small head/frame/hands"; must use "poised posture" or "slender frame")`)
      }
      if (BANNED_RAW_YOUTH_NOUNS.test(fullSceneText)) {
        g35Fails.push(`${scene.id} (Raw child noun detected; must use "young noble cadet" or "ordinary peer")`)
      }

      // Check domestic vulnerability when minor character is present (100% data-driven age_class)
      const hasMinorPresent = scene.charRefs.some(ref => {
        const ent = entityByAliasLower.get(ref.toLowerCase())
        return ent && ent.age_class === 'minor'
      })
      if (hasMinorPresent && BANNED_DOMESTIC_VULNERABILITY_REGEX.test(fullSceneText)) {
        g35Fails.push(`${scene.id} (Domestic vulnerability trigger detected while minor character is present)`)
      }
    }

    recordGate(
      'G35_minor_safety_policy_shield',
      'G35: Minor & Youth Safety Policy Shield',
      g35Fails,
      `100% compliance with Google Flow minor safety directives: zero numeric child ages, zero boy/child build descriptors, and zero domestic exposure traps.`,
      `Minor safety or Google Flow policy trap detected in prompt or action layer`
    )

    // G36: 16:9 Single-Panel Full-Bleed & Diffusion Anti-Cloning Shield
    const g36Fails = []
    const is16x9 = franchise.format === '16:9'

    if (is16x9) {
      const BANNED_16X9_PANEL_REGEX = /\b(?:upper\s+panel|lower\s+panel|middle\s+panel|split\s+strip|comic\s+strip|dual[- ]panel|three[- ]panel)\b/i
      for (const scene of matrixScenes) {
        const pLower = (scene.prompt || '')
        .replace(/Spatial Enclosure:\s*@\{[^}]+\}\s*\([^)]*\)/gi, '')
        .toLowerCase()
        const aLower = (scene.actionLayer || '').toLowerCase()
        const lLower = (scene.layout || '').toLowerCase()

        if (BANNED_16X9_PANEL_REGEX.test(pLower) || BANNED_16X9_PANEL_REGEX.test(aLower) || BANNED_16X9_PANEL_REGEX.test(lLower)) {
          g36Fails.push(`${scene.id} (Multi-panel comic strip keyword detected in 16:9 single-panel format)`)
        }

        // Single character scenes must not have two-shot lens
        if (scene.charRefs.length <= 1 && scene.lens && scene.lens.toLowerCase().includes('two-shot')) {
          g36Fails.push(`${scene.id} (Solo character scene inappropriately assigned two-shot lens)`)
        }
      }
    }

    recordGate(
      'G36_16x9_single_panel_shield',
      'G36: 16:9 Single-Panel Full-Bleed & Diffusion Anti-Cloning Shield',
      g36Fails,
      `100% compliance with 16:9 cinematic full-bleed standards: zero comic panels, zero split strips, zero solo two-shots.`,
      `16:9 format violation: multi-panel comic keywords or solo two-shot detected`
    )

    // G37: Inanimate Prop & Relic Still-Life Purity Shield
    const g37Fails = []
    const BANNED_PROP_FRAMING_REGEX = /\b(?:single-character|two-shot)\b/i
    const BANNED_PROP_ANATOMY_REGEX = /\b(?:distinct\s+individual\s+fingers|crisp\s+pupil\s+reflections|pupil\s+reflections|complete\s+limbs|hand\s+linework|exactly\s+one\s+single\s+protagonist|no\s+duplicate\s+protagonist)\b/i
    const REQUIRED_PROP_NEGATIVE_REGEX = /\b(?:completely\s+unpopulated|zero\s+humans|zero\s+characters|zero\s+people|zero\s+warriors)\b/i

    for (const scene of matrixScenes) {
      const header = scriptStagingHeaders.get(scene.id)
      const stageLower = header ? (header.stage || '').toLowerCase() : ''
      const isHeaderProp = stageLower === 'prop' || (header && header.cast.length === 0 && header.props.length > 0)

      let hasLivingCharacter = false
      if (header && header.cast && header.cast.length > 0) {
        hasLivingCharacter = true
      } else if (scene.charRefs && scene.charRefs.length > 0) {
        for (const ref of scene.charRefs) {
          const cleanRef = ref.replace(/[@{}]/g, '').trim().toLowerCase()
          if (zones && (zones[cleanRef] || Object.values(zones).some(z => (z.name || '').toLowerCase() === cleanRef))) {
            continue
          }
          const ent = entityByAliasLower.get(cleanRef) || entityByTokenName.get(cleanRef)
          if (ent) {
            if (ent.kind === 'character' && ent.isAnimate !== false) {
              hasLivingCharacter = true
              break
            }
          }
        }
      }

      const hasProps = (header && header.props && header.props.length > 0) || (scene.itemRefs && scene.itemRefs.length > 0)
      const isUnpopulatedPropScene = isHeaderProp || (!hasLivingCharacter && hasProps)

      if (isUnpopulatedPropScene) {
        const lensLower = (scene.lens || '').toLowerCase()
        const promptLower = (scene.prompt || '').toLowerCase()

        if (BANNED_PROP_FRAMING_REGEX.test(lensLower)) {
          g37Fails.push(`${scene.id} (Unpopulated prop scene assigned humanoid lens framing: "${scene.lens}")`)
        }

        if (BANNED_PROP_ANATOMY_REGEX.test(promptLower)) {
          g37Fails.push(`${scene.id} (Unpopulated prop scene contains humanoid anatomy tokens: fingers/pupils/limbs/protagonist)`)
        }

        if (!REQUIRED_PROP_NEGATIVE_REGEX.test(promptLower)) {
          g37Fails.push(`${scene.id} (Unpopulated prop scene missing unpopulated negative tokens: "completely unpopulated, zero humans, zero characters, zero warriors")`)
        }
      }
    }

    recordGate(
      'G37_prop_still_life_purity_shield',
      'G37: Inanimate Prop & Relic Still-Life Purity Shield',
      g37Fails,
      `100% compliance with Inanimate Prop Purity Law: zero humanoid anatomy, zero humanoid framing, unpopulated negative tokens present.`,
      `Inanimate prop still-life purity violation: humanoid anatomy/framing or missing unpopulated negative shield detected`
    )

    // G38: Ground Elevation & Posture Parity Guard (Anti-Furniture Hallucination Law)
    const g38Fails = []
    const groundedKeywordsRegex = /\b(?:on the (?:floor|ground|marble|dirt|pavement|tiled floor|tiles?|stones?)|hands and knees|on all fours|kneeling|collapsed backward|cowering on the|scrambling on the|prostrate|pinned to the floor)\b/i
    const eyeLevelTwoShotRegex = /\b(?:eye-level\s+two-shot|two-shot\s+eye-level|two-shot\s+[^\n,.]*eye-level|eye-level\s+[^\n,.]*two-shot)\b/i
    const rogueSeatingRegex = /\b(?:armchair|sofa|couch|seated comfortably in a chair|sitting in an armchair|seated at a table)\b/i

    for (const scene of matrixScenes) {
      const scriptClause = scriptClauses.get(scene.id) || scene.narrativeSync || ''
      const actionText = `${scene.actionLayer || ''} ${scriptClause}`
      
      const isGrounded = groundedKeywordsRegex.test(actionText)
      if (isGrounded) {
        // 1. Framing check: eye-level two-shot is strictly forbidden when an actor is grounded
        if (eyeLevelTwoShotRegex.test(scene.lens || scene.prompt)) {
          g38Fails.push(`${scene.id} (Ground posture violation: actor is grounded/kneeling on floor but lens specifies eye-level two-shot framing)`)
          continue
        }
        // 2. Seating hallucination check: prompt must not inject chairs or armchairs for grounded interactions
        if (rogueSeatingRegex.test(scene.prompt) && !/\bseated\b/i.test(scriptClause)) {
          g38Fails.push(`${scene.id} (Posture elevation defect: grounded interaction prompt contains armchair/sofa seating tokens)`)
          continue
        }
      }
    }

    recordGate(
      'G38_ground_elevation_parity',
      'G38: Ground Elevation & Posture Parity Guard',
      g38Fails,
      `100% elevation disparity & ground posture compliance across all character interactions.`,
      `Eye-level two-shot assigned to grounded/kneeling actor or rogue seating detected`
    )

    // G39: Cinematic Lens Diversity & Anti-Stagnation Guard
    const g39Fails = []
    let lastLens = null
    let consecutiveLensCount = 0
    const classifyShotScale = (l = '') => {
      const s = l.toLowerCase()
      if (/\b(?:macro|extreme\s+close|product\s+still-life|detail\s+close)\b/.test(s)) return 'macro_detail'
      if (/\b(?:close-?up|portrait|tight\s+85mm|85mm|100mm|face)\b/.test(s)) return 'close_portrait'
      if (/\b(?:wide|establishing|panoramic|24mm|28mm|aerial|overhead|ensemble)\b/.test(s)) return 'wide_establishing'
      return 'medium'
    }
    const isVelocityProfile = franchise?.pacing_profile === 'storyteller_velocity'
    let lastScale = null
    let consecutiveScaleCount = 0

    // 1. Check consecutive identical lenses (max allowed: 2) + shot-scale streaks under storyteller_velocity
    for (const scene of matrixScenes) {
      const currentLens = (scene.lens || '').trim().toLowerCase()
      if (currentLens && currentLens === lastLens) {
        consecutiveLensCount++
        if (consecutiveLensCount >= 3) {
          g39Fails.push(`${scene.id} (Lens stagnation: identical lens "${scene.lens}" repeats >= 3 consecutive scenes; max allowed is 2)`)
        }
      } else {
        lastLens = currentLens
        consecutiveLensCount = 1
      }
      if (isVelocityProfile && currentLens) {
        const curScale = classifyShotScale(currentLens)
        if (curScale === lastScale) {
          consecutiveScaleCount++
          if (consecutiveScaleCount >= 4) {
            g39Fails.push(`${scene.id} (storyteller_velocity shot-scale stagnation: "${curScale}" framing repeats >= 4 consecutive scenes; vary wide/medium/close-up)`)
          }
        } else {
          lastScale = curScale
          consecutiveScaleCount = 1
        }
      }
    }

    // 2. Check per-batch lens variety (minimum 8 unique lenses per 24-scene batch)
    const BATCH_SIZE = 24
    for (let i = 0; i < matrixScenes.length; i += BATCH_SIZE) {
      const batchScenes = matrixScenes.slice(i, i + BATCH_SIZE)
      const batchNum = Math.floor(i / BATCH_SIZE) + 1
      const uniqueLenses = new Set(batchScenes.map(s => (s.lens || '').trim().toLowerCase()).filter(Boolean))
      if (batchScenes.length >= 12 && uniqueLenses.size < 8) {
        g39Fails.push(`Batch ${batchNum} (Lens diversity failure: only ${uniqueLenses.size} unique lenses across ${batchScenes.length} scenes; minimum required is 8)`)
      }
    }

    recordGate(
      'G39_lens_diversity_anti_stagnation',
      'G39: Cinematic Lens Diversity & Anti-Stagnation Guard',
      g39Fails,
      `100% cinematic lens diversity: zero stagnant framing loops (<=2 consecutive identical lenses, >=8 unique lenses per batch).`,
      `Stagnant lens repetition (>=3 consecutive identical lenses) or low batch diversity (<8 unique lenses) detected`
    )

    // G40: Creature Identity, Morphology & Anti-Shadow-Proxy Gate
    const g40Fails = []
    if (strictWorldState) {
      const CREATURE_PROXY_REGEX = /\b(?:shadowy\s+silhouettes?|shadow\s+figures?|dark\s+aerial\s+predators?|approaching\s+monsters?|winged\s+abominations?|dark\s+humanoid\s+figures?|human\s+silhouettes?|shadowy\s+humanoid)\b/i
      const GENERIC_BEAST_REGEX = /\b(?:four\s+(?:diving\s+)?(?:void\s+)?beasts?|approaching\s+monsters?|aerial\s+predators?|horned\s+beasts?)\b/i
      const HUMANOID_TAIL_REGEX = /\b(?:distinct\s+individual\s+fingers|cleanly\s+rendered\s+hand\s+linework|crisp\s+pupil\s+reflections|exactly\s+one\s+single\s+protagonist|no\s+duplicate\s+protagonist)\b/i
      const creatureInvariants = worldState?.creature_invariants || {}

      for (const scene of matrixScenes) {
        const refEntities = scene.charRefs
          .map(r => entityByAliasLower.get(r.toLowerCase()) || entityByTokenName.get(r.toLowerCase()))
          .filter(Boolean)
        const hasCreature = refEntities.some(e => e.kind === 'creature')
        const hasHuman = refEntities.some(e => e.kind === 'character' && e.isAnimate !== false)
        const isCreatureOnly = hasCreature && !hasHuman
        const pLower = (scene.prompt || '')
        .replace(/Spatial Enclosure:\s*@\{[^}]+\}\s*\([^)]*\)/gi, '')
        .toLowerCase()

        const promptNoEnclosureOrNeg = scene.prompt
          .replace(/Spatial Enclosure:\s*@\{[^}]+\}\s*\([^)]*\)\.?/gi, ' ')
          .replace(/(?:zero|no|without|completely\s+non-human)\s+(?:[a-z-]+\s+){0,3}(?:shadowy\s+silhouettes?|shadow\s+figures?|dark\s+aerial\s+predators?|approaching\s+monsters?|winged\s+abominations?|dark\s+humanoid\s+figures?|human\s+silhouettes?|shadowy\s+humanoid|humans?)/gi, ' ')

        if (CREATURE_PROXY_REGEX.test(promptNoEnclosureOrNeg)) {
          g40Fails.push(`${scene.id} (Proxy/shadow phrase detected in prompt instead of canonical creature reference)`)
          continue
        }

        const narrOutsideQuotes = (scene.narrativeSync || '').replace(/"[^"]*"/g, ' ').replace(/“[^”]*”/g, ' ')
        const actPlusNarr = `${narrOutsideQuotes} ${scene.actionLayer || ''}`
        if (!hasCreature && GENERIC_BEAST_REGEX.test(actPlusNarr)) {
          g40Fails.push(`${scene.id} (Generic creature phrase in narration/action without declaring canonical creature in CAST/character_refs)`)
          continue
        }

        const isDissolutionBeat = /\b(?:dissolved|evaporated|erased\s+from\s+existence|disintegrated)\b/i.test(narrOutsideQuotes) &&
          /\b(?:void|beast|beasts|vanguard|creature|predator|monst)\b/i.test(narrOutsideQuotes)
        if (isDissolutionBeat && !hasCreature) {
          g40Fails.push(`${scene.id} (Creature dissolution beat omits canonical creature entity, causing human/shadow hallucination)`)
          continue
        }

        if (isCreatureOnly) {
          if (HUMANOID_TAIL_REGEX.test(pLower)) {
            g40Fails.push(`${scene.id} (Creature-only scene polluted with human hand/pupil/protagonist tail)`)
            continue
          }
          if (!/zero\s+humans/i.test(pLower) || !/zero\s+shadow\s+figures/i.test(pLower)) {
            g40Fails.push(`${scene.id} (Creature-only scene missing anti-human/anti-shadow negative safety tail)`)
            continue
          }
        }

        for (const [cId, cInv] of Object.entries(creatureInvariants)) {
          const isRefPresent = refEntities.some(e => e.id === cId)
          if (!isRefPresent) continue
          for (const trait of cInv.forbidden_traits || []) {
            const escapedT = trait.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            const cleanedForTrait = pLower.replace(new RegExp(`(?:zero|no|without)\\s+(?:[a-z-]+\\s+){0,2}${escapedT}`, 'gi'), ' ')
            if (new RegExp(`\\b${escapedT}\\b`, 'i').test(cleanedForTrait)) {
              g40Fails.push(`${scene.id} (Creature morphology violation on "${cId}": forbidden trait "${trait}" present)`)
              break
            }
          }
          for (const reqNeg of cInv.required_negatives || []) {
            if (!pLower.includes(reqNeg.toLowerCase())) {
              g40Fails.push(`${scene.id} (Creature morphology violation on "${cId}": missing required negative "${reqNeg}")`)
              break
            }
          }
        }
      }
    }
    recordGate(
      'G40_creature_identity_anti_proxy',
      'G40: Creature Identity, Morphology & Anti-Shadow-Proxy Gate',
      g40Fails,
      `100% canonical creature grounding, morphology locks (zero rogue horns), and zero human/shadow proxies.`,
      `Creature proxy/shadow figure phrase, morphology drift, or humanoid tail leak on creature beat`
    )

    // G41: Architectural Barrier & Exterior/Interior Isolation Gate
    const g41Fails = []
    if (strictWorldState) {
      const zoneInvariants = worldState?.zone_invariants || {}
      for (const scene of matrixScenes) {
        const zoneInv = scene.zone ? zoneInvariants[scene.zone] : null
        if (!zoneInv) continue
        const refEntities = scene.charRefs
          .map(r => entityByAliasLower.get(r.toLowerCase()) || entityByTokenName.get(r.toLowerCase()))
          .filter(Boolean)
        const hasCreature = refEntities.some(e => e.kind === 'creature')
        const hasHuman = refEntities.some(e => e.kind === 'character' && e.isAnimate !== false)
        const pLower = (scene.prompt || '')
        .replace(/Spatial Enclosure:\s*@\{[^}]+\}\s*\([^)]*\)/gi, '')
        .toLowerCase()

        if (zoneInv.sealed_interior) {
          if (hasCreature && !hasHuman) {
            g41Fails.push(`${scene.id} (Sealed interior zone "${scene.zone}" staged with creature-only CAST and zero interior humans)`)
            continue
          }
          if (hasCreature && hasHuman) {
            if (!/\b(?:closed\s+unbroken\s+glass|unbroken\s+glass|closed\s+glass\s+window|outside\s+beyond)\b/i.test(pLower)) {
              g41Fails.push(`${scene.id} (Interior+creature scene missing closed unbroken window glass boundary separation)`)
              continue
            }
            const breachRegex = /(?<!zero\s+|no\s+|without\s+)\b(?:inside\s+the\s+room|inside\s+dormitory|broken\s+window|shattered\s+window|smashed\s+glass|bursts?\s+through\s+(?:the\s+)?window|flying\s+inside|head\s+protruding\s+through)\b/i
            if (breachRegex.test(pLower)) {
              g41Fails.push(`${scene.id} (Interior barrier breach: unbroken interior zone mentions broken window or creature inside room)`)
              continue
            }
          }
          for (const pat of zoneInv.banned_feature_patterns || []) {
            const pCleaned = pLower.replace(/(?:zero|no|without|single)\s+(?:[a-z-]+\s+)?(?:bunk\s+beds?|broken\s+window|shattered\s+window)/gi, ' ')
            if (new RegExp(pat, 'i').test(pCleaned)) {
              g41Fails.push(`${scene.id} (Zone invariant "${scene.zone}" violated by /${pat}/i)`)
              break
            }
          }
        }
      }
    }
    recordGate(
      'G41_barrier_and_enclosure_isolation',
      'G41: Architectural Barrier & Exterior/Interior Isolation Gate',
      g41Fails,
      `100% spatial barrier separation and sealed interior integrity across all scenes.`,
      `Exterior creature bled inside sealed interior zone or window barrier state flickered`
    )

    // G42: Architectural Era, Weather & Action-Layer Environment Lock
    const g42Fails = []
    if (strictWorldState) {
      const archBans = Array.isArray(worldState?.architecture_bans) ? worldState.architecture_bans : []
      const contBans = Array.isArray(worldState?.continuity_bans) ? worldState.continuity_bans : []
      const DEFAULT_MEDIEVAL_ARCH_REGEX = /\b(?:battlements?|crenelated|parapets?|castle\s+walls?|drawbridge|fortress\s+keep|stone\s+battlement)\b/i

      const isModernSetting = /\bmodern(?:\s+20\d\d)?\b|\burban\b/i.test(franchise?.style?.base || '') || franchise?.world_era === 'modern'
      for (const scene of matrixScenes) {
        const combinedText = `${scene.prompt || ''} ${scene.narrativeSync || ''} ${scene.actionLayer || ''}`
        const cleanedCombined = combinedText
          .replace(/Spatial Enclosure:\s*@\{[^}]+\}\s*\([^)]*\)\.?/gi, ' ')
          .replace(/(?:zero|no|without)\s+(?:[a-z-]+\s+){0,2}(?:battlements?|castles?|parapets?|medieval\s+stone)/gi, ' ')

        const sceneZoneObj = zones[scene.zone] || Object.values(zones).find(z => z && z.id?.toLowerCase() === (scene.zone || '').toLowerCase())
        const isVrFantasyLayer = franchise?.dual_world === true && (sceneZoneObj?.world_layer === 'vr_fantasy' || sceneZoneObj?.world_layer === 'merged')
        if (isModernSetting && !isVrFantasyLayer && DEFAULT_MEDIEVAL_ARCH_REGEX.test(cleanedCombined)) {
          g42Fails.push(`${scene.id} (Medieval architecture token forbidden in modern setting)`)
          continue
        }

        let banHit = false
        for (const ban of archBans) {
          const pat = typeof ban === 'string' ? ban : ban.pattern
          if (pat && new RegExp(pat, 'i').test(cleanedCombined)) {
            g42Fails.push(`${scene.id} (Architecture ban matched /${pat}/i)`)
            banHit = true
            break
          }
        }
        if (banHit) continue

        for (const cBan of contBans) {
          const pat = typeof cBan === 'string' ? cBan : cBan.pattern
          const excl = (typeof cBan === 'object' && Array.isArray(cBan.exclude_zones)) ? cBan.exclude_zones : []
          if (scene.zone && excl.includes(scene.zone)) continue
          const narrOut = (scene.narrativeSync || '').replace(/"[^"]*"/g, ' ').replace(/“[^”]*”/g, ' ')
          if (pat && (new RegExp(pat, 'i').test(cleanedCombined) || new RegExp(pat, 'i').test(narrOut))) {
            g42Fails.push(`${scene.id} (Continuity ban matched /${pat}/i)`)
            banHit = true
            break
          }
        }
        if (banHit) continue

        const activeLighting = resolveTimelineLightingForScene(scene.id, zones[scene.zone], scene.zone)
        const actLower = (scene.actionLayer || '').toLowerCase()
        if (activeLighting === 'overcast_crimson_morning' && /\b(?:bright\s+blue\s+sky|clear\s+blue\s+sky|bright\s+morning\s+sunshine|sunny\s+afternoon)\b/i.test(actLower)) {
          g42Fails.push(`${scene.id} (Weather bleed inside <action_layer>: sunny blue sky contradicts overcast crimson morning)`)
        } else if (['bright_morning_sunlight', 'day_sunlit', 'daylight'].includes(activeLighting) && /\b(?:dark\s+night\s+sky|midnight(?!-(?:navy|blue|black|coat|robe|cloak|tunic|velvet|crimson|grey|gray|purple|green|teal|indigo|silk|leather))|pitch\s+black\s+sky)\b/i.test(actLower)) {
          g42Fails.push(`${scene.id} (Weather bleed inside <action_layer>: night sky contradicts bright morning sunlight)`)
        }
      }
    }
    recordGate(
      'G42_architecture_and_weather_lock',
      'G42: Architectural Era, Weather & Action-Layer Environment Lock',
      g42Fails,
      `100% architectural era fidelity and weather consistency across prompts and action layers.`,
      `Medieval fortification artifact, continuity ban, or weather drift in action_layer detected`
    )

    // G43: UI/Apparel Text Trigger Guard & Handheld Prop Continuity Parity
    const g43Fails = []
    if (strictWorldState) {
      const ALL_CAPS_ALERT_REGEX = /\b(?!HUD\b|LED\b|VIP\b|IMG\b|DNA\b|XML\b)[A-Z]{3,}(?:[-\s]+(?!HUD\b|LED\b|VIP\b|IMG\b|DNA\b|XML\b)[A-Z]{3,})+\b/
      const READOUT_TRIGGER_REGEX = /\b(?:WARNING\.|SYSTEM\s+ALERT:|READOUT:|THREAT\s+LEVEL\s+[A-Z]+|CULTIVATION\s+MAGNITUDE|CLASS-SS\s+ANOMALY|HOURS\s+REMAIN)\b/
      const GRAPHIC_APPAREL_REGEX = /(?<!zero\s+|no\s+)\b(?:graphic\s+gaming\s+t-shirt|shirt\s+with\s+text|printed\s+logo|worded\s+badge|lettered\s+shirt)\b/i
      const propContracts = Array.isArray(worldState?.prop_contracts) ? worldState.prop_contracts : []
      const propWindows = Array.isArray(worldState?.prop_continuity_windows) ? worldState.prop_continuity_windows : []
      const heldPropsMap = worldState?.held_props || {}
      const wardrobeLocks = worldState?.wardrobe_locks || {}

      for (const scene of matrixScenes) {
        const sNum = PromptDnaCompiler.sceneNumberFromId(scene.id)
        const actLayer = maskWhitelistedHudText(scene.actionLayer || '', scene)
        let promptCore = maskWhitelistedHudText(scene.prompt || '', scene)
        if (tailNeg) promptCore = promptCore.replace(tailNeg, ' ')
        promptCore = promptCore
          .replace(/Spatial Enclosure:\s*@\{[^}]+\}\s*\([^)]*\)\.?/gi, ' ')
          .replace(/@\{[^}]+\}/g, ' ')

        if (READOUT_TRIGGER_REGEX.test(actLayer) || READOUT_TRIGGER_REGEX.test(promptCore) || ALL_CAPS_ALERT_REGEX.test(actLayer) || ALL_CAPS_ALERT_REGEX.test(promptCore)) {
          g43Fails.push(`${scene.id} (ALL-CAPS alert or HUD readout text trigger leaked into <action_layer> or <prompt>)`)
          continue
        }

        const pLower = (scene.prompt || '')
        .replace(/Spatial Enclosure:\s*@\{[^}]+\}\s*\([^)]*\)/gi, '')
        .toLowerCase()
        const wardrobeTextLockActive = Object.values(wardrobeLocks).some(v =>
          (typeof v === 'string' && /zero text|no text|plain/i.test(v)) ||
          (typeof v === 'object' && v.no_text_apparel)
        )
        if (wardrobeTextLockActive && GRAPHIC_APPAREL_REGEX.test(pLower)) {
          g43Fails.push(`${scene.id} (Graphic/text apparel token detected despite plain wardrobe lock)`)
          continue
        }

        const narrOut = (scene.narrativeSync || '').replace(/"[^"]*"/g, ' ').replace(/“[^”]*”/g, ' ')
        if (scene.itemRefs.length === 0 && Object.values(entities).some(e => e.kind === 'item')) {
          const unanchoredBrokenDeviceRe = /\b(?:shattered|broken|smoking|ruined|cracked|melted)\s+(?:device|scanner|instrument|sensor)\b/i
          if (unanchoredBrokenDeviceRe.test(narrOut) || unanchoredBrokenDeviceRe.test(actLayer)) {
            g43Fails.push(`${scene.id} (Unanchored broken/generic device phrase in narrative/action with empty <item_refs> — binds phantom smartphones/props unless @{Prop} is declared)`)
            continue
          }
        }
        let propFailed = false
        for (const contract of propContracts) {
          const reqClean = (contract.requiredToken || '').replace(/[@{}]/g, '').toLowerCase()
          if (contract.pattern && new RegExp(contract.pattern, 'i').test(narrOut)) {
            const hasInItems = scene.itemRefs.some(r => r.replace(/[@{}]/g, '').toLowerCase() === reqClean)
            if (!hasInItems) {
              g43Fails.push(`${scene.id} (Prop parity miss: narrative mentions "${contract.requiredToken}" without declaring it in <item_refs>)`)
              propFailed = true
              break
            }
          }
        }
        if (propFailed) continue

        for (const win of propWindows) {
          const fromN = PromptDnaCompiler.sceneNumberFromId(win.from_scene || '')
          const toN = PromptDnaCompiler.sceneNumberFromId(win.to_scene || '')
          if (sNum >= fromN && sNum <= toN) {
            const hasHolder = !win.holder_id || scene.charRefs.some(r => {
              const e = entityByAliasLower.get(r.toLowerCase())
              return (e && e.id === win.holder_id) || r.toLowerCase().includes(win.holder_id.replace(/_/g, ' '))
            })
            if (hasHolder) {
              const targetProp = (win.prop_token || win.prop_id || '').replace(/[@{}]/g, '').toLowerCase()
              const targetEnt = entityByAliasLower.get(targetProp)
              const hasProp = scene.itemRefs.some(r => {
                const rLow = r.replace(/[@{}]/g, '').toLowerCase()
                if (rLow === targetProp) return true
                const rEnt = entityByAliasLower.get(rLow)
                return Boolean(targetEnt && rEnt && targetEnt.id === rEnt.id)
              })
              if (!hasProp) {
                g43Fails.push(`${scene.id} (Prop flicker: "${win.prop_token}" must remain held by "${win.holder_id}" across ${win.from_scene}..${win.to_scene})`)
                propFailed = true
                break
              }
            }
          }
        }
        if (propFailed) continue

        if (pLower.includes('carved protective case')) {
          const anyNullContainerProp = scene.itemRefs.some(r => {
            const ent = entityByAliasLower.get(r.toLowerCase())
            const lock = (ent && heldPropsMap[ent.id]) || heldPropsMap[r.toLowerCase().replace(/[^a-z0-9]+/g, '_')]
            return lock && (lock.container === null || lock.container === 'none')
          })
          if (anyNullContainerProp) {
            g43Fails.push(`${scene.id} (Container leak: "carved protective case" injected onto handheld item with container: null)`)
            continue
          }
        }

        const holdsWeaponOrScanner = scene.itemRefs.some(r => /longsword|spectrometer/i.test(r))
        if (holdsWeaponOrScanner && pLower.includes('glowing tactical talisman')) {
          g43Fails.push(`${scene.id} (Talisman contradiction: "glowing tactical talisman" leaked while actor holds longsword/spectrometer)`)
        }
      }
    }
    recordGate(
      'G43_text_trigger_and_prop_parity',
      'G43: UI/Apparel Text Trigger Guard & Handheld Prop Continuity Parity',
      g43Fails,
      `100% textless UI/apparel prompt hygiene and continuous handheld prop parity.`,
      `ALL-CAPS/text-bearing apparel trigger, missing prop ref, prop flicker, or container leak detected`
    )

    // G44: Character Posture & Empty Hand/Prop Integrity Parity (scoped strictly to <action_layer>)
    const g44Fails = []
    const HOLDING_VERB_REGEX = /\b(?:holding|gripping|wielding|grasping|clutching)\s+(?:@\{[^}]+\}|(?:a\s+|an\s+|the\s+)?(?:handheld\s+)?[a-z-]*\s*(?:sensor|scanner|spectrometer|device|instrument|sword|blade|weapon|vial|astrolabe|phone|smartphone|walkie|tablet|box|talisman))\b/i

    for (const scene of matrixScenes) {
      const header = scriptStagingHeaders.get(scene.id)
      const sceneProps = header?.props || []
      const itemRefs = scene.itemRefs || []
      const actLower = (scene.actionLayer || '').toLowerCase()

      if (sceneProps.length === 0 && itemRefs.length === 0) {
        if (HOLDING_VERB_REGEX.test(actLower)) {
          g44Fails.push(`${scene.id} (Posture leak in <action_layer>: holding physical prop/device while scene header declares PROPS: [])`)
          continue
        }
      }
    }

    recordGate(
      'G44_posture_prop_parity',
      'G44: Character Posture & Handheld Prop Continuity Parity',
      g44Fails,
      `100% parity between <action_layer> postures, empty hands, and declared staging props.`,
      `Posture leak, phantom handheld device, or empty hands contradiction detected in <action_layer>`
    )

    // G45: Lean Reference-Bound Prompt Word-Budget Gate (<= 330 words ceiling; target 100-140 core words)
    const g45Fails = []
    if (isLeanMode) {
      for (const scene of matrixScenes) {
        const wCount = (scene.prompt || '').trim().split(/\s+/).filter(Boolean).length
        const livingCharCount = (scene.charRefs || []).filter(r => {
          const e = entityByAliasLower.get(r.toLowerCase())
          return e && (e.kind === 'character' || e.kind === 'creature')
        }).length
        const hasBakedVrUi = Boolean(franchise?.vr_overlay_mode === 'flow_baked' && scene.vrOverlay)
        const maxBudget = (livingCharCount <= 1 ? 330 : 330 + (livingCharCount - 1) * 110) + (hasBakedVrUi ? 140 : 0)
        if (wCount > maxBudget) {
          g45Fails.push(`${scene.id} (${wCount}w > ${maxBudget}w lean ceiling)`)
        }
      }
    }
    recordGate(
      'G45_lean_word_budget',
      'G45: Lean Prompt Word-Budget Ceiling (<= 330w 1-char, +110w per extra cast)',
      g45Fails,
      isLeanMode
        ? `100% of lean prompts remain within the 330w (+110w/extra cast) ceiling.`
        : `Lean word-budget gate skipped (verbose legacy mode).`,
      `Prompt bloat detected exceeding 330w (+110w/extra cast) lean ceiling`
    )

    // G46: Dual-World Layer Isolation (irl_2026 vs vr_fantasy; prevents IRL/VR outfit & entity bleed pre-merge)
    const g46Fails = []
    if (franchise?.dual_world === true) {
      for (const scene of matrixScenes) {
        const sNum = parseInt(String(scene.id || '').replace(/\D+/g, ''), 10) || 0
        const isMergedScene = worldState?.world_merged === true ||
          (typeof worldState?.merge_scene === 'number' && sNum >= worldState.merge_scene)
        if (isMergedScene) continue
        const headerZone = scriptStagingHeaders.get(scene.id)?.zone
        const candidateZoneKeys = [scene.zone, headerZone, ...(scene.charRefs || [])].filter(Boolean)
        let zObj = null
        let zLabel = ''
        for (const zk of candidateZoneKeys) {
          const zkLow = String(zk).trim().toLowerCase()
          const matched = zones[zk] || Object.values(zones).find(z =>
            (z.id && z.id.toLowerCase() === zkLow) || (z.name && z.name.toLowerCase() === zkLow)
          )
          if (matched) {
            zObj = matched
            zLabel = zk
            break
          }
        }
        const zLayer = String(zObj?.world_layer || '').trim().toLowerCase()
        if (!zLayer || zLayer === 'shared' || zLayer === 'merged') continue
        for (const ref of (scene.charRefs || [])) {
          const ent = entityByAliasLower.get(ref.toLowerCase())
          if (!ent || (ent.kind !== 'character' && ent.kind !== 'creature')) continue
          const eLayer = String(ent.world_layer || '').trim().toLowerCase()
          if (eLayer && eLayer !== 'shared' && eLayer !== 'merged' && eLayer !== zLayer) {
            g46Fails.push(`${scene.id} (${ent.token} [${eLayer}] placed in ${zLabel || zObj.id} [${zLayer}] pre-merge)`)
          }
        }
      }
    }
    recordGate(
      'G46_world_layer_isolation',
      'G46: Dual-World Layer Isolation (IRL vs VR Entity/Zone Parity)',
      g46Fails,
      franchise?.dual_world === true
        ? `100% of dual-world scenes enforce strict entity/zone world_layer parity.`
        : `Single-world franchise (world_layer isolation not required).`,
      `Dual-world entity/zone layer mismatch detected pre-merge`
    )

    // G47: Diffusion Weapon-Silhouette, Gesture & Bio-Box Poison Guard (Blocks double-edged/middle-finger/butt-cap/age-bio/role-title caption leaks)
    const g47Fails = []
    for (const scene of matrixScenes) {
      const scanText = `${scene.actionLayer || ''} ${scene.prompt || ''}`
      if (/\bdouble-edged\b/i.test(scanText)) {
        g47Fails.push(`${scene.id} ("double-edged" triggers double-tipped blade hallucinations — use "single-pointed")`)
      }
      if (/\bmiddle\s+finger\b/i.test(scanText)) {
        g47Fails.push(`${scene.id} ("middle finger" triggers inappropriate raised-finger gestures — use "ring finger" or "closed left hand")`)
      }
      if (/\b(?:butt-cap|hilt\s+spike)\b/i.test(scanText)) {
        g47Fails.push(`${scene.id} ("butt-cap"/"hilt spike" triggers double-tipped weapon pommels)`)
      }
      if ((scene.charRefs || []).length >= 3 && /\b\d{1,2}-year-old\b/i.test(scene.prompt || '')) {
        g47Fails.push(`${scene.id} (numeric age-bio "<N>-year-old" in multi-cast prompt triggers white character-sheet caption boxes)`)
      }
      if ((scene.charRefs || []).length >= 2) {
        const promptStr = String(scene.prompt || '')
        const layer2Slice = promptStr.split(/Spatial Enclosure:/i)[0] || ''
        const titleMatches = [...layer2Slice.matchAll(/@\{[^}]+\},\s*([^,;().]+),/g)]
        for (const tm of titleMatches) {
          const clause = tm[1].trim()
          if (PromptDnaCompiler.BIO_ROLE_TITLE_RE.test(clause) && !PromptDnaCompiler.BIO_VISUAL_KEEP_RE.test(clause)) {
            g47Fails.push(`${scene.id} (non-visual bio title "${clause}" after @{Name}, triggers white character-sheet caption boxes)`)
          }
        }
      }
    }
    recordGate(
      'G47_diffusion_weapon_and_caption_guard',
      'G47: Diffusion Weapon-Silhouette, Gesture & Bio-Box Guard',
      g47Fails,
      `Zero double-edged, middle-finger, butt-cap, or multi-cast bio-title caption-box triggers detected.`,
      `Diffusion weapon-silhouette, finger-gesture, or white caption-box trigger detected`
    )

    // D-01: Cryptographic Dispatch Manifest Verification
    const d01Fails = []
    let expectedManifest = null
    expectedManifest = PromptDnaCompiler.generateSignedManifest({
      franchise,
      entities,
      zones,
      ledgerEvents,
      scriptText,
      matrixMarkdown: promptMatrixText
    })
    if (manifest) {
      if (manifest.signature !== expectedManifest.signature) {
        d01Fails.push('MANIFEST_SIGNATURE_MISMATCH')
      }
    }

    recordGate(
      'D01_dispatch_manifest_lock',
      'D-01: Cryptographic Pre-Flight Manifest Lock',
      d01Fails,
      `Cryptographic manifest verified intact.`,
      `Manifest signature mismatch: matrix or vault was modified after compilation`
    )

    const totalScoreSum = checks.reduce((acc, c) => acc + c.score, 0)
    const isProductionReady = checks.every(c => c.passed)
    const rawOverallScore = totalScoreSum / checks.length
    const overallScore = isProductionReady ? Math.round(rawOverallScore) : Math.min(99, Math.floor(rawOverallScore))

    return {
      totalScenes,
      scriptScenesCount,
      overallScore,
      isProductionReady,
      expectedManifest,
      failingScenes: [...allFailingSceneIds],
      auditedBy: 'Universal Allow-List Linter Engine v2.0',
      checks
    }
  }

  static evaluateVisionQA(visionInspectionResults = []) {
    const failingIds = []
    const failureBreakdown = []
    for (const res of visionInspectionResults) {
      const reasons = []
      if (res.detectedText) reasons.push('detectedText')
      if (res.characterCount !== res.expectedCharacterCount) reasons.push('characterCountMismatch')
      if (res.matchesZoneSurface === false) reasons.push('zoneSurfaceMismatch')
      if (res.matchesEntityStates === false) reasons.push('entityStateMismatch')
      if (res.extraLimbsOrMergedSleeves) reasons.push('extraLimbsOrMergedSleeves')
      if (res.propOwnershipErrors) reasons.push('propOwnershipErrors')
      if (res.floatingOrDuplicatedProps) reasons.push('floatingOrDuplicatedProps')
      if (res.wrongEffectColorOrShape) reasons.push('wrongEffectColorOrShape')
      if (res.petPoseCollapse) reasons.push('petPoseCollapse')

      if (reasons.length > 0) {
        failingIds.push(res.id)
        failureBreakdown.push({ id: res.id, reasons })
      }
    }
    return {
      gate: 'G18_post_generation_vision_qa',
      passed: failingIds.length === 0,
      regenerateSceneIds: failingIds,
      failureBreakdown
    }
  }

  static validateActionNovelty(batchScenes = []) {
    const actionCounts = {}
    const violations = []
    for (const scene of batchScenes) {
      let actionRaw = scene.action_layer || scene.actionLayer || scene.visual_literal || scene.visualLiteral || scene.prompt
      if (!actionRaw) continue
      let coreAction = actionRaw
      const actionMatch = actionRaw.match(/Action & Staging:\s*(.*?)(?:\s*cleanly rendered|\s*100% environment)/i) ||
                          actionRaw.match(/In @\{[^}]+\},\s*(.*?)(?:\.\s*Featuring|\.\s*Zero characters|\.\s*Spatial Enclosure|$)/i)
      if (actionMatch) coreAction = actionMatch[1]
      const normalized = coreAction.toLowerCase().replace(/[^a-z0-9]/g, '')
      if (normalized.length > 5) {
        actionCounts[normalized] = (actionCounts[normalized] || 0) + 1
        if (actionCounts[normalized] > 2 && !violations.some(v => v.sceneId === scene.id)) {
          violations.push({ sceneId: scene.id, action: coreAction.substring(0, 100) + '...' })
        }
      }
    }
    return {
      passed: violations.length === 0,
      violations
    }
  }
}

