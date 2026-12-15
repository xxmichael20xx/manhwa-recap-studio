import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../../')
const franchisesDir = path.resolve(projectRoot, '01_Franchises')
const sfxDir = path.resolve(projectRoot, 'assets/audio/sfx')

const SUPPORTED_EXTS = ['.wav', '.mp3', '.ogg', '.flac', '.m4a']
const MANIFEST_REF_VOLUME_DB = -3
const DEFAULT_SFX_VOLUME_DB = 0
const DEFAULT_COOLDOWN_SEC = 12
const DEFAULT_SAME_CUE_COOLDOWN_SEC = 25

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const buildKeywordRegex = (phrase) => {
  const escaped = escapeRegex(phrase.trim()).replace(/\s+/g, '\\s+')
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i')
}

export class SfxDirector {
  static getSfxDir() {
    return sfxDir
  }

  static resolveSfxFilePath(filename, cueId) {
    if (!fsSync.existsSync(sfxDir)) return null
    const candidates = []
    if (filename) {
      candidates.push(filename)
      const parsed = path.parse(filename)
      for (const ext of SUPPORTED_EXTS) {
        if (ext !== parsed.ext.toLowerCase()) {
          candidates.push(`${parsed.name}${ext}`)
        }
      }
    }
    if (cueId) {
      for (const ext of SUPPORTED_EXTS) {
        candidates.push(`${cueId}${ext}`)
      }
    }

    const seen = new Set()
    for (const candidate of candidates) {
      if (!candidate || seen.has(candidate)) continue
      seen.add(candidate)
      const fullPath = path.join(sfxDir, candidate)
      if (fsSync.existsSync(fullPath)) {
        try {
          if (fsSync.statSync(fullPath).size > 256) return fullPath
        } catch (_) {}
      }
    }
    return null
  }

  static async loadManifest() {
    const manifestPath = path.join(sfxDir, 'manifest.json')
    if (!fsSync.existsSync(manifestPath)) return []
    try {
      const raw = JSON.parse(await fs.readFile(manifestPath, 'utf-8'))
      if (!Array.isArray(raw)) return []
      return raw.map((entry) => {
        const resolvedPath = this.resolveSfxFilePath(entry.filename, entry.id)
        const keywords = Array.isArray(entry.keywords) ? entry.keywords : []
        return {
          ...entry,
          priority: Number.isFinite(Number(entry.priority)) ? Number(entry.priority) : 1,
          gainDb: Number.isFinite(Number(entry.gainDb)) ? Number(entry.gainDb) : DEFAULT_SFX_VOLUME_DB,
          resolvedPath,
          exists: Boolean(resolvedPath),
          matchers: keywords.map((kw) => ({ keyword: kw, regex: buildKeywordRegex(kw) }))
        }
      })
    } catch (err) {
      console.warn(`[SfxDirector] Failed to parse SFX manifest (${manifestPath}): ${err.message}`)
      return []
    }
  }

