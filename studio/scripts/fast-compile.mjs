/**
 * Headless Multi-Core + GPU Batch Video Compiler (`studio/scripts/fast-compile.mjs`)
 *
 * Upgraded Unified Architecture (Option 1 + Option 2 + Option 4):
 * - Single-Pass Composite Default (`-c:v copy` muxing, zero double-encode loss) with `--libass` 2-pass opt-out.
 * - GPU Shader Ken Burns Renderer (`studio/scripts/gpu-kenburns.py`) for 16:9 landscape scenes with auto Skia fallback.
 * - Single-Pass Episode Audio Mastering (BGM + sidechaincompress + loudnorm run ONCE in parallel with Batch 01).
 * - Pre-baked watermark PNG via `sharp` (zero per-frame scale/colorchannelmixer overhead).
 * - Overlapped Producer-Consumer pipeline (renders Batch N+1 while Batch N muxes).
 * - NVENC concurrency semaphore (`--nvenc-sessions`, default 3) preventing consumer GPU session-cap CPU fallbacks.
 */

import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import os from 'os'
import crypto from 'crypto'
import { fileURLToPath } from 'url'
import { spawn } from 'child_process'
import readline from 'node:readline'
import { stdin as input, stdout as output } from 'node:process'
import { Worker, isMainThread, parentPort } from 'worker_threads'
import sharp from 'sharp'
import { VideoService } from '../server/services/videoService.js'
import { ImageService } from '../server/services/imageService.js'
import { TtsService } from '../server/services/ttsService.js'
import { ReleaseLogService } from '../server/services/releaseLogService.js'
import { MotionEngine } from '../server/services/motionEngine.js'
import { ActivityLogService } from '../server/services/activityLogService.js'
import { PackagingService } from '../server/services/packagingService.js'
import { SfxDirector } from '../server/services/sfxDirector.js'
import { MotionDirector } from '../server/services/motionDirector.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../')
const franchisesDir = path.resolve(projectRoot, '01_Franchises')

// ============================================================================
// WORKER THREAD ENTRYPOINT: Parallel GPU Shader / Skia + NVENC Clip Renderer
// ============================================================================
if (!isMainThread) {
  const renderTask = async (task) => {
    const {
      imagePath,
      isActionVideo = false,
      frames,
      motionIndex,
      clipPath,
      cachedClipPath,
      fresh,
      tag,
      encoder,
      engine,
      singlePass,
      watermarkPath,
      watermarkPos,
      subtitleCues,
      effectType = 'none',
      flashColor = 'white',
      panelScroll = false
    } = task

    const fps = 24
    const durationSec = Math.max(1.0, frames / 30)

    let isCachedValid = false
    if (!fresh && cachedClipPath && fsSync.existsSync(cachedClipPath)) {
      try {
        const imgStat = await fs.stat(imagePath)
        const cacheStat = await fs.stat(cachedClipPath)
        if (cacheStat.size > 5000 && cacheStat.mtimeMs >= imgStat.mtimeMs) {
          isCachedValid = true
        }
      } catch (_) {}
    }

    if (isCachedValid) {
      try {
        await fs.copyFile(cachedClipPath, clipPath)
        return { tag, frames, elapsedSec: 0.01, isCached: true, isActionVideo }
      } catch (_) {
        isCachedValid = false
      }
    }

    const start = Date.now()
    const targetEncoder = encoder || 'new_gpu'
    if (isActionVideo) {
      // Native action video clip: ZERO Ken Burns / shake animation; preserve watermark & synced subtitles in single-pass!
      const srcDur = await VideoService.probeMediaDurationSec(imagePath)
      const shouldLoop = srcDur > 0 && srcDur < durationSec * 0.6
      const shouldTempoFit = !shouldLoop && srcDur > 0 && srcDur < durationSec * 1.25
      const ptsFactor = shouldTempoFit ? (durationSec / srcDur) : 1.0

      const baseFilters = [
        'scale=1920:1080:force_original_aspect_ratio=increase',
        'crop=1920:1080',
        'setsar=1'
      ]
      if (shouldTempoFit && Math.abs(ptsFactor - 1.0) > 0.01) {
        baseFilters.push(`setpts=${ptsFactor.toFixed(5)}*PTS`)
      }
      baseFilters.push(`fps=${fps}`)

      const hasWm = Boolean(singlePass && watermarkPath && fsSync.existsSync(watermarkPath))
      const hasSubs = Boolean(singlePass && Array.isArray(subtitleCues) && subtitleCues.length > 0)
      const sceneSrtPath = hasSubs ? `${clipPath}.scene.srt` : null

      if (hasSubs) {
        const fmt = (sec) => {
          const s = Math.max(0, Number(sec) || 0)
          const h = String(Math.floor(s / 3600)).padStart(2, '0')
          const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
          const ss = String(Math.floor(s % 60)).padStart(2, '0')
          const ms = String(Math.floor((s % 1) * 1000)).padStart(3, '0')
          return `${h}:${m}:${ss},${ms}`
        }
        const srtBody = subtitleCues.map((c, idx) => `${idx + 1}\n${fmt(c.startSec)} --> ${fmt(c.endSec)}\n${c.text}`).join('\n\n')
        await fs.writeFile(sceneSrtPath, srtBody, 'utf-8')
      }

      try {
        const ffArgs = ['-y']
        if (shouldLoop) ffArgs.push('-stream_loop', '-1')
        ffArgs.push('-i', imagePath)
        if (hasWm) ffArgs.push('-i', watermarkPath)

        const subFilter = hasSubs
          ? `subtitles='${sceneSrtPath.replace(/\\/g, '/').replace(/:/g, '\\:')}':force_style='FontName=Arial,FontSize=20,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BackColour=&H64000000,BorderStyle=1,Outline=2.5,Shadow=1.5,Alignment=2,MarginV=42'`
          : null

        if (hasWm) {
          const wmX = Math.round(watermarkPos?.x ?? 1644)
          const wmY = Math.round(watermarkPos?.y ?? 36)
          const fc = `[0:v]${baseFilters.join(',')}[v0];[v0][1:v]overlay=${wmX}:${wmY}${subFilter ? `,${subFilter}` : ''},format=yuv420p[vout]`
          ffArgs.push('-filter_complex', fc, '-map', '[vout]')
        } else {
          if (subFilter) baseFilters.push(subFilter)
          baseFilters.push('format=yuv420p')
          ffArgs.push('-vf', baseFilters.join(','))
        }

        ffArgs.push(
          '-an',
          '-t', durationSec.toFixed(3),
          '-c:v', 'libx264',
          '-profile:v', 'high',
          '-level', '4.1',
          '-preset', 'veryfast',
          '-crf', '19',
          '-r', String(fps),
          '-fps_mode', 'cfr',
          '-video_track_timescale', '12288',
          '-pix_fmt', 'yuv420p',
          '-movflags', '+faststart',
          clipPath
        )

        await new Promise((resolve, reject) => {
          const proc = spawn('ffmpeg', ffArgs)
          let stderr = ''
          proc.stderr.on('data', d => { stderr += d.toString() })
          proc.on('close', code => code === 0 ? resolve() : reject(new Error(`Action video render failed (${code}): ${stderr.slice(-300)}`)))
          proc.on('error', reject)
        })
      } finally {
        if (sceneSrtPath) await fs.unlink(sceneSrtPath).catch(() => {})
      }

      if (cachedClipPath) {
        await fs.copyFile(clipPath, cachedClipPath).catch(() => {})
      }
      const elapsedSec = Number(((Date.now() - start) / 1000).toFixed(2))
      return { tag, frames, elapsedSec, isCached: false, isActionVideo: true }
    }

    try {
      await MotionEngine.renderSceneClip({
        imagePath,
        durationSec,
        fps,
        motionIndex,
        outputPath: clipPath,
        encoder: targetEncoder,
        engine: engine || 'auto',
        singlePass: Boolean(singlePass),
        watermarkPath: watermarkPath || null,
        watermarkPos: watermarkPos || null,
        subtitleCues: subtitleCues || null,
        effectType: effectType || 'none',
        flashColor: flashColor || 'white',
        panelScroll: Boolean(panelScroll)
      })
    } catch (err) {
      const fallbackEncoder = /nvenc|session|memory|resource/i.test(err.message) ? 'old_cpu' : targetEncoder
      await MotionEngine.renderSceneClip({
        imagePath,
        durationSec,
        fps,
        motionIndex: fallbackEncoder === 'new_gpu' ? 0 : motionIndex,
        outputPath: clipPath,
        encoder: fallbackEncoder,
        engine: 'skia',
        singlePass: Boolean(singlePass),
        watermarkPath: watermarkPath || null,
        watermarkPos: watermarkPos || null,
        subtitleCues: subtitleCues || null,
        effectType: effectType || 'none',
        flashColor: flashColor || 'white',
        panelScroll: Boolean(panelScroll)
      })
    }

    if (cachedClipPath) {
      await fs.copyFile(clipPath, cachedClipPath).catch(() => {})
    }

    const elapsedSec = Number(((Date.now() - start) / 1000).toFixed(2))
    return { tag, frames, elapsedSec, isCached: false }
  }

  parentPort.on('message', async (msg) => {
    if (msg?.type === 'shutdown') {
      process.exit(0)
    }
    try {
      const result = await renderTask(msg.task)
      parentPort.postMessage({ id: msg.id, ok: true, result })
    } catch (err) {
      parentPort.postMessage({ id: msg.id, ok: false, error: err?.message || String(err) })
    }
  })
}

// ============================================================================
// MAIN THREAD HELPERS
// ============================================================================
class AsyncSemaphore {
  constructor(max) {
    this.max = Math.max(1, max)
    this.active = 0
    this.waiters = []
  }

  async run(fn) {
    if (this.active >= this.max) {
      await new Promise(resolve => this.waiters.push(resolve))
    }
    this.active++
    try {
      return await fn()
    } finally {
      this.active--
      const next = this.waiters.shift()
      if (next) next()
    }
  }
}

