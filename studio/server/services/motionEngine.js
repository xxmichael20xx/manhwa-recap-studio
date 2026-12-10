import { createCanvas, loadImage } from '@napi-rs/canvas'
import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { spawn } from 'child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const GPU_SCRIPT_PATH = path.resolve(__dirname, '../../scripts/gpu-kenburns.py')

export class MotionEngine {
  static cachedEncoder = null
  static cachedSinglePassEncoder = null
  static gpuProbeResult = null // { available: boolean, pythonBin: string | null }
  static activeProcesses = new Set()

  // Reusable per-worker surfaces & decoded watermark cache to avoid GC churn
  static _mainCanvas = null
  static _bgCanvas = null
  static _watermarkCache = new Map()

  static killAll() {
    for (const proc of this.activeProcesses) {
      try { proc.kill('SIGKILL') } catch (_) {}
    }
    this.activeProcesses.clear()
  }

  static _getMainCanvas() {
    if (!this._mainCanvas) this._mainCanvas = createCanvas(1920, 1080)
    return this._mainCanvas
  }

  static _getBgCanvas() {
    if (!this._bgCanvas) this._bgCanvas = createCanvas(1920, 1080)
    return this._bgCanvas
  }

  static async _loadCachedWatermark(watermarkPath) {
    if (!watermarkPath || !fsSync.existsSync(watermarkPath)) return null
    if (this._watermarkCache.has(watermarkPath)) {
      return this._watermarkCache.get(watermarkPath)
    }
    const img = await loadImage(watermarkPath)
    this._watermarkCache.set(watermarkPath, img)
    return img
  }

  /**
   * Probe whether Python + moderngl + Pillow + numpy GPU shader renderer is available.
   * Cached once per worker/process.
   */
  static async probeGpuShaderEngine() {
    if (this.gpuProbeResult !== null) return this.gpuProbeResult
    if (!fsSync.existsSync(GPU_SCRIPT_PATH)) {
      this.gpuProbeResult = { available: false, pythonBin: null }
      return this.gpuProbeResult
    }

    const candidates = process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python']
    for (const bin of candidates) {
      const ok = await new Promise((resolve) => {
        const args = bin === 'py' ? ['-3', GPU_SCRIPT_PATH, '--check'] : [GPU_SCRIPT_PATH, '--check']
        const proc = spawn(bin, args, { stdio: 'ignore' })
        const timer = setTimeout(() => {
          try { proc.kill('SIGKILL') } catch (_) {}
          resolve(false)
        }, 4000)
        proc.on('close', (code) => {
          clearTimeout(timer)
          resolve(code === 0)
        })
        proc.on('error', () => {
          clearTimeout(timer)
          resolve(false)
        })
      })
      if (ok) {
        this.gpuProbeResult = { available: true, pythonBin: bin }
        return this.gpuProbeResult
      }
    }

    this.gpuProbeResult = { available: false, pythonBin: null }
    return this.gpuProbeResult
  }

