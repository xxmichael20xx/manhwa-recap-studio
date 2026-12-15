import { createCanvas } from '@napi-rs/canvas'
import crypto from 'crypto'
import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import { spawn } from 'child_process'

const WIDTH = 1920
const HEIGHT = 1080

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v))
}

function easeOutCubic(t) {
  const x = clamp(t, 0, 1)
  return 1 - Math.pow(1 - x, 3)
}

function easeOutBack(t) {
  const x = clamp(t, 0, 1)
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

export class VrOverlayRenderer {
  static hashOverlay(overlay) {
    if (!overlay || typeof overlay !== 'object') return ''
    return crypto.createHash('sha256').update(JSON.stringify(overlay)).digest('hex').slice(0, 10)
  }

  /**
   * Parse optional <vr_overlay>{...json...}</vr_overlay> blocks from 02_Prompt_Matrix.md
   * into a Map<IMG_XXX, overlayObj>. Zero cost on non-VR episodes.
   */
  static parseOverlaysFromMatrix(matrixText = '') {
    const map = new Map()
    if (!matrixText || !matrixText.includes('<vr_overlay>')) return map
    const sceneRegex = /<scene\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/scene>/gi
    let m
    while ((m = sceneRegex.exec(matrixText)) !== null) {
      const id = m[1].toUpperCase()
      const body = m[2]
      const ovM = body.match(/<vr_overlay>([\s\S]*?)<\/vr_overlay>/i)
      if (!ovM || !ovM[1]) continue
      try {
        const parsed = JSON.parse(ovM[1].trim())
        if (parsed && typeof parsed === 'object') {
          const hasContent = Boolean(
            parsed.target ||
            (Array.isArray(parsed.targets) && parsed.targets.length > 0) ||
            (Array.isArray(parsed.hits) && parsed.hits.length > 0) ||
            parsed.banner ||
            parsed.skill_pill
          )
          if (hasContent) map.set(id, parsed)
        }
      } catch (_) {}
    }
    return map
  }

  static drawMonsterBar(ctx, target, tSec, durationSec) {
    if (!target || !target.name) return
    const maxHp = Math.max(1, Number(target.max_hp) || Number(target.hp_before) || 100)
    const hpBefore = clamp(Number(target.hp_before ?? maxHp), 0, maxHp)
    const hpAfter = clamp(Number(target.hp_after ?? hpBefore), 0, maxHp)
    const hitAtFrac = clamp(Number(target.hit_at ?? 0.28), 0.05, 0.85)
    const hitAtSec = hitAtFrac * durationSec

    const drainProgress = tSec < hitAtSec ? 0 : easeOutCubic((tSec - hitAtSec) / 0.32)
    const ghostProgress = tSec < (hitAtSec + 0.16) ? 0 : easeOutCubic((tSec - (hitAtSec + 0.16)) / 0.45)

    const currentHp = hpBefore + (hpAfter - hpBefore) * drainProgress
    const ghostHp = hpBefore + (hpAfter - hpBefore) * ghostProgress
    const displayHpInt = Math.max(0, Math.round(currentHp))

    // Subtle fade-in at scene start & fade-out if monster dies
    let alpha = clamp(tSec / 0.18, 0, 1)
    if (hpAfter <= 0 && tSec > hitAtSec + 1.1) {
      alpha *= clamp(1 - (tSec - (hitAtSec + 1.1)) / 0.45, 0, 1)
    }
    if (alpha <= 0.01) return

    const boxW = 390
    const boxH = 74
    const cx = clamp(Number(target.x ?? 0.5), 0.14, 0.86) * WIDTH
    const cy = clamp(Number(target.y ?? 0.14), 0.08, 0.72) * HEIGHT

    // Micro hit-shake when damage connects
    let shakeX = 0
    let shakeY = 0
    if (hpAfter < hpBefore && tSec >= hitAtSec && tSec <= hitAtSec + 0.22) {
      const decay = 1 - (tSec - hitAtSec) / 0.22
      shakeX = Math.sin((tSec - hitAtSec) * 95) * 7 * decay
      shakeY = Math.cos((tSec - hitAtSec) * 120) * 3 * decay
    }

    const x = Math.round(cx - boxW / 2 + shakeX)
    const y = Math.round(cy - boxH / 2 + shakeY)

    ctx.save()
    ctx.globalAlpha = alpha

    // Translucent dark-slate holographic glass plate
    drawRoundedRect(ctx, x, y, boxW, boxH, 10)
    ctx.fillStyle = 'rgba(10, 18, 32, 0.80)'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)'
    ctx.stroke()

    // LV badge
    const lvText = `LV.${Number(target.lv) || 1}`
    drawRoundedRect(ctx, x + 10, y + 10, 74, 26, 6)
    ctx.fillStyle = '#f59e0b'
    ctx.fill()
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif'
    ctx.fillStyle = '#0f172a'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(lvText, x + 47, y + 23)

    // Monster name
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif'
    ctx.fillStyle = '#f8fafc'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    const label = String(target.name).slice(0, 22)
    ctx.fillText(label, x + 94, y + 23)

    // HP numeric readout (right-aligned)
    ctx.font = 'bold 15px Consolas, "Segoe UI", monospace'
    ctx.fillStyle = displayHpInt <= 0 ? '#fca5a5' : '#cbd5e1'
    ctx.textAlign = 'right'
    const hpText = displayHpInt <= 0 ? 'DEFEATED' : `${displayHpInt}/${maxHp}`
    ctx.fillText(hpText, x + boxW - 12, y + 23)

    // HP Bar track
    const barX = x + 10
    const barY = y + 44
    const barW = boxW - 20
    const barH = 18
    drawRoundedRect(ctx, barX, barY, barW, barH, 6)
    ctx.fillStyle = 'rgba(30, 41, 59, 0.95)'
    ctx.fill()

    // Delayed white damage ghost fill
    const ghostFrac = clamp(ghostHp / maxHp, 0, 1)
    if (ghostFrac > 0.005) {
      drawRoundedRect(ctx, barX, barY, Math.max(8, barW * ghostFrac), barH, 6)
      ctx.fillStyle = 'rgba(254, 243, 199, 0.85)'
      ctx.fill()
    }

    // Active HP fill (green > 55%, amber 25-55%, crimson < 25%)
    const hpFrac = clamp(currentHp / maxHp, 0, 1)
    if (hpFrac > 0.005) {
      drawRoundedRect(ctx, barX, barY, Math.max(8, barW * hpFrac), barH, 6)
      const grad = ctx.createLinearGradient(barX, barY, barX + barW, barY)
      if (hpFrac > 0.55) {
        grad.addColorStop(0, '#22c55e')
        grad.addColorStop(1, '#4ade80')
      } else if (hpFrac > 0.25) {
        grad.addColorStop(0, '#f59e0b')
        grad.addColorStop(1, '#fbbf24')
      } else {
        grad.addColorStop(0, '#dc2626')
        grad.addColorStop(1, '#f87171')
      }
      ctx.fillStyle = grad
      ctx.fill()
    }

    // Inner glass highlight stripe
    drawRoundedRect(ctx, barX + 2, barY + 2, Math.max(4, barW - 4), 5, 3)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.20)'
    ctx.fill()

    ctx.restore()
  }

  static drawHitPopups(ctx, hits, tSec, durationSec) {
    if (!Array.isArray(hits) || hits.length === 0) return
    for (const hit of hits) {
      const startSec = clamp(Number(hit.at ?? 0.28), 0.04, 0.90) * durationSec
      const lifeSec = Number(hit.duration ?? 1.25)
      const elapsed = tSec - startSec
      if (elapsed < 0 || elapsed > lifeSec) continue

      const progress = elapsed / lifeSec
      const popScale = elapsed < 0.16
        ? 0.65 + 0.55 * easeOutBack(elapsed / 0.16)
        : 1.0 + Math.max(0, 0.20 * (1 - (elapsed - 0.16) / 0.18))
      const risePx = easeOutCubic(progress) * 78
      const alpha = progress < 0.65 ? 1.0 : clamp(1 - (progress - 0.65) / 0.35, 0, 1)

      const cx = clamp(Number(hit.x ?? 0.55), 0.12, 0.88) * WIDTH
      const cy = clamp(Number(hit.y ?? 0.44), 0.16, 0.78) * HEIGHT - risePx
      const isCrit = Boolean(hit.crit)
      const rawVal = String(hit.value || '').trim()
      if (!rawVal) continue

      ctx.save()
      ctx.globalAlpha = alpha
      ctx.translate(cx, cy)
      ctx.scale(popScale, popScale)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      if (isCrit) {
        ctx.font = '900 22px "Segoe UI", Arial, sans-serif'
        ctx.lineWidth = 6
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.95)'
        ctx.strokeText('CRITICAL HIT!', 0, -40)
        ctx.fillStyle = '#fde047'
        ctx.fillText('CRITICAL HIT!', 0, -40)
      }

      const fontSize = isCrit ? 64 : 52
      ctx.font = `900 ${fontSize}px "Segoe UI", Impact, Arial, sans-serif`
      ctx.lineWidth = isCrit ? 10 : 8
      ctx.lineJoin = 'round'
      ctx.strokeStyle = 'rgba(10, 15, 28, 0.96)'
      ctx.strokeText(rawVal, 0, 0)

      ctx.shadowColor = isCrit ? 'rgba(250, 204, 21, 0.90)' : 'rgba(56, 189, 248, 0.85)'
      ctx.shadowBlur = isCrit ? 18 : 12
      ctx.fillStyle = isCrit ? '#facc15' : '#38bdf8'
      ctx.fillText(rawVal, 0, 0)
      ctx.restore()
    }
  }

  static drawSkyBanner(ctx, bannerText, tSec, durationSec) {
    if (!bannerText) return
    const alpha = clamp(tSec / 0.25, 0, 1) * (tSec > durationSec - 0.25 ? clamp((durationSec - tSec) / 0.25, 0, 1) : 1)
    if (alpha <= 0.01) return

    const text = String(bannerText).trim()
    ctx.save()
    ctx.globalAlpha = alpha
    const barW = Math.min(1560, Math.max(760, text.length * 22 + 120))
    const barH = 68
    const x = Math.round((WIDTH - barW) / 2)
    const y = 36

    const bgGrad = ctx.createLinearGradient(x, y, x + barW, y)
    bgGrad.addColorStop(0, 'rgba(15, 23, 42, 0.05)')
    bgGrad.addColorStop(0.12, 'rgba(30, 20, 5, 0.84)')
    bgGrad.addColorStop(0.5, 'rgba(55, 36, 6, 0.90)')
    bgGrad.addColorStop(0.88, 'rgba(30, 20, 5, 0.84)')
    bgGrad.addColorStop(1, 'rgba(15, 23, 42, 0.05)')
    ctx.fillStyle = bgGrad
    ctx.fillRect(x, y, barW, barH)

    // Top & bottom gold borders
    const borderGrad = ctx.createLinearGradient(x, y, x + barW, y)
    borderGrad.addColorStop(0, 'rgba(251, 191, 36, 0.0)')
    borderGrad.addColorStop(0.2, 'rgba(251, 191, 36, 0.95)')
    borderGrad.addColorStop(0.8, 'rgba(251, 191, 36, 0.95)')
    borderGrad.addColorStop(1, 'rgba(251, 191, 36, 0.0)')
    ctx.fillStyle = borderGrad
    ctx.fillRect(x, y, barW, 3)
    ctx.fillRect(x, y + barH - 3, barW, 3)

    ctx.font = '800 26px "Segoe UI", Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = 'rgba(251, 191, 36, 0.85)'
    ctx.shadowBlur = 14
    ctx.fillStyle = '#fef08a'
    ctx.fillText(text, WIDTH / 2, y + barH / 2 + 1)
    ctx.restore()
  }

  static drawSkillPill(ctx, pillText, tSec, durationSec) {
    if (!pillText) return
    const alpha = clamp(tSec / 0.20, 0, 1) * (tSec > durationSec - 0.20 ? clamp((durationSec - tSec) / 0.20, 0, 1) : 1)
    if (alpha <= 0.01) return

    const text = String(pillText).trim()
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.font = 'bold 20px Consolas, "Segoe UI", monospace'
    const textW = ctx.measureText(text).width
    const padX = 22
    const pillW = Math.min(720, Math.ceil(textW + padX * 2))
    const pillH = 44
    const x = WIDTH - pillW - 44
    const y = 820

    drawRoundedRect(ctx, x, y, pillW, pillH, 10)
    ctx.fillStyle = 'rgba(10, 18, 32, 0.82)'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.90)'
    ctx.stroke()

    ctx.fillStyle = '#e0f2fe'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x + pillW / 2, y + pillH / 2 + 1)
    ctx.restore()
  }

  static renderOverlayFrame(ctx, overlay, tSec, durationSec) {
    ctx.clearRect(0, 0, WIDTH, HEIGHT)
    if (overlay.banner) {
      this.drawSkyBanner(ctx, overlay.banner, tSec, durationSec)
    }
    const targets = Array.isArray(overlay.targets)
      ? overlay.targets
      : (overlay.target ? [overlay.target] : [])
    for (const tgt of targets) {
      this.drawMonsterBar(ctx, tgt, tSec, durationSec)
    }
    if (Array.isArray(overlay.hits)) {
      this.drawHitPopups(ctx, overlay.hits, tSec, durationSec)
    }
    if (overlay.skill_pill) {
      this.drawSkillPill(ctx, overlay.skill_pill, tSec, durationSec)
    }
  }

  /**
   * Composite animated Skia VR HUD & floating damage pop-ups over an already-rendered
   * 1920x1080 24fps scene clip (works identically on static Ken Burns and native Veo .mp4 clips).
   */
  static async applyOverlayToClip(inputClipPath, outputClipPath, overlay, durationSec, fps = 24) {
    if (!overlay || !fsSync.existsSync(inputClipPath)) return inputClipPath
    const totalFrames = Math.max(1, Math.round(durationSec * fps))
    const canvas = createCanvas(WIDTH, HEIGHT)
    const ctx = canvas.getContext('2d')

    const tempOut = inputClipPath === outputClipPath
      ? `${outputClipPath}.vrov_${Date.now()}.mp4`
      : outputClipPath

    const ffArgs = [
      '-y',
      '-i', inputClipPath,
      '-f', 'rawvideo',
      '-pixel_format', 'rgba',
      '-video_size', `${WIDTH}x${HEIGHT}`,
      '-framerate', String(fps),
      '-i', 'pipe:0',
      '-filter_complex', '[0:v][1:v]overlay=0:0:shortest=1:format=auto,format=yuv420p[v]',
      '-map', '[v]',
      '-an',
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
      tempOut
    ]

    await new Promise((resolve, reject) => {
      const proc = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] })
      let stderr = ''
      proc.stderr.on('data', d => { stderr += d.toString() })
      proc.on('error', reject)

      const writeFrames = async () => {
        try {
          for (let f = 0; f < totalFrames; f++) {
            const tSec = f / fps
            this.renderOverlayFrame(ctx, overlay, tSec, durationSec)
            const rawRgba = Buffer.from(ctx.getImageData(0, 0, WIDTH, HEIGHT).data)
            if (!proc.stdin.write(rawRgba)) {
              await new Promise(r => proc.stdin.once('drain', r))
            }
          }
          proc.stdin.end()
        } catch (err) {
          try { proc.stdin.end() } catch (_) {}
          reject(err)
        }
      }

      proc.on('close', (code) => {
        if (code === 0) resolve()
        else reject(new Error(`VrOverlayRenderer FFmpeg exited ${code}: ${stderr.slice(-400)}`))
      })

      writeFrames()
    })

    if (tempOut !== outputClipPath) {
      await fs.rename(tempOut, outputClipPath)
    }
    return outputClipPath
  }
}