const parseCliArgs = (argv) => {
  const args = argv.slice(2)
  const positional = []
  const opts = {
    workers: Math.min(6, Math.max(2, os.cpus().length - 2)),
    nvencSessions: 3,
    engine: 'auto', // 'auto' | 'gpu' | 'skia'
    singlePass: true,
    batches: null,
    actNumber: null,
    skipExisting: false,
    fresh: false,
    showAll: false,
    withAudio: false,
    cpuMux: false,
    stitch: true,
    dryRun: false,
    kenBurns: true,
    burnSubtitles: true,
    bgmTrack: '01_Catacombs_SubBass_Drone.mp3',
    bgmVolume: -22,
    enableSfx: true,
    sfxVolume: -3,
    sfxCooldownSec: 20,
    explicitSfxCooldown: false,
    enableImpactMotion: true,
    motionCooldownSec: 15,
    explicitMotionCooldown: false,
    scenePauseMs: undefined,
    explicitScenePause: false,
    watermark: true,
    watermarkOpacity: 0.20,
    watermarkPosition: 'top_right'
  }

  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (a === '--workers' && args[i + 1]) {
      opts.workers = Math.max(1, Math.min(10, parseInt(args[++i], 10) || 4))
    } else if (a === '--nvenc-sessions' && args[i + 1]) {
      opts.nvencSessions = Math.max(1, Math.min(8, parseInt(args[++i], 10) || 3))
    } else if (a === '--engine' && args[i + 1]) {
      const val = String(args[++i]).toLowerCase()
      if (['auto', 'gpu', 'skia'].includes(val)) opts.engine = val
    } else if (a === '--libass' || a === '--two-pass') {
      opts.singlePass = false
    } else if (a === '--single-pass') {
      opts.singlePass = true
    } else if ((a === '--batch' || a === '--batches') && args[i + 1]) {
      opts.batches = parseBatchSpec(args[++i])
    } else if (a === '--act' && args[i + 1]) {
      opts.actNumber = parseInt(args[++i], 10) || null
    } else if (a === '--skip-existing') {
      opts.skipExisting = true
    } else if (a === '--fresh') {
      opts.fresh = true
    } else if (a === '--all') {
      opts.showAll = true
    } else if (a === '--with-audio' || a === '--sync-audio') {
      opts.withAudio = true
    } else if (a === '--cpu-mux') {
      opts.cpuMux = true
    } else if (a === '--no-stitch') {
      opts.stitch = false
    } else if (a === '--no-subtitles') {
      opts.burnSubtitles = false
    } else if (a === '--no-watermark') {
      opts.watermark = false
    } else if (a === '--no-kenburns') {
      opts.kenBurns = false
    } else if (a === '--bgm' && args[i + 1]) {
      opts.bgmTrack = args[++i]
    } else if (a === '--bgm-vol' && args[i + 1]) {
      opts.bgmVolume = Number(args[++i])
    } else if (a === '--sfx') {
      opts.enableSfx = true
    } else if (a === '--no-sfx') {
      opts.enableSfx = false
    } else if (a === '--sfx-vol' && args[i + 1]) {
      opts.sfxVolume = Number(args[++i])
    } else if (a === '--sfx-cooldown' && args[i + 1]) {
      opts.sfxCooldownSec = Number(args[++i])
      opts.explicitSfxCooldown = true
    } else if (a === '--impact-motion') {
      opts.enableImpactMotion = true
    } else if (a === '--no-impact-motion') {
      opts.enableImpactMotion = false
    } else if (a === '--motion-cooldown' && args[i + 1]) {
      opts.motionCooldownSec = Number(args[++i])
      opts.explicitMotionCooldown = true
    } else if (a === '--scene-pause' && args[i + 1]) {
      opts.scenePauseMs = Math.max(0, Math.min(2000, parseInt(args[++i], 10) || 0))
      opts.explicitScenePause = true
    } else if (a.startsWith('--scene-pause=')) {
      opts.scenePauseMs = Math.max(0, Math.min(2000, parseInt(a.split('=')[1], 10) || 0))
      opts.explicitScenePause = true
    } else if (a === '--dry-run') {
      opts.dryRun = true
    } else if (a === '--help' || a === '-h') {
      opts.help = true
    } else if (!a.startsWith('-')) {
      positional.push(a)
    }
  }

  return { positional, opts }
}

const parseBatchSpec = (spec) => {
  const indices = new Set()
  for (const part of String(spec).split(',')) {
    const trimmed = part.trim()
    const rangeMatch = trimmed.match(/^(\d+)-(\d+)$/)
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10)
      const end = parseInt(rangeMatch[2], 10)
      for (let n = Math.min(start, end); n <= Math.max(start, end); n++) {
        if (n >= 1) indices.add(n - 1)
      }
    } else if (/^\d+$/.test(trimmed)) {
      const n = parseInt(trimmed, 10)
      if (n >= 1) indices.add(n - 1)
    }
  }
  return Array.from(indices).sort((a, b) => a - b)
}

const resolveFolder = async (parentDir, query, label) => {
  const entries = await fs.readdir(parentDir, { withFileTypes: true })
  const dirs = entries.filter(e => e.isDirectory()).map(e => e.name)
  const exact = dirs.find(d => d === query)
  if (exact) return exact

  const lower = query.toLowerCase()
  const prefixMatches = dirs.filter(d => d.toLowerCase().startsWith(lower))
  if (prefixMatches.length === 1) return prefixMatches[0]

  const subMatches = dirs.filter(d => d.toLowerCase().includes(lower))
  if (subMatches.length === 1) return subMatches[0]

  const candidates = prefixMatches.length > 0 ? prefixMatches : subMatches
  if (candidates.length > 1) {
    throw new Error(`Ambiguous ${label} "${query}". Matches:\n  - ${candidates.join('\n  - ')}`)
  }
  throw new Error(`${label} "${query}" not found in ${parentDir}`)
}

class ClipWorkerPool {
  constructor(size) {
    this.size = size
    this.workers = []
    this.idle = []
    this.queue = []
    this.pending = new Map()
    this.nextId = 1

    for (let i = 0; i < size; i++) {
      const w = new Worker(__filename, { workerData: { workerIdx: i } })
      w.on('message', (msg) => this.#onMessage(w, msg))
      w.on('error', (err) => console.error(`[Worker ${i}] error:`, err))
      this.workers.push(w)
      this.idle.push(w)
    }
  }

  run(task) {
    return new Promise((resolve, reject) => {
      this.queue.push({ task, resolve, reject })
      this.#dispatch()
    })
  }

  #dispatch() {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const w = this.idle.shift()
      const job = this.queue.shift()
      const id = this.nextId++
      this.pending.set(id, { ...job, worker: w })
      w.postMessage({ id, task: job.task })
    }
  }

  #onMessage(w, msg) {
    const entry = this.pending.get(msg.id)
    if (!entry) return
    this.pending.delete(msg.id)
    this.idle.push(w)
    if (msg.ok) entry.resolve(msg.result)
    else entry.reject(new Error(msg.error))
    this.#dispatch()
  }

  async close() {
    await Promise.all(this.workers.map(w => w.terminate()))
  }
}