  /**
   * Parse [IMG_XXX] scenes from 01_Episode_Script.md, preserving optional
   * <!-- SFX: cue_id --> or <!-- SFX: none --> manual override comments
   * while stripping all HTML comments from spoken narration.
   */
  static parseScriptScenes(scriptContent) {
    if (!scriptContent) return []
    const tagMatches = [...scriptContent.matchAll(/(?:^|\n)\s*\[(IMG_\d+)\]\s*([\s\S]*?)(?=(?:\n\s*\[IMG_\d+\]|$))/gi)]
    const scenes = []

    for (let i = 0; i < tagMatches.length; i++) {
      const tag = tagMatches[i][1].toUpperCase()
      const rawBlock = tagMatches[i][2] || ''

      // Extract optional explicit override: <!-- SFX: sword_clash --> or <!-- SFX: none -->
      const overrideMatch = rawBlock.match(/<!--\s*SFX\s*:\s*([a-zA-Z0-9_.-]+)\s*-->/i)
      const overrideSfx = overrideMatch ? overrideMatch[1].trim().toLowerCase() : null

      const cleanText = rawBlock
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/^#{1,6}\s+[^\n]+/gm, '')
        .replace(/^>\s+[^\n]+/gm, '')
        .replace(/\*\*Runtime:\*\*.*$/gm, '')
        .replace(/\*\*Word Count:\*\*.*$/gm, '')
        .replace(/\*\*Visual Plates:\*\*.*$/gm, '')
        .replace(/```[\s\S]*?```/g, '')
        .replace(/---+/g, '')
        .replace(/`/g, '')
        .replace(/\s+/g, ' ')
        .trim()

      if (cleanText.length > 0) {
        scenes.push({
          tag,
          index: i,
          overrideSfx,
          text: cleanText
        })
      }
    }

    return scenes
  }

  /**
   * Build a map of tag -> { startTime, endTime, duration } using live timelineBeats
   * or falling back to episode-root audio_telemetry.json sceneDurations.
   */
  static async loadSceneTimingMap(franchiseId, episodeId, timelineBeats = null) {
    const timingMap = new Map()

    if (Array.isArray(timelineBeats) && timelineBeats.length > 0) {
      for (const beat of timelineBeats) {
        if (!beat?.tag) continue
        const tag = String(beat.tag).toUpperCase()
        if (!timingMap.has(tag)) {
          const startTime = Number(beat.startTime) || 0
          const endTime = Number(beat.endTime) || (startTime + (Number(beat.duration) || 0))
          timingMap.set(tag, {
            startTime,
            endTime,
            duration: Math.max(0.1, endTime - startTime)
          })
        }
      }
      return timingMap
    }

    const epDir = path.join(franchisesDir, franchiseId, episodeId)
    const rootTelemetryPath = path.join(epDir, 'audio_telemetry.json')
    const nestedTelemetryPath = path.join(epDir, 'audio', 'audio_telemetry.json')
    const telemetryPath = fsSync.existsSync(rootTelemetryPath) ? rootTelemetryPath : nestedTelemetryPath
    if (fsSync.existsSync(telemetryPath)) {
      try {
        const telemetry = JSON.parse(await fs.readFile(telemetryPath, 'utf-8'))
        const durations = telemetry?.sceneDurations || {}
        let cursorSec = 0
        for (const [rawTag, rawDur] of Object.entries(durations)) {
          const dur = Number(rawDur) || 0
          const tag = String(rawTag).toUpperCase()
          timingMap.set(tag, {
            startTime: Number(cursorSec.toFixed(3)),
            endTime: Number((cursorSec + dur).toFixed(3)),
            duration: Math.max(0.1, dur)
          })
          cursorSec += dur
        }
      } catch (err) {
        console.warn(`[SfxDirector] Could not read audio_telemetry.json: ${err.message}`)
      }
    }

    return timingMap
  }

  /**
   * Select the highest-priority matching cue for a scene's clean prose,
   * skipping cues still inside their per-cue repeat cooldown window.
   */
  static matchKeywordCue(cleanText, manifest, lastCueTimeMap = null, currentSec = 0, sameCueCooldownSec = DEFAULT_SAME_CUE_COOLDOWN_SEC) {
    let best = null

    for (const cue of manifest) {
      if (lastCueTimeMap && sameCueCooldownSec > 0) {
        const prevSec = lastCueTimeMap.get(cue.id)
        if (prevSec !== undefined && (currentSec - prevSec) < sameCueCooldownSec) {
          continue
        }
      }
      for (const { keyword, regex } of cue.matchers) {
        const m = cleanText.match(regex)
        if (!m) continue
        const matchIdx = m.index ?? 0
        if (
          !best ||
          cue.priority > best.cue.priority ||
          (cue.priority === best.cue.priority && matchIdx < best.matchIdx)
        ) {
          best = { cue, keyword, matchIdx }
        }
      }
    }

    return best
  }

  /**
   * Compute episode-wide SFX placement plan adhering to strict anti-spam rules:
   * - Max 1 SFX per scene
   * - Global minimum cooldown (default 20s) between auto-matched SFX triggers
   * - Explicit <!-- SFX: cue_id --> overrides beat keyword detection; <!-- SFX: none --> suppresses
   * - Missing files are skipped silently with a single summary warning (never crashes a render)
   */
  static async planEpisodeSfx(franchiseId, episodeId, options = {}) {
    const {
      timelineBeats = null,
      cooldownSec = DEFAULT_COOLDOWN_SEC,
      sameCueCooldownSec = DEFAULT_SAME_CUE_COOLDOWN_SEC,
      sfxVolume = DEFAULT_SFX_VOLUME_DB,
      includeMissing = false,
      silent = false
    } = options

    const safeCooldown = Number.isFinite(Number(cooldownSec)) ? Math.max(0, Number(cooldownSec)) : DEFAULT_COOLDOWN_SEC
    const safeSameCueCooldown = Number.isFinite(Number(sameCueCooldownSec)) ? Math.max(0, Number(sameCueCooldownSec)) : DEFAULT_SAME_CUE_COOLDOWN_SEC
    const safeVolume = Number.isFinite(Number(sfxVolume)) ? Math.max(-24, Math.min(10, Number(sfxVolume))) : DEFAULT_SFX_VOLUME_DB
    const volumeDeltaDb = safeVolume - MANIFEST_REF_VOLUME_DB

    const manifest = await this.loadManifest()
    if (manifest.length === 0) {
      if (!silent) {
        console.warn('[SfxDirector] No SFX manifest entries loaded (assets/audio/sfx/manifest.json missing or empty). Skipping SFX.')
      }
      return {
        events: [],
        activeEvents: [],
        plannedEvents: [],
        missingFiles: [],
        totalScenes: 0,
        cooldownSec: safeCooldown,
        sfxVolume: safeVolume
      }
    }

    const cueById = new Map()
    for (const cue of manifest) {
      cueById.set(String(cue.id).toLowerCase(), cue)
      if (cue.filename) {
        cueById.set(path.parse(cue.filename).name.toLowerCase(), cue)
        cueById.set(String(cue.filename).toLowerCase(), cue)
      }
    }

    const scriptPath = path.join(franchisesDir, franchiseId, episodeId, '01_Episode_Script.md')
    if (!fsSync.existsSync(scriptPath)) {
      if (!silent) {
        console.warn(`[SfxDirector] Script not found (${scriptPath}). Skipping SFX.`)
      }
      return {
        events: [],
        activeEvents: [],
        plannedEvents: [],
        missingFiles: [],
        totalScenes: 0,
        cooldownSec: safeCooldown,
        sfxVolume: safeVolume
      }
    }

    const scriptContent = await fs.readFile(scriptPath, 'utf-8')
    const scenes = this.parseScriptScenes(scriptContent)
    const timingMap = await this.loadSceneTimingMap(franchiseId, episodeId, timelineBeats)

    const plannedEvents = []
    const activeEvents = []
    const missingFilesSet = new Set()

    let lastPlannedSec = -Infinity
    let lastActiveSec = -Infinity
    const lastPlannedByCue = new Map()
    const lastActiveByCue = new Map()

    for (const scene of scenes) {
      const timing = timingMap.get(scene.tag)
      if (!timing) continue

      if (scene.overrideSfx === 'none' || scene.overrideSfx === 'off' || scene.overrideSfx === 'mute') {
        continue
      }

      // Slight lead-in offset so SFX lands organically inside the scene opening rather than hard-clipping the cut boundary
      const leadInSec = Math.min(0.25, timing.duration * 0.08)
      const triggerSec = Number(Math.max(0.1, timing.startTime + leadInSec).toFixed(3))

      let selectedCue = null
      let source = 'keyword'
      let matchedKeyword = null

      if (scene.overrideSfx) {
        selectedCue = cueById.get(scene.overrideSfx) || null
        source = 'manual'
        matchedKeyword = `<!-- SFX: ${scene.overrideSfx} -->`
        if (!selectedCue) {
          missingFilesSet.add(`${scene.overrideSfx}.wav`)
          continue
        }
      } else {
        const hit = this.matchKeywordCue(scene.text, manifest, lastActiveByCue, triggerSec, safeSameCueCooldown)
        if (!hit) continue
        selectedCue = hit.cue
        matchedKeyword = hit.keyword
      }

      const effectiveGainDb = Number(Math.max(-24, Math.min(10, selectedCue.gainDb + volumeDeltaDb)).toFixed(1))

      // Track full planned cue sheet (used by --dry-run --sfx even before audio files are sourced)
      const passesPlannedCooldown = source === 'manual' || (triggerSec - lastPlannedSec) >= safeCooldown
      if (passesPlannedCooldown) {
        plannedEvents.push({
          tag: scene.tag,
          cueId: selectedCue.id,
          category: selectedCue.category,
          filename: selectedCue.filename,
          filePath: selectedCue.resolvedPath,
          exists: selectedCue.exists,
          triggerSec,
          sceneStartSec: timing.startTime,
          sceneEndSec: timing.endTime,
          gainDb: effectiveGainDb,
          source,
          matchedKeyword
        })
        lastPlannedSec = triggerSec
        lastPlannedByCue.set(selectedCue.id, triggerSec)
      }

      // Track executable live events (only files present on disk advance live cooldown)
      if (!selectedCue.exists || !selectedCue.resolvedPath) {
        missingFilesSet.add(selectedCue.filename || `${selectedCue.id}.wav`)
        continue
      }

      const prevActiveCueSec = lastActiveByCue.get(selectedCue.id)
      const passesActiveSameCue = source === 'manual' || prevActiveCueSec === undefined || (triggerSec - prevActiveCueSec) >= safeSameCueCooldown
      const passesActiveCooldown = source === 'manual' || ((triggerSec - lastActiveSec) >= safeCooldown && passesActiveSameCue)
      if (passesActiveCooldown) {
        activeEvents.push({
          tag: scene.tag,
          cueId: selectedCue.id,
          category: selectedCue.category,
          filename: selectedCue.filename,
          filePath: selectedCue.resolvedPath,
          exists: true,
          triggerSec,
          sceneStartSec: timing.startTime,
          sceneEndSec: timing.endTime,
          gainDb: effectiveGainDb,
          source,
          matchedKeyword
        })
        lastActiveSec = triggerSec
        lastActiveByCue.set(selectedCue.id, triggerSec)
      }
    }

    const missingFiles = Array.from(missingFilesSet).sort()
    if (!silent && missingFiles.length > 0) {
      console.warn(`[SfxDirector] Missing ${missingFiles.length} SFX asset(s) in assets/audio/sfx/ (skipped cleanly): ${missingFiles.slice(0, 6).join(', ')}${missingFiles.length > 6 ? ` (+${missingFiles.length - 6} more)` : ''}`)
    }

    return {
      events: includeMissing ? plannedEvents : activeEvents,
      plannedEvents,
      activeEvents,
      missingFiles,
      totalScenes: scenes.length,
      cooldownSec: safeCooldown,
      sfxVolume: safeVolume
    }
  }

  /**
   * Build the shared FFmpeg audio filter chain + SFX input arguments for both
   * fast-compile.mjs (single-pass audio master) and videoService.js (inline mux).
   * Preserves exact G22 broadcast loudness (-14 LUFS / -1.5 dBTP) and 48kHz stereo.
   */
  static buildAudioMixPlan({
    voInputIdx = 0,
    bgmInputIdx = null,
    bgmPath = null,
    bgmVolume = -22,
    sfxEvents = [],
    startInputIdx = 2,
    batchStartTime = 0,
    batchDuration = null
  }) {
    const safeBgmVol = Number.isFinite(Number(bgmVolume)) ? Number(bgmVolume) : -22
    const filterParts = []
    const sfxInputArgs = []

    const activeSfx = (Array.isArray(sfxEvents) ? sfxEvents : [])
      .filter((ev) => ev && ev.exists && ev.filePath && fsSync.existsSync(ev.filePath))
      .filter((ev) => {
        if (batchDuration === null || batchDuration === undefined) return true
        return ev.triggerSec >= batchStartTime && ev.triggerSec < (batchStartTime + batchDuration)
      })
      .map((ev) => {
        const relativeSec = batchDuration !== null && batchDuration !== undefined
          ? Math.max(0, ev.triggerSec - batchStartTime)
          : Math.max(0, ev.triggerSec)
        return {
          ...ev,
          delayMs: Math.round(relativeSec * 1000)
        }
      })

    let nextIdx = startInputIdx
    const sfxLabels = []

    if (activeSfx.length > 0) {
      // Deduplicate identical WAV file paths with FFmpeg asplit so 60-80 cues open <=19 file handles
      const byFile = new Map()
      for (const ev of activeSfx) {
        const fp = ev.filePath.replace(/\\/g, '/')
        if (!byFile.has(fp)) byFile.set(fp, [])
        byFile.get(fp).push(ev)
      }

      let cueCounter = 0
      let fileCounter = 0
      for (const [fp, evs] of byFile.entries()) {
        const inputIdx = nextIdx++
        sfxInputArgs.push('-i', fp)
        const baseLabel = `sfx_src_${fileCounter++}`
        if (evs.length === 1) {
          const ev = evs[0]
          const gainStr = ev.gainDb >= 0 ? `+${ev.gainDb}` : `${ev.gainDb}`
          const label = `sfx_${cueCounter++}`
          filterParts.push(
            `[${inputIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=${gainStr}dB,adelay=${ev.delayMs}|${ev.delayMs}[${label}]`
          )
          sfxLabels.push(`[${label}]`)
        } else {
          const splitOuts = evs.map((_, idx) => `[${baseLabel}_${idx}]`)
          filterParts.push(
            `[${inputIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,asplit=${evs.length}${splitOuts.join('')}`
          )
          evs.forEach((ev, idx) => {
            const gainStr = ev.gainDb >= 0 ? `+${ev.gainDb}` : `${ev.gainDb}`
            const label = `sfx_${cueCounter++}`
            filterParts.push(
              `[${baseLabel}_${idx}]volume=${gainStr}dB,adelay=${ev.delayMs}|${ev.delayMs}[${label}]`
            )
            sfxLabels.push(`[${label}]`)
          })
        }
      }

      if (sfxLabels.length === 1) {
        filterParts.push(`${sfxLabels[0]}anull[sfx_bus]`)
      } else {
        filterParts.push(
          `${sfxLabels.join('')}amix=inputs=${sfxLabels.length}:duration=longest:dropout_transition=0:normalize=false[sfx_bus]`
        )
      }
    }

    const hasBgm = Boolean(bgmPath && bgmInputIdx !== null && bgmInputIdx !== undefined)
    const hasSfx = activeSfx.length > 0

    if (hasBgm) {
      // Royalty-free ambient BGM tracks are pre-mastered at -33 dB mean volume.
      // Calibrate so default -22 dB volume provides a clean -20 dB resting bed (+11 dB gain offset).
      const calibratedGain = safeBgmVol + 33
      const gainStr = calibratedGain >= 0 ? `+${calibratedGain}` : `${calibratedGain}`

      filterParts.push(`[${voInputIdx}:a]volume=1.0,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,asplit=2[vo_main][vo_sc]`)
      filterParts.push(`[${bgmInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=${gainStr}dB[bgm_base]`)
      filterParts.push(`[bgm_base][vo_sc]sidechaincompress=threshold=0.08:ratio=2.5:attack=15:release=320:link=average[bgm_ducked]`)

      if (hasSfx) {
        filterParts.push(`[vo_main][bgm_ducked][sfx_bus]amix=inputs=3:duration=first:dropout_transition=2:normalize=false,loudnorm=I=-14:TP=-1.5:LRA=7[aout]`)
      } else {
        filterParts.push(`[vo_main][bgm_ducked]amix=inputs=2:duration=first:dropout_transition=2:normalize=false,loudnorm=I=-14:TP=-1.5:LRA=7[aout]`)
      }
    } else if (hasSfx) {
      filterParts.push(`[${voInputIdx}:a]volume=1.0,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[vo_main]`)
      filterParts.push(`[vo_main][sfx_bus]amix=inputs=2:duration=first:dropout_transition=2:normalize=false,loudnorm=I=-14:TP=-1.5:LRA=7[aout]`)
    } else {
      filterParts.push(`[${voInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,loudnorm=I=-14:TP=-1.5:LRA=7[aout]`)
    }

    return {
      filterParts,
      sfxInputArgs,
      activeSfxCount: activeSfx.length,
      activeSfx,
      nextInputIdx: nextIdx
    }
  }
}
