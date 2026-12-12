#!/usr/bin/env node
/**
 * Manhwa Recap Studio — Deterministic Franchise & Release Cadence Tracker
 * Scans 01_Franchises/ for episodes, image plates, episode/omnibus MP4 timestamps,
 * and ffprobe durations, and merges them with the persistent RELEASE_LOG.md ledger
 * so deleting local .mp4 or image files never erases compile/finish history.
 *
 * Usage:
 *   node studio/scripts/tracker.js
 *   node studio/scripts/tracker.js --log <seriesId|num> <EPXX> [--finished YYYY-MM-DD] [--compiled YYYY-MM-DD] [--runtime HH:MM:SS] [--scenes N] [--status Compiled]
 *   node studio/scripts/tracker.js --publish <seriesId|num> <releaseLabel> [--episodes EP01-EP04] [--date YYYY-MM-DD] [--runtime HH:MM:SS] [--notes "..."]
 */

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

const STUDIO_ROOT = 'C:\\Users\\MIchaelangelo\\Documents\\My Brand\\02_Ventures & Digital Products\\Manhwa Recap Studio'
const FRANCHISES_DIR = path.join(STUDIO_ROOT, '01_Franchises')
const TRACKER_FILE = path.join(FRANCHISES_DIR, 'STUDIO_TRACKER.md')
const RELEASE_LOG_FILE = path.join(FRANCHISES_DIR, 'RELEASE_LOG.md')

// Static Lifecycle Overrides & Persistent Brainstorm Notes
const SERIES_META = {
  'Series_01_The_Singularity_Protocol': {
    status: 'DROPPED',
    format: '9:16',
    notes: 'Archived / Dropped after EP01.',
  },
  'Series_02_The_Omniscient_Dungeon_Sovereign': {
    status: 'DROPPED',
    format: '9:16',
    notes: 'Archived / Dropped after EP01.',
  },
  'Series_03_Transmigrated_Game_Architect': {
    status: 'COMPLETED',
    format: '9:16',
    notes: 'Full Series Completed (EP01 - EP05 Master).',
  },
  'Series_04_The_Billion_Year_Sovereign': {
    status: 'ACTIVE',
    format: '9:16',
    notes: 'Act 5 / Season 1 Finale (EP16–EP20, 01:40:23) compiled & published Nov 27. Next up: EP21 (Act 6 — Higher-Dimension Ascension Trial).',
  },
  'Series_05_The_Fourth_Magius': {
    status: 'DROPPED',
    format: '16:9',
    lastPublished: '2026-11-28',
    notes: 'Dropped after Act 4 (EP11–EP14, 01:30:20, published Nov 28 — 74 views after 9d).',
  },
  'Series_06_The_Archmage_Engineer': {
    status: 'DROPPED',
    format: '9:16',
    notes: 'Paused / Dropped after EP05 (40 views on EP1-5 after 5d on @RecapRunic). Replaced by Series 08.',
  },
  'Series_07_The_Obsidian_Spellsword': {
    status: 'PAUSED',
    format: '16:9',
    lastPublished: '2026-11-17',
    lastPublishedRuntime: '01:38:39',
    notes: 'Part 2 (Act 2 EP04–EP07, 01:38:39) published Nov 17. Active 16:9 ongoing series: EP08 (Act 3 Start).',
  },
  'Series_08_Cursed_Iron_Sword_999_Regressions': {
    status: 'DROPPED',
    format: '16:9',
    notes: 'Initializing (World Setting Visual Selection Gate in progress before Stage 1 Vault & EP01).',
  },
  'Series_09_Cash_VR_Root_Admin_Merge': {
    status: 'DROPPED',
    format: '16:9',
    notes: 'Blueprint #15 planning dossier ready for review (zero episodes/images).',
  },
  'Series_10_Consecutive_Hit_Resonance': {
    status: 'DROPPED',
    format: '16:9',
    notes: 'Dropped after Act 1 (EP01–EP04, 01:15:22; 157->48->60 views, 0 comments — lost head-to-head 2.5x to Series 11).',
  },
  'Series_11_Proficiency_Multiplier_Archmage': {
    status: 'ACTIVE',
    format: '16:9',
    notes: 'Act 3 (EP09–EP12, 02:04:19) compiled Dec 9. Next up: EP13 (Act 4 Start).',
  },
  'Series_12_Chrono_Harvest_Origin_Assassin': {
    status: 'PLANNING',
    format: '16:9',
    notes: 'Unlaunched storyteller_velocity blueprint (20 eps / 4 Acts of 5 eps, >=120m/Act, 350ms pause). Ready for Checkpoint 1 Vault Lock & EP01.',
  },
  'Series_13_Infinite_Devourer_Archer': {
    status: 'PLANNING',
    format: '16:9',
    notes: 'Unlaunched storyteller_velocity blueprint (20 eps / 4 Acts of 5 eps, >=120m/Act, 350ms pause). Ready for Checkpoint 1 Vault Lock & EP01.',
  },
  'Series_14_Crown_Fall_Bare_Handed_Overlord': {
    status: 'ACTIVE',
    format: '16:9',
    notes: 'Act 1 (EP01–EP03, 02:02:10) compiled Dec 7. Next up: EP04 (Act 2 Start).',
  },
}