  /**
   * Auto-detect the fastest available hardware-accelerated H.264 encoder.
   * - singlePass = true: final G22 studio quality (no -tune ll, explicit -b:v 0 VBR CQ 22).
   * - singlePass = false: fast high-quality intermediate for 2-pass libass muxing.
   */
  static async getOptimalH264Encoder(singlePass = false) {
    if (singlePass && this.cachedSinglePassEncoder) return this.cachedSinglePassEncoder
    if (!singlePass && this.cachedEncoder) return this.cachedEncoder

    const candidates = singlePass
      ? [
          { name: 'h264_nvenc', args: ['-c:v', 'h264_nvenc', '-preset', 'p2', '-rc', 'vbr', '-cq', '22', '-b:v', '0', '-pix_fmt', 'yuv420p'] },
          { name: 'h264_qsv', args: ['-c:v', 'h264_qsv', '-global_quality', '22', '-pix_fmt', 'nv12'] },
          { name: 'h264_mf', args: ['-c:v', 'h264_mf', '-b:v', '10M', '-pix_fmt', 'yuv420p'] },
          { name: 'libx264', args: ['-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '21', '-pix_fmt', 'yuv420p'] }
        ]
      : [
          { name: 'h264_nvenc', args: ['-c:v', 'h264_nvenc', '-preset', 'p1', '-rc', 'vbr', '-cq', '19', '-b:v', '0', '-pix_fmt', 'yuv420p'] },
          { name: 'h264_mf', args: ['-c:v', 'h264_mf', '-b:v', '14M', '-pix_fmt', 'yuv420p'] },
          { name: 'h264_qsv', args: ['-c:v', 'h264_qsv', '-global_quality', '20', '-pix_fmt', 'nv12'] },
          { name: 'libx264', args: ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18', '-pix_fmt', 'yuv420p'] }
        ]

    for (const cand of candidates) {
      try {
        const works = await new Promise((resolve) => {
          const testProc = spawn('ffmpeg', [
            '-y',
            '-f', 'lavfi',
            '-i', 'color=c=black:s=128x128:d=0.04',
            ...cand.args,
            '-f', 'null',
            '-'
          ])
          testProc.on('close', code => resolve(code === 0))
          testProc.on('error', () => resolve(false))
        })
        if (works) {
          if (singlePass) this.cachedSinglePassEncoder = cand
          else this.cachedEncoder = cand
          return cand
        }
      } catch (_) {}
    }

    const fallback = candidates[candidates.length - 1]
    if (singlePass) this.cachedSinglePassEncoder = fallback
    else this.cachedEncoder = fallback
    return fallback
  }

  /**
   * Deterministically cycle through all 6 directional presets based on scene index.
   */
  static getMotionType(isVertical, isTallStrip, motionIndex) {
    if (isVertical) {
      const verticalPresets = [
        'vertical_glide_down',
        'vertical_diagonal_left_to_right',
        'vertical_zoom_in',
        'vertical_glide_up',
        'vertical_diagonal_right_to_left',
        'vertical_zoom_out'
      ]
      return verticalPresets[motionIndex % verticalPresets.length]
    }
    const landPresets = [
      'pan_left_to_right',
      'hero_zoom_in',
      'pan_right_to_left',
      'pan_diagonal_sweep',
      'hero_zoom_out',
      'pan_top_to_bottom'
    ]
    return landPresets[motionIndex % landPresets.length]
  }

  /**
   * Wrap and draw crisp broadcast subtitles matching libass style:
   * Arial Bold, white fill, 2.5px black outline, 1.5px shadow, bottom-centered MarginV=42.
   */
  static _drawSubtitle(ctx, text) {
    if (!text || !text.trim()) return
    const clean = text.replace(/<[^>]+>/g, '').replace(/\r/g, '').trim()
    if (!clean) return

    ctx.save()
    // 1080p scale for libass FontSize=20, Outline=2.5, Shadow=1.5, MarginV=42 on 288p PlayResY (3.75x)
    const fontSize = 75
    ctx.font = `700 ${fontSize}px Arial, "Segoe UI", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.lineJoin = 'round'
    ctx.miterLimit = 2

    const maxWidth = 1760
    const rawLines = clean.split('\n')
    const wrapped = []
    for (const rawLine of rawLines) {
      const words = rawLine.trim().split(/\s+/)
      let cur = ''
      for (const word of words) {
        const test = cur ? `${cur} ${word}` : word
        if (ctx.measureText(test).width > maxWidth && cur) {
          wrapped.push(cur)
          cur = word
        } else {
          cur = test
        }
      }
      if (cur) wrapped.push(cur)
    }

    const lineHeight = Math.round(fontSize * 1.20)
    const bottomY = 1080 - 158

    for (let idx = 0; idx < wrapped.length; idx++) {
      const line = wrapped[idx]
      const y = bottomY - (wrapped.length - 1 - idx) * lineHeight

      // Subtle drop shadow + crisp black outline (18px Canvas stroke = ~9px outer)
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)'
      ctx.shadowBlur = 6
      ctx.shadowOffsetX = 5
      ctx.shadowOffsetY = 5
      ctx.strokeStyle = '#000000'
      ctx.lineWidth = 18
      ctx.strokeText(line, 960, y)

      ctx.shadowColor = 'transparent'
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(line, 960, y)
    }
    ctx.restore()
  }

  /**
   * Resolve encoder arguments for Pass 1 (intermediate or single-pass final).
   */
  static async _resolveEncoderArgs(encoder, singlePass) {
    if (encoder === 'old_cpu' || encoder === 'libx264') {
      return singlePass
        ? ['-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '21', '-pix_fmt', 'yuv420p']
        : ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18', '-pix_fmt', 'yuv420p']
    }
    const opt = await this.getOptimalH264Encoder(singlePass)
    return opt.args
  }

  static FLASH_PALETTE = {
    white: [255, 255, 255],
    gold: [255, 219, 115],
    cyan: [115, 235, 255]
  }

  static IMPACT_FLASH_ALPHA = [0.42, 0.26, 0.12, 0.04]

  /**
   * Compute per-frame procedural camera accent matching gpu-kenburns.py 1:1.
   * Default effectType = 'none' returns zero deltas (100% backward compatible).
   */
  static computeEffectAccent(effectType, flashColor, frameIdx, fps) {
    if (!effectType || effectType === 'none') {
      return { dx: 0, dy: 0, zoomDelta: 0, flashRgb: null, flashAlpha: 0 }
    }

    if (effectType === 'camera_shake') {
      const shakeFrames = Math.max(4, Math.round(0.25 * fps))
      if (frameIdx < shakeFrames) {
        const decay = 1.0 - (frameIdx / shakeFrames)
        return {
          dx: Math.sin((frameIdx + 1) * 2.35) * 18.0 * decay,
          dy: Math.cos((frameIdx + 1) * 3.15) * 14.0 * decay,
          zoomDelta: 0.03 * decay,
          flashRgb: null,
          flashAlpha: 0
        }
      }
      return { dx: 0, dy: 0, zoomDelta: 0, flashRgb: null, flashAlpha: 0 }
    }

    if (effectType === 'impact_flash') {
      if (frameIdx < this.IMPACT_FLASH_ALPHA.length) {
        const alpha = this.IMPACT_FLASH_ALPHA[frameIdx]
        const rgb = this.FLASH_PALETTE[flashColor] || this.FLASH_PALETTE.white
        const decay = 1.0 - (frameIdx / this.IMPACT_FLASH_ALPHA.length)
        return {
          dx: Math.sin((frameIdx + 1) * 2.7) * 8.0 * decay,
          dy: Math.cos((frameIdx + 1) * 3.4) * 6.0 * decay,
          zoomDelta: 0.025 * decay,
          flashRgb: rgb,
          flashAlpha: alpha
        }
      }
      return { dx: 0, dy: 0, zoomDelta: 0, flashRgb: null, flashAlpha: 0 }
    }

    if (effectType === 'zoom_punch') {
      const punchFrames = Math.max(6, Math.round(0.35 * fps))
      const u = Math.min(1.0, frameIdx / punchFrames)
      const eased = 1.0 - Math.pow(1.0 - u, 3)
      return { dx: 0, dy: 0, zoomDelta: 0.09 * eased, flashRgb: null, flashAlpha: 0 }
    }

    if (effectType === 'subtle_breath') {
      const t = frameIdx / Math.max(1, fps)
      const ramp = Math.min(1.0, t / 0.5)
      return {
        dx: Math.sin(t * 1.45) * 5.0 * ramp,
        dy: Math.cos(t * 1.10) * 3.5 * ramp,
        zoomDelta: 0.015,
        flashRgb: null,
        flashAlpha: 0
      }
    }

    return { dx: 0, dy: 0, zoomDelta: 0, flashRgb: null, flashAlpha: 0 }
  }

  /**
   * GPU Shader Renderer (Option 4) for 16:9 landscape scenes via studio/scripts/gpu-kenburns.py.
   */
  static async _renderLandscapeWithGpu({
    pythonBin,
    imagePath,
    durationSec,
    fps,
    motionType,
    outputPath,
    encoderArgs,
    watermarkPath,
    watermarkPos,
    subtitleCues,
    effectType = 'none',
    flashColor = 'white'
  }) {
    const payload = JSON.stringify({
      imagePath,
      durationSec,
      fps,
      motionType,
      outputPath,
      encoderArgs,
      watermarkPath: watermarkPath || null,
      watermarkPos: watermarkPos || null,
      subtitleCues: subtitleCues || [],
      effectType: effectType || 'none',
      flashColor: flashColor || 'white'
    })

    return new Promise((resolve, reject) => {
      const args = pythonBin === 'py' ? ['-3', GPU_SCRIPT_PATH] : [GPU_SCRIPT_PATH]
      const proc = spawn(pythonBin, args)
      this.activeProcesses.add(proc)

      let stderr = ''
      proc.stderr.on('data', d => { stderr += d.toString() })

      const timer = setTimeout(() => {
        try { proc.kill('SIGKILL') } catch (_) {}
        reject(new Error(`GPU shader render timed out after 45s for ${path.basename(outputPath)}`))
      }, 45000)

      proc.on('close', (code) => {
        clearTimeout(timer)
        this.activeProcesses.delete(proc)
        if (code === 0) resolve(outputPath)
        else reject(new Error(`gpu-kenburns exited ${code}: ${stderr.slice(-500)}`))
      })
      proc.on('error', (err) => {
        clearTimeout(timer)
        this.activeProcesses.delete(proc)
        reject(err)
      })

      proc.stdin.end(payload)
    })
  }

  /**
   * Render a 24 fps Sub-Pixel Ken Burns Clip:
   * - Option 4: Routes 16:9 landscape scenes to GPU shader (moderngl) when available, auto-falling back to Skia.
   * - Option 1 fixes: Skips wasted bgCanvas blur/draw for 16:9 landscape, pre-scales landscape bitmap once,
   *   reuses worker canvas, drops unnecessary +faststart on temp clips, fixes backpressure & NVENC -b:v 0.
   * - Option 2: Optional single-pass compositing of pre-baked watermark + scene subtitles so muxBatch can use -c:v copy.
   */
  static async renderSceneClip({
    imagePath,
    durationSec,
    fps = 24,
    motionIndex = 0,
    outputPath,
    encoder = 'auto',
    engine = 'auto',        // 'auto' | 'gpu' | 'skia'
    singlePass = false,     // true = encode final G22 quality + composite watermark/subtitles in Pass 1
    watermarkPath = null,   // pre-baked scaled & faded PNG path
    watermarkPos = null,    // { x, y } in 1920x1080 coordinates
    subtitleCues = null,    // [{ startSec, endSec, text }] relative to clip start
    effectType = 'none',    // 'none' | 'camera_shake' | 'impact_flash' | 'zoom_punch' | 'subtle_breath'
    flashColor = 'white',   // 'white' | 'gold' | 'cyan'
    panelScroll = false     // opt-in snappier vertical 9:16 panel-guided scroll (no-op on 16:9)
  }) {
    const img = await loadImage(imagePath)
    const imgW = img.width
    const imgH = img.height
    const isVertical = (imgW / imgH) < 0.95
    const isTallStrip = (imgH / imgW) >= 1.35
    const motionType = this.getMotionType(isVertical, isTallStrip, motionIndex)
    const totalFrames = Math.max(24, Math.round(durationSec * fps))
    const encoderArgs = await this._resolveEncoderArgs(encoder, singlePass)

    // Option 4: Fast GPU shader path for 16:9 landscape scenes
    if (!isVertical && engine !== 'skia') {
      const gpu = await this.probeGpuShaderEngine()
      if (gpu.available) {
        try {
          return await this._renderLandscapeWithGpu({
            pythonBin: gpu.pythonBin,
            imagePath,
            durationSec,
            fps,
            motionType,
            outputPath,
            encoderArgs,
            watermarkPath: singlePass ? watermarkPath : null,
            watermarkPos: singlePass ? watermarkPos : null,
            subtitleCues: singlePass ? subtitleCues : null,
            effectType,
            flashColor
          })
        } catch (gpuErr) {
          if (engine === 'gpu') throw gpuErr
          // Graceful automatic fallback to optimized Skia
        }
      } else if (engine === 'gpu') {
        throw new Error('GPU shader engine (--engine gpu) requested, but Python moderngl/Pillow/numpy is not available.')
      }
    }

    const mainCanvas = this._getMainCanvas()
    const ctx = mainCanvas.getContext('2d')

    // 1. Pre-render Ambient Blurred Background ONLY for vertical strips (16:9 landscape covers 100% of frame)
    let bgCanvas = null
    if (isVertical) {
      bgCanvas = this._getBgCanvas()
      const bgCtx = bgCanvas.getContext('2d')
      const bgScale = Math.max(1920 / imgW, 1080 / imgH)
      const bgDrawW = imgW * bgScale
      const bgDrawH = imgH * bgScale
      bgCtx.clearRect(0, 0, 1920, 1080)
      bgCtx.filter = 'blur(48px) brightness(0.60) saturate(1.25)'
      bgCtx.drawImage(img, (1920 - bgDrawW) / 2, (1080 - bgDrawH) / 2, bgDrawW, bgDrawH)
      bgCtx.filter = 'none'

      const grad = bgCtx.createRadialGradient(960, 540, 350, 960, 540, 1150)
      grad.addColorStop(0, 'rgba(0,0,0,0.12)')
      grad.addColorStop(1, 'rgba(0,0,0,0.82)')
      bgCtx.fillStyle = grad
      bgCtx.fillRect(0, 0, 1920, 1080)
    }

    // 2. Pre-calculate Dimensions & Cached Sprite
    let stripDisplayW = 680
    let stripDisplayH = isTallStrip ? Math.round((imgH / imgW) * stripDisplayW) : 1040
    if (!isTallStrip && isVertical) {
      stripDisplayW = Math.round((imgW / imgH) * stripDisplayH)
    }

    const maxScrollY = isTallStrip ? Math.max(0, stripDisplayH - 1080) : 0
    const baseCenterX = isVertical ? (1920 - stripDisplayW) / 2 : 0
    const baseCenterY = (!isTallStrip && isVertical) ? 20 : 0

    // Landscape pre-scaled bitmap (scale ONCE at high quality instead of resampling 24x/sec)
    const landScale = Math.max(1920 / imgW, 1080 / imgH) * 1.28
    const landW = Math.round(imgW * landScale)
    const landH = Math.round(imgH * landScale)
    const maxLandScrollX = Math.max(0, landW - 1920)
    const maxLandScrollY = Math.max(0, landH - 1080)
    const landCenterX = (1920 - landW) / 2
    const landCenterY = (1080 - landH) / 2

    const pad = 80
    let spriteCanvas = null
    if (isVertical) {
      spriteCanvas = createCanvas(stripDisplayW + pad * 2, stripDisplayH + pad * 2)
      const sCtx = spriteCanvas.getContext('2d')
      sCtx.shadowColor = 'rgba(0, 0, 0, 0.90)'
      sCtx.shadowBlur = 40
      sCtx.shadowOffsetY = 12
      sCtx.drawImage(img, pad, pad, stripDisplayW, stripDisplayH)
      sCtx.shadowColor = 'transparent'
      sCtx.lineWidth = 1.5
      sCtx.strokeStyle = 'rgba(255, 255, 255, 0.10)'
      sCtx.strokeRect(pad, pad, stripDisplayW, stripDisplayH)
    } else {
      spriteCanvas = createCanvas(landW, landH)
      const sCtx = spriteCanvas.getContext('2d')
      sCtx.imageSmoothingEnabled = true
      sCtx.imageSmoothingQuality = 'high'
      sCtx.drawImage(img, 0, 0, landW, landH)
    }

    // Load pre-baked watermark once if single-pass compositing is active
    const wmImg = (singlePass && watermarkPath) ? await this._loadCachedWatermark(watermarkPath) : null
    const cues = (singlePass && Array.isArray(subtitleCues) && subtitleCues.length > 0) ? subtitleCues : null

    // 3. Spawn FFmpeg Raw RGBA Pipe (no +faststart on temp clips to avoid double disk write)
    const ffmpeg = spawn('ffmpeg', [
      '-y',
      '-f', 'rawvideo',
      '-pix_fmt', 'rgba',
      '-s', '1920x1080',
      '-r', String(fps),
      '-i', '-',
      ...encoderArgs,
      '-r', String(fps),
      outputPath
    ])

    this.activeProcesses.add(ffmpeg)

    let ffmpegErr = ''
    ffmpeg.stderr.on('data', d => { ffmpegErr += d.toString() })
    ffmpeg.stdin.on('error', () => {})

    const pipePromise = new Promise((resolve, reject) => {
      ffmpeg.on('close', code => {
        this.activeProcesses.delete(ffmpeg)
        if (code === 0) resolve(outputPath)
        else reject(new Error(`FFmpeg rawvideo failed with code ${code}: ${ffmpegErr.slice(-400)}`))
      })
      ffmpeg.on('error', err => {
        this.activeProcesses.delete(ffmpeg)
        reject(err)
      })
    })

    // 4. Constant Uniform Linear Velocity Frame Loop with Proper Backpressure
    let cueIdx = 0
    for (let i = 0; i < totalFrames; i++) {
      if (ffmpeg.stdin.destroyed) break
      const progress = totalFrames > 1 ? (i / (totalFrames - 1)) : 0
      const accent = this.computeEffectAccent(effectType, flashColor, i, fps)

      if (isVertical) {
        ctx.drawImage(bgCanvas, 0, 0)
      }

      ctx.save()
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'medium'

      if (isVertical) {
        let curX = baseCenterX
        let curY = baseCenterY
        let curZoom = 1.0

        if (isTallStrip) {
          if (motionType === 'vertical_glide_up') {
            curY = -((1.0 - progress) * maxScrollY)
            curZoom = 1.10 - 0.08 * progress
          } else if (motionType === 'vertical_diagonal_left_to_right') {
            curY = -(progress * maxScrollY)
            curX = (baseCenterX - 36) + (progress * 72)
            curZoom = 1.02 + 0.08 * progress
          } else if (motionType === 'vertical_diagonal_right_to_left') {
            curY = -(progress * maxScrollY)
            curX = (baseCenterX + 36) - (progress * 72)
            curZoom = 1.02 + 0.08 * progress
          } else if (motionType === 'vertical_zoom_in') {
            curY = -(progress * maxScrollY)
            curZoom = 1.00 + 0.14 * progress
          } else if (motionType === 'vertical_zoom_out') {
            curY = -(progress * maxScrollY)
            curZoom = 1.14 - 0.10 * progress
          } else {
            curY = -(progress * maxScrollY)
            curZoom = 1.02 + 0.08 * progress
          }
        } else {
          if (motionType === 'vertical_glide_down') {
            curY = baseCenterY - (progress * 60)
            curZoom = 1.02 + 0.12 * progress
          } else if (motionType === 'vertical_glide_up') {
            curY = baseCenterY + ((1.0 - progress) * 60)
            curZoom = 1.14 - 0.10 * progress
          } else if (motionType === 'vertical_zoom_in' || motionType === 'vertical_snap_up') {
            curZoom = 1.00 + 0.18 * progress
            curY = baseCenterY - (progress * 40)
          } else if (motionType === 'vertical_zoom_out') {
            curZoom = 1.18 - 0.14 * progress
            curY = baseCenterY + (progress * 30)
          } else if (motionType === 'vertical_diagonal_left_to_right') {
            curX = (baseCenterX - 40) + (progress * 80)
            curY = baseCenterY - (progress * 50)
            curZoom = 1.02 + 0.12 * progress
          } else if (motionType === 'vertical_diagonal_right_to_left') {
            curX = (baseCenterX + 40) - (progress * 80)
            curY = baseCenterY - (progress * 50)
            curZoom = 1.02 + 0.12 * progress
          } else {
            curY = baseCenterY - (progress * 50)
            curZoom = 1.02 + 0.10 * progress
          }
        }

        if (panelScroll) {
          curZoom += 0.10
          const panelSweep = motionType === 'vertical_glide_up'
            ? (progress - 0.5) * 110
            : (0.5 - progress) * 110
          curY += panelSweep
        }

        curX += accent.dx
        curY += accent.dy
        curZoom += accent.zoomDelta

        if (curZoom !== 1.0) {
          ctx.translate(960, 540)
          ctx.scale(curZoom, curZoom)
          ctx.translate(-960, -540)
        }

        ctx.drawImage(spriteCanvas, curX - pad, curY - pad)
      } else {
        let curX = landCenterX
        let curY = landCenterY
        let curZoom = 1.0

        if (motionType === 'pan_left_to_right') {
          curX = -(maxLandScrollX * (1.0 - progress))
          curY = landCenterY + (progress - 0.5) * 36
          curZoom = 1.02 + 0.12 * progress
        } else if (motionType === 'pan_right_to_left') {
          curX = -(maxLandScrollX * progress)
          curY = landCenterY - (progress - 0.5) * 36
          curZoom = 1.02 + 0.12 * progress
        } else if (motionType === 'pan_top_to_bottom') {
          curX = landCenterX + (progress - 0.5) * 60
          curY = -(maxLandScrollY * progress)
          curZoom = 1.03 + 0.12 * progress
        } else if (motionType === 'pan_bottom_to_top') {
          curX = landCenterX - (progress - 0.5) * 60
          curY = -(maxLandScrollY * (1.0 - progress))
          curZoom = 1.03 + 0.12 * progress
        } else if (motionType === 'hero_zoom_in') {
          curX = landCenterX + (progress - 0.5) * 40
          curY = landCenterY - (progress * (maxLandScrollY * 0.45))
          curZoom = 1.00 + 0.18 * progress
        } else if (motionType === 'hero_zoom_out') {
          curX = landCenterX - (progress - 0.5) * 48
          curY = landCenterY + (progress - 0.5) * 36
          curZoom = 1.18 - 0.14 * progress
        } else if (motionType === 'pan_diagonal_sweep') {
          curX = -(maxLandScrollX * (1.0 - progress))
          curY = -(maxLandScrollY * (1.0 - progress))
          curZoom = 1.04 + 0.14 * progress
        } else {
          curX = -(maxLandScrollX * (1.0 - progress))
          curY = landCenterY
          curZoom = 1.02 + 0.12 * progress
        }

        if (panelScroll) {
          curZoom += 0.10
          const panelSweep = motionType === 'vertical_glide_up'
            ? (progress - 0.5) * 110
            : (0.5 - progress) * 110
          curY += panelSweep
        }

        curX += accent.dx
        curY += accent.dy
        curZoom += accent.zoomDelta

        if (curZoom !== 1.0) {
          ctx.translate(960, 540)
          ctx.scale(curZoom, curZoom)
          ctx.translate(-960, -540)
        }

        ctx.drawImage(spriteCanvas, curX, curY)
      }

      ctx.restore()

      // Additive impact flash applied to scene canvas strictly BEFORE watermark & subtitles
      if (accent.flashAlpha > 0.001 && accent.flashRgb) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = `rgba(${accent.flashRgb[0]}, ${accent.flashRgb[1]}, ${accent.flashRgb[2]}, ${accent.flashAlpha})`
        ctx.fillRect(0, 0, 1920, 1080)
        ctx.restore()
      }

      // Single-pass compositing: pre-baked watermark + active SRT subtitle
      if (wmImg && watermarkPos) {
        ctx.drawImage(wmImg, watermarkPos.x, watermarkPos.y)
      }
      if (cues) {
        const t = i / fps
        while (cueIdx < cues.length && cues[cueIdx].endSec <= t) cueIdx++
        if (cueIdx < cues.length && cues[cueIdx].startSec <= t && t < cues[cueIdx].endSec) {
          this._drawSubtitle(ctx, cues[cueIdx].text)
        }
      }

      const frameData = mainCanvas.data()
      if (!ffmpeg.stdin.destroyed) {
        const canWrite = ffmpeg.stdin.write(frameData)
        if (!canWrite && !ffmpeg.stdin.destroyed) {
          await new Promise((resolve) => {
            const finish = () => {
              ffmpeg.stdin.removeListener('drain', finish)
              ffmpeg.removeListener('close', finish)
              ffmpeg.removeListener('error', finish)
              resolve()
            }
            ffmpeg.stdin.once('drain', finish)
            ffmpeg.once('close', finish)
            ffmpeg.once('error', finish)
          })
        }
      }
    }

    if (!ffmpeg.stdin.destroyed) {
      ffmpeg.stdin.end()
    }
    await Promise.race([
      pipePromise,
      new Promise((_, reject) => setTimeout(() => {
        try { ffmpeg.kill('SIGKILL') } catch (_) {}
        reject(new Error(`FFmpeg rawvideo timed out after 45s for ${path.basename(outputPath)}`))
      }, 45000))
    ])
    return outputPath
  }

  static async closeBrowser() {
    // No-op for backwards compatibility: native Skia/GPU has zero browser instances
  }
}
