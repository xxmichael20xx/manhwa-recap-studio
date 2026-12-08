import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { spawn } from 'child_process'
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'
import sharp from 'sharp'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../../')
const franchisesDir = path.resolve(projectRoot, '01_Franchises')
const defaultBgmPath = path.resolve(projectRoot, 'assets', 'audio', 'bgm', '01_Catacombs_SubBass_Drone.mp3')

const EXPECTED_TAGS = ['SHORT_01', 'SHORT_02', 'SHORT_03', 'SHORT_04', 'SHORT_05', 'SHORT_06']

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B'
  const mb = bytes / (1024 * 1024)
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}

function formatDuration(sec) {
  if (!sec || !Number.isFinite(sec)) return '0:00'
  const mins = Math.floor(sec / 60)
  const rem = Math.round(sec % 60)
  return `${mins}:${String(rem).padStart(2, '0')}`
}

function formatAssTime(ms) {
  const safe = Math.max(0, Math.round(ms))
  const hours = Math.floor(safe / 3600000)
  const mins = Math.floor((safe % 3600000) / 60000)
  const secs = Math.floor((safe % 60000) / 1000)
  const cs = Math.floor((safe % 1000) / 10)
  return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

function escapeAssText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .trim()
}

function runCommand(cmd, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { windowsHide: true })
    let stdout = ''
    let stderr = ''
    proc.stdout.on('data', d => { stdout += d.toString() })
    proc.stderr.on('data', d => { stderr += d.toString() })
    proc.on('error', err => reject(err))
    proc.on('close', code => {
      if (code === 0) resolve({ stdout, stderr })
      else reject(new Error(`${cmd} exited with code ${code}: ${stderr.slice(-700)}`))
    })
  })
}

async function probeDuration(filePath) {
  try {
    const { stdout } = await runCommand('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath
    ])
    const val = parseFloat(stdout.trim())
    return Number.isFinite(val) ? val : 0
  } catch (_) {
    return 0
  }
}

async function synthesizeBeatWithWordTiming(text, voice, outPath) {
  const client = new MsEdgeTTS()
  await client.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, {
    wordBoundaryEnabled: true,
    sentenceBoundaryEnabled: false
  })
  const res = await client.toStream(text)
  const chunks = []
  const words = []

  if (res.metadataStream) {
    res.metadataStream.on('data', d => {
      const str = d.toString()
      const matches = str.match(/\{[\s\S]*?"Metadata"\s*:\s*\[[\s\S]*?\][\s\S]*?\}/g) || [str.trim()]
      for (const block of matches) {
        try {
          const json = JSON.parse(block)
          if (Array.isArray(json.Metadata)) {
            for (const m of json.Metadata) {
              if (m.Type === 'WordBoundary' && m.Data?.text?.Text) {
                words.push({
                  word: m.Data.text.Text,
                  startMs: Math.round(m.Data.Offset / 10000),
                  endMs: Math.round((m.Data.Offset + m.Data.Duration) / 10000)
                })
              }
            }
          }
        } catch (_) {}
      }
    })
  }

  await new Promise((resolve, reject) => {
    res.audioStream.on('data', chunk => chunks.push(chunk))
    res.audioStream.on('end', resolve)
    res.audioStream.on('error', reject)
  })
  try { client.close() } catch (_) {}
  await fs.writeFile(outPath, Buffer.concat(chunks))
  return words
}

function buildBeatAssEvents(words, fallbackText, offsetMs, beatDurMs) {
  const events = []
  if (words && words.length > 0) {
    const CHUNK_SIZE = 4
    for (let i = 0; i < words.length; i += CHUNK_SIZE) {
      const slice = words.slice(i, i + CHUNK_SIZE)
      const start = offsetMs + slice[0].startMs
      const nextWord = words[i + CHUNK_SIZE]
      const end = offsetMs + (nextWord ? Math.min(nextWord.startMs, slice[slice.length - 1].endMs + 180) : Math.min(beatDurMs, slice[slice.length - 1].endMs + 220))
      const lineText = escapeAssText(slice.map(w => w.word).join(' '))
      if (lineText) {
        events.push(`Dialogue: 0,${formatAssTime(start)},${formatAssTime(Math.max(start + 250, end))},ShortSub,,0,0,0,,{\\fscx92\\fscy92\\t(0,90,\\fscx100\\fscy100)}${lineText}`)
      }
    }
    return events
  }

  // Fallback equal-split timing if WordBoundary stream was empty
  const tokens = String(fallbackText || '').trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return events
  const CHUNK_SIZE = 4
  const groups = []
  for (let i = 0; i < tokens.length; i += CHUNK_SIZE) {
    groups.push(tokens.slice(i, i + CHUNK_SIZE).join(' '))
  }
  const slotMs = Math.max(400, Math.floor((beatDurMs - 150) / groups.length))
  groups.forEach((grp, idx) => {
    const start = offsetMs + idx * slotMs
    const end = offsetMs + (idx + 1) * slotMs
    events.push(`Dialogue: 0,${formatAssTime(start)},${formatAssTime(end)},ShortSub,,0,0,0,,{\\fscx92\\fscy92\\t(0,90,\\fscx100\\fscy100)}${escapeAssText(grp)}`)
  })
  return events
}