const formatDuration = (totalSeconds) => {
  const sec = Math.round(Number(totalSeconds) || 0)
  if (isNaN(sec) || sec <= 0) return '—'
  const hrs = Math.floor(sec / 3600)
  const mins = Math.floor((sec % 3600) / 60)
  const secs = sec % 60
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

const parseDurationToSeconds = (hms) => {
  if (!hms || hms === '—') return 0
  const m = String(hms).trim().match(/^(\d+):(\d{2}):(\d{2})$/)
  if (!m) return 0
  return parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseInt(m[3], 10)
}

const getEpisodeSrtDurationFormatted = (epPath) => {
  const candidates = [epPath, path.join(epPath, 'audio'), path.join(epPath, 'subtitles'), path.join(epPath, 'video')]
  const srtFiles = []
  for (const dir of candidates) {
    if (!fs.existsSync(dir)) continue
    for (const f of fs.readdirSync(dir)) {
      if (f.toLowerCase().endsWith('.srt')) {
        const full = path.join(dir, f)
        srtFiles.push({ path: full, mtime: fs.statSync(full).mtimeMs })
      }
    }
  }
  if (srtFiles.length === 0) return '—'
  srtFiles.sort((a, b) => b.mtime - a.mtime)
  try {
    const content = fs.readFileSync(srtFiles[0].path, 'utf8')
    const matches = [...content.matchAll(/-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/g)]
    if (matches.length === 0) return '—'
    const last = matches[matches.length - 1]
    const totalSec = parseInt(last[1], 10) * 3600 + parseInt(last[2], 10) * 60 + parseInt(last[3], 10) + parseInt(last[4], 10) / 1000
    return formatDuration(totalSec)
  } catch (_) {
    return '—'
  }
}

const getDurationFormatted = (mp4Path) => {
  try {
    const out = execSync(
      `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${mp4Path}"`,
      { stdio: ['ignore', 'pipe', 'ignore'] }
    ).toString().trim()
    return formatDuration(parseFloat(out))
  } catch (err) {
    return '—'
  }
}

const formatDate = (dateObj) => {
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const d = String(dateObj.getDate()).padStart(2, '0')
  const hh = String(dateObj.getHours()).padStart(2, '0')
  const mm = String(dateObj.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${d} ${hh}:${mm}`
}

const parseDateValue = (str) => {
  if (!str || str === '—' || str === 'Never' || str === 'N/A') return null
  const clean = str.replace(/[*`]/g, '').trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const dt = new Date(`${clean}T12:00:00`)
    return isNaN(dt.getTime()) ? null : dt
  }
  const isoLike = clean.includes('T') ? clean : clean.replace(' ', 'T')
  const dt = new Date(isoLike)
  return isNaN(dt.getTime()) ? null : dt
}