const CPU_MUX_ENCODER = {
  name: 'libx264',
  label: 'CPU libx264 (veryfast stillimage CRF 22)',
  args: ['-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '22', '-pix_fmt', 'yuv420p']
}

const detectMuxEncoder = async (cpuOnly = false) => {
  if (cpuOnly) return CPU_MUX_ENCODER
  const candidates = [
    {
      name: 'h264_nvenc',
      label: 'GPU h264_nvenc (p2 VBR CQ 22)',
      args: ['-c:v', 'h264_nvenc', '-preset', 'p2', '-rc', 'vbr', '-cq', '22', '-b:v', '0', '-pix_fmt', 'yuv420p']
    }
  ]

  for (const cand of candidates) {
    const ok = await new Promise((resolve) => {
      const p = spawn('ffmpeg', [
        '-y', '-f', 'lavfi', '-i', 'color=c=black:s=256x256:d=0.04',
        ...cand.args,
        '-f', 'null', '-'
      ])
      p.on('close', code => resolve(code === 0))
      p.on('error', () => resolve(false))
    })
    if (ok) return cand
  }
  return CPU_MUX_ENCODER
}

const resolveBeatImagePath = (tag, globalBeatIdx, existingFiles, imagesDir) => {
  const imageOnly = existingFiles.filter(f => /\.(jpe?g|png|webp)$/i.test(f))
  const variants = [
    `${tag}.jpg`,
    `${tag}.png`,
    `${tag}.jpeg`,
    `${tag}.webp`,
    `${tag.replace('_', '')}.jpg`,
    `${tag.replace('_', '')}.png`
  ]
  let filename = variants.find(v => imageOnly.includes(v))
  if (!filename && imageOnly.length > 0) {
    filename = imageOnly[globalBeatIdx % imageOnly.length]
  }
  if (!filename) filename = `${tag}.jpg`
  return path.join(imagesDir, filename)
}

/**
 * Dynamically read series lifecycle status from `studio/scripts/tracker.js` (`SERIES_META`)
 * and optional per-series `franchise.json` (`status`) so Fast Compile shows ONLY active series by default.
 */
const loadSeriesLifecycleStatuses = async () => {
  const statusMap = new Map()
  const trackerPath = path.join(__dirname, 'tracker.js')
  if (fsSync.existsSync(trackerPath)) {
    try {
      const src = await fs.readFile(trackerPath, 'utf-8')
      const blockMatch = src.match(/const\s+SERIES_META\s*=\s*\{([\s\S]*?)\n\}/)
      if (blockMatch) {
        const entryRegex = /['"](Series_\d+[^'"]+)['"]\s*:\s*\{[\s\S]*?status\s*:\s*['"]([A-Z_]+)['"]/g
        let m
        while ((m = entryRegex.exec(blockMatch[1])) !== null) {
          statusMap.set(m[1], m[2].toUpperCase())
        }
      }
    } catch (_) {}
  }
  return statusMap
}

const isFranchiseActive = async (franchiseId, trackerStatuses) => {
  const inactiveStates = new Set(['DROPPED', 'COMPLETED', 'PAUSED', 'PLANNING', 'ARCHIVED'])
  const trackerStatus = trackerStatuses.get(franchiseId)
  if (trackerStatus) {
    return trackerStatus === 'ACTIVE'
  }
  const fJsonPath = path.join(franchisesDir, franchiseId, 'franchise.json')
  if (fsSync.existsSync(fJsonPath)) {
    try {
      const fj = JSON.parse(await fs.readFile(fJsonPath, 'utf-8'))
      const s = String(fj.status || fj.lifecycle || '').toUpperCase()
      if (s && inactiveStates.has(s)) return false
    } catch (_) {}
  }
  // New series not yet listed in tracker.js are active if they have at least one EP* folder on disk
  try {
    const entries = await fs.readdir(path.join(franchisesDir, franchiseId), { withFileTypes: true })
    return entries.some(e => e.isDirectory() && /^EP\d+/i.test(e.name))
  } catch (_) {
    return false
  }
}

const buildBatchSrt = async (rawCues, batchStartTime, batchDuration, outSrtPath) => {
  const formatTm = (sec) => {
    const h = String(Math.floor(sec / 3600)).padStart(2, '0')
    const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0')
    const s = String(Math.floor(sec % 60)).padStart(2, '0')
    const ms = String(Math.floor((sec % 1) * 1000)).padStart(3, '0')
    return `${h}:${m}:${s},${ms}`
  }

  const batchCues = rawCues
    .filter(c => c.endSec > batchStartTime && c.startSec < (batchStartTime + batchDuration))
    .map((c, idx) => {
      const newStart = Math.max(0, c.startSec - batchStartTime)
      const newEnd = Math.max(newStart + 0.1, c.endSec - batchStartTime)
      return `${idx + 1}\n${formatTm(newStart)} --> ${formatTm(newEnd)}\n${c.text}`
    })

  await fs.writeFile(outSrtPath, batchCues.join('\n\n'), 'utf-8')
}

const sliceSceneSubtitles = (rawCues, startTime, endTime) => {
  if (!Array.isArray(rawCues) || rawCues.length === 0) return []
  const dur = Math.max(0.1, endTime - startTime)
  return rawCues
    .filter(c => c.endSec > startTime && c.startSec < endTime)
    .map(c => ({
      startSec: Number(Math.max(0, c.startSec - startTime).toFixed(3)),
      endSec: Number(Math.min(dur, Math.max(0.05, c.endSec - startTime)).toFixed(3)),
      text: c.text
    }))
}

/**
 * Pre-bake watermark ONCE per episode with sharp (scaled + opacity baked into alpha).
 * Returns { bakedPath, pos: { x, y }, overlayExpr, signature }.
 */
const prepareBakedWatermark = async ({ targetBeats, existingFiles, imagesDir, opts, tmpDir }) => {
  if (!opts.watermark) return null

  const brandDir = path.resolve(projectRoot, 'assets/brand')
  let sourcePath = null
  const t = path.join(brandDir, 'recap_runic_logo_transparent.png')
  const d = path.join(brandDir, 'recap_runic_logo.jpg')
  if (fsSync.existsSync(t)) sourcePath = t
  else if (fsSync.existsSync(d)) sourcePath = d
  if (!sourcePath) return null

  let isVerticalDeck = false
  if (targetBeats.length > 0 && existingFiles.length > 0) {
    const samplePath = resolveBeatImagePath(targetBeats[0].tag, 0, existingFiles, imagesDir)
    if (fsSync.existsSync(samplePath)) {
      try {
        const meta = await sharp(samplePath).metadata()
        isVerticalDeck = (meta.width / meta.height) < 0.95
      } catch (_) {}
    }
  }

  const watermarkScale = isVerticalDeck ? 200 : 240
  const safeOpacity = Math.max(0.05, Math.min(1.0, Number(opts.watermarkOpacity) || 0.20))

  // Pre-scale & bake opacity into RGBA alpha channel ONCE
  const { data, info } = await sharp(sourcePath)
    .resize({ width: watermarkScale })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  for (let i = 3; i < data.length; i += 4) {
    data[i] = Math.round(data[i] * safeOpacity)
  }

  const bakedPath = path.join(tmpDir, `wm_baked_${watermarkScale}_${Math.round(safeOpacity * 100)}.png`)
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toFile(bakedPath)

  const w = info.width
  const h = info.height
  const W = 1920
  const H = 1080
  let x = W - w - 36
  let y = 36

  if (isVerticalDeck) {
    const stripW = 680
    const stripLeft = (W - stripW) / 2
    const stripRight = (W + stripW) / 2
    if (opts.watermarkPosition === 'top_left') { x = stripLeft + 20; y = 36 }
    else if (opts.watermarkPosition === 'bottom_right') { x = stripRight - w - 20; y = H - h - 36 }
    else if (opts.watermarkPosition === 'bottom_left') { x = stripLeft + 20; y = H - h - 36 }
    else if (opts.watermarkPosition === 'custom_user') { x = stripLeft + stripW * 0.65 - w / 2; y = H * 0.75 - h / 2 }
    else if (opts.watermarkPosition === 'center') { x = (W - w) / 2; y = (H - h) / 2 }
    else { x = stripRight - w - 20; y = 36 }
  } else {
    if (opts.watermarkPosition === 'top_left') { x = 36; y = 36 }
    else if (opts.watermarkPosition === 'bottom_right') { x = W - w - 36; y = H - h - 36 }
    else if (opts.watermarkPosition === 'bottom_left') { x = 36; y = H - h - 36 }
    else if (opts.watermarkPosition === 'custom_user') { x = W * 0.65 - w / 2; y = H * 0.75 - h / 2 }
    else if (opts.watermarkPosition === 'center') { x = (W - w) / 2; y = (H - h) / 2 }
  }

  const pos = { x: Math.round(x), y: Math.round(y) }
  const signature = `wm_${watermarkScale}_${Math.round(safeOpacity * 100)}_${opts.watermarkPosition}`
  return { bakedPath, pos, overlayExpr: `${pos.x}:${pos.y}`, signature }
}

/**
 * Option 1: Master full-episode audio (BGM + sidechaincompress + loudnorm) ONCE in parallel
 * with Batch 01 rendering, eliminating per-batch 192kHz loudnorm CPU stalls and loudness seams.
 */
const prepareEpisodeAudio = async ({ masterAudioPath, opts, outAudioPath, sfxEvents = [], tmpDir = null }) => {
  const bgmDir = path.resolve(projectRoot, 'assets/audio/bgm')
  let bgmPath = null
  if (opts.bgmTrack && opts.bgmTrack !== 'none') {
    const candidate = path.join(bgmDir, opts.bgmTrack)
    if (fsSync.existsSync(candidate)) bgmPath = candidate
  }

  const audioPlan = SfxDirector.buildAudioMixPlan({
    voInputIdx: 0,
    bgmInputIdx: bgmPath ? 1 : null,
    bgmPath,
    bgmVolume: opts.bgmVolume,
    sfxEvents: opts.enableSfx ? sfxEvents : [],
    startInputIdx: bgmPath ? 2 : 1
  })

  const args = ['-y', '-i', masterAudioPath.replace(/\\/g, '/')]
  if (bgmPath) args.push('-stream_loop', '-1', '-i', bgmPath.replace(/\\/g, '/'))
  if (audioPlan.sfxInputArgs.length > 0) args.push(...audioPlan.sfxInputArgs)

  let filterScriptPath = null
  if (audioPlan.activeSfxCount > 0) {
    const scriptDir = tmpDir || path.dirname(outAudioPath)
    filterScriptPath = path.join(scriptDir, `audio_filter_${Date.now()}.txt`)
    await fs.writeFile(filterScriptPath, audioPlan.filterParts.join(';\n'), 'utf-8')
    args.push('-/filter_complex', filterScriptPath.replace(/\\/g, '/'))
  } else {
    args.push('-filter_complex', audioPlan.filterParts.join(';'))
  }

  args.push(
    '-map', '[aout]',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '48000',
    '-ac', '2',
    '-shortest',
    outAudioPath.replace(/\\/g, '/')
  )

  return new Promise((resolve, reject) => {
    let stderr = ''
    const proc = spawn('ffmpeg', args, { cwd: projectRoot })
    proc.stderr.on('data', d => { stderr += d.toString() })
    proc.on('close', async (code) => {
      if (filterScriptPath) await fs.unlink(filterScriptPath).catch(() => {})
      if (code === 0) resolve(outAudioPath)
      else reject(new Error(`Episode audio pre-mix failed (${code}): ${stderr.slice(-600)}`))
    })
    proc.on('error', async (err) => {
      if (filterScriptPath) await fs.unlink(filterScriptPath).catch(() => {})
      reject(err)
    })
  })
}

/**
 * Option 2 Fast Mux: Zero video re-encoding (`-c:v copy`) + pre-mastered audio slice (`-c:a copy`).
 */
const muxBatchSinglePass = async ({
  concatListPath,
  masteredAudioPath,
  batchStartTime,
  batchDuration,
  targetVideoPath
}) => {
  const args = [
    '-y',
    '-f', 'concat',
    '-safe', '0',
    '-i', concatListPath.replace(/\\/g, '/'),
    '-ss', String(batchStartTime),
    '-t', String(batchDuration),
    '-i', masteredAudioPath.replace(/\\/g, '/'),
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-c:v', 'copy',
    '-c:a', 'copy',
    '-movflags', '+faststart',
    '-shortest',
    targetVideoPath.replace(/\\/g, '/')
  ]

  return new Promise((resolve, reject) => {
    let stderr = ''
    const proc = spawn('ffmpeg', args, { cwd: projectRoot })
    proc.stderr.on('data', d => { stderr += d.toString() })
    proc.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`Single-pass stream-copy mux failed (${code}): ${stderr.slice(-600)}`))
    })
    proc.on('error', reject)
  })
}

/**
 * Option 1 Two-Pass Mux (used when `--libass` is passed):
 * Uses pre-baked watermark PNG (no -loop 1 per-frame scale/fade) and pre-mastered episode audio (`-c:a copy`).
 */
