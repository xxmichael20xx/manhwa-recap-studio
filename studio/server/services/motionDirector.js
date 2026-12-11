import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { SfxDirector } from './sfxDirector.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../../')
const franchisesDir = path.resolve(projectRoot, '01_Franchises')

const DEFAULT_MOTION_COOLDOWN_SEC = 15
const VALID_EFFECTS = new Set(['none', 'camera_shake', 'impact_flash', 'zoom_punch', 'subtle_breath'])
const VALID_FLASH_COLORS = new Set(['white', 'gold', 'cyan'])
const KINETIC_EFFECTS = new Set(['camera_shake', 'impact_flash', 'zoom_punch'])

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const buildRegex = (phrase) => {
  const escaped = escapeRegex(phrase.trim()).replace(/\s+/g, '\\s+')
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i')
}

const MOTION_RULES = [
  {
    effectType: 'impact_flash',
    flashColor: 'cyan',
    priority: 4,
    keywords: [
      'tribunal light',
      'arcane needle',
      'mana surge',
      'emerald barrier',
      'lightning crackles',
      'qi surges',
      'aura erupts',
      'portal erupts',
      'energy beam'
    ]
  },
  {
    effectType: 'impact_flash',
    flashColor: 'gold',
    priority: 4,
    keywords: [
      'level up',
      'levels up',
      'realm breakthrough',
      'tier unlock',
      'sovereignty seal',
      'golden light',
      'ascension'
    ]
  },
  {
    effectType: 'impact_flash',
    flashColor: 'white',
    priority: 4,
    keywords: [
      'detonates',
      'blinding flash',
      'erupts in light',
      'critical strike',
      'barrier shatters'
    ]
  },
  {
    effectType: 'camera_shake',
    flashColor: 'white',
    priority: 3,
    keywords: [
      'shockwave',
      'slams',
      'smashes',
      'crashes into',
      'crushing blow',
      'shatters',
      'shattered',
      'craters',
      'fissure',
      'sparks erupt',
      'clashed',
      'clashes',
      'parried',
      'drives his',
      'blasts backward',
      'sends him flying'
    ]
  },
  {
    effectType: 'zoom_punch',
    flashColor: 'white',
    priority: 2,
    keywords: [
      'floating alert',
      'urgent red warning',
      'system hud',
      'status window',
      'shimmers to life',
      'f-rank glyph',
      'wiped back to zero',
      'cosmic debt',
      'death sentence',
      'unsealed',
      'awakened talent',
      'dungeon boss appears',
      'world boss',
      'field boss',
      'boss health bar',
      'stunned silence',
      'jaw drops'
    ]
  },
  {
    effectType: 'subtle_breath',
    flashColor: 'white',
    priority: 1,
    keywords: [
      'cold, clinical disdain',
      'chilling voice',
      'deadly calm',
      'killing intent',
      'ultimatum',
      'staredown',
      'unflinching',
      'icy downward stare',
      'locks eyes',
      'pressure mounts'
    ]
  }
].map((rule) => ({
  ...rule,
  matchers: rule.keywords.map((kw) => ({ keyword: kw, regex: buildRegex(kw) }))
}))

export class MotionDirector {
  static normalizeEffect(rawEffect) {
    const val = String(rawEffect || 'none').trim().toLowerCase()
    return VALID_EFFECTS.has(val) ? val : 'none'
  }

  static normalizeFlashColor(rawColor) {
    const val = String(rawColor || 'white').trim().toLowerCase()
    return VALID_FLASH_COLORS.has(val) ? val : 'white'
  }

  /**
   * Parse optional manual <!-- FX: camera_shake --> or <!-- FX: impact_flash:cyan -->
   * or <!-- FX: none --> overrides alongside [IMG_XXX] cleaned narration.
   */
  static parseScriptMotionOverrides(scriptContent) {
    if (!scriptContent) return new Map()
    const tagMatches = [...scriptContent.matchAll(/(?:^|\n)\s*\[(IMG_\d+)\]\s*([\s\S]*?)(?=(?:\n\s*\[IMG_\d+\]|$))/gi)]
    const overrides = new Map()

    for (let i = 0; i < tagMatches.length; i++) {
      const tag = tagMatches[i][1].toUpperCase()
      const rawBlock = tagMatches[i][2] || ''
      const m = rawBlock.match(/<!--\s*FX\s*:\s*([a-zA-Z0-9_-]+)(?:\s*:\s*([a-zA-Z0-9_-]+))?\s*-->/i)
      if (m) {
        const effect = m[1].trim().toLowerCase()
        const color = m[2] ? m[2].trim().toLowerCase() : 'white'
        if (effect === 'off' || effect === 'none') {
          overrides.set(tag, { effectType: 'none', flashColor: 'white', explicitNone: true })
        } else if (VALID_EFFECTS.has(effect)) {
          overrides.set(tag, {
            effectType: effect,
            flashColor: this.normalizeFlashColor(color),
            explicitNone: false
          })
        }
      }
    }

    return overrides
  }