const cleanCell = (val) => (val || '').replace(/[*`]/g, '').trim()

const formatSeriesCode = (dirName) => {
  const parts = dirName.split('_')
  return `${parts[0]} ${parts[1]}`
}

const formatSeriesTitle = (dirName) => dirName.split('_').slice(2).join(' ')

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

/**
 * Loads existing RELEASE_LOG.md rows so deleted local videos/images remain tracked.
 */
const loadReleaseLog = () => {
  const releases = new Map()
  const episodes = new Map()
  if (!fs.existsSync(RELEASE_LOG_FILE)) return { releases, episodes }

  const content = fs.readFileSync(RELEASE_LOG_FILE, 'utf8')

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
      notes,
    })
  }

  for (const cells of parseMarkdownSectionRows(content, '## 📺 Episode Completion & Compile History')) {
    if (cells.length < 7) continue
    const seriesDir = cleanCell(cells[0])
    const epCode = cleanCell(cells[1]).toUpperCase()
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
    })
  }

  return { releases, episodes }
}

const inferReleaseLabel = (filename, chapters) => {
  const actPart = filename.match(/Act_?(\d+)_Part_?(\d+)/i)
  if (actPart) return `Act ${actPart[1]} Part ${actPart[2]}`
  const actOnly = filename.match(/Act_?(\d+)/i)
  if (actOnly) return `Act ${actOnly[1]}`
  const tierOnly = filename.match(/tier(\d+)_Master/i)
  if (tierOnly) return `Tier ${tierOnly[1]} Omnibus`
  if (chapters && chapters.length > 0) return 'Omnibus Master'
  return filename
}

const formatEpisodeRangeFromChapters = (chapters) => {
  if (!chapters || chapters.length === 0) return '—'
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

const getLatestImageStats = (imgDir) => {
  const epDir = path.dirname(imgDir)
  const clipsDir = path.join(epDir, 'clips')
  const seenTags = new Set()
  let maxMs = 0
  const scanDir = (dir, rx) => {
    if (!fs.existsSync(dir)) return
    for (const f of fs.readdirSync(dir)) {
      const m = f.match(rx)
      if (!m) continue
      seenTags.add(m[1].toUpperCase())
      const ms = fs.statSync(path.join(dir, f)).mtimeMs
      if (ms > maxMs) maxMs = ms
    }
  }
  scanDir(imgDir, /^(IMG_\d+)\.(jpe?g|png|webp|mp4|webm|mov)$/i)
  scanDir(clipsDir, /^(IMG_\d+)\.(mp4|webm|mov)$/i)
  if (seenTags.size === 0) return { count: 0, latestMtime: null }
  return { count: seenTags.size, latestMtime: new Date(maxMs) }
}

const getEpisodeVideoStats = (epPath) => {
  const videoDir = path.join(epPath, 'video')
  if (!fs.existsSync(videoDir)) return null
  const mp4s = fs.readdirSync(videoDir)
    .filter(f => f.toLowerCase().endsWith('.mp4'))
    .map(f => {
      const full = path.join(videoDir, f)
      return { file: f, path: full, mtime: fs.statSync(full).mtime }
    })
    .sort((a, b) => {
      const aMaster = a.file.startsWith('01_Episode_Master') ? 1 : 0
      const bMaster = b.file.startsWith('01_Episode_Master') ? 1 : 0
      if (aMaster !== bMaster) return bMaster - aMaster
      return b.mtime - a.mtime
    })
  return mp4s.length > 0 ? mp4s[0] : null
}

const pickMoreRecentDate = (existingStr, diskDate) => {
  if (!diskDate) return existingStr || '—'
  const diskStr = formatDate(diskDate)
  const existingDt = parseDateValue(existingStr)
  if (!existingDt) return diskStr
  return diskDate.getTime() > existingDt.getTime() + 60000 ? diskStr : existingStr
}

const isDoneStatus = (status) => ['Compiled', 'Finished', 'Published'].includes(status)

const syncAndScan = () => {
  const now = new Date()
  const { releases, episodes } = loadReleaseLog()

  const dirs = fs.readdirSync(FRANCHISES_DIR).filter(d => {
    const full = path.join(FRANCHISES_DIR, d)
    return fs.statSync(full).isDirectory() && d.startsWith('Series_')
  }).sort()

  const seriesSummaries = []

  for (const dirName of dirs) {
    const seriesPath = path.join(FRANCHISES_DIR, dirName)
    const meta = SERIES_META[dirName] || { status: 'ACTIVE', format: '16:9', notes: '' }
    const seriesCode = formatSeriesCode(dirName)
    const title = formatSeriesTitle(dirName)

    // 1. Scan omnibus metadata & MP4s first so episode durations & compile fallbacks are available
    const omniDir = path.join(seriesPath, 'omnibus')
    const metaChapterDurations = new Map()
    const metaEpisodeCompiledAt = new Map()

    if (fs.existsSync(omniDir)) {
      const diskMp4Map = new Map()
      for (const f of fs.readdirSync(omniDir).filter(x => x.toLowerCase().endsWith('.mp4'))) {
        const full = path.join(omniDir, f)
        diskMp4Map.set(f, { path: full, mtime: fs.statSync(full).mtime })
      }

      const metaFiles = fs.readdirSync(omniDir)
        .filter(f => f.toLowerCase().endsWith('_metadata.json'))
        .sort()

      for (const f of metaFiles) {
        try {
          const full = path.join(omniDir, f)
          const raw = JSON.parse(fs.readFileSync(full, 'utf8'))
          const masterFile = raw.filename || f.replace(/_metadata\.json$/i, '.mp4')
          const compiledDt = raw.generatedAt ? new Date(raw.generatedAt) : fs.statSync(full).mtime
          const compiledStr = formatDate(compiledDt)
          const runtime = formatDuration(raw.totalDurationSeconds)
          const episodesRange = formatEpisodeRangeFromChapters(raw.chapters)
          const releaseLabel = inferReleaseLabel(masterFile, raw.chapters)

          for (const ch of raw.chapters || []) {
            const m = (ch.episodeId || '').match(/^EP(\d+)/i)
            if (!m) continue
            const epCode = `EP${String(parseInt(m[1], 10)).padStart(2, '0')}`
            if (ch.durationSeconds) metaChapterDurations.set(epCode, formatDuration(ch.durationSeconds))
            if (!metaEpisodeCompiledAt.has(epCode)) metaEpisodeCompiledAt.set(epCode, compiledStr)
          }

          const key = `${dirName}::${masterFile}`
          const existing = releases.get(key)
          releases.set(key, {
            seriesDir: dirName,
            releaseLabel: existing?.releaseLabel && existing.releaseLabel !== '—' ? existing.releaseLabel : releaseLabel,
            episodesRange: episodesRange !== '—' ? episodesRange : (existing?.episodesRange || '—'),
            compiledAt: existing?.compiledAt && existing.compiledAt !== '—' ? existing.compiledAt : compiledStr,
            publishedAt: existing?.publishedAt || (meta.lastPublished && compiledStr.startsWith(meta.lastPublished) ? meta.lastPublished : '—'),
            runtime: runtime !== '—' ? runtime : (existing?.runtime || '—'),
            masterFile,
            notes: existing?.notes && existing.notes !== '—' ? existing.notes : '—',
          })
        } catch (_) {
          // Ignore malformed metadata JSON
        }
      }

      // Handle any standalone omnibus MP4 that lacks metadata JSON
      for (const [mp4Name, mp4Info] of diskMp4Map.entries()) {
        const key = `${dirName}::${mp4Name}`
        if (!releases.has(key)) {
          const runtime = getDurationFormatted(mp4Info.path)
          releases.set(key, {
            seriesDir: dirName,
            releaseLabel: inferReleaseLabel(mp4Name, []),
            episodesRange: '—',
            compiledAt: formatDate(mp4Info.mtime),
            publishedAt: '—',
            runtime,
            masterFile: mp4Name,
            notes: '—',
          })
        }
      }
    }

    // Ensure manual SERIES_META.lastPublished is persisted if no release matches it yet
    if (meta.lastPublished) {
      const hasMatchingRelease = [...releases.values()].some(
        r => r.seriesDir === dirName && (r.publishedAt === meta.lastPublished || r.compiledAt.startsWith(meta.lastPublished))
      )
      if (!hasMatchingRelease) {
        const key = `${dirName}::Published (${meta.lastPublished})`
        if (!releases.has(key)) {
          releases.set(key, {
            seriesDir: dirName,
            releaseLabel: 'Published Release',
            episodesRange: '—',
            compiledAt: meta.lastPublished,
            publishedAt: meta.lastPublished,
            runtime: meta.lastPublishedRuntime || '—',
            masterFile: '—',
            notes: meta.notes || '—',
          })
        }
      }
    }

    // 2. Scan disk episodes & merge with persistent RELEASE_LOG.md rows
    const epDirs = fs.readdirSync(seriesPath).filter(d => {
      const full = path.join(seriesPath, d)
      return fs.statSync(full).isDirectory() && /^EP\d+/i.test(d)
    }).sort()

    for (const epFolder of epDirs) {
      const epPath = path.join(seriesPath, epFolder)
      const epNum = parseInt(epFolder.match(/^EP(\d+)/i)[1], 10)
      const epCode = `EP${String(epNum).padStart(2, '0')}`
      const key = `${dirName}::${epCode}`
      const existing = episodes.get(key)

      const hasScript = fs.existsSync(path.join(epPath, '01_Episode_Script.md'))
      const hasMatrix = fs.existsSync(path.join(epPath, '02_Prompt_Matrix.md'))
      const imgStats = getLatestImageStats(path.join(epPath, 'images'))
      const videoStats = getEpisodeVideoStats(epPath)

      // Skip empty placeholder folders unless already logged
      if (!hasScript && !hasMatrix && imgStats.count === 0 && !videoStats && !existing) continue

      const scenes = imgStats.count > 0 ? imgStats.count : (existing?.scenes || 0)
      const finishedAt = imgStats.count > 0
        ? pickMoreRecentDate(existing?.finishedAt, imgStats.latestMtime)
        : (existing?.finishedAt || '—')

      let compiledAt = existing?.compiledAt || '—'
      if (videoStats) {
        compiledAt = pickMoreRecentDate(compiledAt, videoStats.mtime)
      } else if (compiledAt === '—' && metaEpisodeCompiledAt.has(epCode)) {
        compiledAt = metaEpisodeCompiledAt.get(epCode)
      }

      let runtime = existing?.runtime || '—'
      if (runtime === '—' && metaChapterDurations.has(epCode)) {
        runtime = metaChapterDurations.get(epCode)
      } else if (videoStats && (runtime === '—' || compiledAt === formatDate(videoStats.mtime) && existing?.compiledAt !== compiledAt)) {
        runtime = getDurationFormatted(videoStats.path)
      }
      if (runtime === '—') {
        runtime = getEpisodeSrtDurationFormatted(epPath)
      }

      let status = existing?.status || 'In Progress'
      if (existing?.status === 'Published') {
        status = 'Published'
      } else if (compiledAt !== '—') {
        status = 'Compiled'
      } else if ((hasScript && hasMatrix && scenes > 0) || existing?.status === 'Finished') {
        status = 'Finished'
      }

      episodes.set(key, {
        seriesDir: dirName,
        epCode,
        scenes,
        finishedAt,
        compiledAt,
        runtime,
        status,
      })
    }

    // 3. Build series summary from merged persistent + disk state
    const seriesEpisodes = [...episodes.values()]
      .filter(e => e.seriesDir === dirName)
      .sort((a, b) => parseInt(a.epCode.replace('EP', ''), 10) - parseInt(b.epCode.replace('EP', ''), 10))

    const completedEps = seriesEpisodes.filter(e => isDoneStatus(e.status) && e.scenes > 0 || e.status === 'Compiled' || e.status === 'Published')
    const totalScenes = completedEps.reduce((sum, e) => sum + (e.scenes || 0), 0)
    const lastEpNum = completedEps.length > 0
      ? Math.max(...completedEps.map(e => parseInt(e.epCode.replace('EP', ''), 10)))
      : 0

    const epRange = completedEps.length === 0
      ? 'None'
      : completedEps.length === 1
        ? completedEps[0].epCode
        : `EP01 – EP${String(lastEpNum).padStart(2, '0')}`

    const nextEpCode = meta.status === 'ACTIVE'
      ? `EP${String(lastEpNum + 1).padStart(2, '0')}`
      : '—'

    const seriesReleases = [...releases.values()]
      .filter(r => r.seriesDir === dirName)
      .map(r => {
        const effectiveDateStr = r.publishedAt !== '—' ? r.publishedAt : r.compiledAt
        const dt = parseDateValue(effectiveDateStr)
        return { ...r, effectiveDateStr, dt }
      })
      .filter(r => r.dt !== null)
      .sort((a, b) => b.dt - a.dt)

    let latestOmni = null
    if (seriesReleases.length > 0) {
      const top = seriesReleases[0]
      const daysAgo = Math.max(0, Number(((now - top.dt) / (1000 * 60 * 60 * 24)).toFixed(1)))
      latestOmni = {
        file: top.masterFile !== '—' ? top.masterFile : `${top.releaseLabel} (${top.effectiveDateStr})`,
        compiledAt: top.effectiveDateStr,
        daysAgo,
        runtime: top.runtime || '—',
      }
    }

    if (meta.lastPublished) {
      const pubDate = parseDateValue(meta.lastPublished)
      if (pubDate && (!latestOmni || pubDate.getTime() >= parseDateValue(latestOmni.compiledAt)?.getTime())) {
        const pubDaysAgo = Math.max(0, Number(((now - pubDate) / (1000 * 60 * 60 * 24)).toFixed(1)))
        latestOmni = {
          file: latestOmni?.file || `Published (${meta.lastPublished})`,
          compiledAt: meta.lastPublished,
          daysAgo: pubDaysAgo,
          runtime: meta.lastPublishedRuntime || latestOmni?.runtime || '—',
        }
      }
    }

    const totalRuntimeSeconds = seriesEpisodes.reduce((sum, e) => sum + parseDurationToSeconds(e.runtime), 0)
    const totalRuntimeFormatted = formatDuration(totalRuntimeSeconds)

    seriesSummaries.push({
      dirName,
      seriesCode,
      title,
      format: meta.format,
      status: meta.status,
      epRange,
      totalScenes,
      totalRuntimeFormatted,
      latestOmni,
      nextEpCode,
      notes: meta.notes,
    })
  }

  return { seriesSummaries, releases, episodes }
}

const generateReleaseLogMarkdown = (releases, episodes) => {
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
  md += `> **Last Synced:** \`${nowStr}\` via \`node studio/scripts/tracker.js\`  \n`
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

const generateTrackerMarkdown = (results) => {
  const nowStr = formatDate(new Date())
  const activeSeries = results
    .filter(r => r.status === 'ACTIVE')
    .sort((a, b) => {
      const aDays = a.latestOmni ? a.latestOmni.daysAgo : 999
      const bDays = b.latestOmni ? b.latestOmni.daysAgo : 999
      return bDays - aDays
    })

  const archivedSeries = results.filter(r => r.status !== 'ACTIVE')

  let md = `# 📊 Manhwa Recap Studio — Master Production & Release Tracker\n\n`
  md += `> **Last Auto-Synced:** \`${nowStr}\` via \`node studio/scripts/tracker.js\`  \n`
  md += `> **Persistent Ledger:** [RELEASE_LOG.md](file:///C:/Users/MIchaelangelo/Documents/My%20Brand/02_Ventures%20&%20Digital%20Products/Manhwa%20Recap%20Studio/01_Franchises/RELEASE_LOG.md) (survives local MP4/image deletion)  \n`
  md += `> **Trigger Skill:** \`/tracker\` (\`.agents/skills/manhwa-tracker/SKILL.md\`)\n\n`
  md += `---\n\n`
  md += `## 🔥 Active Production Priority Queue (Sorted by Longest Since Last Upload)\n\n`
  md += `| Priority | Series | Format | Completed on Disk | Total Scenes | Cumulative / SRT Runtime | Latest Omnibus Runtime | Last Compiled / Published | Time Since Upload | Next Up |\n`
  md += `| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |\n`

  activeSeries.forEach((s, idx) => {
    const badge = idx === 0 ? '🔥 **#1 (Overdue)**' : idx === 1 ? '⚡ **#2 (Due Soon)**' : `🟢 **#${idx + 1}**`
    const cumRuntime = s.totalRuntimeFormatted !== '—' ? `\`${s.totalRuntimeFormatted}\`` : '—'
    const runtime = s.latestOmni ? `\`${s.latestOmni.runtime}\`` : '—'
    const compiledAt = s.latestOmni ? `**${s.latestOmni.compiledAt}**` : 'Never'
    const daysStr = s.latestOmni ? `**${s.latestOmni.daysAgo} days ago**` : 'N/A'
    md += `| ${badge} | **${s.seriesCode}:** *${s.title}* | \`${s.format}\` | \`${s.epRange}\` | ${s.totalScenes.toLocaleString()} | ${cumRuntime} | ${runtime} | ${compiledAt} | ${daysStr} | **\`${s.nextEpCode}\`** |\n`
  })

  md += `\n---\n\n`
  md += `## 🧠 Active Brainstorming & Story Pivot Notes\n\n`
  for (const s of activeSeries) {
    md += `### 🎬 ${s.seriesCode}: *${s.title}* (Next: \`${s.nextEpCode}\`)\n`
    md += `- **Latest Master File:** \`${s.latestOmni ? s.latestOmni.file : 'None'}\` (${s.latestOmni ? s.latestOmni.runtime : 'N/A'})\n`
    md += `- **Current Direction / Notes:** ${s.notes || 'Standard progression per Series_Bible.md.'}\n\n`
  }

  md += `---\n\n`
  md += `## 🗄️ Completed & Archived Franchises\n\n`
  md += `| Series | Title | Status | Episodes on Disk | Notes |\n`
  md += `| :--- | :--- | :---: | :---: | :--- |\n`
  for (const s of archivedSeries) {
    const statusIcon = s.status === 'COMPLETED'
      ? '✅ **COMPLETED**'
      : s.status === 'PLANNING'
        ? '📝 **PLANNING**'
        : '🔴 **DROPPED**'
    md += `| **${s.seriesCode}** | *${s.title}* | ${statusIcon} | \`${s.epRange}\` | ${s.notes} |\n`
  }

  return md
}

const resolveSeriesDir = (query) => {
  const dirs = fs.readdirSync(FRANCHISES_DIR).filter(d => d.startsWith('Series_') && fs.statSync(path.join(FRANCHISES_DIR, d)).isDirectory())
  const exact = dirs.find(d => d.toLowerCase() === query.toLowerCase())
  if (exact) return exact
  const num = query.replace(/^Series_/i, '').padStart(2, '0')
  return dirs.find(d => d.startsWith(`Series_${num}_`)) || null
}

const getArgFlag = (args, flag) => {
  const idx = args.indexOf(flag)
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : null
}

const applyCliLogOverrides = (args) => {
  if (args[0] === '--log' && args.length >= 3) {
    const seriesDir = resolveSeriesDir(args[1])
    if (!seriesDir) throw new Error(`Unknown series: ${args[1]}`)
    const epNum = parseInt(args[2].replace(/^EP/i, ''), 10)
    if (isNaN(epNum)) throw new Error(`Invalid episode code: ${args[2]}`)
    const epCode = `EP${String(epNum).padStart(2, '0')}`

    const { releases, episodes } = loadReleaseLog()
    const key = `${seriesDir}::${epCode}`
    const existing = episodes.get(key) || {
      seriesDir,
      epCode,
      scenes: 0,
      finishedAt: '—',
      compiledAt: '—',
      runtime: '—',
      status: 'Finished',
    }

    const finishedAt = getArgFlag(args, '--finished')
    const compiledAt = getArgFlag(args, '--compiled')
    const runtime = getArgFlag(args, '--runtime')
    const scenes = getArgFlag(args, '--scenes')
    const status = getArgFlag(args, '--status')

    episodes.set(key, {
      ...existing,
      scenes: scenes !== null ? parseInt(scenes, 10) : existing.scenes,
      finishedAt: finishedAt || existing.finishedAt,
      compiledAt: compiledAt || existing.compiledAt,
      runtime: runtime || existing.runtime,
      status: status || (compiledAt ? 'Compiled' : existing.status),
    })

    fs.writeFileSync(RELEASE_LOG_FILE, generateReleaseLogMarkdown(releases, episodes), 'utf8')
  }

  if (args[0] === '--publish' && args.length >= 3) {
    const seriesDir = resolveSeriesDir(args[1])
    if (!seriesDir) throw new Error(`Unknown series: ${args[1]}`)
    const releaseLabel = args[2]
    const dateStr = getArgFlag(args, '--date') || formatDate(new Date()).slice(0, 10)
    const episodesRange = getArgFlag(args, '--episodes') || '—'
    const runtime = getArgFlag(args, '--runtime') || '—'
    const masterFile = getArgFlag(args, '--file') || '—'
    const notes = getArgFlag(args, '--notes') || '—'

    const { releases, episodes } = loadReleaseLog()
    const key = `${seriesDir}::${masterFile !== '—' ? masterFile : releaseLabel}`
    const existing = releases.get(key)
    releases.set(key, {
      seriesDir,
      releaseLabel,
      episodesRange: episodesRange !== '—' ? episodesRange : (existing?.episodesRange || '—'),
      compiledAt: existing?.compiledAt && existing.compiledAt !== '—' ? existing.compiledAt : dateStr,
      publishedAt: dateStr,
      runtime: runtime !== '—' ? runtime : (existing?.runtime || '—'),
      masterFile: masterFile !== '—' ? masterFile : (existing?.masterFile || '—'),
      notes: notes !== '—' ? notes : (existing?.notes || '—'),
    })

    fs.writeFileSync(RELEASE_LOG_FILE, generateReleaseLogMarkdown(releases, episodes), 'utf8')
  }
}

const main = () => {
  const args = process.argv.slice(2)
  if (args.length > 0) applyCliLogOverrides(args)

  const { seriesSummaries, releases, episodes } = syncAndScan()
  const releaseLogMd = generateReleaseLogMarkdown(releases, episodes)
  const trackerMd = generateTrackerMarkdown(seriesSummaries)

  fs.writeFileSync(RELEASE_LOG_FILE, releaseLogMd, 'utf8')
  fs.writeFileSync(TRACKER_FILE, trackerMd, 'utf8')

  console.log(trackerMd)
  console.log(`\n[RELEASE LOG SYNCED] -> ${RELEASE_LOG_FILE}`)
  console.log(`[TRACKER SYNCED] -> ${TRACKER_FILE}`)
}

main()