const muxBatchTwoPass = async ({
  franchiseId,
  episodeId,
  batchCode,
  concatListPath,
  masteredAudioPath,
  batchStartTime,
  batchDuration,
  effectiveSrtPath,
  bakedWatermark,
  targetVideoPath,
  opts,
  muxEncoder
}) => {
  const cleanTempSrt = path.join(os.tmpdir(), `sub_${franchiseId}_${episodeId}_${batchCode}_${Date.now()}.srt`)
  if (opts.burnSubtitles && effectiveSrtPath) {
    await fs.copyFile(effectiveSrtPath, cleanTempSrt).catch(() => {})
  }
  const safeSrtPath = cleanTempSrt.replace(/\\/g, '/').replace(/:/g, '\\:')
  const subStyle = "force_style='FontSize=20,FontName=Arial,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2.5,Shadow=1.5,Alignment=2,MarginV=42'"

  const filterParts = []
  if (opts.burnSubtitles) {
    if (bakedWatermark) {
      filterParts.push(`[0:v]subtitles='${safeSrtPath}':${subStyle}[v_sub]`)
      filterParts.push(`[v_sub][2:v]overlay=${bakedWatermark.overlayExpr}:format=auto:eof_action=repeat[v]`)
    } else {
      filterParts.push(`[0:v]subtitles='${safeSrtPath}':${subStyle}[v]`)
    }
  } else if (bakedWatermark) {
    filterParts.push(`[0:v][2:v]overlay=${bakedWatermark.overlayExpr}:format=auto:eof_action=repeat[v]`)
  } else {
    filterParts.push(`[0:v]null[v]`)
  }

  const ffmpegArgs = [
    '-y',
    '-f', 'concat',
    '-safe', '0',
    '-i', concatListPath.replace(/\\/g, '/'),
    '-ss', String(batchStartTime),
    '-t', String(batchDuration),
    '-i', masteredAudioPath.replace(/\\/g, '/')
  ]
  if (bakedWatermark) ffmpegArgs.push('-i', bakedWatermark.bakedPath.replace(/\\/g, '/'))

  const videoEncoderArgs = (muxEncoder && Array.isArray(muxEncoder.args))
    ? muxEncoder.args
    : CPU_MUX_ENCODER.args

  ffmpegArgs.push(
    '-filter_complex', filterParts.join(';'),
    '-map', '[v]',
    '-map', '1:a:0',
    ...videoEncoderArgs,
    '-movflags', '+faststart',
    '-r', '24',
    '-c:a', 'copy',
    '-shortest',
    targetVideoPath.replace(/\\/g, '/')
  )

  return new Promise((resolve, reject) => {
    let stderr = ''
    const proc = spawn('ffmpeg', ffmpegArgs, { cwd: projectRoot })
    proc.stderr.on('data', d => { stderr += d.toString() })
    proc.on('close', async (code) => {
      await fs.unlink(cleanTempSrt).catch(() => {})
      if (code === 0) resolve()
      else reject(new Error(`FFmpeg mux failed (${code}): ${stderr.slice(-800)}`))
    })
    proc.on('error', reject)
  })
}

const isBatchUpToDate = async (videoDir, batchCode, batchIdxNum, totalScenes, imagesDir, audioPath = null, srtPath = null, settingsSig = null) => {
  const candidate = path.join(videoDir, `01_Episode_Batch_${batchCode}_Preview.mp4`)
  if (!fsSync.existsSync(candidate)) return false
  try {
    const stat = await fs.stat(candidate)
    if (stat.size < 100000) return false
    const dur = await VideoService.getVideoDuration(candidate)
    if (!dur) return false

    if (audioPath && fsSync.existsSync(audioPath)) {
      const aStat = await fs.stat(audioPath)
      if (aStat.mtimeMs > stat.mtimeMs) return false
    }
    if (srtPath && fsSync.existsSync(srtPath)) {
      const sStat = await fs.stat(srtPath)
      if (sStat.mtimeMs > stat.mtimeMs) return false
    }
    if (settingsSig) {
      const metaPath = path.join(videoDir, `.batch_${batchCode}_meta.json`)
      if (!fsSync.existsSync(metaPath)) return false
      try {
        const meta = JSON.parse(await fs.readFile(metaPath, 'utf-8'))
        if (meta.settingsSig !== settingsSig) return false
      } catch (_) {
        return false
      }
    }

    const startScene = batchIdxNum * 24 + 1
    const endScene = Math.min((batchIdxNum + 1) * 24, totalScenes)
    const clipsDir = path.resolve(imagesDir, '..', 'clips')
    const hasClipsDir = fsSync.existsSync(clipsDir)
    for (let s = startScene; s <= endScene; s++) {
      const imgNum = String(s).padStart(3, '0')
      for (const ext of ['.jpg', '.jpeg', '.png', '.webp', '.mp4', '.webm', '.mov']) {
        const imgPath = path.join(imagesDir, `IMG_${imgNum}${ext}`)
        if (fsSync.existsSync(imgPath)) {
          const imgStat = await fs.stat(imgPath)
          if (imgStat.mtimeMs > stat.mtimeMs) return false
        }
      }
      if (hasClipsDir) {
        for (const ext of ['.mp4', '.webm', '.mov']) {
          const clipPath = path.join(clipsDir, `IMG_${imgNum}${ext}`)
          if (fsSync.existsSync(clipPath)) {
            const clipStat = await fs.stat(clipPath)
            if (clipStat.mtimeMs > stat.mtimeMs) return false
          }
        }
      }
    }
    return true
  } catch (_) {
    return false
  }
}

const resolveBibleVoice = async (franchiseId) => {
  let voice = 'en-GB-RyanNeural'
  try {
    const fJsonPath = path.join(franchisesDir, franchiseId, 'franchise.json')
    if (fsSync.existsSync(fJsonPath)) {
      const fj = JSON.parse(await fs.readFile(fJsonPath, 'utf-8'))
      if (fj.voice?.id) voice = fj.voice.id
    }
    const biblePath = path.join(franchisesDir, franchiseId, '00_Series_Bible_and_Character_DNA', 'Series_Bible.md')
    if (fsSync.existsSync(biblePath)) {
      const bText = await fs.readFile(biblePath, 'utf-8')
      const m = bText.match(/<!--\s*STUDIO_BIBLE_DIRECTIVES_START\s*([\s\S]*?)\s*STUDIO_BIBLE_DIRECTIVES_END\s*-->/)
      if (m?.[1]) {
        const parsed = JSON.parse(m[1].trim())
        if (parsed.voiceId) voice = parsed.voiceId
      }
    }
  } catch (_) {}
  return voice
}

const getEpisodeReadiness = async (franchiseId, episodeId) => {
  const epDir = path.join(franchisesDir, franchiseId, episodeId)
  const imagesDir = ImageService.getImagesDir(franchiseId, episodeId)
  const audioPath = path.join(TtsService.getAudioDir(franchiseId, episodeId), '01_Episode_Master.mp3')
  const srtPath = path.join(TtsService.getSubtitlesDir(franchiseId, episodeId), '01_Episode_Subtitles.srt')
  const masterPath = VideoService.getMasterVideoPath(franchiseId, episodeId)

  const matrixScenes = await ImageService.getPromptMatrixScenes(franchiseId, episodeId).catch(() => [])
  const expectedCount = matrixScenes.length
  const clipsDir = path.join(epDir, 'clips')
  const imgEntries = fsSync.existsSync(imagesDir) ? await fs.readdir(imagesDir) : []
  const clipEntries = fsSync.existsSync(clipsDir)
    ? (await fs.readdir(clipsDir)).filter(f => /\.(mp4|webm|mov)$/i.test(f))
    : []
  const existingFiles = [...new Set([...clipEntries, ...imgEntries])]
  const seenMediaTags = new Set()
  let videoCount = 0
  for (const f of existingFiles) {
    const m = f.match(/^(IMG_?\d+)\.(jpe?g|png|webp|mp4|webm|mov)$/i)
    if (!m) continue
    const num = m[1].replace(/[^0-9]/g, '').padStart(3, '0')
    seenMediaTags.add(`IMG_${num}`)
    if (/\.(mp4|webm|mov)$/i.test(f)) videoCount++
  }

  const missingTags = []
  for (const s of matrixScenes) {
    const found = ImageService.resolveImageFilename(s.tag, existingFiles)
    if (!found) {
      missingTags.push(s.tag)
    }
  }

  const scriptPath = path.join(epDir, '01_Episode_Script.md')
  const hasScript = fsSync.existsSync(scriptPath)
  const hasAudioFile = fsSync.existsSync(audioPath)
  const hasSrtFile = fsSync.existsSync(srtPath)
  let audioStale = false
  if (hasScript && (hasAudioFile || hasSrtFile)) {
    const telemetryPath = path.join(epDir, 'audio_telemetry.json')
    let checkedByHash = false
    if (fsSync.existsSync(telemetryPath)) {
      try {
        const telemetry = JSON.parse(fsSync.readFileSync(telemetryPath, 'utf-8'))
        if (telemetry?.narrativeHash) {
          const currentHash = await TtsService.computeNarrativeHash(franchiseId, episodeId)
          audioStale = telemetry.narrativeHash !== currentHash
          checkedByHash = true
        }
      } catch (_) {}
    }
    if (!checkedByHash) {
      const scriptMtime = fsSync.statSync(scriptPath).mtimeMs
      if (hasAudioFile && fsSync.statSync(audioPath).mtimeMs < scriptMtime) audioStale = true
      if (hasSrtFile && fsSync.statSync(srtPath).mtimeMs < scriptMtime) audioStale = true
    }
  }

  return {
    hasScript,
    hasMatrix: fsSync.existsSync(path.join(epDir, '02_Prompt_Matrix.md')),
    expectedCount,
    imageCount: seenMediaTags.size,
    videoCount,
    missingTags,
    hasAudio: hasAudioFile && !audioStale,
    hasSrt: hasSrtFile && !audioStale,
    audioStale,
    hasMaster: fsSync.existsSync(masterPath)
  }
}