  static matchMotionRule(cleanText) {
    let best = null
    for (const rule of MOTION_RULES) {
      for (const { keyword, regex } of rule.matchers) {
        const m = cleanText.match(regex)
        if (!m) continue
        const matchIdx = m.index ?? 0
        if (
          !best ||
          rule.priority > best.rule.priority ||
          (rule.priority === best.rule.priority && matchIdx < best.matchIdx)
        ) {
          best = { rule, keyword, matchIdx }
        }
      }
    }
    return best
  }

  /**
   * Plan per-scene procedural camera effects for an episode.
   * Returns a tag -> { effectType, flashColor, source, keyword, triggerSec } map
   * plus a chronological events array for dry-run inspection.
   */
  static async planEpisodeMotion(franchiseId, episodeId, options = {}) {
    const {
      timelineBeats = null,
      cooldownSec = DEFAULT_MOTION_COOLDOWN_SEC,
      silent = false
    } = options

    const safeCooldown = Number.isFinite(Number(cooldownSec))
      ? Math.max(0, Number(cooldownSec))
      : DEFAULT_MOTION_COOLDOWN_SEC

    const scriptPath = path.join(franchisesDir, franchiseId, episodeId, '01_Episode_Script.md')
    if (!fsSync.existsSync(scriptPath)) {
      if (!silent) console.warn(`[MotionDirector] Script not found (${scriptPath}). Skipping impact motion.`)
      return { byTag: new Map(), events: [], cooldownSec: safeCooldown, totalScenes: 0 }
    }

    const scriptContent = await fs.readFile(scriptPath, 'utf-8')
    const scenes = SfxDirector.parseScriptScenes(scriptContent)
    const overrides = this.parseScriptMotionOverrides(scriptContent)
    const timingMap = await SfxDirector.loadSceneTimingMap(franchiseId, episodeId, timelineBeats)

    const byTag = new Map()
    const events = []
    let lastKineticSec = -Infinity
    let lastBreathSec = -Infinity
    const breathCooldownSec = Math.max(20, safeCooldown)

    for (const scene of scenes) {
      const timing = timingMap.get(scene.tag)
      const startTime = timing ? timing.startTime : scene.index * 10
      const manual = overrides.get(scene.tag)

      if (manual?.explicitNone) {
        continue
      }

      let effectType = 'none'
      let flashColor = 'white'
      let source = 'keyword'
      let matchedKeyword = null

      if (manual && manual.effectType !== 'none') {
        effectType = manual.effectType
        flashColor = manual.flashColor
        source = 'manual'
        matchedKeyword = `<!-- FX: ${effectType}${effectType === 'impact_flash' ? `:${flashColor}` : ''} -->`
      } else {
        const hit = this.matchMotionRule(scene.text)
        if (!hit) continue
        effectType = hit.rule.effectType
        flashColor = hit.rule.flashColor
        matchedKeyword = hit.keyword
      }

      const isKinetic = KINETIC_EFFECTS.has(effectType)
      if (isKinetic && source !== 'manual' && (startTime - lastKineticSec) < safeCooldown) {
        continue
      }
      if (!isKinetic && effectType === 'subtle_breath' && source !== 'manual' && (startTime - lastBreathSec) < breathCooldownSec) {
        continue
      }

      const entry = {
        tag: scene.tag,
        effectType,
        flashColor,
        source,
        matchedKeyword,
        startSec: Number(startTime.toFixed(3))
      }

      byTag.set(scene.tag, entry)
      events.push(entry)
      if (isKinetic) {
        lastKineticSec = startTime
      } else if (effectType === 'subtle_breath') {
        lastBreathSec = startTime
      }
    }

    return {
      byTag,
      events,
      cooldownSec: safeCooldown,
      totalScenes: scenes.length
    }
  }
}