/**
 * 6 distinct fluid vertical motion presets (1080x1920 @ 30fps) using high-res 2x oversampling
 * so zoompan sub-pixel interpolation is buttery smooth with zero jitter.
 */
function buildFluidMotionFilter(index, frames) {
  const f = Math.max(60, frames)
  const p = `(on/${f})` // normalized progress 0..1
  const smooth = `(0.5-0.5*cos(PI*${p}))` // ease-in-out sine curve
  const baseScale = `scale=2160:3840:force_original_aspect_ratio=increase,crop=2160:3840`

  switch (index % 6) {
    case 0:
      // Dramatic push-in + subtle upward tilt toward sky
      return `${baseScale},zoompan=z='1.02+0.14*${smooth}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*(0.68-0.36*${smooth})':d=${f}:s=1080x1920:fps=30`
    case 1:
      // Reverse dramatic zoom-out reveal + slight downward glide
      return `${baseScale},zoompan=z='1.18-0.15*${smooth}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*(0.32+0.34*${smooth})':d=${f}:s=1080x1920:fps=30`
    case 2:
      // Impact punch-in + kinetic micro-shake during first 18 frames
      return `${baseScale},zoompan=z='1.06+0.14*${smooth}':x='iw/2-(iw/zoom/2)+if(lt(on,18),sin(on*2.8)*22*(1-on/18),0)':y='ih/2-(ih/zoom/2)+if(lt(on,18),cos(on*3.3)*18*(1-on/18),0)':d=${f}:s=1080x1920:fps=30`
    case 3:
      // Diagonal sweep left-to-right + steady push-in
      return `${baseScale},zoompan=z='1.12+0.08*${smooth}':x='(iw-iw/zoom)*(0.18+0.64*${smooth})':y='(ih-ih/zoom)*(0.58-0.24*${smooth})':d=${f}:s=1080x1920:fps=30`
    case 4:
      // Colossal vertical tilt-up reveal (fortress -> emperors in sky)
      return `${baseScale},zoompan=z='1.15-0.06*${smooth}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*(0.88-0.78*${smooth})':d=${f}:s=1080x1920:fps=30`
    default:
      // Climax fast punch-in + micro impact rumble
      return `${baseScale},zoompan=z='1.03+0.16*${smooth}':x='iw/2-(iw/zoom/2)+if(lt(on,22),sin(on*3.1)*24*(1-on/22),0)':y='ih/2-(ih/zoom/2)+if(lt(on,22),cos(on*2.7)*20*(1-on/22),0)':d=${f}:s=1080x1920:fps=30`
  }
}

export class TeaserShortService {
  static getTeaserMarkdownPath(franchiseId) {
    return path.join(franchisesDir, franchiseId, '00_Series_Bible_and_Character_DNA', 'Series_Teaser_Short.md')
  }

  static getTeaserDir(franchiseId) {
    return path.join(franchisesDir, franchiseId, 'omnibus', 'shorts_teaser')
  }