const generateAudioAndTelemetry = async (franchiseId, episodeId, voice, force = false, scenePauseMs = 0) => {
  console.log(`\n▶ Synthesizing EdgeTTS audio + SRT for ${franchiseId}/${episodeId} (voice: ${voice}${scenePauseMs > 0 ? `, pause: ${scenePauseMs}ms` : ''})...`)
  const result = await TtsService.generateEpisodeAudio(franchiseId, episodeId, voice, { force, scenePauseMs })
  const epDir = path.join(franchisesDir, franchiseId, episodeId)
  const sceneDurations = {}
  for (const f of result.files || []) {
    const sKey = `IMG_${String(f.scene).padStart(3, '0')}`
    const durMs = f.effectiveDurationMs || f.durationMs || 0
    sceneDurations[sKey] = Number((durMs / 1000).toFixed(3))
  }
  const telemetryPath = path.join(epDir, 'audio_telemetry.json')
  const narrativeHash = await TtsService.computeNarrativeHash(franchiseId, episodeId)
  await fs.writeFile(telemetryPath, JSON.stringify({
    franchiseId,
    episodeId,
    voiceId: result.voice || voice,
    totalDurationSeconds: Number(((result.totalDurationMs || 0) / 1000).toFixed(3)),
    generatedCount: result.generatedCount,
    narrativeHash,
    measuredAt: new Date().toISOString(),
    sceneDurations
  }, null, 2), 'utf-8')
  console.log(`✓ Audio ready: ${(result.totalDurationMs / 1000).toFixed(1)}s, ${result.subtitleCount} SRT cues.`)
}

const createPromptHelper = () => {
  const rl = readline.createInterface({ input, output })
  const lineQueue = []
  const waiters = []
  let closed = false

  rl.on('line', (line) => {
    if (waiters.length > 0) {
      const resolve = waiters.shift()
      resolve(line)
    } else {
      lineQueue.push(line)
    }
  })

  rl.on('close', () => {
    closed = true
    while (waiters.length > 0) {
      const resolve = waiters.shift()
      resolve('')
    }
  })

  const ask = (promptText) => {
    output.write(promptText)
    if (lineQueue.length > 0) {
      const next = lineQueue.shift()
      if (!input.isTTY) output.write(`${next}\n`)
      return Promise.resolve(next)
    }
    if (closed) return Promise.resolve('')
    return new Promise((resolve) => waiters.push(resolve))
  }

  return { ask, close: () => rl.close() }
}

