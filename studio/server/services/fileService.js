import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'
import { AntiSlopValidator } from './antiSlopValidator.js'
import { ReleaseLogService } from './releaseLogService.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../../')
const franchisesDir = path.resolve(projectRoot, '01_Franchises')
const engineDir = path.resolve(projectRoot, '00_Engine')

export class FileService {
  static parseBibleDirectives(bibleContent = '') {
    if (!bibleContent) return null
    const match = String(bibleContent).match(/<!--\s*STUDIO_BIBLE_DIRECTIVES_START\s*([\s\S]*?)\s*STUDIO_BIBLE_DIRECTIVES_END\s*-->/)
    if (!match || !match[1]) return null
    try {
      return JSON.parse(match[1].trim())
    } catch (e) {
      console.warn('Failed to parse STUDIO_BIBLE_DIRECTIVES JSON block in Series_Bible.md:', e.message)
      return null
    }
  }

  static async getBibleDirectives(franchiseId) {
    try {
      const biblePath = path.join(franchisesDir, franchiseId, '00_Series_Bible_and_Character_DNA', 'Series_Bible.md')
      const bibleContent = await fs.readFile(biblePath, 'utf-8')
      const directives = FileService.parseBibleDirectives(bibleContent)
      if (directives) {
        if (!Array.isArray(directives.exampleEntities) || directives.exampleEntities.length === 0) {
          try {
            const charPath = path.join(franchisesDir, franchiseId, 'character_vault', 'characters.json')
            const charData = JSON.parse(await fs.readFile(charPath, 'utf-8'))
            if (Array.isArray(charData.characters)) {
              directives.exampleEntities = charData.characters
                .map(c => c.token || `@{${c.name}}`)
                .filter(Boolean)
                .slice(0, 7)
            }
          } catch (_) {}
        }
        return directives
      }
    } catch (_) {}
    return null
  }
  static async getFranchiseFormat(franchiseId) {
    try {
      const directives = await FileService.getBibleDirectives(franchiseId)
      if (directives?.format) return directives.format

      const charPath = path.join(franchisesDir, franchiseId, 'character_vault', 'characters.json')
      const rawVault = JSON.parse(await fs.readFile(charPath, 'utf-8').catch(() => '{}'))
      if (rawVault?.format) {
        return rawVault.format.includes('16:9') ? '16:9' : '9:16'
      }
    } catch (_) {}
    return '16:9'
  }

