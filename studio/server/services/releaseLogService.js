import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../../')
const franchisesDir = path.resolve(projectRoot, '01_Franchises')
const releaseLogFile = path.join(franchisesDir, 'RELEASE_LOG.md')
const trackerFile = path.join(franchisesDir, 'STUDIO_TRACKER.md')

const extractSeriesNumber = (str = '') => {
  const m = String(str).match(/Series[\s_]+0*(\d+)/i)
  return m ? Number(m[1]) : null
}

const cleanCell = (val) => (val || '').replace(/[*`]/g, '').trim()

const formatDate = (dateObj = new Date()) => {
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const d = String(dateObj.getDate()).padStart(2, '0')
  const hh = String(dateObj.getHours()).padStart(2, '0')
  const mm = String(dateObj.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${d} ${hh}:${mm}`
}

const formatDuration = (totalSeconds) => {
  const sec = Math.round(Number(totalSeconds) || 0)
  if (isNaN(sec) || sec <= 0) return '—'
  const hrs = Math.floor(sec / 3600)
  const mins = Math.floor((sec % 3600) / 60)
  const secs = sec % 60
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

const parseDateValue = (str) => {
  if (!str || str === '—' || str === 'Never' || str === 'N/A') return null
  const clean = cleanCell(str)
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const dt = new Date(`${clean}T12:00:00`)
    return isNaN(dt.getTime()) ? null : dt
  }
  const isoLike = clean.includes('T') ? clean : clean.replace(' ', 'T')
  const dt = new Date(isoLike)
  return isNaN(dt.getTime()) ? null : dt
}

const normalizeEpCode = (episodeId = '') => {
  const m = String(episodeId).match(/^EP(\d+)/i)
  if (!m) return String(episodeId).toUpperCase()
  return `EP${String(parseInt(m[1], 10)).padStart(2, '0')}`
}

const parseMarkdownSectionRows = (markdown, headingPrefix) => {
  const idx = markdown.indexOf(headingPrefix)
  if (idx === -1) return []
  const rest = markdown.slice(idx + headingPrefix.length)
  const nextHeading = rest.search(/\r?\n##\s+/)
  const section = nextHeading === -1 ? rest : rest.slice(0, nextHeading)

  const rows = []
  for (const rawLine of section.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line.startsWith('|')) continue
    const cells = line.slice(1, -1).split('|').map(c => c.trim())
    if (cells.length === 0) continue
    if (/^:?-{2,}:?$/.test(cells[0])) continue
    if (cells[0].toLowerCase() === 'series') continue
    rows.push(cells)
  }
  return rows
}

const probeDuration = (mp4Path) => {
  try {
    const out = execSync(
      `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${mp4Path}"`,
      { stdio: ['ignore', 'pipe', 'ignore'] }
    ).toString().trim()
    return formatDuration(parseFloat(out))
  } catch (_) {
    return '—'
  }
}

const getEpisodeImageStatsSync = (franchiseId, episodeId) => {
  const imgDir = path.join(franchisesDir, franchiseId, episodeId, 'images')
  if (!fsSync.existsSync(imgDir)) return { count: 0, finishedAt: '—' }
  const files = fsSync.readdirSync(imgDir).filter(f => /^IMG_\d+\.(jpg|png|webp)$/i.test(f))
  if (files.length === 0) return { count: 0, finishedAt: '—' }
  let maxMs = 0
  for (const f of files) {
    const ms = fsSync.statSync(path.join(imgDir, f)).mtimeMs
    if (ms > maxMs) maxMs = ms
  }
  return { count: files.length, finishedAt: formatDate(new Date(maxMs)) }
}

const inferReleaseLabel = (filename = '') => {
  const actPart = filename.match(/Act_?(\d+)_Part_?(\d+)/i)
  if (actPart) return `Act ${actPart[1]} Part ${actPart[2]}`
  const actOnly = filename.match(/Act_?(\d+)/i)
  if (actOnly) return `Act ${actOnly[1]}`
  const tierOnly = filename.match(/tier(\d+)_Master/i)
  if (tierOnly) return `Tier ${tierOnly[1]} Omnibus`
  return 'Omnibus Master'
}

const formatEpisodeRangeFromChapters = (chapters = []) => {
  const nums = chapters
    .map(c => (c.episodeId || '').match(/^EP(\d+)/i))
    .filter(Boolean)
    .map(m => parseInt(m[1], 10))
  if (nums.length === 0) return '—'
  const min = Math.min(...nums)
  const max = Math.max(...nums)
  const pad = n => `EP${String(n).padStart(2, '0')}`
  return min === max ? pad(min) : `${pad(min)}–${pad(max)}`
}

const serializeReleaseLog = (releases, episodes) => {
  const nowStr = formatDate(new Date())
  const sortedReleases = [...releases.values()].sort((a, b) => {
    const aDt = parseDateValue(a.publishedAt !== '—' ? a.publishedAt : a.compiledAt)?.getTime() || 0
    const bDt = parseDateValue(b.publishedAt !== '—' ? b.publishedAt : b.compiledAt)?.getTime() || 0
    if (bDt !== aDt) return bDt - aDt
    return a.seriesDir.localeCompare(b.seriesDir)
  })

  const sortedEpisodes = [...episodes.values()].sort((a, b) => {
    const sCmp = a.seriesDir.localeCompare(b.seriesDir)
    if (sCmp !== 0) return sCmp
    return parseInt(a.epCode.replace('EP', ''), 10) - parseInt(b.epCode.replace('EP', ''), 10)
  })

  let md = `# 📜 Manhwa Recap Studio — Persistent Release & Episode Ledger\n\n`
  md += `> **Last Synced:** \`${nowStr}\` via Studio / \`node studio/scripts/tracker.js\`  \n`
  md += `> **Source of Truth:** Permanent Markdown history. Deleting local \`.mp4\` or \`images/\` files will **never** remove rows logged here.\n\n`
  md += `---\n\n`
  md += `## 🎬 Omnibus & Act Releases\n\n`
  md += `| Series | Release / Act | Episodes | Compiled At | Published Date | Runtime | Master File | Notes |\n`
  md += `| :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |\n`

  for (const r of sortedReleases) {
    md += `| \`${r.seriesDir}\` | ${r.releaseLabel} | \`${r.episodesRange}\` | ${r.compiledAt} | ${r.publishedAt} | \`${r.runtime}\` | \`${r.masterFile}\` | ${r.notes} |\n`
  }

  md += `\n---\n\n`
  md += `## 📺 Episode Completion & Compile History\n\n`
  md += `| Series | Episode | Scenes | Finished Date | Compiled Date | Runtime | Status |\n`
  md += `| :--- | :---: | :---: | :---: | :---: | :---: | :---: |\n`

  for (const e of sortedEpisodes) {
    md += `| \`${e.seriesDir}\` | \`${e.epCode}\` | ${e.scenes} | ${e.finishedAt} | ${e.compiledAt} | \`${e.runtime}\` | **${e.status}** |\n`
  }

  return md
}

export class ReleaseLogService {
  static getLogPath() {
    return releaseLogFile
  }

  static normalizeEpisodeCode(episodeId) {
    return normalizeEpCode(episodeId)
  }

  static parseContent(content = '') {
    const releases = new Map()
    const episodes = new Map()
    if (!content) return { releases, episodes }

    for (const cells of parseMarkdownSectionRows(content, '## 🎬 Omnibus & Act Releases')) {
      if (cells.length < 8) continue
      const seriesDir = cleanCell(cells[0])
      const releaseLabel = cleanCell(cells[1])
      const episodesRange = cleanCell(cells[2])
      const compiledAt = cleanCell(cells[3])
      const publishedAt = cleanCell(cells[4])
      const runtime = cleanCell(cells[5])
      const masterFile = cleanCell(cells[6])
      const notes = cleanCell(cells[7])
      const key = `${seriesDir}::${masterFile !== '—' ? masterFile : releaseLabel}`
      releases.set(key, {
        seriesDir,
        releaseLabel,
        episodesRange,
        compiledAt,
        publishedAt,
        runtime,
        masterFile,
        notes
      })
    }

    for (const cells of parseMarkdownSectionRows(content, '## 📺 Episode Completion & Compile History')) {
      if (cells.length < 7) continue
      const seriesDir = cleanCell(cells[0])
      const epCode = normalizeEpCode(cleanCell(cells[1]))
      const scenes = parseInt(cleanCell(cells[2]).replace(/,/g, ''), 10) || 0
      const finishedAt = cleanCell(cells[3])
      const compiledAt = cleanCell(cells[4])
      const runtime = cleanCell(cells[5])
      const status = cleanCell(cells[6])
      const key = `${seriesDir}::${epCode}`
      episodes.set(key, {
        seriesDir,
        epCode,
        scenes,
        finishedAt,
        compiledAt,
        runtime,
        status,
        isLoggedCompiled: ['Compiled', 'Published'].includes(status),
        isLoggedDone: ['Compiled', 'Published', 'Finished'].includes(status)
      })
    }

    return { releases, episodes }
  }

  static async loadLog() {
    try {
      const content = await fs.readFile(releaseLogFile, 'utf-8')
      return this.parseContent(content)
    } catch (_) {
      return { releases: new Map(), episodes: new Map() }
    }
  }

  static loadLogSync() {
    try {
      if (!fsSync.existsSync(releaseLogFile)) return { releases: new Map(), episodes: new Map() }
      const content = fsSync.readFileSync(releaseLogFile, 'utf-8')
      return this.parseContent(content)
    } catch (_) {
      return { releases: new Map(), episodes: new Map() }
    }
  }

  static getEpisodeEntry(logData, franchiseId, episodeId) {
    if (!logData?.episodes) return null
    const epCode = normalizeEpCode(episodeId)
    return logData.episodes.get(`${franchiseId}::${epCode}`) || null
  }

  static async loadTrackerMeta() {
    const bySeriesNum = new Map()
    try {
      const content = await fs.readFile(trackerFile, 'utf-8')

      // Active Production Priority Queue rows
      for (const cells of parseMarkdownSectionRows(content, '## 🔥 Active Production Priority Queue')) {
        if (cells.length < 9) continue
        const seriesNum = extractSeriesNumber(cleanCell(cells[1]))
        if (seriesNum === null) continue
        const lastUploadRaw = cleanCell(cells[7])
        const lastUploadDate = lastUploadRaw && !['Never', '—', 'N/A'].includes(lastUploadRaw) ? lastUploadRaw : null
        bySeriesNum.set(seriesNum, {
          status: 'ACTIVE',
          lastUploadDate
        })
      }

      // Completed & Archived Franchises rows
      for (const cells of parseMarkdownSectionRows(content, '## 🗄️ Completed & Archived Franchises')) {
        if (cells.length < 3) continue
        const seriesNum = extractSeriesNumber(cleanCell(cells[0]))
        if (seriesNum === null) continue
        const statusCell = cleanCell(cells[2]).toUpperCase()
        let status = 'DROPPED'
        if (statusCell.includes('COMPLETED')) status = 'COMPLETED'
        else if (statusCell.includes('PLANNING')) status = 'PLANNING'
        else if (statusCell.includes('PAUSED')) status = 'PAUSED'
        else if (statusCell.includes('DROPPED')) status = 'DROPPED'
        const prev = bySeriesNum.get(seriesNum) || {}
        bySeriesNum.set(seriesNum, {
          ...prev,
          status
        })
      }
    } catch (_) {
      // STUDIO_TRACKER.md may not exist yet
    }
    return bySeriesNum
  }

  static getSeriesTrackerSummary(logData, trackerMeta, franchiseId) {
    const seriesNum = extractSeriesNumber(franchiseId)
    const meta = seriesNum !== null ? trackerMeta?.get(seriesNum) : null
    const status = meta?.status || 'ACTIVE'

    let latestDateStr = meta?.lastUploadDate || null
    let latestDt = parseDateValue(latestDateStr)

    if (logData?.releases) {
      for (const rel of logData.releases.values()) {
        if (rel.seriesDir !== franchiseId) continue
        const candidateStr = rel.publishedAt && rel.publishedAt !== '—' ? rel.publishedAt : rel.compiledAt
        const candidateDt = parseDateValue(candidateStr)
        if (candidateDt && (!latestDt || candidateDt.getTime() > latestDt.getTime())) {
          latestDt = candidateDt
          latestDateStr = candidateStr
        }
      }
    }

    const daysSinceUpload = latestDt
      ? Math.max(0, Number(((Date.now() - latestDt.getTime()) / (1000 * 60 * 60 * 24)).toFixed(1)))
      : null

    let urgency = 'never'
    if (status !== 'ACTIVE') {
      urgency = 'archived'
    } else if (daysSinceUpload === null) {
      urgency = 'never'
    } else if (daysSinceUpload >= 7) {
      urgency = 'overdue'
    } else if (daysSinceUpload >= 5) {
      urgency = 'nearly_overdue'
    } else {
      urgency = 'up_to_date'
    }

    return {
      status,
      lastUploadDate: latestDateStr,
      daysSinceUpload,
      urgency
    }
  }

  static async recordEpisodeCompile({ franchiseId, episodeId, videoPath = null, scenes = null, runtime = null, status = 'Compiled' }) {
    const { releases, episodes } = await this.loadLog()
    const epCode = normalizeEpCode(episodeId)
    const key = `${franchiseId}::${epCode}`
    const existing = episodes.get(key)
    const imgStats = getEpisodeImageStatsSync(franchiseId, episodeId)
    const compiledAt = formatDate(new Date())
    const resolvedRuntime = runtime || (videoPath && fsSync.existsSync(videoPath) ? probeDuration(videoPath) : null) || existing?.runtime || '—'
    const resolvedScenes = scenes ?? (imgStats.count > 0 ? imgStats.count : (existing?.scenes || 0))
    const resolvedFinished = imgStats.finishedAt !== '—' ? imgStats.finishedAt : (existing?.finishedAt || compiledAt)
    const resolvedStatus = existing?.status === 'Published' ? 'Published' : status

    episodes.set(key, {
      seriesDir: franchiseId,
      epCode,
      scenes: resolvedScenes,
      finishedAt: resolvedFinished,
      compiledAt,
      runtime: resolvedRuntime,
      status: resolvedStatus
    })

    await fs.writeFile(releaseLogFile, serializeReleaseLog(releases, episodes), 'utf-8')
    return episodes.get(key)
  }

  static async recordOmnibusCompile({ franchiseId, masterFile, metadata = null, notes = null }) {
    const { releases, episodes } = await this.loadLog()
    const compiledAt = formatDate(new Date())
    const chapters = metadata?.chapters || []
    const episodesRange = formatEpisodeRangeFromChapters(chapters)
    const releaseLabel = inferReleaseLabel(masterFile)
    const runtime = metadata?.totalDurationSeconds ? formatDuration(metadata.totalDurationSeconds) : '—'
    const key = `${franchiseId}::${masterFile}`
    const existing = releases.get(key)

    releases.set(key, {
      seriesDir: franchiseId,
      releaseLabel: existing?.releaseLabel && existing.releaseLabel !== '—' ? existing.releaseLabel : releaseLabel,
      episodesRange: episodesRange !== '—' ? episodesRange : (existing?.episodesRange || '—'),
      compiledAt,
      publishedAt: existing?.publishedAt || '—',
      runtime: runtime !== '—' ? runtime : (existing?.runtime || '—'),
      masterFile,
      notes: notes || existing?.notes || '—'
    })

    for (const ch of chapters) {
      if (!ch.episodeId) continue
      const epCode = normalizeEpCode(ch.episodeId)
      const epKey = `${franchiseId}::${epCode}`
      const epExisting = episodes.get(epKey)
      const imgStats = getEpisodeImageStatsSync(franchiseId, ch.episodeId)
      episodes.set(epKey, {
        seriesDir: franchiseId,
        epCode,
        scenes: imgStats.count > 0 ? imgStats.count : (epExisting?.scenes || 0),
        finishedAt: imgStats.finishedAt !== '—' ? imgStats.finishedAt : (epExisting?.finishedAt || compiledAt),
        compiledAt: epExisting?.compiledAt && epExisting.compiledAt !== '—' ? epExisting.compiledAt : compiledAt,
        runtime: ch.durationSeconds ? formatDuration(ch.durationSeconds) : (epExisting?.runtime || '—'),
        status: epExisting?.status === 'Published' ? 'Published' : 'Compiled'
      })
    }

    await fs.writeFile(releaseLogFile, serializeReleaseLog(releases, episodes), 'utf-8')
    return releases.get(key)
  }
}