const runInteractiveWizard = async (opts) => {
  const prompt = createPromptHelper()
  try {
    console.log('════════════════════════════════════════════════════════════════')
    console.log('⚡ MANHWA FAST-COMPILE WIZARD (Headless Worker Threads)')
    console.log('════════════════════════════════════════════════════════════════')

    const allFranchiseDirs = (await fs.readdir(franchisesDir, { withFileTypes: true }))
      .filter(d => d.isDirectory() && d.name.startsWith('Series_'))
      .map(d => d.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

    if (allFranchiseDirs.length === 0) throw new Error(`No Series_* folders found in ${franchisesDir}`)

    const trackerStatuses = await loadSeriesLifecycleStatuses()
    let franchiseDirs = []
    if (opts.showAll) {
      franchiseDirs = allFranchiseDirs
    } else {
      for (const fId of allFranchiseDirs) {
        if (await isFranchiseActive(fId, trackerStatuses)) {
          franchiseDirs.push(fId)
        }
      }
      if (franchiseDirs.length === 0) franchiseDirs = allFranchiseDirs
    }
    const hiddenSeriesCount = allFranchiseDirs.length - franchiseDirs.length
    const releaseLog = await ReleaseLogService.loadLog()

    console.log(opts.showAll ? '\nSelect Series (All):' : '\nSelect Active Series:')
    if (hiddenSeriesCount > 0) {
      console.log(`  (${hiddenSeriesCount} archived/dropped/planning series hidden; run with --all to show all)`)
    }
    let defaultSeriesIdx = 0
    let foundPendingSeries = false
    for (let i = 0; i < franchiseDirs.length; i++) {
      const fId = franchiseDirs[i]
      let pendingCount = 0
      const epEntries = (await fs.readdir(path.join(franchisesDir, fId), { withFileTypes: true }))
        .filter(e => e.isDirectory() && /^EP\d+/i.test(e.name))
      for (const ep of epEntries) {
        const imgDir = path.join(franchisesDir, fId, ep.name, 'images')
        const clipsDir = path.join(franchisesDir, fId, ep.name, 'clips')
        const mediaCount =
          (fsSync.existsSync(imgDir) ? (await fs.readdir(imgDir)).filter(f => /\.(jpe?g|png|webp|mp4|webm|mov)$/i.test(f)).length : 0) +
          (fsSync.existsSync(clipsDir) ? (await fs.readdir(clipsDir)).filter(f => /\.(mp4|webm|mov)$/i.test(f)).length : 0)
        const hasMaster = fsSync.existsSync(VideoService.getMasterVideoPath(fId, ep.name))
        const epLog = ReleaseLogService.getEpisodeEntry(releaseLog, fId, ep.name)
        if (mediaCount > 0 && !hasMaster && !epLog?.isLoggedCompiled) pendingCount++
      }
      if (pendingCount > 0 && !foundPendingSeries) {
        defaultSeriesIdx = i
        foundPendingSeries = true
      }
      const stTag = opts.showAll ? ` (${trackerStatuses.get(fId) || 'ACTIVE'})` : ''
      const badge = pendingCount > 0 ? ` [⏳ ${pendingCount} pending]` : ''
      console.log(`  [${i + 1}] ${fId}${stTag}${badge}`)
    }

    const sAns = (await prompt.ask(`\nEnter Series # [default ${defaultSeriesIdx + 1}]: `)).trim()
    const sIdx = sAns === '' ? defaultSeriesIdx : (parseInt(sAns, 10) - 1)
    if (isNaN(sIdx) || sIdx < 0 || sIdx >= franchiseDirs.length) {
      throw new Error(`Invalid series selection: "${sAns}"`)
    }
    const franchiseId = franchiseDirs[sIdx]

    const allEpDirs = (await fs.readdir(path.join(franchisesDir, franchiseId), { withFileTypes: true }))
      .filter(d => d.isDirectory() && /^EP\d+/i.test(d.name))
      .map(d => d.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

    if (allEpDirs.length === 0) throw new Error(`No EP* folders found in ${franchiseId}`)

    const allStatuses = []
    for (const epId of allEpDirs) {
      const st = await getEpisodeReadiness(franchiseId, epId)
      const epLog = ReleaseLogService.getEpisodeEntry(releaseLog, franchiseId, epId)
      allStatuses.push({ epId, st, epLog })
    }

    let visibleEntries = (!opts.showAll && !opts.fresh)
      ? allStatuses.filter(item => item.st.hasMaster || !item.epLog?.isLoggedCompiled)
      : allStatuses
    const hiddenLoggedCount = allStatuses.length - visibleEntries.length
    if (visibleEntries.length === 0) visibleEntries = allStatuses

    const epDirs = visibleEntries.map(item => item.epId)
    const epStatuses = visibleEntries.map(item => item.st)

    console.log(`\nEpisodes in ${franchiseId}:`)
    if (hiddenLoggedCount > 0 && visibleEntries !== allStatuses) {
      console.log(`  (${hiddenLoggedCount} compiled & pruned episode(s) hidden via RELEASE_LOG.md; pass --all to view)`)
    }
    let defaultEpIdx = epDirs.length - 1
    for (let i = 0; i < visibleEntries.length; i++) {
      const { epId, st, epLog } = visibleEntries[i]
      const imgBase = st.expectedCount > 0 ? `${st.imageCount}/${st.expectedCount}` : `${st.imageCount}`
      const imgLabel = st.videoCount > 0 ? `${imgBase} (${st.videoCount} vid)` : imgBase
      const audLabel = st.hasAudio && st.hasSrt ? 'audio=OK' : 'audio=MISSING'
      const masterLabel = st.hasMaster
        ? 'master=OK'
        : epLog?.isLoggedCompiled
          ? `✓ LOGGED (${epLog.compiledAt || 'compiled'}, pruned)`
          : (st.imageCount > 0 ? '⏳ PENDING' : 'empty')
      if (st.imageCount > 0 && !st.hasMaster && !epLog?.isLoggedCompiled) defaultEpIdx = i
      console.log(`  [${i + 1}] ${epId}  (imgs=${imgLabel}, ${audLabel}, ${masterLabel})`)
    }

    const eAns = (await prompt.ask(`\nEnter Episode # [default ${defaultEpIdx + 1}]: `)).trim()
    const eIdx = eAns === '' ? defaultEpIdx : (parseInt(eAns, 10) - 1)
    if (isNaN(eIdx) || eIdx < 0 || eIdx >= epDirs.length) {
      throw new Error(`Invalid episode selection: "${eAns}"`)
    }
    const episodeId = epDirs[eIdx]
    const status = epStatuses[eIdx]

    console.log('\n── Pre-Flight Validation ───────────────────────────────────────')
    console.log(`Script : ${status.hasScript ? 'OK' : 'MISSING'} | Matrix: ${status.hasMatrix ? 'OK' : 'MISSING'}`)
    console.log(`Images : ${status.imageCount}/${status.expectedCount || '?'} scenes${status.videoCount > 0 ? ` (${status.videoCount} action video)` : ''}`)
    console.log(`Audio  : ${status.hasAudio ? 'OK' : 'MISSING'} | SRT: ${status.hasSrt ? 'OK' : 'MISSING'}`)

    if (!status.hasScript || !status.hasMatrix) {
      throw new Error('Missing 01_Episode_Script.md or 02_Prompt_Matrix.md.')
    }
    if (status.imageCount === 0) {
      throw new Error(`No images found in ${episodeId}/images/. Assign images in the Studio UI first.`)
    }
    if (status.missingTags.length > 0) {
      const preview = status.missingTags.slice(0, 12).join(', ')
      const extra = status.missingTags.length > 12 ? ` (+${status.missingTags.length - 12} more)` : ''
      console.warn(`⚠ Missing ${status.missingTags.length} scene image(s): ${preview}${extra}`)
      const cont = (await prompt.ask('Continue anyway with fallback matching? [y/N]: ')).trim().toLowerCase()
      if (cont !== 'y' && cont !== 'yes') {
        throw new Error('Halted: finish assigning missing images in the Studio UI first.')
      }
    }

    let pendingAudioVoice = null
    if (!status.hasAudio || !status.hasSrt) {
      const voice = await resolveBibleVoice(franchiseId)
      const genAns = (await prompt.ask(`\nAudio/SRT missing. Generate EdgeTTS audio + SRT now and auto-compile video after (voice: ${voice})? [Y/n]: `)).trim().toLowerCase()
      if (genAns === '' || genAns === 'y' || genAns === 'yes') {
        pendingAudioVoice = voice
      } else {
        throw new Error('Halted: cannot compile video without 01_Episode_Master.mp3 and SRT.')
      }
    }

    console.log('\nCompile Mode:')
    console.log('  [1] Full Compile Episode (smart-skip up-to-date batches + stitch Episode Master)')
    console.log('  [2] Pure Fresh All (purge clip_cache + re-render all batches + stitch)')
    console.log('  [3] Specific Batches only (e.g. 1-4 or 3)')
    console.log('  [4] Dry-run check only (no video written)')
    console.log('  [5] Compile & Stitch Full Act (syncs YouTube_ActN_Launch_Package.md + thumbnail)')
    const modeAns = (await prompt.ask('Select mode [1]: ')).trim() || '1'

    if (modeAns === '1') {
      opts.skipExisting = true
    } else if (modeAns === '2') {
      opts.fresh = true
    } else if (modeAns === '3') {
      const spec = (await prompt.ask('Enter batch range/list (e.g. 1-4 or 2,5): ')).trim()
      opts.batches = parseBatchSpec(spec)
    } else if (modeAns === '4') {
      opts.dryRun = true
    } else if (modeAns === '5') {
      const acts = await PackagingService.parseSeriesActs(franchiseId)
      if (acts.length === 0) throw new Error(`No Acts parsed for ${franchiseId}`)
      console.log('\nAvailable Acts:')
      for (const a of acts) {
        console.log(`  [${a.actNumber}] Act ${a.actNumber}: ${a.title} (${a.rangeLabel}) ${a.hasCompiledAct ? '✓ compiled' : '⏳ pending'}`)
      }
      const detected = await PackagingService.detectActForEpisodes(franchiseId, [episodeId])
      const aAns = (await prompt.ask(`Enter Act # [default ${detected.actNumber}]: `)).trim()
      opts.actNumber = aAns ? parseInt(aAns, 10) : detected.actNumber
      opts.skipExisting = true
    } else {
      throw new Error(`Invalid compile mode selection: "${modeAns}"`)
    }

    if (pendingAudioVoice) {
      console.log('\n▶ All prompts complete — running Edge-TTS audio + auto-compiling video unattended...')
      await generateAudioAndTelemetry(franchiseId, episodeId, pendingAudioVoice, Boolean(status.audioStale), opts.scenePauseMs)
    }

    return { franchiseId, episodeId }
  } finally {
    prompt.close()
  }
}


const printUsage = () => {
  console.log(`
Usage:
  node studio/scripts/fast-compile.mjs                  (Interactive Wizard Mode)
  node studio/scripts/fast-compile.mjs <franchiseId> <episodeId> [options]
  node studio/scripts/fast-compile.mjs <franchiseId> --act <N> [options]

Examples:
  node studio/scripts/fast-compile.mjs
  node studio/scripts/fast-compile.mjs Series_07 EP07
  node studio/scripts/fast-compile.mjs Series_07 EP07 --nvenc-sessions 5 --workers 6
  node studio/scripts/fast-compile.mjs Series_07 EP07 --libass
  node studio/scripts/fast-compile.mjs Series_07 EP07 --engine skia

Options:
  --all                Show all series & archived episodes in the interactive wizard (default: ACTIVE only)
  --act N              Compile & stitch all episodes in Act N + auto-update launch package
  --workers N          Parallel worker threads (default: min(6, cpus-2), max: 10)
  --nvenc-sessions N   Max concurrent NVENC encodes (default: 3, max: 8)
  --engine MODE        Renderer engine: auto | gpu | skia (default: auto)
  --libass / --two-pass Use 2-pass FFmpeg libass subtitle burn instead of single-pass -c:v copy
  --batch SPEC         1-based batch index/range/list (e.g. 1, 1-4, 2,5,8)
  --skip-existing      Skip batches whose Preview MP4 is newer than all source images
  --fresh              Purge clip_cache and existing Batch Preview MP4s before compiling
  --with-audio         Auto-generate Edge-TTS audio & SRT if missing (or stale), then compile
  --cpu-mux            Use CPU libx264 instead of GPU h264_nvenc
  --no-stitch          Compile batch previews only; skip lossless Master stitch
  --no-subtitles       Skip burning SRT subtitles
  --no-watermark       Skip brand watermark overlay
  --no-kenburns        Disable motion index cycling (motionIndex=0)
  --bgm FILE           BGM filename in assets/audio/bgm/ or "none"
  --bgm-vol DB         BGM volume offset in dB (default: -22)
  --sfx / --no-sfx     Automated foley & SFX bus in assets/audio/sfx/ (default: ON)
  --sfx-vol DB         SFX gain offset in dB relative to normalised assets (default: -3, range -24 to +6)
  --sfx-cooldown SEC   Minimum seconds between automatic SFX cues (default: 20; 30 for storyteller_velocity)
  --impact-motion / --no-impact-motion
                       Procedural camera accents: shake/flash/zoom/breath (default: ON)
  --motion-cooldown S  Minimum seconds between kinetic impact motion cues (default: 15; 25 for storyteller_velocity)
  --scene-pause MS     Inter-scene breath pause in ms when using --with-audio (default: 0; e.g. 350)
  --dry-run            Validate audio, timeline, images, and cache hits without rendering
`.trim())
}

// ============================================================================
// MAIN ORCHESTRATOR
// ============================================================================
if (isMainThread) {
  const { positional, opts } = parseCliArgs(process.argv)

  if (opts.help) {
    printUsage()
    process.exit(0)
  }

  const compileEpisode = async (franchiseId, episodeId) => {
    const imagesDir = ImageService.getImagesDir(franchiseId, episodeId)
    const audioDir = TtsService.getAudioDir(franchiseId, episodeId)
    const subtitlesDir = TtsService.getSubtitlesDir(franchiseId, episodeId)
    const videoDir = VideoService.getVideoDir(franchiseId, episodeId)
    const clipCacheDir = path.resolve(projectRoot, '.tmp', 'clip_cache', franchiseId, episodeId)
    const epTmpDir = path.resolve(projectRoot, '.tmp', `ep_build_${franchiseId}_${episodeId}_${Date.now()}`)

    const masterAudioPath = path.join(audioDir, '01_Episode_Master.mp3')
    const srtPath = path.join(subtitlesDir, '01_Episode_Subtitles.srt')

    const effectivePauseMs = opts.explicitScenePause
      ? (opts.scenePauseMs || 0)
      : await TtsService.getCanonicalScenePauseMs(franchiseId)

    if (opts.withAudio) {
      const st = await getEpisodeReadiness(franchiseId, episodeId)
      if (!st.hasAudio || !st.hasSrt || st.audioStale) {
        const voice = await resolveBibleVoice(franchiseId)
        console.log(`\n🎙️ [--with-audio] Generating Edge-TTS audio + SRT (voice: ${voice}${effectivePauseMs > 0 ? `, pause: ${effectivePauseMs}ms` : ''})...`)
        await generateAudioAndTelemetry(franchiseId, episodeId, voice, Boolean(st.audioStale), effectivePauseMs)
      } else {
        console.log('\n🎙️ [--with-audio] Master audio & SRT already up to date -> proceeding to compilation.')
      }
    }

    if (!fsSync.existsSync(masterAudioPath)) {
      throw new Error(`Missing master audio: ${masterAudioPath}. Generate Stage 2 Voiceover first (or pass --with-audio).`)
    }

    const existingImages = fsSync.existsSync(imagesDir) ? await fs.readdir(imagesDir) : []
    const imgFilesOnly = existingImages.filter(f => /\.(jpe?g|png|webp)$/i.test(f))
    const imagesVideoFiles = existingImages.filter(f => /\.(mp4|webm|mov)$/i.test(f))
    const clipsDir = path.join(franchisesDir, franchiseId, episodeId, 'clips')
    const clipVideoFiles = fsSync.existsSync(clipsDir)
      ? (await fs.readdir(clipsDir)).filter(f => /\.(mp4|webm|mov)$/i.test(f))
      : []
    const totalActionVideos = new Set([...imagesVideoFiles, ...clipVideoFiles]).size
    if (imgFilesOnly.length === 0 && totalActionVideos === 0) {
      throw new Error(`No scene images or action videos found in ${imagesDir}. Assign scene media first.`)
    }

    const totalDuration = await VideoService.getAudioDuration(masterAudioPath)
    const fullBeats = await VideoService.parseDynamicTimeline(franchiseId, episodeId, totalDuration)
    const batchSize = 24
    const totalBatches = Math.ceil(fullBeats.length / batchSize)
    const targetBatchIndices = opts.batches
      ? opts.batches.filter(b => b >= 0 && b < totalBatches)
      : Array.from({ length: totalBatches }, (_, i) => i)

    if (targetBatchIndices.length === 0) {
      throw new Error(`No valid batches matched. Episode has ${totalBatches} batches (${fullBeats.length} cuts).`)
    }

    const hasSrt = fsSync.existsSync(srtPath)
    const rawSrtCues = (opts.burnSubtitles && hasSrt)
      ? await VideoService.parseSrtCues(srtPath).catch(() => [])
      : []

    const [muxEncoder, gpuProbe] = await Promise.all([
      detectMuxEncoder(opts.cpuMux),
      opts.engine === 'skia' ? Promise.resolve({ available: false }) : MotionEngine.probeGpuShaderEngine()
    ])
    const resolvedEngineLabel = opts.engine === 'skia'
      ? 'Skia CPU (forced)'
      : (gpuProbe.available ? 'GPU Shader (moderngl) + Skia fallback' : 'Optimized Skia (install moderngl for GPU shader)')

    let isStorytellerVelocity = false
    try {
      const fJsonPath = path.join(franchisesDir, franchiseId, 'franchise.json')
      if (fsSync.existsSync(fJsonPath)) {
        const fj = JSON.parse(await fs.readFile(fJsonPath, 'utf-8'))
        isStorytellerVelocity = fj.pacing_profile === 'storyteller_velocity'
      }
    } catch (_) {}
    const effectiveSfxCooldown = opts.explicitSfxCooldown ? opts.sfxCooldownSec : (isStorytellerVelocity ? 30 : opts.sfxCooldownSec)
    const effectiveMotionCooldown = opts.explicitMotionCooldown ? opts.motionCooldownSec : (isStorytellerVelocity ? 25 : opts.motionCooldownSec)

    const sfxPlan = opts.enableSfx
      ? await SfxDirector.planEpisodeSfx(franchiseId, episodeId, {
          timelineBeats: fullBeats,
          cooldownSec: effectiveSfxCooldown,
          sfxVolume: opts.sfxVolume
        })
      : null

    const motionPlan = opts.enableImpactMotion
      ? await MotionDirector.planEpisodeMotion(franchiseId, episodeId, {
          timelineBeats: fullBeats,
          cooldownSec: effectiveMotionCooldown
        })
      : null

    console.log('════════════════════════════════════════════════════════════════')
    console.log('⚡ MANHWA FAST-COMPILE V2 (Single-Pass + GPU Shader + Pipelined)')
    console.log('════════════════════════════════════════════════════════════════')
    console.log(`Franchise : ${franchiseId}`)
    console.log(`Episode   : ${episodeId}`)
    console.log(`Images    : ${imgFilesOnly.length} stills${totalActionVideos > 0 ? ` + ${totalActionVideos} action video(s)` : ''} | Timeline Cuts: ${fullBeats.length} (${totalBatches} batches)`)
    console.log(`Audio     : ${totalDuration.toFixed(1)}s | SRT: ${hasSrt ? `${rawSrtCues.length} cues` : 'MISSING'}`)
    console.log(`SFX Layer : ${opts.enableSfx ? `ON (${sfxPlan.activeEvents.length} ready / ${sfxPlan.plannedEvents.length} matched, cooldown ${sfxPlan.cooldownSec}s, ${sfxPlan.sfxVolume}dB)` : 'OFF (disabled via --no-sfx)'}`)
    console.log(`Motion FX : ${opts.enableImpactMotion ? `ON (${motionPlan.events.length} accented scenes, cooldown ${motionPlan.cooldownSec}s)` : 'OFF (disabled via --no-impact-motion)'}`)
    console.log(`Engine    : ${resolvedEngineLabel}`)
    console.log(`Mode      : ${opts.singlePass ? 'Single-Pass Composite (-c:v copy mux)' : `Two-Pass libass (${muxEncoder.label})`}`)
    console.log(`Workers   : ${opts.workers} threads | NVENC Cap: ${opts.nvencSessions} concurrent sessions`)
    console.log(`Batches   : ${targetBatchIndices.map(b => String(b + 1).padStart(2, '0')).join(', ')}`)
    console.log('════════════════════════════════════════════════════════════════')

    let isVerticalDeck = false
    if (fullBeats.length > 0 && imgFilesOnly.length > 0) {
      const sampleImgPath = resolveBeatImagePath(fullBeats[0].tag, 0, existingImages, imagesDir)
      if (fsSync.existsSync(sampleImgPath)) {
        try {
          const meta = await sharp(sampleImgPath).metadata()
          isVerticalDeck = (meta.width / meta.height) < 0.95
        } catch (_) {}
      }
    }
    const usePanelScroll = Boolean(opts.enableImpactMotion && isVerticalDeck)

    const batchSettingsSig = crypto.createHash('sha1').update(JSON.stringify({
      sfx: opts.enableSfx,
      sfxVol: opts.sfxVolume,
      sfxCd: opts.sfxCooldownSec,
      fx: opts.enableImpactMotion,
      fxCd: opts.motionCooldownSec,
      bgm: opts.bgmTrack,
      bgmVol: opts.bgmVolume,
      wm: opts.watermark,
      sp: opts.singlePass,
      enc: muxEncoder.name,
      eng: opts.engine === 'skia' ? 'skia' : (gpuProbe.available ? 'gpu' : 'skia')
    })).digest('hex').slice(0, 10)

    const makeCacheKey = (beat, globalIdx, sceneCues, wmSig, fxEntry = null, isActionVideo = false) => {
      if (isActionVideo) {
        const cueHash = opts.singlePass
          ? crypto.createHash('sha1').update(JSON.stringify({ sceneCues, wmSig: wmSig || 'none' })).digest('hex').slice(0, 8)
          : '2p'
        return `${beat.tag}_f${beat.frames}_actionvid_${cueHash}.mp4`
      }
      const fxSuffix = (fxEntry && fxEntry.effectType && fxEntry.effectType !== 'none')
        ? `_fx_${fxEntry.effectType}${fxEntry.effectType === 'impact_flash' ? `_${fxEntry.flashColor || 'white'}` : ''}`
        : ''
      const psSuffix = usePanelScroll ? '_ps' : ''
      const encTag = `${opts.engine === 'skia' ? 'sk' : (gpuProbe.available ? 'gl' : 'sk')}_${muxEncoder.name}`
      const base = `${beat.tag}_f${beat.frames}_m${opts.kenBurns ? globalIdx : 0}_${encTag}${fxSuffix}${psSuffix}`
      if (!opts.singlePass) return `${base}_2p.mp4`
      const cueHash = crypto
        .createHash('sha1')
        .update(JSON.stringify({ sceneCues, wmSig: wmSig || 'none' }))
        .digest('hex')
        .slice(0, 8)
      return `${base}_1p2_${cueHash}.mp4`
    }

    await fs.mkdir(videoDir, { recursive: true })
    await fs.mkdir(clipCacheDir, { recursive: true })
    await fs.mkdir(epTmpDir, { recursive: true })

    try {
      const bakedWatermark = await prepareBakedWatermark({
        targetBeats: fullBeats,
        existingFiles: existingImages,
        imagesDir,
        opts,
        tmpDir: epTmpDir
      })

      if (opts.dryRun) {
        let cacheHits = 0
        for (const bIdx of targetBatchIndices) {
          const start = bIdx * batchSize
          const slice = fullBeats.slice(start, start + batchSize)
          for (let i = 0; i < slice.length; i++) {
            const beat = slice[i]
            const globalIdx = start + i
            const sceneCues = opts.singlePass ? sliceSceneSubtitles(rawSrtCues, beat.startTime, beat.endTime) : []
            const media = VideoService.findSceneMedia(
              beat.tag,
              globalIdx,
              imagesDir,
              imgFilesOnly,
              clipsDir,
              clipVideoFiles,
              imagesVideoFiles
            )
            const fxEntry = motionPlan?.byTag?.get(beat.tag) || null
            const cacheKey = makeCacheKey(beat, globalIdx, sceneCues, bakedWatermark?.signature, fxEntry, media.mediaType === 'video')
            if (fsSync.existsSync(path.join(clipCacheDir, cacheKey))) cacheHits++
          }
        }
        console.log(`Dry-run complete: ${cacheHits} cached clips available. Ready to compile.`)
        if (opts.enableSfx && sfxPlan) {
          console.log(`\n── SFX Cue Sheet Preview (${sfxPlan.plannedEvents.length} matched, ${sfxPlan.activeEvents.length} file(s) ready, cooldown=${sfxPlan.cooldownSec}s) ──`)
          for (const ev of sfxPlan.plannedEvents) {
            const ts = VideoService.formatTimestamp(ev.triggerSec)
            const state = ev.exists ? 'READY  ' : 'MISSING'
            console.log(`  [${ts}] ${ev.tag} -> ${ev.cueId.padEnd(16)} [${state}] (${ev.gainDb}dB | ${ev.source}: "${ev.matchedKeyword}")`)
          }
        }
        if (opts.enableImpactMotion && motionPlan) {
          console.log(`\n── Motion FX Cue Sheet Preview (${motionPlan.events.length} accented scenes, cooldown=${motionPlan.cooldownSec}s) ──`)
          for (const ev of motionPlan.events) {
            const ts = VideoService.formatTimestamp(ev.startSec)
            const fxLabel = ev.effectType === 'impact_flash' ? `${ev.effectType}:${ev.flashColor}` : ev.effectType
            console.log(`  [${ts}] ${ev.tag} -> ${fxLabel.padEnd(20)} (${ev.source}: "${ev.matchedKeyword}")`)
          }
        }
        return
      }

      if (opts.fresh) {
        console.log('Purging clip_cache and existing Batch Preview MP4s (--fresh)...')
        await fs.rm(clipCacheDir, { recursive: true, force: true })
        await fs.mkdir(clipCacheDir, { recursive: true })
        const vFiles = await fs.readdir(videoDir)
        for (const vf of vFiles) {
          if (vf.startsWith('01_Episode_Batch_') && vf.endsWith('.mp4')) {
            await fs.unlink(path.join(videoDir, vf)).catch(() => {})
          }
        }
      }

      // Option 1: Kick off single-pass full-episode audio mastering in parallel with Batch 01 rendering!
      const masteredAudioPath = path.join(epTmpDir, 'episode_mastered_audio.m4a')
      const activeSfxEvents = opts.enableSfx && sfxPlan ? sfxPlan.activeEvents : []
      console.log(`▶ Mastering full-episode audio (BGM ducking${activeSfxEvents.length > 0 ? ` + ${activeSfxEvents.length} SFX cue(s)` : ''} + loudnorm) once in background...`)
      const audioReadyPromise = prepareEpisodeAudio({
        masterAudioPath,
        opts,
        outAudioPath: masteredAudioPath,
        sfxEvents: activeSfxEvents,
        tmpDir: epTmpDir
      }).then((p) => {
        console.log('✓ Full-episode audio mastered (ready for zero-reencode batch slicing).')
        return p
      })

      const pool = new ClipWorkerPool(opts.workers)
      const nvencSem = new AsyncSemaphore(opts.cpuMux ? opts.workers : opts.nvencSessions)
      const muxSem = new AsyncSemaphore(2)
      const activeMuxPromises = []

      try {
        for (const bIdx of targetBatchIndices) {
          const batchCode = String(bIdx + 1).padStart(2, '0')
          const batchStartWall = Date.now()
          const outputFilename = `01_Episode_Batch_${batchCode}_Preview.mp4`
          const targetVideoPath = path.join(videoDir, outputFilename)

          if (opts.skipExisting && await isBatchUpToDate(videoDir, batchCode, bIdx, fullBeats.length, imagesDir, masterAudioPath, hasSrt ? srtPath : null, batchSettingsSig)) {
            console.log(`⏩ [Batch ${batchCode}] Up to date on disk — skipping.`)
            continue
          }

          const startIdx = bIdx * batchSize
          const endIdx = Math.min(startIdx + batchSize, fullBeats.length)
          const targetBeats = fullBeats.slice(startIdx, endIdx)
          const batchStartTime = targetBeats[0].startTime
          const batchEndTime = targetBeats[targetBeats.length - 1].endTime
          const batchDuration = Math.max(0.1, batchEndTime - batchStartTime)

          const sessionNonce = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
          const tempClipsDir = path.join(epTmpDir, `b${batchCode}_${sessionNonce}`)
          await fs.mkdir(tempClipsDir, { recursive: true })

          console.log(`\n▶ [Batch ${batchCode}] Rendering ${targetBeats.length} cuts (${batchDuration.toFixed(1)}s)...`)

          let doneCount = 0
          const clipPaths = new Array(targetBeats.length)

          await Promise.all(targetBeats.map(async (beat, localIdx) => {
            const globalBeatIdx = startIdx + localIdx
            const clipPath = path.join(tempClipsDir, `clip_${String(localIdx).padStart(3, '0')}.mp4`)
            const media = VideoService.findSceneMedia(
              beat.tag,
              globalBeatIdx,
              imagesDir,
              imgFilesOnly,
              clipsDir,
              clipVideoFiles,
              imagesVideoFiles
            )
            const isActionVideo = media.mediaType === 'video'
            const imagePath = media.mediaPath
            const sceneCues = (opts.singlePass && opts.burnSubtitles)
              ? sliceSceneSubtitles(rawSrtCues, beat.startTime, beat.endTime)
              : []
            const fxEntry = isActionVideo ? null : (motionPlan?.byTag?.get(beat.tag) || null)
            const cacheKey = makeCacheKey(beat, globalBeatIdx, sceneCues, bakedWatermark?.signature, fxEntry, isActionVideo)
            const cachedClipPath = path.join(clipCacheDir, cacheKey)

            // Gate NVENC sessions via shared semaphore so workers never trip consumer GPU session caps
            const res = await nvencSem.run(() => pool.run({
              imagePath,
              isActionVideo,
              frames: beat.frames,
              motionIndex: opts.kenBurns ? globalBeatIdx : 0,
              clipPath,
              cachedClipPath,
              fresh: opts.fresh,
              tag: beat.tag,
              encoder: opts.cpuMux ? 'old_cpu' : 'new_gpu',
              engine: opts.engine,
              singlePass: opts.singlePass,
              watermarkPath: bakedWatermark?.bakedPath || null,
              watermarkPos: bakedWatermark?.pos || null,
              subtitleCues: sceneCues,
              effectType: fxEntry?.effectType || 'none',
              flashColor: fxEntry?.flashColor || 'white',
              panelScroll: isActionVideo ? false : usePanelScroll
            }))

            clipPaths[localIdx] = clipPath
            doneCount++
            const statusLabel = res.isCached ? '⚡ cached' : `${res.elapsedSec}s`
            const vidTag = res.isActionVideo ? ' [VIDEO]' : ''
            process.stdout.write(`  [${batchCode}] ${doneCount}/${targetBeats.length} ${res.tag}${vidTag} (${statusLabel})\n`)
          }))

          const concatListPath = path.join(tempClipsDir, 'concat_list.txt')
          await fs.writeFile(
            concatListPath,
            clipPaths.map(c => `file '${c.replace(/\\/g, '/')}'`).join('\n'),
            'utf-8'
          )

          // Overlap muxing asynchronously so workers immediately start Batch N+1!
          const muxTask = (async () => {
            await audioReadyPromise
            return muxSem.run(async () => {
              const muxStart = Date.now()
              try {
                if (opts.singlePass) {
                  await muxBatchSinglePass({
                    concatListPath,
                    masteredAudioPath,
                    batchStartTime,
                    batchDuration,
                    targetVideoPath
                  })
                  await fs.writeFile(path.join(videoDir, `.batch_${batchCode}_meta.json`), JSON.stringify({ settingsSig: batchSettingsSig, builtAt: new Date().toISOString() }), 'utf-8').catch(() => {})
                } else {
                  let effectiveSrtPath = srtPath
                  if (opts.burnSubtitles) {
                    const batchSrtPath = path.join(tempClipsDir, `batch_${batchCode}_subtitles.srt`)
                    await buildBatchSrt(rawSrtCues, batchStartTime, batchDuration, batchSrtPath)
                    effectiveSrtPath = batchSrtPath
                  }
                  try {
                    await muxBatchTwoPass({
                      franchiseId,
                      episodeId,
                      batchCode,
                      concatListPath,
                      masteredAudioPath,
                      batchStartTime,
                      batchDuration,
                      effectiveSrtPath,
                      bakedWatermark,
                      targetVideoPath,
                      opts,
                      muxEncoder
                    })
                  } catch (muxErr) {
                    if (muxEncoder.name !== 'libx264') {
                      console.warn(`  [${batchCode}] ${muxEncoder.name} mux failed, retrying with libx264...`)
                      await muxBatchTwoPass({
                        franchiseId,
                        episodeId,
                        batchCode,
                        concatListPath,
                        masteredAudioPath,
                        batchStartTime,
                        batchDuration,
                        effectiveSrtPath,
                        bakedWatermark,
                        targetVideoPath,
                        opts,
                        muxEncoder: CPU_MUX_ENCODER
                      })
                    } else {
                      throw muxErr
                    }
                  }
                }
              } finally {
                await fs.rm(tempClipsDir, { recursive: true, force: true }).catch(() => {})
              }

              const muxSec = ((Date.now() - muxStart) / 1000).toFixed(1)
              const batchSec = ((Date.now() - batchStartWall) / 1000).toFixed(1)
              const spec = await VideoService.auditStreamSpecs(targetVideoPath)
              console.log(`✓ [Batch ${batchCode}] Complete in ${batchSec}s (mux ${muxSec}s) -> ${outputFilename} [${spec.width}x${spec.height} @ ${spec.fps}fps, ${spec.sampleRate}Hz]`)

              ActivityLogService.success(
                'video',
                `Batch ${batchCode} Preview Compiled (Fast CLI V2)`,
                `Rendered ${outputFilename} with ${targetBeats.length} Ken Burns cuts in ${batchSec}s (mux ${muxSec}s).`,
                { cuts: targetBeats.length, isBatchCompile: true, batchCode, outputFilename, fastCli: true, singlePass: opts.singlePass },
                franchiseId,
                episodeId
              )
            })
          })()

          activeMuxPromises.push(muxTask)
        }

        // Wait for all overlapped background mux jobs to complete
        await Promise.all(activeMuxPromises)
      } finally {
        await pool.close()
      }

      if (opts.stitch) {
        console.log('\n▶ Running Lossless Batch Stitcher (VideoService.stitchBatches)...')
        const stitchRes = await VideoService.stitchBatches(franchiseId, episodeId, {})
        console.log(`✓ Master Ready: ${stitchRes.videoPath}`)
      }
    } finally {
      await fs.rm(epTmpDir, { recursive: true, force: true }).catch(() => {})
    }
  }
  const run = async () => {
    const startWall = Date.now()
    let franchiseId
    let episodeId = null

    if (positional.length === 0) {
      const picked = await runInteractiveWizard(opts)
      franchiseId = picked.franchiseId
      episodeId = picked.episodeId
    } else if (positional.length === 1 && opts.actNumber) {
      franchiseId = await resolveFolder(franchisesDir, positional[0], 'Franchise')
    } else if (positional.length === 1) {
      printUsage()
      process.exit(1)
    } else {
      franchiseId = await resolveFolder(franchisesDir, positional[0], 'Franchise')
      const franchiseDir = path.join(franchisesDir, franchiseId)
      episodeId = await resolveFolder(franchiseDir, positional[1], 'Episode')
    }

    if (opts.actNumber) {
      const acts = await PackagingService.parseSeriesActs(franchiseId)
      const act = acts.find(a => a.actNumber === Number(opts.actNumber))
      if (!act || act.episodeIds.length === 0) {
        throw new Error(`Act ${opts.actNumber} has no episodes in ${franchiseId}`)
      }
      console.log(`\n🎬 Compiling & Stitching Act ${act.actNumber}: ${act.title} (${act.episodeIds.join(', ')})`)
      const masterPaths = []
      for (const ep of act.episodeIds) {
        const masterPath = VideoService.getMasterVideoPath(franchiseId, ep)
        if (opts.fresh || !fsSync.existsSync(masterPath)) {
          await compileEpisode(franchiseId, ep)
        } else {
          console.log(`⏩ [${ep}] Master already exists -> reusing for Act stitch.`)
        }
        masterPaths.push(`01_Franchises/${franchiseId}/${ep}/video/01_Episode_Master_1080p.mp4`)
      }
      if (!opts.dryRun) {
        const now = new Date()
        const pad = n => String(n).padStart(2, '0')
        const ts = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`
        const outName = `${franchiseId}_Act${act.actNumber}_Master_${ts}_1080p.mp4`
        const res = await VideoService.stitchMasterOmnibus(franchiseId, masterPaths, outName, {
          selectedEpisodes: act.episodeIds,
          compileEpisodes: false,
          actNumber: act.actNumber
        })
        console.log(`✓ Act ${act.actNumber} Stitched: ${res.videoPath}`)
        console.log(`✓ YouTube Package Synced: omnibus/YouTube_Act${act.actNumber}_Launch_Package.md`)
      }
    } else {
      await compileEpisode(franchiseId, episodeId)
    }

    const totalMins = ((Date.now() - startWall) / 60000).toFixed(2)
    console.log(`\n🏁 All done in ${totalMins} mins!`)
  }

  run().catch((err) => {
    console.error('\n❌ Fast-Compile Error:', err.message)
    process.exit(1)
  })
}