  static async getFranchises() {
    try {
      const releaseLog = await ReleaseLogService.loadLog()
      const trackerMeta = await ReleaseLogService.loadTrackerMeta()
      const entries = await fs.readdir(franchisesDir, { withFileTypes: true })
      const franchises = []

      for (const entry of entries) {
        if (entry.isDirectory()) {
          // Strictly ignore backup directories, hidden folders, and ephemerals
          if (entry.name.toLowerCase().includes('backup') || entry.name.startsWith('.') || entry.name.startsWith('_')) {
            continue
          }

          const franchisePath = path.join(franchisesDir, entry.name)
          const episodes = []
          let seriesBibleContent = ''
          let characterAnchor = ''

          // Check Series Bible
          const biblePath = path.join(franchisePath, '00_Series_Bible_and_Character_DNA', 'Series_Bible.md')
          try {
            seriesBibleContent = await fs.readFile(biblePath, 'utf-8')
            const anchorMatch = seriesBibleContent.match(/Prompt Anchor:\*{0,2}\s*`?([^`\r\n]+)`?/)
            if (anchorMatch) characterAnchor = anchorMatch[1].replace(/`|\*/g, '').trim()
          } catch (e) {
            // Bible might not exist yet
          }

          // Extract video format, pacing profile, and human-readable franchise title (prefer franchise.json)
          let franchiseDisplayName = entry.name.replace(/^Series_\d+_/, '').replace(/_/g, ' ')
          let videoFormat = 'Format 1: 9:16 Webtoon'
          let franchiseConfig = null
          try {
            const fJsonPath = path.join(franchisePath, 'franchise.json')
            if (fsSync.existsSync(fJsonPath)) {
              franchiseConfig = JSON.parse(await fs.readFile(fJsonPath, 'utf-8'))
              if (franchiseConfig?.title) franchiseDisplayName = franchiseConfig.title
              if (franchiseConfig?.format) {
                videoFormat = String(franchiseConfig.format).includes('16:9') ? 'Format 2: 16:9 Landscape' : 'Format 1: 9:16 Webtoon'
              }
            }
          } catch (_) {}

          const directives = FileService.parseBibleDirectives(seriesBibleContent)
          if (!franchiseConfig?.format && directives?.format) {
            videoFormat = directives.format.includes('16:9') ? 'Format 2: 16:9 Landscape' : 'Format 1: 9:16 Webtoon'
          }

          if (seriesBibleContent) {
            const titleMatch = seriesBibleContent.match(/Official Title:\*{0,2}\s*\*?([^\r\n*]+)\*?/) || seriesBibleContent.match(/^#\s+[ðŸ¹ðŸŽ¬âš”ï¸ðŸ”¥âš¡]?\s*Series\s+\d+:\s*([^\r\n]+)/m)
            if (titleMatch) {
              franchiseDisplayName = titleMatch[1].trim()
            }

            const formatMatch = !directives?.format && seriesBibleContent.match(/(?:Video\s+)?Format(?:\s+Tier)?:\*{0,2}\s*\*?([^\r\n*]+)\*?/i)
            if (formatMatch) {
              const rawFmt = formatMatch[1].trim()
              if (rawFmt.includes('16:9')) {
                videoFormat = 'Format 2: 16:9 Landscape'
              } else if (rawFmt.includes('9:16')) {
                videoFormat = 'Format 1: 9:16 Webtoon'
              } else {
                videoFormat = rawFmt
              }
            }
          }

          // Read Episodes
          const subEntries = await fs.readdir(franchisePath, { withFileTypes: true })
          for (const sub of subEntries) {
            if (sub.isDirectory() && sub.name.startsWith('EP')) {
              // Ignore backup episode folders
              if (sub.name.toLowerCase().includes('backup') || sub.name.startsWith('.')) {
                continue
              }

              const epPath = path.join(franchisePath, sub.name)
              let scriptContent = ''
              let promptMatrixContent = ''
              let audioCount = 0
              let audioDurationFormatted = null
              let audioDurationSeconds = 0

              try {
                scriptContent = await fs.readFile(path.join(epPath, '01_Episode_Script.md'), 'utf-8')
              } catch (e) {}

              try {
                promptMatrixContent = await fs.readFile(path.join(epPath, '02_Prompt_Matrix.md'), 'utf-8')
              } catch (e) {}

              try {
                const audioFiles = await fs.readdir(path.join(epPath, 'audio'))
                audioCount = audioFiles.filter(f => f.endsWith('.mp3') || f.endsWith('.wav')).length
                try {
                  const tData = JSON.parse(await fs.readFile(path.join(epPath, 'audio', 'audio_telemetry.json'), 'utf-8'))
                  audioDurationFormatted = tData.formattedDuration
                  audioDurationSeconds = tData.totalSeconds
                } catch (e) {}
              } catch (e) {}

              // Ignore empty scratch/temp episode directories that lack both script and prompt matrix
              if (!scriptContent && !promptMatrixContent) {
                continue
              }

              const audit = scriptContent ? AntiSlopValidator.auditScript(scriptContent) : null

              // Extract formatted episode title from script header if available
              let episodeDisplayName = sub.name.replace(/_/g, ' ')
              if (scriptContent) {
                // 1. Prioritise explicit Episode / EP title line anywhere in the header (e.g. "# Episode 04: ...", "## Episode 05: ...", "# EP01: ...")
                const explicitEpMatch = scriptContent.match(/^#{1,3}\s*(?:Episode\s+\d+|EP\d+)[:\sâ€“â€”-]+[^\r\n]+/im)
                if (explicitEpMatch) {
                  episodeDisplayName = explicitEpMatch[0].replace(/^#{1,3}\s*/, '').trim()
                } else {
                  // 2. Fallback to first level-1 markdown heading
                  const headingMatch = scriptContent.match(/^#\s+([^\r\n]+)/m)
                  if (headingMatch) {
                    episodeDisplayName = headingMatch[1].trim()
                  }
                }

                // 3. Defensive sanitisation: strip any surrogate emojis, orphaned surrogates, or replacement chars
                episodeDisplayName = episodeDisplayName
                  .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '') // Remove 4-byte surrogate emojis (like ðŸŽ¬)
                  .replace(/[\uD800-\uDFFF]/g, '')                // Remove orphaned low/high surrogates
                  .replace(/\uFFFD/g, '')                         // Remove replacement characters
                  .replace(/^[\s\-_:â€¢â€”â€“]+/, '')                   // Remove leading punctuation
                  .trim()
              }

              // Check for master compiled video on disk
              const masterVideoPath = path.join(epPath, 'video', '01_Episode_Master_1080p.mp4')
              let hasCompiledVideo = false
              let videoSizeFormatted = null

              try {
                const stat = await fs.stat(masterVideoPath)
                if (stat.size > 1024 * 1024) {
                  hasCompiledVideo = true
                  videoSizeFormatted = `${(stat.size / (1024 * 1024)).toFixed(1)} MB`
                }
              } catch (_) {}

              const scenesMatch = promptMatrixContent ? promptMatrixContent.match(/<scene id="/g) : null
              const scriptScenesMatch = scriptContent ? scriptContent.match(/\[IMG_\d+\]/g) : null
              const scenesCount = scenesMatch ? scenesMatch.length : (scriptScenesMatch ? scriptScenesMatch.length : 0)

              const epLog = ReleaseLogService.getEpisodeEntry(releaseLog, entry.name, sub.name)
              const isLoggedCompiled = Boolean(epLog?.isLoggedCompiled)
              const isLoggedDone = Boolean(epLog?.isLoggedDone)
              const isPrunedVideo = !hasCompiledVideo && isLoggedCompiled

              episodes.push({
                id: sub.name,
                name: episodeDisplayName,
                hasScript: !!scriptContent,
                hasPrompts: !!promptMatrixContent,
                hasCompiledVideo,
                isLoggedCompiled,
                isLoggedDone,
                isPrunedVideo,
                loggedStatus: epLog?.status || null,
                loggedCompiledAt: epLog?.compiledAt && epLog.compiledAt !== '—' ? epLog.compiledAt : null,
                loggedFinishedAt: epLog?.finishedAt && epLog.finishedAt !== '—' ? epLog.finishedAt : null,
                loggedRuntime: epLog?.runtime && epLog.runtime !== '—' ? epLog.runtime : null,
                videoSizeFormatted,
                audioCount,
                audioDurationFormatted,
                audioDurationSeconds,
                audit,
                scenesCount
              })
            }
          }

          franchises.push({
            id: entry.name,
            name: franchiseDisplayName,
            folder: entry.name,
            format: videoFormat,
            pacingProfile: franchiseConfig?.pacing_profile || 'classic_runic',
            pacing: franchiseConfig?.pacing || null,
            characterAnchor,
            tracker: ReleaseLogService.getSeriesTrackerSummary(releaseLog, trackerMeta, entry.name),
            bibleContent: seriesBibleContent,
            bibleDirectives: FileService.parseBibleDirectives(seriesBibleContent),
            episodes: episodes.sort((a, b) => a.id.localeCompare(b.id))
          })
        }
      }

      return franchises
    } catch (error) {
      console.error('Error reading franchises:', error)
      return []
    }
  }

  static async getEpisode(franchiseId, episodeId) {
    const epPath = path.join(franchisesDir, franchiseId, episodeId)
    const scriptPath = path.join(epPath, '01_Episode_Script.md')
    const promptPath = path.join(epPath, '02_Prompt_Matrix.md')
    const audioDir = path.join(epPath, 'audio')

    let script = ''
    let promptMatrix = ''
    let audioFiles = []

    try {
      script = await fs.readFile(scriptPath, 'utf-8')
    } catch (e) {}

    try {
      promptMatrix = await fs.readFile(promptPath, 'utf-8')
    } catch (e) {}

    try {
      const files = await fs.readdir(audioDir)
      audioFiles = files.filter(f => f.endsWith('.mp3') || f.endsWith('.wav'))
    } catch (e) {}

    const masterVideoPath = path.join(epPath, 'video', '01_Episode_Master_1080p.mp4')
    let hasCompiledVideo = false
    let videoStats = null
    try {
      const stat = await fs.stat(masterVideoPath)
      if (stat.size > 1024 * 1024) {
        hasCompiledVideo = true
        videoStats = { sizeBytes: stat.size, sizeFormatted: `${(stat.size / (1024 * 1024)).toFixed(1)} MB` }
      }
    } catch (_) {}

    let format = '9:16'
    try {
      const biblePath = path.join(franchisesDir, franchiseId, '00_Series_Bible_and_Character_DNA', 'Series_Bible.md')
      const bibleContent = await fs.readFile(biblePath, 'utf-8')
      const directives = FileService.parseBibleDirectives(bibleContent)
      if (directives?.format) {
        if (directives.format.includes('16:9')) format = '16:9'
        else if (directives.format.includes('9:16')) format = '9:16'
      } else {
        const formatMatch = bibleContent.match(/(?:Video\s+)?Format:\*{0,2}\s*\*?([^\r\n*]+)\*?/i)
      if (formatMatch) {
        if (formatMatch[1].includes('16:9')) format = '16:9'
        else if (formatMatch[1].includes('9:16')) format = '9:16'
      }
      }
    } catch (_) {}

    if (format !== '16:9') {
      try {
        const charPath = path.join(franchisesDir, franchiseId, 'character_vault', 'characters.json')
        const charData = JSON.parse(await fs.readFile(charPath, 'utf-8'))
        if (charData.format && charData.format.includes('16:9')) {
          format = '16:9'
        }
      } catch (_) {}
    }

    if (format !== '16:9' && promptMatrix) {
      const count16x9 = (promptMatrix.match(/16:9|1920x1080|horizontal\s+16:9/gi) || []).length
      const count9x16 = (promptMatrix.match(/9:16|1080x1920|vertical\s+9:16/gi) || []).length
      if (count16x9 > count9x16) {
        format = '16:9'
      }
    }

    const audit = script ? AntiSlopValidator.auditScript(script) : null
    let audioTelemetry = null
    try {
      audioTelemetry = JSON.parse(await fs.readFile(path.join(epPath, 'audio', 'audio_telemetry.json'), 'utf-8'))
    } catch (e) {}

    const releaseLog = await ReleaseLogService.loadLog()
    const epLog = ReleaseLogService.getEpisodeEntry(releaseLog, franchiseId, episodeId)
    const isLoggedCompiled = Boolean(epLog?.isLoggedCompiled)
    const isPrunedVideo = !hasCompiledVideo && isLoggedCompiled

    return {
      audioTelemetry,
      franchiseId,
      episodeId,
      script,
      promptMatrix,
      audioFiles,
      hasCompiledVideo,
      isLoggedCompiled,
      isPrunedVideo,
      loggedStatus: epLog?.status || null,
      loggedCompiledAt: epLog?.compiledAt && epLog.compiledAt !== '—' ? epLog.compiledAt : null,
      loggedRuntime: epLog?.runtime && epLog.runtime !== '—' ? epLog.runtime : null,
      videoStats,
      audit,
      format
    }
  }

  static async getHistoryDir(franchiseId, episodeId) {
    const historyDir = path.join(franchisesDir, franchiseId, episodeId, '.history')
    await fs.mkdir(historyDir, { recursive: true })
    return historyDir
  }

  static async getScriptHistory(franchiseId, episodeId) {
    const historyDir = await this.getHistoryDir(franchiseId, episodeId)
    const epPath = path.join(franchisesDir, franchiseId, episodeId)
    const scriptPath = path.join(epPath, '01_Episode_Script.md')

    let files = []
    try {
      files = await fs.readdir(historyDir)
    } catch (e) {
      files = []
    }

    // If no history exists yet, but current script exists, create an initial baseline snapshot
    if (files.filter(f => f.endsWith('.md')).length === 0) {
      try {
        const currentScript = await fs.readFile(scriptPath, 'utf-8')
        if (currentScript && currentScript.trim()) {
          const initialTimestamp = new Date().toISOString()
          const initialFile = `snapshot_${Date.now()}_initial.md`
          const contentWithMeta = `<!-- metadata: {"label": "Initial Baseline", "timestamp": "${initialTimestamp}"} -->\n${currentScript}`
          await fs.writeFile(path.join(historyDir, initialFile), contentWithMeta, 'utf-8')
          files = [initialFile]
        }
      } catch (e) {}
    }

    const mdFiles = files.filter(f => f.endsWith('.md'))
    const history = []

    for (const file of mdFiles) {
      const filePath = path.join(historyDir, file)
      try {
        const raw = await fs.readFile(filePath, 'utf-8')
        const stat = await fs.stat(filePath)
        
        let label = 'Snapshot'
        let timestamp = stat.mtime.toISOString()
        let cleanScript = raw

        // Extract metadata header if present
        const metaMatch = raw.match(/^<!--\s*metadata:\s*({.*?})\s*-->\r?\n?/)
        if (metaMatch) {
          try {
            const meta = JSON.parse(metaMatch[1])
            if (meta.label) label = meta.label
            if (meta.timestamp) timestamp = meta.timestamp
          } catch (err) {}
          cleanScript = raw.slice(metaMatch[0].length)
        }

        const audit = AntiSlopValidator.auditScript(cleanScript)

        history.push({
          filename: file,
          label,
          timestamp,
          wordCount: audit.wordCount,
          estimatedMinutes: audit.estimatedMinutes,
          overallScore: audit.overallScore,
          isAntiSlopCertified: audit.isAntiSlopCertified,
          scriptPreview: cleanScript.slice(0, 300) + (cleanScript.length > 300 ? '...' : '')
        })
      } catch (e) {
        console.error(`Error reading snapshot ${file}:`, e)
      }
    }

    // Sort descending by timestamp
    history.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    return history
  }

  static async createScriptSnapshot(franchiseId, episodeId, scriptContent, label = 'Manual Checkpoint') {
    const historyDir = await this.getHistoryDir(franchiseId, episodeId)
    const timestamp = new Date().toISOString()
    const safeLabel = label.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim() || 'Snapshot'
    const filename = `snapshot_${Date.now()}_${safeLabel.replace(/\s+/g, '_').toLowerCase()}.md`
    const contentWithMeta = `<!-- metadata: {"label": "${safeLabel}", "timestamp": "${timestamp}"} -->\n${scriptContent}`
    
    await fs.writeFile(path.join(historyDir, filename), contentWithMeta, 'utf-8')
    const audit = AntiSlopValidator.auditScript(scriptContent)

    return {
      success: true,
      snapshot: {
        filename,
        label: safeLabel,
        timestamp,
        wordCount: audit.wordCount,
        estimatedMinutes: audit.estimatedMinutes,
        overallScore: audit.overallScore,
        isAntiSlopCertified: audit.isAntiSlopCertified
      }
    }
  }

  static async restoreScriptSnapshot(franchiseId, episodeId, filename) {
    const historyDir = await this.getHistoryDir(franchiseId, episodeId)
    const snapshotPath = path.join(historyDir, filename)
    const epPath = path.join(franchisesDir, franchiseId, episodeId)
    const scriptPath = path.join(epPath, '01_Episode_Script.md')

    // Read the snapshot
    const raw = await fs.readFile(snapshotPath, 'utf-8')
    let cleanScript = raw
    const metaMatch = raw.match(/^<!--\s*metadata:\s*({.*?})\s*-->\r?\n?/)
    if (metaMatch) {
      cleanScript = raw.slice(metaMatch[0].length)
    }

    // Read current live script to create an automatic safety backup before overwriting
    try {
      const currentScript = await fs.readFile(scriptPath, 'utf-8')
      if (currentScript.trim() && currentScript.trim() !== cleanScript.trim()) {
        const backupTimestamp = new Date().toISOString()
        const backupFilename = `snapshot_${Date.now()}_pre_restore_backup.md`
        const backupContent = `<!-- metadata: {"label": "Auto-Backup Before Restoring ${filename}", "timestamp": "${backupTimestamp}"} -->\n${currentScript}`
        await fs.writeFile(path.join(historyDir, backupFilename), backupContent, 'utf-8')
      }
    } catch (e) {}

    // Overwrite live script
    await fs.writeFile(scriptPath, cleanScript, 'utf-8')
    const audit = AntiSlopValidator.auditScript(cleanScript)

    return {
      success: true,
      script: cleanScript,
      audit,
      restoredFrom: filename
    }
  }

  static async saveScript(franchiseId, episodeId, scriptContent, label = 'Auto-Save') {
    const epPath = path.join(franchisesDir, franchiseId, episodeId)
    await fs.mkdir(epPath, { recursive: true })
    const scriptPath = path.join(epPath, '01_Episode_Script.md')
    await fs.writeFile(scriptPath, scriptContent, 'utf-8')

    // Automatically create a snapshot on every save
    try {
      await this.createScriptSnapshot(franchiseId, episodeId, scriptContent, label || 'Auto-Save')
    } catch (e) {
      console.error('Snapshot creation failed during save:', e)
    }

    const audit = AntiSlopValidator.auditScript(scriptContent)
    return { success: true, audit }
  }

  static async generatePromptMatrix(franchiseId, episodeId, characterAnchor = '') {
    const epData = await this.getEpisode(franchiseId, episodeId)
    if (!epData.script) throw new Error('Episode script not found.')

    // Extract scenes and prompts from script
    const sceneRegex = /### Scene \d+: ([^\n]+) \(([^\)]+)\)[\s\S]*?(?:Prompt Tag:\s*([^\n]+)|Visual Prompt \[([^\]]+)\]:\s*([^\n]+))[\s\S]*?Voiceover:\s*([\s\S]*?)(?=(?:### Scene|\Z|## ðŸŽ™ï¸ Act))/g
    
    // Fallback simple line-by-line extractor for prompt tags
    const promptMatches = [...epData.script.matchAll(/Visual Prompt \[([^\]]+)\]:\s*\`?([^\`\n]+)\`?/g)]
    
    let markdownTable = `# ðŸ–¼ï¸ Episode Visual Prompt Matrix\n## Franchise: ${franchiseId.replace(/_/g, ' ')} | Episode: ${episodeId}\n\n`
    markdownTable += `> **Character Anchor:** \`${characterAnchor || 'Ethan Drake --cref [CHARACTER_URL] --cw 80'}\`\n\n`
    markdownTable += `| Tag | Midjourney / Fooocus Prompt String |\n| :--- | :--- |\n`

    if (promptMatches.length > 0) {
      for (const match of promptMatches) {
        const tag = `[${match[1]}]`
        const promptText = match[2].trim()
        markdownTable += `| \`${tag}\` | \`${promptText}\` |\n`
      }
    } else {
      // Auto-generate placeholder prompts based on acts
      markdownTable += `| \`[IMG_001]\` | \`manhwa webtoon style, high action webcomic panel, cinematic composition --ar 16:9 --style raw\` |\n`
    }

    const promptPath = path.join(franchisesDir, franchiseId, episodeId, '02_Prompt_Matrix.md')
    await fs.writeFile(promptPath, markdownTable, 'utf-8')

    return { success: true, promptMatrix: markdownTable }
  }

  static async getEngineDocuments() {
    try {
      const files = await fs.readdir(engineDir)
      const docs = []
      for (const file of files) {
        if (file.endsWith('.md')) {
          const content = await fs.readFile(path.join(engineDir, file), 'utf-8')
          docs.push({
            filename: file,
            title: file.replace(/^\d+_/, '').replace(/\.md$/, '').replace(/_/g, ' '),
            content
          })
        }
      }
      return docs
    } catch (e) {
      return []
    }
  }
}
