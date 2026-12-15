import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'
import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { spawn } from 'child_process'
import { ActivityLogService } from './activityLogService.js'
import { PromptDnaCompiler } from './promptDnaCompiler.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../../')
const franchisesDir = path.resolve(projectRoot, '01_Franchises')

function formatSrtTime(ms) {
  const hours = Math.floor(ms / 3600000)
  const minutes = Math.floor((ms % 3600000) / 60000)
  const seconds = Math.floor((ms % 60000) / 1000)
  const millis = Math.floor(ms % 1000)
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')},${String(millis).padStart(3, '0')}`
}

function formatVttTime(ms) {
  const hours = Math.floor(ms / 3600000)
  const minutes = Math.floor((ms % 3600000) / 60000)
  const seconds = Math.floor((ms % 60000) / 1000)
  const millis = Math.floor(ms % 1000)
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`
}

export class TtsService {
  static statusState = {}

  static getStatus(franchiseId, episodeId) {
    const key = `${franchiseId}/${episodeId}`
    return this.statusState[key] || {
      status: 'idle',
      progress: 0,
      message: 'Ready to generate voiceover audio',
      log: []
    }
  }

  static updateStatus(franchiseId, episodeId, patch) {
    const key = `${franchiseId}/${episodeId}`
    this.statusState[key] = {
      ...(this.statusState[key] || { status: 'idle', progress: 0, log: [] }),
      ...patch
    }
  }

  /**
   * Compute SHA-256 hash of pure spoken narration + effective voice/pause settings
   * (ignoring staging comments/headers) so voice or pause changes invalidate stale audio.
   */
  static async computeNarrativeHash(franchiseId, episodeId, opts = {}) {
    const scriptPath = path.join(franchisesDir, franchiseId, episodeId, '01_Episode_Script.md')
    if (!fsSync.existsSync(scriptPath)) return null
    try {
      const scriptText = await fs.readFile(scriptPath, 'utf-8')
      const clauses = PromptDnaCompiler.parseScriptClauses(scriptText)
      const voice = opts.voice || await this.getCanonicalVoice(franchiseId)
      const systemVoice = opts.systemVoice !== undefined
        ? opts.systemVoice
        : await this.getCanonicalSystemVoice(franchiseId)
      const pauseMs = opts.scenePauseMs !== undefined
        ? Math.max(0, Math.min(2000, Math.round(Number(opts.scenePauseMs) || 0)))
        : await this.getCanonicalScenePauseMs(franchiseId)
      const prosody = opts.prosody !== undefined
        ? this.normalizeProsodyOptions(opts.prosody)
        : await this.getCanonicalProsody(franchiseId)
      const systemProsody = opts.systemProsody !== undefined
        ? this.normalizeProsodyOptions(opts.systemProsody)
        : await this.getCanonicalSystemProsody(franchiseId)
      const prosodyKey = this.serializeProsodyKey(prosody)
      const sysProsodyKey = this.serializeProsodyKey(systemProsody)
      const prosodyPart = prosodyKey ? `|prosody:${prosodyKey}` : ''
      const sysProsodyPart = sysProsodyKey ? `|sysProsody:${sysProsodyKey}` : ''
      const sysPart = systemVoice ? `|sysVoice:${systemVoice}${sysProsodyPart}` : ''
      let voiceRoutingPart = ''
      if (systemVoice) {
        const tagMatches = [...scriptText.matchAll(/(?:^|\n)\s*\[(IMG_\d+)\]\s*([\s\S]*?)(?=(?:\n\s*\[IMG_\d+\]|$))/gi)]
        const routedLines = tagMatches.map(m => {
          const id = m[1].toUpperCase()
          const raw = m[2]
          const hasHeaderSys = /<!--[\s\S]*?\bVOICE\s*:\s*SYSTEM\b[\s\S]*?-->/i.test(raw) ? 'H' : ''
          const hasInlineSys = /\[SYSTEM\]/i.test(raw) ? 'I' : ''
          return (hasHeaderSys || hasInlineSys) ? `${id}:${hasHeaderSys}${hasInlineSys}` : ''
        }).filter(Boolean)
        if (routedLines.length > 0) {
          voiceRoutingPart = `\nvoiceRoutes:${routedLines.join(',')}`
        }
      }
      const normalized = `voice:${voice}${sysPart}|pause:${pauseMs}${prosodyPart}${voiceRoutingPart}\n` + Array.from(clauses.entries()).map(([k, v]) => `${k}:${v}`).join('\n')
      return PromptDnaCompiler.sha256(normalized, 24)
    } catch (_) {
      return null
    }
  }

  static getAudioDir(franchiseId, episodeId) {
    return path.join(franchisesDir, franchiseId, episodeId, 'audio')
  }

  static getSubtitlesDir(franchiseId, episodeId) {
    return path.join(franchisesDir, franchiseId, episodeId, 'subtitles')
  }

  static async getAudioDuration(filePath) {
    return new Promise((resolve) => {
      const proc = spawn('ffprobe', [
        '-v', 'error',
        '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        filePath.replace(/\\/g, '/')
      ])
      let out = ''
      proc.stdout.on('data', d => { out += d.toString() })
      proc.on('close', (code) => {
        if (code === 0) {
          const sec = parseFloat(out.trim())
          resolve(sec)
        } else {
          resolve(0)
        }
      })
      proc.on('error', () => resolve(0))
    })
  }

  static async getCanonicalVoice(franchiseId) {
    try {
      // 1. Check franchise.json (Claude v2 Data Contract)
      const fJsonFile = path.join(franchisesDir, franchiseId, 'franchise.json')
      if (fsSync.existsSync(fJsonFile)) {
        const fj = JSON.parse(await fs.readFile(fJsonFile, 'utf8'))
        if (fj.voice && fj.voice.id) return fj.voice.id
      }
      // 2. Check Series_Bible.md (Master Series Bible Directives)
      const bibleFile = path.join(franchisesDir, franchiseId, '00_Series_Bible_and_Character_DNA', 'Series_Bible.md')
      if (fsSync.existsSync(bibleFile)) {
        const bText = await fs.readFile(bibleFile, 'utf8')
        const m = bText.match(/<!--\s*STUDIO_BIBLE_DIRECTIVES_START\s*([\s\S]*?)\s*STUDIO_BIBLE_DIRECTIVES_END\s*-->/)
        if (m && m[1]) {
          const parsed = JSON.parse(m[1].trim())
          if (parsed.voiceId) return parsed.voiceId
        }
        const mDirect = bText.match(/["']?voiceId["']?\s*:\s*["']([^"']+)["']/i)
        if (mDirect && mDirect[1]) return mDirect[1].trim()
      }
    } catch (_) {}
    return 'en-US-AndrewMultilingualNeural'
  }

  static async getCanonicalSystemVoice(franchiseId) {
    try {
      // 1. Check franchise.json (voice.system_id / voice.systemVoiceId / systemVoiceId)
      const fJsonFile = path.join(franchisesDir, franchiseId, 'franchise.json')
      if (fsSync.existsSync(fJsonFile)) {
        const fj = JSON.parse(await fs.readFile(fJsonFile, 'utf8'))
        const fromJson = fj.voice?.system_id || fj.voice?.systemVoiceId || fj.systemVoiceId
        if (fromJson && typeof fromJson === 'string' && fromJson.trim()) return fromJson.trim()
      }
      // 2. Check Series_Bible.md (STUDIO_BIBLE_DIRECTIVES.systemVoiceId)
      const bibleFile = path.join(franchisesDir, franchiseId, '00_Series_Bible_and_Character_DNA', 'Series_Bible.md')
      if (fsSync.existsSync(bibleFile)) {
        const bText = await fs.readFile(bibleFile, 'utf8')
        const m = bText.match(/<!--\s*STUDIO_BIBLE_DIRECTIVES_START\s*([\s\S]*?)\s*STUDIO_BIBLE_DIRECTIVES_END\s*-->/)
        if (m && m[1]) {
          const parsed = JSON.parse(m[1].trim())
          if (parsed.systemVoiceId && String(parsed.systemVoiceId).trim()) return String(parsed.systemVoiceId).trim()
        }
        const mDirect = bText.match(/["']?systemVoiceId["']?\s*:\s*["']([^"']+)["']/i)
        if (mDirect && mDirect[1]) return mDirect[1].trim()
      }
    } catch (_) {}
    return null
  }

  static normalizeProsodyOptions(raw = {}) {
    const out = {}
    if (!raw || typeof raw !== 'object') return out
    const clean = v => (v === null || v === undefined ? '' : String(v).trim())
    const rate = clean(raw.rate)
    const pitch = clean(raw.pitch)
    const volume = clean(raw.volume)
    if (rate && rate !== '0%' && rate !== '+0%' && rate !== 'default') out.rate = rate
    if (pitch && pitch !== '0Hz' && pitch !== '+0Hz' && pitch !== '0%' && pitch !== '+0%' && pitch !== 'default') out.pitch = pitch
    if (volume && volume !== '0%' && volume !== '+0%' && volume !== 'default') out.volume = volume
    return out
  }

  static serializeProsodyKey(prosody = {}) {
    const norm = this.normalizeProsodyOptions(prosody)
    const parts = []
    if (norm.rate) parts.push(`r=${norm.rate}`)
    if (norm.pitch) parts.push(`p=${norm.pitch}`)
    if (norm.volume) parts.push(`v=${norm.volume}`)
    return parts.join(',')
  }

  static async getCanonicalProsody(franchiseId) {
    try {
      const fJsonFile = path.join(franchisesDir, franchiseId, 'franchise.json')
      if (fsSync.existsSync(fJsonFile)) {
        const fj = JSON.parse(await fs.readFile(fJsonFile, 'utf8'))
        const fromJson = this.normalizeProsodyOptions({
          rate: fj.voice?.rate ?? fj.tts_rate,
          pitch: fj.voice?.pitch ?? fj.tts_pitch,
          volume: fj.voice?.volume ?? fj.tts_volume
        })
        if (Object.keys(fromJson).length > 0) return fromJson
      }
      const bibleFile = path.join(franchisesDir, franchiseId, '00_Series_Bible_and_Character_DNA', 'Series_Bible.md')
      if (fsSync.existsSync(bibleFile)) {
        const bText = await fs.readFile(bibleFile, 'utf8')
        const m = bText.match(/<!--\s*STUDIO_BIBLE_DIRECTIVES_START\s*([\s\S]*?)\s*STUDIO_BIBLE_DIRECTIVES_END\s*-->/)
        if (m && m[1]) {
          const parsed = JSON.parse(m[1].trim())
          const fromBible = this.normalizeProsodyOptions({
            rate: parsed.voiceRate ?? parsed.rate,
            pitch: parsed.voicePitch ?? parsed.pitch,
            volume: parsed.voiceVolume ?? parsed.volume
          })
          if (Object.keys(fromBible).length > 0) return fromBible
        }
      }
    } catch (_) {}
    return {}
  }

  static async getCanonicalSystemProsody(franchiseId) {
    try {
      const fJsonFile = path.join(franchisesDir, franchiseId, 'franchise.json')
      if (fsSync.existsSync(fJsonFile)) {
        const fj = JSON.parse(await fs.readFile(fJsonFile, 'utf8'))
        const fromJson = this.normalizeProsodyOptions({
          rate: fj.voice?.system_prosody?.rate ?? fj.voice?.system_rate,
          pitch: fj.voice?.system_prosody?.pitch ?? fj.voice?.system_pitch,
          volume: fj.voice?.system_prosody?.volume ?? fj.voice?.system_volume
        })
        if (Object.keys(fromJson).length > 0) return fromJson
      }
      const bibleFile = path.join(franchisesDir, franchiseId, '00_Series_Bible_and_Character_DNA', 'Series_Bible.md')
      if (fsSync.existsSync(bibleFile)) {
        const bText = await fs.readFile(bibleFile, 'utf8')
        const m = bText.match(/<!--\s*STUDIO_BIBLE_DIRECTIVES_START\s*([\s\S]*?)\s*STUDIO_BIBLE_DIRECTIVES_END\s*-->/)
        if (m && m[1]) {
          const parsed = JSON.parse(m[1].trim())
          const fromBible = this.normalizeProsodyOptions({
            rate: parsed.systemVoiceRate,
            pitch: parsed.systemVoicePitch,
            volume: parsed.systemVoiceVolume
          })
          if (Object.keys(fromBible).length > 0) return fromBible
        }
      }
    } catch (_) {}
    return {}
  }

  static sanitizeSpokenSegment(raw) {
    return String(raw || '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/@\{([^}]+)\}/g, '$1')
      .replace(/@([a-zA-Z0-9_]+)/g, '$1')
      .replace(/\*\*\[(.*?)\]\*\*/g, '$1')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/\[(.*?)\]/g, '$1')
      .replace(/[`]/g, '')
      .replace(/&/g, ' and ')
      .replace(/[<>]/g, '')
      .replace(/\$1/g, '')
      .replace(/—/g, ' — ')
      .replace(/\n+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  /**
   * Parse a scene block into ordered voice segments supporting optional dual-voice [SYSTEM] routing:
   *  - Scene header `<!-- ... | VOICE: SYSTEM -->` routes entire scene to systemVoice
   *  - Inline `[SYSTEM]...[/SYSTEM]` blocks or lines prefixed with `[SYSTEM]: ...` / `[SYSTEM] ...`
   *    route strictly those segments to systemVoice while keeping narration on mainVoice
   * When systemVoice is null/unset, returns a single mainVoice segment (100% legacy parity).
   */
  static parseVoiceSegments(rawBlock, cleanBlock, mainVoice, systemVoice) {
    if (!systemVoice || systemVoice === mainVoice) {
      const cleaned = this.sanitizeSpokenSegment(cleanBlock)
      return cleaned.length > 0 ? [{ voice: mainVoice, isSystem: false, text: cleaned }] : []
    }

    const headerRequestsSystem = /<!--[\s\S]*?\bVOICE\s*:\s*SYSTEM\b[\s\S]*?-->/i.test(rawBlock || '')
    if (headerRequestsSystem) {
      const stripped = String(cleanBlock || '').replace(/\[\/?SYSTEM\]\s*:?\s*/gi, '')
      const cleaned = this.sanitizeSpokenSegment(stripped)
      return cleaned.length > 0 ? [{ voice: systemVoice, isSystem: true, text: cleaned }] : []
    }

    const source = String(cleanBlock || '')
    const hasPairedTags = /\[SYSTEM\][\s\S]*?\[\/SYSTEM\]/i.test(source)
    const rawSegments = []

    if (hasPairedTags) {
      const regex = /\[SYSTEM\]\s*:?\s*([\s\S]*?)\[\/SYSTEM\]/gi
      let lastIndex = 0
      let match
      while ((match = regex.exec(source)) !== null) {
        if (match.index > lastIndex) {
          rawSegments.push({ isSystem: false, text: source.slice(lastIndex, match.index) })
        }
        rawSegments.push({ isSystem: true, text: match[1] })
        lastIndex = regex.lastIndex
      }
      if (lastIndex < source.length) {
        rawSegments.push({ isSystem: false, text: source.slice(lastIndex) })
      }
    } else if (/(?:^|\n)\s*(?:\*\*)?\[SYSTEM\](?:\*\*)?\s*:?/i.test(source)) {
      const lines = source.split(/\r?\n/)
      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed) continue
        const sysMatch = trimmed.match(/^(?:\*\*)?\[SYSTEM\](?:\*\*)?\s*:?\s*(.*)$/i)
        if (sysMatch) {
          rawSegments.push({ isSystem: true, text: sysMatch[1] })
        } else {
          rawSegments.push({ isSystem: false, text: trimmed })
        }
      }
    } else {
      rawSegments.push({ isSystem: false, text: source })
    }

    const merged = []
    for (const seg of rawSegments) {
      const cleaned = this.sanitizeSpokenSegment(seg.text)
      if (!cleaned) continue
      const segVoice = seg.isSystem ? systemVoice : mainVoice
      const prev = merged[merged.length - 1]
      if (prev && prev.voice === segVoice) {
        prev.text = `${prev.text} ${cleaned}`.trim()
      } else {
        merged.push({ voice: segVoice, isSystem: seg.isSystem, text: cleaned })
      }
    }
    return merged
  }

  static async concatAudioSegments(segmentPaths, outputPath) {
    if (segmentPaths.length === 1) {
      await fs.copyFile(segmentPaths[0], outputPath)
      return
    }
    const listPath = `${outputPath}.seglist.txt`
    const listContent = segmentPaths.map(p => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n')
    await fs.writeFile(listPath, listContent, 'utf-8')
    try {
      await new Promise((resolve, reject) => {
        const proc = spawn('ffmpeg', [
          '-y', '-f', 'concat', '-safe', '0',
          '-i', listPath,
          '-c:a', 'libmp3lame', '-ar', '24000', '-ac', '1', '-b:a', '96k',
          outputPath
        ])
        let stderr = ''
        proc.stderr.on('data', d => { stderr += d.toString() })
        proc.on('close', code => {
          if (code === 0) resolve()
          else reject(new Error(`FFmpeg segment concat exited ${code}: ${stderr.slice(-300)}`))
        })
        proc.on('error', reject)
      })
    } finally {
      await fs.unlink(listPath).catch(() => {})
    }
  }

  static async getCanonicalScenePauseMs(franchiseId) {
    try {
      const fJsonFile = path.join(franchisesDir, franchiseId, 'franchise.json')
      if (fsSync.existsSync(fJsonFile)) {
        const fj = JSON.parse(await fs.readFile(fJsonFile, 'utf8'))
        const raw = fj.pacing?.scene_pause_ms ?? fj.pacing?.recommended_scene_pause_ms
        if (raw !== undefined && Number.isFinite(Number(raw))) {
          return Math.max(0, Math.min(2000, Math.round(Number(raw))))
        }
        if (fj.pacing_profile === 'storyteller_velocity') return 350
      }
    } catch (_) {}
    return 0
  }

  static async generateEpisodeAudio(franchiseId, episodeId, customVoice = null, options = {}) {
    // Strictly resolve canonical narrator & optional AI system voice from franchise.json / Series_Bible.md
    // Allow explicit CLI/caller voice override only when options.allowCustomVoice === true
    const voice = (options.allowCustomVoice && customVoice && typeof customVoice === 'string' && customVoice.trim())
      ? customVoice.trim()
      : await this.getCanonicalVoice(franchiseId)
    const systemVoice = options.systemVoice !== undefined
      ? options.systemVoice
      : await this.getCanonicalSystemVoice(franchiseId)
    const canonicalProsody = await this.getCanonicalProsody(franchiseId)
    const prosodyOptions = this.normalizeProsodyOptions({
      ...canonicalProsody,
      ...(options.prosody || {}),
      ...(options.rate !== undefined ? { rate: options.rate } : {}),
      ...(options.pitch !== undefined ? { pitch: options.pitch } : {}),
      ...(options.volume !== undefined ? { volume: options.volume } : {})
    })
    const prosodyKey = this.serializeProsodyKey(prosodyOptions)
    const canonicalSystemProsody = await this.getCanonicalSystemProsody(franchiseId)
    const systemProsodyOptions = this.normalizeProsodyOptions({
      ...canonicalSystemProsody,
      ...(options.systemProsody || {})
    })
    const systemProsodyKey = this.serializeProsodyKey(systemProsodyOptions)
    const { force = false, batchIndex = null } = options
    const rawPause = options.scenePauseMs !== undefined
      ? options.scenePauseMs
      : await this.getCanonicalScenePauseMs(franchiseId)
    const safePauseMs = Number.isFinite(Number(rawPause))
      ? Math.max(0, Math.min(2000, Math.round(Number(rawPause))))
      : 0
    const epPath = path.join(franchisesDir, franchiseId, episodeId)
    const scriptPath = path.join(epPath, '01_Episode_Script.md')
    const audioDir = this.getAudioDir(franchiseId, episodeId)
    const subtitlesDir = this.getSubtitlesDir(franchiseId, episodeId)

    await fs.mkdir(audioDir, { recursive: true })
    await fs.mkdir(subtitlesDir, { recursive: true })

    // Check previous pause setting so changing --scene-pause re-concats cleanly without re-synthesising cached clips
    const telemetryPath = path.join(audioDir, 'audio_telemetry.json')
    let previousPauseMs = 0
    if (fsSync.existsSync(telemetryPath)) {
      try {
        const prevTel = JSON.parse(await fs.readFile(telemetryPath, 'utf-8'))
        previousPauseMs = Number(prevTel?.scenePauseMs) || 0
      } catch (_) {}
    }

    // Prepare reusable exact-duration silence clip when opt-in inter-scene breath pause is enabled
    let pauseFilePath = null
    let actualPauseMs = 0
    if (safePauseMs > 0) {
      pauseFilePath = path.join(audioDir, `_scene_pause_${safePauseMs}ms.mp3`)
      actualPauseMs = await this.createSilenceAudioFile(pauseFilePath, safePauseMs)
    }

    const scriptContent = await fs.readFile(scriptPath, 'utf-8')

    // Parse scenes from script (Supports Dynamic Hybrid [IMG_XXX] format & legacy ### Scene blocks)
    // Only match line-anchored [IMG_XXX] tags to prevent capturing frontmatter or header specs
    const tagMatches = [...scriptContent.matchAll(/(?:^|\n)\s*\[(IMG_\d+)\]\s*([\s\S]*?)(?=(?:\n\s*\[IMG_\d+\]|$))/gi)]
    const extractedScenes = []
    for (let i = 0; i < tagMatches.length; i++) {
      const tag = tagMatches[i][1].toUpperCase()
      let rawBlock = tagMatches[i][2]
      let cleanText = rawBlock
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/^#{1,6}\s+[^\n]+/gm, '')
        .replace(/^>\s+[^\n]+/gm, '')
        .replace(/\*\*Runtime:\*\*.*$/gm, '')
        .replace(/\*\*Word Count:\*\*.*$/gm, '')
        .replace(/\*\*Visual Plates:\*\*.*$/gm, '')
        .replace(/```[\s\S]*?```/g, '')
        .replace(/\[END OF .*?\]/gi, '')
        .replace(/---+/g, '')
        .replace(/@\{([^}]+)\}/g, '$1')
        .replace(/@([a-zA-Z0-9_]+)/g, '$1')
        .trim()
      if (cleanText.length > 0) {
        extractedScenes.push({ tag, rawBlock, text: cleanText })
      }
    }

    if (extractedScenes.length === 0) {
      const sceneBlocks = scriptContent.split(/### Scene \d+:/g).slice(1)
      for (const block of sceneBlocks) {
        const voiceoverMatch = block.match(/Voiceover:\s*([\s\S]*?)(?=(?:### Scene|$|## 🎙️ Act))/i)
        if (voiceoverMatch) {
          extractedScenes.push({
            tag: `SC_${String(extractedScenes.length + 1).padStart(2, '0')}`,
            rawBlock: block,
            text: voiceoverMatch[1].trim()
          })
        }
      }
    }

    const results = []
    const allSubtitleEntries = []

    const voiceLabel = `${voice}${prosodyKey ? ` [${prosodyKey}]` : ''}${systemVoice ? ` + System:${systemVoice}${systemProsodyKey ? ` [${systemProsodyKey}]` : ''}` : ''}`
    this.updateStatus(franchiseId, episodeId, {
      status: 'running',
      progress: 5,
      message: `Connecting to Edge-TTS neural engine (${voiceLabel})...`,
      log: [`Connecting to Edge-TTS neural engine (${voiceLabel})...`]
    })

    const createClientWithRetry = async (targetVoice = voice, maxAttempts = 3) => {
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        let connectTimer = null
        try {
          const client = new MsEdgeTTS()
          await Promise.race([
            client.setMetadata(targetVoice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {
              wordBoundaryEnabled: true,
              sentenceBoundaryEnabled: false
            }),
            new Promise((_, reject) => {
              connectTimer = setTimeout(() => {
                try { client.close() } catch (_) {}
                reject(new Error('Edge-TTS WebSocket handshake timed out after 15s'))
              }, 15000)
            })
          ])
          clearTimeout(connectTimer)
          return client
        } catch (err) {
          if (connectTimer) clearTimeout(connectTimer)
          const is429 = /429|Too Many Requests/i.test(err.message)
          if (attempt === maxAttempts) throw err
          const waitMs = is429 ? Math.min(30000, attempt * 8000) : (attempt * 2000)
          console.warn(`[Edge-TTS] Connection attempt ${attempt} (${targetVoice}) failed (${err.message}). Retrying in ${waitMs/1000}s...`)
          this.updateStatus(franchiseId, episodeId, {
            status: 'running',
            progress: 5,
            message: `Edge-TTS cooldown: waiting ${waitMs/1000}s before reconnecting...`,
            log: [`[Cooldown] Connection rejected (${err.message}). Waiting ${waitMs/1000}s before retry ${attempt + 1}/${maxAttempts}...`]
          })
          await new Promise(r => setTimeout(r, waitMs))
        }
      }
    }

    const ttsClientsByVoice = new Map()
    const getOrCreateClient = async (targetVoice) => {
      let client = ttsClientsByVoice.get(targetVoice)
      if (!client) {
        client = await createClientWithRetry(targetVoice)
        ttsClientsByVoice.set(targetVoice, client)
      }
      return client
    }
    const resetClient = (targetVoice) => {
      const existing = ttsClientsByVoice.get(targetVoice)
      if (existing) {
        try { existing.close() } catch (_) {}
        ttsClientsByVoice.delete(targetVoice)
      }
    }

    const manifestPath = path.join(audioDir, '.tts-manifest.json')
    let ttsManifest = {}
    if (!force && fsSync.existsSync(manifestPath)) {
      try {
        ttsManifest = JSON.parse(await fs.readFile(manifestPath, 'utf-8')) || {}
      } catch (_) {
        ttsManifest = {}
      }
    }

    let globalTimeMs = 0
    let sceneIndex = 1
    let synthesizedCount = 0
    const generatedAudioFiles = []
    const newManifest = {}

    for (const item of extractedScenes) {
      const voiceSegments = this.parseVoiceSegments(item.rawBlock, item.text, voice, systemVoice)
      const text = voiceSegments.map(s => s.text).join(' ').trim()

      if (text.length > 0 && voiceSegments.length > 0) {
        const paddedIndex = String(sceneIndex).padStart(2, '0')
        const filename = `${episodeId}_SC${paddedIndex}.mp3`
        const filePath = path.join(audioDir, filename)
        const metaPath = path.join(audioDir, `${episodeId}_SC${paddedIndex}.meta.json`)

        let success = false
        let buffer = null
        let rawWords = []
        let exactDurationMs = 0
        let parsedSentences = []
        const pauseBeforeMs = (actualPauseMs > 0 && generatedAudioFiles.length > 0) ? actualPauseMs : 0
        const sceneStartMs = globalTimeMs + pauseBeforeMs

        // Check for existing valid audio on disk to prevent redundant network requests and avoid 429 throttling
        let fileExists = false
        if (fsSync.existsSync(filePath)) {
          try {
            const stat = fsSync.statSync(filePath)
            if (stat.size > 2048) {
              fileExists = true
            }
          } catch (e) {}
        }

        let isCacheValid = false
        const baseHashPayload = voiceSegments.length === 1
          ? `${voiceSegments[0].voice}:${voiceSegments[0].text}`
          : voiceSegments.map(s => `${s.voice}:${s.text}`).join('|')
        const hashPayload = `${baseHashPayload}${prosodyKey ? `|prosody:${prosodyKey}` : ''}${systemProsodyKey ? `|sysProsody:${systemProsodyKey}` : ''}`
        const sceneHash = PromptDnaCompiler.sha256(hashPayload, 32)
        const manifestEntry = ttsManifest[filename]
        if (fileExists && !force && fsSync.existsSync(metaPath)) {
          try {
            const meta = JSON.parse(await fs.readFile(metaPath, 'utf-8'))
            const cachedText = meta.text || (Array.isArray(meta.relativeCues) ? meta.relativeCues.map(c => c.text).join(' ') : '')
            const normalize = s => s.toLowerCase().replace(/[^a-z0-9]/g, '')
            const hashMatches = manifestEntry && manifestEntry.hash === sceneHash
            const expectedVoices = voiceSegments.map(s => s.voice).join(',')
            const cachedVoices = Array.isArray(meta.voices) ? meta.voices.join(',') : voice
            const voicesMatch = cachedVoices === expectedVoices
            const textMatches = cachedText && normalize(cachedText) === normalize(text) && voicesMatch
            if (hashMatches || (!manifestEntry && textMatches)) {
              isCacheValid = true
              buffer = await fs.readFile(filePath)
              if (Number(meta.durationMs) > 0) {
                exactDurationMs = Math.round(Number(meta.durationMs))
              } else {
                const exactDurationSec = await this.getAudioDuration(filePath)
                exactDurationMs = exactDurationSec > 0 
                  ? Math.round(exactDurationSec * 1000) 
                  : Math.round((buffer.length * 8 * 1000) / 96000)
              }
              
              if (Array.isArray(meta.relativeCues) && meta.relativeCues.length > 0) {
                parsedSentences = meta.relativeCues.map(c => ({
                  text: c.text,
                  start: sceneStartMs + c.startOffsetMs,
                  end: sceneStartMs + c.endOffsetMs
                }))
              }
              if (Array.isArray(meta.rawWords)) {
                rawWords = meta.rawWords
              }
              newManifest[filename] = { hash: sceneHash, updatedAt: manifestEntry?.updatedAt || new Date().toISOString() }
              success = true
            }
          } catch (e) {}
        }

        if (!isCacheValid) {
          let attempts = 0
          const SCENE_TIMEOUT_MS = 60000
          const synthesizeSegmentWithVoice = async (segVoice, segText) => {
            // Always open a fresh WebSocket per segment — Microsoft's Edge-TTS endpoint drops reused
            // sockets mid-stream (no turn.end received), especially on *MultilingualNeural voices.
            const client = await createClientWithRetry(segVoice)
            let timeoutHandle = null
            const segWords = []
            try {
              const runSeg = async () => {
                // Classic Neural voices stall on msedge-tts numeric volume="100" and need "+0%",
                // whereas *MultilingualNeural voices (e.g. AndrewMultilingualNeural) abort the stream on volume="+0%"
                // and require omitting volume so msedge-tts sends its default numeric 100.0.
                const isMultilingualVoice = /MultilingualNeural$/i.test(segVoice)
                const isSystemVoiceSeg = Boolean(systemVoice && segVoice === systemVoice)
                const activeProsody = (isSystemVoiceSeg && Object.keys(systemProsodyOptions).length > 0)
                  ? systemProsodyOptions
                  : prosodyOptions
                const streamProsody = {
                  rate: activeProsody.rate || '+0%',
                  pitch: activeProsody.pitch || '+0Hz',
                  ...(activeProsody.volume
                    ? { volume: activeProsody.volume }
                    : (isMultilingualVoice ? {} : { volume: '+0%' }))
                }
                const res = await client.toStream(segText, streamProsody)
                const chunks = []
                if (res.metadataStream) {
                  res.metadataStream.on('data', d => {
                    const str = d.toString()
                    try {
                      const json = JSON.parse(str.trim())
                      if (json.Metadata) {
                        for (const m of json.Metadata) {
                          if (m.Type === 'WordBoundary' && m.Data && m.Data.text) {
                            segWords.push({
                              ttsWord: m.Data.text.Text,
                              startMs: Math.round(m.Data.Offset / 10000),
                              endMs: Math.round((m.Data.Offset + m.Data.Duration) / 10000)
                            })
                          }
                        }
                      }
                    } catch (e) {
                      const matches = str.match(/\{[\s\S]*?"Metadata"\s*:\s*\[[\s\S]*?\][\s\S]*?\}/g)
                      if (matches) {
                        for (const block of matches) {
                          try {
                            const json = JSON.parse(block)
                            if (json.Metadata) {
                              for (const m of json.Metadata) {
                                if (m.Type === 'WordBoundary' && m.Data && m.Data.text) {
                                  segWords.push({
                                    ttsWord: m.Data.text.Text,
                                    startMs: Math.round(m.Data.Offset / 10000),
                                    endMs: Math.round((m.Data.Offset + m.Data.Duration) / 10000)
                                  })
                                }
                              }
                            }
                          } catch (err) {}
                        }
                      }
                    }
                  })
                }
                for await (const chunk of res.audioStream) {
                  chunks.push(chunk)
                }
                return Buffer.concat(chunks)
              }

              const segBuf = await Promise.race([
                runSeg(),
                new Promise((_, reject) => {
                  timeoutHandle = setTimeout(() => {
                    try { client.close() } catch (_) {}
                    reject(new Error(`Scene ${sceneIndex} (${segVoice}) synthesis timed out after ${SCENE_TIMEOUT_MS / 1000}s`))
                  }, SCENE_TIMEOUT_MS)
                })
              ])
              clearTimeout(timeoutHandle)
              return { segBuf, segWords }
            } finally {
              if (timeoutHandle) clearTimeout(timeoutHandle)
              try { client.close() } catch (_) {}
            }
          }

          const MAX_SCENE_ATTEMPTS = 6
          while (!success && attempts < MAX_SCENE_ATTEMPTS) {
            attempts++
            const tempSegPaths = []
            try {
              rawWords = []
              if (voiceSegments.length === 1) {
                const { segBuf, segWords } = await synthesizeSegmentWithVoice(voiceSegments[0].voice, voiceSegments[0].text)
                buffer = segBuf
                rawWords = segWords
                if (buffer.length > 500) {
                  await fs.writeFile(filePath, buffer)
                } else {
                  throw new Error('Incomplete audio buffer received')
                }
              } else {
                let offsetMs = 0
                for (let sIdx = 0; sIdx < voiceSegments.length; sIdx++) {
                  const seg = voiceSegments[sIdx]
                  const { segBuf, segWords } = await synthesizeSegmentWithVoice(seg.voice, seg.text)
                  if (!segBuf || segBuf.length <= 500) {
                    throw new Error(`Incomplete audio buffer received for segment ${sIdx + 1}`)
                  }
                  const segPath = path.join(audioDir, `${episodeId}_SC${paddedIndex}_seg${sIdx}.mp3`)
                  await fs.writeFile(segPath, segBuf)
                  tempSegPaths.push(segPath)
                  const segDurSec = await this.getAudioDuration(segPath)
                  const segDurMs = segDurSec > 0 ? Math.round(segDurSec * 1000) : Math.round((segBuf.length * 8 * 1000) / 96000)
                  for (const w of segWords) {
                    rawWords.push({
                      ttsWord: w.ttsWord,
                      startMs: w.startMs + offsetMs,
                      endMs: w.endMs + offsetMs
                    })
                  }
                  offsetMs += segDurMs
                }
                await this.concatAudioSegments(tempSegPaths, filePath)
                buffer = await fs.readFile(filePath)
              }

              newManifest[filename] = { hash: sceneHash, updatedAt: new Date().toISOString() }
              try {
                await fs.writeFile(manifestPath, JSON.stringify({ ...ttsManifest, ...newManifest }, null, 2), 'utf-8')
              } catch (_) {}
              synthesizedCount++
              success = true
              const exactDurationSec = await this.getAudioDuration(filePath)
              exactDurationMs = exactDurationSec > 0
                ? Math.round(exactDurationSec * 1000)
                : Math.round((buffer.length * 8 * 1000) / 96000)
            } catch (err) {
              const is429 = /429|Too Many Requests/i.test(err.message)
              console.warn(`Retry ${attempts}/${MAX_SCENE_ATTEMPTS} for scene ${sceneIndex}: ${err.message}`)

              if (attempts >= MAX_SCENE_ATTEMPTS) {
                console.error(`[ERROR] Scene ${sceneIndex} failed after ${MAX_SCENE_ATTEMPTS} attempts: ${err.message}`)
                break
              }

              const backoffMs = is429 ? 8000 : Math.min(8000, attempts * 1500)
              const currentLogs = [...(this.getStatus(franchiseId, episodeId).log || [])]
              this.updateStatus(franchiseId, episodeId, {
                status: 'running',
                progress: Math.min(85, Math.round(10 + (sceneIndex / extractedScenes.length) * 75)),
                message: is429
                  ? `Rate limit (429) on scene ${sceneIndex}: cooling down ${backoffMs/1000}s...`
                  : `Retrying scene ${sceneIndex} in ${backoffMs/1000}s (${err.message})...`,
                log: [...currentLogs.slice(-20), `[Retry ${attempts}/${MAX_SCENE_ATTEMPTS}] ${is429 ? 'Rate limit (429) cooldown' : 'Connection/timeout retry'} waiting ${backoffMs/1000}s...`]
              })

              await new Promise(r => setTimeout(r, backoffMs))
            } finally {
              for (const p of tempSegPaths) {
                await fs.unlink(p).catch(() => {})
              }
            }
          }

          // Adaptive inter-scene pacing delay to prevent triggering burst rate limits
          if (success) {
            const jitterMs = 700 + Math.floor(Math.random() * 500)
            await new Promise(r => setTimeout(r, jitterMs))
          }
        }

        if (success && buffer) {
          try {
            generatedAudioFiles.push(filePath)

            // Reuse already-measured exactDurationMs when valid, otherwise measure via ffprobe
            if (!(exactDurationMs > 0)) {
              const exactDurationSec = await this.getAudioDuration(filePath)
              exactDurationMs = exactDurationSec > 0 
                ? Math.round(exactDurationSec * 1000) 
                : Math.round((buffer.length * 8 * 1000) / 96000)
            }

            // Reuse cached parsedSentences on cache hit instead of shadowing & re-aligning
            const hadCachedCues = parsedSentences.length > 0
            if (!hadCachedCues && rawWords.length > 0) {
            // Sort raw words by startMs
            rawWords.sort((a, b) => a.startMs - b.startMs)

            // Reconcile punctuation and casing from the original spoken text
            let cursor = 0
            const alignedWords = []
            for (const rw of rawWords) {
              const cleanWord = rw.ttsWord.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
              let foundIdx = -1
              for (let c = cursor; c <= text.length - cleanWord.length; c++) {
                const candidate = text.slice(c, c + cleanWord.length).replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
                if (candidate === cleanWord) {
                  foundIdx = c
                  break
                }
              }
              if (foundIdx !== -1) {
                let endIdx = foundIdx + rw.ttsWord.length
                while (endIdx < text.length && /[,.?!;:—"'()\]]/.test(text[endIdx])) {
                  endIdx++
                }
                const originalToken = text.slice(foundIdx, endIdx)
                alignedWords.push({
                  ...rw,
                  text: originalToken
                })
                cursor = endIdx
              } else {
                alignedWords.push({
                  ...rw,
                  text: rw.ttsWord
                })
              }
            }

            // Cluster into cadence-aware subtitle cards (optimal 4-8 words per cue)
            let currentGroup = []
            for (let i = 0; i < alignedWords.length; i++) {
              const w = alignedWords[i]
              currentGroup.push(w)

              const isLastWord = (i === alignedWords.length - 1)
              const nextWord = isLastWord ? null : alignedWords[i + 1]

              const hasTerminalPunct = /[.?!;—:]$/.test(w.text)
              const hasCommaPunct = /[,]$/.test(w.text) && currentGroup.length >= 3
              const hasPauseGap = nextWord ? (nextWord.startMs - w.endMs > 240) : false
              const nextIsOrphanBeforePunct = nextWord && /[,.?!;—:]$/.test(nextWord.text) && currentGroup.length < 8

              const cardDuration = w.endMs - currentGroup[0].startMs
              const isGroupFull = currentGroup.length >= 8 && !nextIsOrphanBeforePunct
              const isTimeExceeded = cardDuration > 3000 && currentGroup.length >= 4 && !nextIsOrphanBeforePunct

              if (isLastWord || hasTerminalPunct || hasCommaPunct || hasPauseGap || isGroupFull || isTimeExceeded) {
                const firstWord = currentGroup[0]
                const lastWord = currentGroup[currentGroup.length - 1]

                let cueEnd = lastWord.endMs + 100
                if (nextWord && cueEnd > nextWord.startMs) {
                  cueEnd = Math.max(lastWord.endMs, nextWord.startMs - 20)
                }
                if (cueEnd > exactDurationMs) {
                  cueEnd = exactDurationMs
                }

                parsedSentences.push({
                  text: currentGroup.map(item => item.text).join(' '),
                  start: sceneStartMs + firstWord.startMs,
                  end: sceneStartMs + cueEnd
                })

                currentGroup = []
              }
            }
          }

          // Fallback if no word boundaries from Edge-TTS metadata
          if (parsedSentences.length === 0) {
            const rawSentences = text.match(/[^.!?]+[.!?]+(?:\s|$)/g) || [text]
            let runningStart = sceneStartMs
            const totalChars = text.length

            for (const s of rawSentences) {
              const sTrim = s.trim()
              if (!sTrim) continue
              
              const words = sTrim.split(/\s+/)
              const chunkSize = 8
              const chunks = []
              for (let i = 0; i < words.length; i += chunkSize) {
                chunks.push(words.slice(i, i + chunkSize).join(' '))
              }

              const sentenceDuration = Math.max(1200, Math.round((sTrim.length / totalChars) * exactDurationMs))
              const chunkDuration = Math.round(sentenceDuration / chunks.length)

              for (const chunk of chunks) {
                parsedSentences.push({
                  text: chunk,
                  start: runningStart,
                  end: Math.min(sceneStartMs + exactDurationMs, runningStart + chunkDuration)
                })
                runningStart += chunkDuration
              }
            }
          }

          if (!hadCachedCues && parsedSentences.length > 0) {
            try {
              const relativeCues = parsedSentences.map(c => ({
                text: c.text,
                startOffsetMs: c.start - sceneStartMs,
                endOffsetMs: c.end - sceneStartMs
              }))
              await fs.writeFile(metaPath, JSON.stringify({
                scene: sceneIndex,
                text,
                voices: voiceSegments.map(s => s.voice),
                durationMs: exactDurationMs,
                rawWords,
                relativeCues
              }, null, 2), 'utf-8')
            } catch (e) {}
          }

          for (const s of parsedSentences) {
            allSubtitleEntries.push(s)
          }

          if (pauseBeforeMs > 0 && results.length > 0) {
            const prev = results[results.length - 1]
            prev.pauseAfterMs = pauseBeforeMs
            prev.effectiveDurationMs = (prev.durationMs || 0) + pauseBeforeMs
          }

          results.push({
            scene: sceneIndex,
            filename,
            size: buffer.length,
            durationMs: exactDurationMs,
            pauseAfterMs: 0,
            effectiveDurationMs: exactDurationMs,
            wordCount: rawWords.length,
            cueCount: parsedSentences.length,
            previewText: text.substring(0, 80) + '...'
          })

          globalTimeMs = sceneStartMs + exactDurationMs

          const pct = Math.min(85, Math.round(10 + (sceneIndex / extractedScenes.length) * 75))
          const currentLogs = [...(this.getStatus(franchiseId, episodeId).log || [])]
          this.updateStatus(franchiseId, episodeId, {
            status: 'running',
            progress: pct,
            message: `Synthesizing scene ${sceneIndex}/${extractedScenes.length}...`,
            log: currentLogs.slice(-25)
          })
        } catch (err) {
          console.error(`Error processing audio metadata for scene ${sceneIndex}:`, err)
        }
      }
    }
    sceneIndex++
  }

    for (const client of ttsClientsByVoice.values()) {
      try {
        client.close()
      } catch (e) {}
    }
    ttsClientsByVoice.clear()

    try {
      await fs.writeFile(manifestPath, JSON.stringify(newManifest, null, 2), 'utf-8')
    } catch (_) {}

    this.updateStatus(franchiseId, episodeId, {
      status: 'running',
      progress: 90,
      message: `Assembling master audio & compiling ${allSubtitleEntries.length} timed cues...`,
      log: [...(this.getStatus(franchiseId, episodeId).log || []), `Concatenating ${generatedAudioFiles.length} scene tracks and formatting SRT/VTT...`]
    })

    // Generate Master SRT and VTT
    let srtContent = ''
    let vttContent = 'WEBVTT\n\n'

    allSubtitleEntries.forEach((entry, idx) => {
      const num = idx + 1
      const srtTime = `${formatSrtTime(entry.start)} --> ${formatSrtTime(entry.end)}`
      const vttTime = `${formatVttTime(entry.start)} --> ${formatVttTime(entry.end)}`
      
      srtContent += `${num}\n${srtTime}\n${entry.text}\n\n`
      vttContent += `${num}\n${vttTime}\n${entry.text}\n\n`
    })

    const srtPath = path.join(subtitlesDir, '01_Episode_Subtitles.srt')
    const vttPath = path.join(subtitlesDir, '01_Episode_Subtitles.vtt')
    await fs.writeFile(srtPath, srtContent.trim(), 'utf-8')
    await fs.writeFile(vttPath, vttContent.trim(), 'utf-8')

    // Concatenate all audio files into a seamless master track via FFmpeg (re-concat if pause setting changed)
    const masterAudioPath = path.join(audioDir, '01_Episode_Master.mp3')
    const pauseChanged = previousPauseMs !== safePauseMs
    try {
      if (generatedAudioFiles.length > 0 && (synthesizedCount > 0 || force || pauseChanged || !fsSync.existsSync(masterAudioPath))) {
        await this.concatenateAudioFiles(generatedAudioFiles, masterAudioPath, pauseFilePath)
      } else if (synthesizedCount === 0 && fsSync.existsSync(masterAudioPath)) {
        console.log(`[CACHE] All ${results.length} scene(s) matched cache; reusing existing ${masterAudioPath}`)
      }
    } finally {
      if (pauseFilePath) {
        await fs.unlink(pauseFilePath).catch(() => {})
      }
    }
    // Write real audio telemetry cache
    const totalSeconds = Math.round(globalTimeMs / 1000)
    const mins = Math.floor(totalSeconds / 60)
    const secs = totalSeconds % 60
    const formattedDuration = `${mins}m ${secs}s`
    const narrativeHash = await this.computeNarrativeHash(franchiseId, episodeId, { voice, scenePauseMs: safePauseMs, prosody: prosodyOptions })
    const sceneDurations = {}
    for (const f of results) {
      const sKey = `IMG_${String(f.scene).padStart(3, '0')}`
      const durMs = f.effectiveDurationMs || f.durationMs || 0
      sceneDurations[sKey] = Number((durMs / 1000).toFixed(3))
    }
    const telemetryPayload = {
      franchiseId,
      episodeId,
      voiceId: voice,
      voice,
      voiceRate: prosodyOptions.rate || null,
      voicePitch: prosodyOptions.pitch || null,
      outputBitrate: '96k',
      totalSeconds,
      totalDurationSeconds: Number((globalTimeMs / 1000).toFixed(3)),
      formattedDuration,
      trackCount: results.length,
      generatedCount: results.length,
      scenePauseMs: safePauseMs,
      actualPauseMs,
      narrativeHash,
      measuredAt: new Date().toISOString(),
      sceneDurations
    }
    try {
      await fs.writeFile(telemetryPath, JSON.stringify(telemetryPayload, null, 2), 'utf-8')
      await fs.writeFile(path.join(epPath, 'audio_telemetry.json'), JSON.stringify(telemetryPayload, null, 2), 'utf-8')
    } catch (e) {}

    this.updateStatus(franchiseId, episodeId, {
      status: 'completed',
      progress: 100,
      message: `Voiceover & subtitles ready! Generated ${results.length} scenes & ${allSubtitleEntries.length} subtitle cues.`,
      log: [...(this.getStatus(franchiseId, episodeId).log || []), `Complete: Master audio and ${allSubtitleEntries.length} subtitle cues ready.`]
    })

    ActivityLogService.success('audio', 'Voiceover & Subtitles Generated', `Synthesized ${results.length} scene audio tracks (${(globalTimeMs / 1000).toFixed(1)}s total) and ${allSubtitleEntries.length} subtitle cues using voice "${voice}".`, { voice, sceneCount: results.length, durationSeconds: (globalTimeMs / 1000).toFixed(1) }, franchiseId, episodeId)

    return {
      success: true,
      voice,
      generatedCount: results.length,
      files: results,
      totalDurationMs: globalTimeMs,
      subtitleCount: allSubtitleEntries.length,
      srtFile: '01_Episode_Subtitles.srt',
      vttFile: '01_Episode_Subtitles.vtt',
      masterAudioFile: '01_Episode_Master.mp3'
    }
  }

  static async createSilenceAudioFile(outputPath, durationMs) {
    const durSec = Math.max(0.05, Number(durationMs) / 1000)
    await new Promise((resolve, reject) => {
      let stderr = ''
      const proc = spawn('ffmpeg', [
        '-y',
        '-f', 'lavfi',
        '-i', 'anullsrc=r=24000:cl=mono',
        '-t', durSec.toFixed(3),
        '-c:a', 'libmp3lame',
        '-b:a', '96k',
        '-ar', '24000',
        '-ac', '1',
        outputPath.replace(/\\/g, '/')
      ])
      proc.stderr.on('data', d => { stderr += d.toString() })
      proc.on('close', (code) => {
        if (code === 0) resolve()
        else reject(new Error(`Silence track generation failed (${code}): ${stderr.slice(-200)}`))
      })
      proc.on('error', reject)
    })
    const measuredSec = await this.getAudioDuration(outputPath)
    return measuredSec > 0 ? Math.round(measuredSec * 1000) : Math.round(durationMs)
  }

  static async concatenateAudioFiles(filePaths, outputPath, pauseFilePath = null) {
    return new Promise(async (resolve, reject) => {
      const concatListPath = path.join(path.dirname(outputPath), 'concat_list.txt')
      const concatEntries = []
      const hasPause = Boolean(pauseFilePath && fsSync.existsSync(pauseFilePath))
      for (let i = 0; i < filePaths.length; i++) {
        concatEntries.push(filePaths[i])
        if (hasPause && i < filePaths.length - 1) {
          concatEntries.push(pauseFilePath)
        }
      }
      const fileListContent = concatEntries.map(f => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n')
      await fs.writeFile(concatListPath, fileListContent, 'utf-8')

      let stderr = ''
      const proc = spawn('ffmpeg', [
        '-y',
        '-f', 'concat',
        '-safe', '0',
        '-i', concatListPath.replace(/\\/g, '/'),
        '-c:a', 'libmp3lame',
        '-b:a', '192k',
        '-ar', '48000',
        '-ac', '2',
        outputPath.replace(/\\/g, '/')
      ])

      proc.stderr.on('data', d => { stderr += d.toString() })

      proc.on('close', async (code) => {
        try { await fs.unlink(concatListPath) } catch (e) {}
        if (code === 0) {
          resolve(outputPath)
        } else {
          console.error('Audio concat failed with stderr:', stderr)
          reject(new Error(`FFmpeg concat exited with code ${code}: ${stderr.slice(-200)}`))
        }
      })
    })
  }

  static async getSubtitles(franchiseId, episodeId) {
    const srtPath = path.join(this.getSubtitlesDir(franchiseId, episodeId), '01_Episode_Subtitles.srt')
    const vttPath = path.join(this.getSubtitlesDir(franchiseId, episodeId), '01_Episode_Subtitles.vtt')
    
    let srt = ''
    let vtt = ''
    try { srt = await fs.readFile(srtPath, 'utf-8') } catch (e) {}
    try { vtt = await fs.readFile(vttPath, 'utf-8') } catch (e) {}

    return { srt, vtt, hasSubtitles: !!srt }
  }

  static getAudioFilePath(franchiseId, episodeId, filename) {
    return path.join(this.getAudioDir(franchiseId, episodeId), filename)
  }

  static getSubtitleFilePath(franchiseId, episodeId, filename) {
    return path.join(this.getSubtitlesDir(franchiseId, episodeId), filename)
  }
}