  static async resolveVoiceId(franchiseId, mdContent = '') {
    const mdMatch = mdContent.match(/(en-[A-Z]{2}-[A-Za-z]+Neural)/)
    if (mdMatch) return mdMatch[1]

    const biblePath = path.join(franchisesDir, franchiseId, '00_Series_Bible_and_Character_DNA', 'Series_Bible.md')
    if (fsSync.existsSync(biblePath)) {
      const bible = await fs.readFile(biblePath, 'utf-8')
      const voiceMatch = bible.match(/"voiceId"\s*:\s*"([^"]+)"/)
      if (voiceMatch) return voiceMatch[1]
    }
    return 'en-GB-RyanNeural'
  }

  static parseTeaserMarkdown(content) {
    const titleMatch = content.match(/\*\*Title[^*]*:\*\*\s*`([^`]+)`/i)
    const captionMatch = content.match(/\*\*TikTok\s*\/\s*Shorts Caption:\*\*\s*\r?\n\s*`([^`]+)`/i)
    const pinnedMatch = content.match(/\*\*Pinned Comment:\*\*\s*\r?\n\s*`([^`]+)`/i)
    const refMatch = content.match(/\*\*Reference Plate[^*]*:\*\*\s*`([^`]+)`/i)
    const deckMatch = content.match(/```text\r?\n([\s\S]*?)```/i)

    const beats = []
    const rowRegex = /^\|\s*\*\*`(SHORT_0[1-6])`\*\*\s*\|\s*`([^`]+)`\s*\|\s*\*?"([^"]+)"\*?\s*\|\s*`([^`]+)`\s*\|/gm
    let m
    while ((m = rowRegex.exec(content)) !== null) {
      beats.push({
        tag: m[1].toUpperCase(),
        timeRange: m[2].trim(),
        voiceover: m[3].trim(),
        stamp: m[4].trim()
      })
    }

    return {
      title: titleMatch ? titleMatch[1].trim() : '',
      caption: captionMatch ? captionMatch[1].trim() : '',
      pinnedComment: pinnedMatch ? pinnedMatch[1].trim() : '',
      referencePlate: refMatch ? refMatch[1].trim() : '',
      flowDeck: deckMatch ? deckMatch[1].trim() : '',
      beats
    }
  }

  static async getTeaserData(franchiseId) {
    const mdPath = this.getTeaserMarkdownPath(franchiseId)
    const teaserDir = this.getTeaserDir(franchiseId)
    const exists = fsSync.existsSync(mdPath)

    let parsed = {
      title: '',
      caption: '',
      pinnedComment: '',
      referencePlate: '',
      flowDeck: '',
      beats: []
    }
    let voiceId = 'en-GB-RyanNeural'

    if (exists) {
      const content = await fs.readFile(mdPath, 'utf-8')
      parsed = this.parseTeaserMarkdown(content)
      voiceId = await this.resolveVoiceId(franchiseId, content)
    }

    const plates = EXPECTED_TAGS.map((tag, idx) => {
      const beat = parsed.beats.find(b => b.tag === tag) || parsed.beats[idx] || null
      const filePath = path.join(teaserDir, `${tag}.jpg`)
      const fileExists = fsSync.existsSync(filePath)
      const mtime = fileExists ? Math.floor(fsSync.statSync(filePath).mtimeMs) : 0
      return {
        tag,
        exists: fileExists,
        url: fileExists ? `/api/franchises/${encodeURIComponent(franchiseId)}/teaser-short/assets/${tag}.jpg?t=${mtime}` : null,
        timeRange: beat?.timeRange || '',
        voiceover: beat?.voiceover || '',
        stamp: beat?.stamp || ''
      }
    })

    const videoPath = path.join(teaserDir, 'Series_Teaser_9x16.mp4')
    let video = null
    if (fsSync.existsSync(videoPath)) {
      const stat = fsSync.statSync(videoPath)
      const durationSec = await probeDuration(videoPath)
      video = {
        filename: 'Series_Teaser_9x16.mp4',
        url: `/api/franchises/${encodeURIComponent(franchiseId)}/teaser-short/video?t=${Math.floor(stat.mtimeMs)}`,
        filesizeBytes: stat.size,
        filesizeFormatted: formatBytes(stat.size),
        durationSec,
        formattedDuration: formatDuration(durationSec),
        updatedAt: stat.mtime.toISOString()
      }
    }

    const uploadedCount = plates.filter(p => p.exists).length

    return {
      exists,
      voiceId,
      ...parsed,
      plates,
      uploadedCount,
      readyToCompile: exists && uploadedCount === EXPECTED_TAGS.length && parsed.beats.length > 0,
      video
    }
  }

  static async uploadPlate(franchiseId, tag, base64Data) {
    const cleanTag = String(tag || '').trim().toUpperCase()
    if (!EXPECTED_TAGS.includes(cleanTag)) {
      throw new Error(`Invalid teaser plate tag "${tag}". Expected SHORT_01 through SHORT_06.`)
    }
    if (!base64Data || typeof base64Data !== 'string') {
      throw new Error('Missing base64Data payload')
    }

    const teaserDir = this.getTeaserDir(franchiseId)
    await fs.mkdir(teaserDir, { recursive: true })

    const rawBase64 = base64Data.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
    const buf = Buffer.from(rawBase64, 'base64')
    const destPath = path.join(teaserDir, `${cleanTag}.jpg`)

    try {
      await sharp(buf).jpeg({ quality: 92 }).toFile(destPath)
    } catch (_) {
      await fs.writeFile(destPath, buf)
    }

    return this.getTeaserData(franchiseId)
  }

  static async uploadZip(franchiseId, zipBase64) {
    if (!zipBase64 || typeof zipBase64 !== 'string') {
      throw new Error('Missing zipBase64 payload')
    }

    const cleanBase64 = zipBase64.includes(';base64,')
      ? zipBase64.split(';base64,')[1]
      : zipBase64.replace(/^data:[^;]+;base64,/, '')
    const buffer = Buffer.from(cleanBase64, 'base64')

    const AdmZipModule = await import('adm-zip')
    const AdmZip = AdmZipModule.default || AdmZipModule
    const zip = new AdmZip(buffer)

    const imageEntries = zip
      .getEntries()
      .filter(entry => {
        if (entry.isDirectory) return false
        const base = path.basename(entry.entryName)
        if (entry.entryName.includes('__MACOSX') || base.startsWith('.')) return false
        return /\.(jpe?g|png|webp)$/i.test(base)
      })
      .sort((a, b) => path.basename(a.entryName).localeCompare(path.basename(b.entryName), undefined, { numeric: true, sensitivity: 'base' }))

    if (!imageEntries.length) {
      throw new Error('No valid image files (JPG, PNG, WEBP) found inside ZIP archive.')
    }

    const teaserDir = this.getTeaserDir(franchiseId)
    await fs.mkdir(teaserDir, { recursive: true })

    const usedTags = new Set()
    const assignments = []

    for (const entry of imageEntries) {
      const base = path.basename(entry.entryName)
      const match = base.match(/(?:short[_\-\s]*)?0?([1-6])(?:\D|$)/i)
      if (match) {
        const matchedTag = `SHORT_0${match[1]}`
        if (!usedTags.has(matchedTag)) {
          usedTags.add(matchedTag)
          assignments.push({ tag: matchedTag, entry })
          continue
        }
      }
      assignments.push({ tag: null, entry })
    }

    const remainingTags = EXPECTED_TAGS.filter(t => !usedTags.has(t))
    for (const item of assignments) {
      if (!item.tag && remainingTags.length) {
        item.tag = remainingTags.shift()
      }
    }

    let mappedCount = 0
    for (const item of assignments) {
      if (!item.tag) continue
      const buf = item.entry.getData()
      const destPath = path.join(teaserDir, `${item.tag}.jpg`)
      try {
        await sharp(buf).jpeg({ quality: 92 }).toFile(destPath)
      } catch (_) {
        await fs.writeFile(destPath, buf)
      }
      mappedCount++
    }

    const data = await this.getTeaserData(franchiseId)
    return { mappedCount, ...data }
  }

  static async compileTeaserShort(franchiseId) {
    const data = await this.getTeaserData(franchiseId)
    if (!data.exists || data.beats.length === 0) {
      throw new Error('Series_Teaser_Short.md not found or contains no script beats.')
    }

    const missing = data.plates.filter(p => !p.exists).map(p => p.tag)
    if (missing.length > 0) {
      throw new Error(`Upload all 6 vertical plates before compiling. Missing: ${missing.join(', ')}`)
    }

    const teaserDir = this.getTeaserDir(franchiseId)
    await fs.mkdir(teaserDir, { recursive: true })

    const tempFiles = []
    const clipItems = []
    const assEvents = []
    const XFADE_SEC = 0.30

    try {
      let timelineMs = 0

      // Pass 1: Synthesize Edge-TTS audio + WordBoundary timing + fluid 1080x1920 motion clips (zero top text)
      for (let idx = 0; idx < data.beats.length; idx++) {
        const beat = data.beats[idx]
        const tag = beat.tag
        const imgPath = path.join(teaserDir, `${tag}.jpg`)
        const mp3Path = path.join(teaserDir, `_tmp_${tag}.mp3`)
        const clipPath = path.join(teaserDir, `_tmp_${tag}.mp4`)
        tempFiles.push(mp3Path, clipPath)

        const words = await synthesizeBeatWithWordTiming(beat.voiceover, data.voiceId, mp3Path)
        const audioSec = await probeDuration(mp3Path)
        const padTail = idx < data.beats.length - 1 ? 0.38 : 0.60
        const dur = Math.max(2.6, Number((audioSec + padTail).toFixed(2)))
        const frames = Math.max(78, Math.round(dur * 30))

        // Build word-synced ASS subtitle events aligned to xfade timeline
        const beatEvents = buildBeatAssEvents(words, beat.voiceover, timelineMs, Math.round(dur * 1000))
        assEvents.push(...beatEvents)
        timelineMs += Math.round((dur - (idx < data.beats.length - 1 ? XFADE_SEC : 0)) * 1000)

        const motionVf = buildFluidMotionFilter(idx, frames)

        await runCommand('ffmpeg', [
          '-y',
          '-loop', '1',
          '-i', imgPath,
          '-i', mp3Path,
          '-vf', motionVf,
          '-c:v', 'libx264',
          '-preset', 'fast',
          '-crf', '18',
          '-pix_fmt', 'yuv420p',
          '-r', '30',
          '-c:a', 'aac',
          '-b:a', '192k',
          '-ar', '48000',
          '-ac', '2',
          '-t', String(dur),
          clipPath
        ])

        clipItems.push({ clipPath, dur })
      }

      // Build broadcast-style vertical ASS subtitle script (bottom-third safe zone, crisp bold white + black outline)
      const assPath = path.join(teaserDir, '_tmp_subtitles.ass')
      tempFiles.push(assPath)
      const assContent = [
        '[Script Info]',
        'ScriptType: v4.00+',
        'PlayResX: 1080',
        'PlayResY: 1920',
        'WrapStyle: 0',
        '',
        '[V4+ Styles]',
        'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
        'Style: ShortSub,Arial,74,&H00FFFFFF,&H0000FFFF,&H00000000,&H90000000,-1,0,0,0,100,100,0,0,1,5,3,2,70,70,340,1',
        '',
        '[Events]',
        'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
        ...assEvents
      ].join('\n')
      await fs.writeFile(assPath, assContent, 'utf-8')

      // Pass 2: Chain xfade cinematic transitions + burn WordBoundary ASS subtitles + sidechain-ducked BGM
      const ffmpegInputs = []
      for (const item of clipItems) {
        ffmpegInputs.push('-i', item.clipPath)
      }

      const hasBgm = fsSync.existsSync(defaultBgmPath)
      const bgmInputIdx = clipItems.length
      if (hasBgm) {
        ffmpegInputs.push('-stream_loop', '-1', '-i', defaultBgmPath)
      }

      const filterParts = []
      let currentV = '[0:v]'
      let currentA = '[0:a]'
      let accOffset = clipItems[0].dur - XFADE_SEC

      const transitions = ['fadeblack', 'wipeleft', 'fade', 'zoomin', 'fadeblack']
      for (let i = 1; i < clipItems.length; i++) {
        const nextV = `[v_xf_${i}]`
        const nextA = `[a_xf_${i}]`
        const tr = transitions[(i - 1) % transitions.length]
        filterParts.push(`${currentV}[${i}:v]xfade=transition=${tr}:duration=${XFADE_SEC}:offset=${accOffset.toFixed(3)}${nextV}`)
        filterParts.push(`${currentA}[${i}:a]acrossfade=d=${XFADE_SEC}:c1=tri:c2=tri${nextA}`)
        currentV = nextV
        currentA = nextA
        accOffset += clipItems[i].dur - XFADE_SEC
      }

      // Burn crisp ASS subtitles over the transitioned video stream
      const safeAssPath = assPath.replace(/\\/g, '/').replace(/:/g, '\\:')
      filterParts.push(`${currentV}ass='${safeAssPath}'[vout]`)

      // Mix narration with dynamic sidechain-ducked BGM (matches main Studio videoService.js)
      if (hasBgm) {
        filterParts.push(`${currentA}volume=1.0,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,asplit=2[vo_main][vo_sc]`)
        filterParts.push(`[${bgmInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=+11dB[bgm_base]`)
        filterParts.push(`[bgm_base][vo_sc]sidechaincompress=threshold=0.08:ratio=2.5:attack=15:release=320:link=average[bgm_ducked]`)
        filterParts.push(`[vo_main][bgm_ducked]amix=inputs=2:duration=first:dropout_transition=2:normalize=false,loudnorm=I=-14:TP=-1.5:LRA=7[aout]`)
      } else {
        filterParts.push(`${currentA}aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,loudnorm=I=-14:TP=-1.5:LRA=7[aout]`)
      }

      const finalPath = path.join(teaserDir, 'Series_Teaser_9x16.mp4')
      await runCommand('ffmpeg', [
        '-y',
        ...ffmpegInputs,
        '-filter_complex', filterParts.join(';'),
        '-map', '[vout]',
        '-map', '[aout]',
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '19',
        '-pix_fmt', 'yuv420p',
        '-r', '30',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-ar', '48000',
        '-ac', '2',
        '-movflags', '+faststart',
        finalPath
      ])
    } finally {
      for (const tmp of tempFiles) {
        try {
          if (fsSync.existsSync(tmp)) await fs.unlink(tmp)
        } catch (_) {}
      }
    }

    return this.getTeaserData(franchiseId)
  }
}
