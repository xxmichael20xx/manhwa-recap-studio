#!/usr/bin/env node
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { TtsService } from '../server/services/ttsService.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const args = process.argv.slice(2)
let scenePauseMs = 0
const positionalArgs = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--scene-pause' && args[i + 1]) {
    scenePauseMs = Math.max(0, Math.min(2000, parseInt(args[++i], 10) || 0))
  } else if (args[i].startsWith('--scene-pause=')) {
    scenePauseMs = Math.max(0, Math.min(2000, parseInt(args[i].split('=')[1], 10) || 0))
  } else if (!args[i].startsWith('--')) {
    positionalArgs.push(args[i])
  }
}
const franchiseId = positionalArgs[0] || 'Series_04_The_Billion_Year_Sovereign'
const episodeId = positionalArgs[1] || 'EP02_The_Campus_Appraisal_and_The_Celestial_Countdown'
let defaultBibleVoice = 'en-GB-RyanNeural'
try {
  const fJsonFile = path.resolve(__dirname, '../../01_Franchises', franchiseId, 'franchise.json')
  if (fs.existsSync(fJsonFile)) {
    const fj = JSON.parse(fs.readFileSync(fJsonFile, 'utf8'))
    if (fj.voice && fj.voice.id) defaultBibleVoice = fj.voice.id
  }
  const bibleFile = path.resolve(__dirname, '../../01_Franchises', franchiseId, '00_Series_Bible_and_Character_DNA/Series_Bible.md')
  if (fs.existsSync(bibleFile)) {
    const bText = fs.readFileSync(bibleFile, 'utf8')
    const m = bText.match(/<!--\s*STUDIO_BIBLE_DIRECTIVES_START\s*([\s\S]*?)\s*STUDIO_BIBLE_DIRECTIVES_END\s*-->/)
    if (m && m[1]) {
      const parsed = JSON.parse(m[1].trim())
      if (parsed.voiceId) defaultBibleVoice = parsed.voiceId
    }
  }
} catch (_) {}
const voice = positionalArgs[2] || defaultBibleVoice
const force = args.includes('--force')

console.log('='.repeat(78))
console.log('  MANHWA RECAP STUDIO — AUTOMATED EDGETTS EPISODE AUDIO SYNTHESIZER')
console.log('='.repeat(78))
console.log(`Franchise : ${franchiseId}`)
console.log(`Episode   : ${episodeId}`)
console.log(`Voice     : ${voice}`)
console.log(`Force     : ${force}`)
console.log(`Scene Gap : ${scenePauseMs > 0 ? `${scenePauseMs}ms breath pause` : '0ms (default)'}`)
console.log('-'.repeat(78))

try {
  const result = await TtsService.generateEpisodeAudio(franchiseId, episodeId, voice, { force, scenePauseMs })
  const epDir = path.resolve(__dirname, '../../01_Franchises', franchiseId, episodeId)
  const sceneDurations = {}
  for (const f of result.files || []) {
    const sKey = `IMG_${String(f.scene).padStart(3, '0')}`
    const durMs = f.effectiveDurationMs || f.durationMs || 0
    sceneDurations[sKey] = Number((durMs / 1000).toFixed(3))
  }
  const telemetryPath = path.join(epDir, 'audio_telemetry.json')
  const narrativeHash = await TtsService.computeNarrativeHash(franchiseId, episodeId)
  fs.writeFileSync(telemetryPath, JSON.stringify({
    franchiseId,
    episodeId,
    voiceId: result.voice || voice,
    totalDurationSeconds: Number(((result.totalDurationMs || 0) / 1000).toFixed(3)),
    generatedCount: result.generatedCount,
    narrativeHash,
    measuredAt: new Date().toISOString(),
    sceneDurations
  }, null, 2), 'utf-8')
  console.log('\n' + '='.repeat(78))
  console.log(`[SUCCESS] Episode Voiceover Synthesis Complete!`)
  console.log(`Scenes Synthesized : ${result.generatedCount}`)
  console.log(`Total Duration     : ${(result.totalDurationMs / 1000).toFixed(1)}s (${Math.floor(result.totalDurationMs / 60000)}m ${Math.round((result.totalDurationMs % 60000) / 1000)}s)`)
  console.log(`Subtitle Cues      : ${result.subtitleCount}`)
  console.log(`Master Audio Track : ${result.masterAudioFile}`)
  console.log(`Telemetry JSON     : ${telemetryPath}`)
  console.log('='.repeat(78))
  process.exit(0)
} catch (err) {
  console.error(`\x1b[31m[ERROR]\x1b[0m Failed to synthesize episode audio:`, err.message)
  process.exit(1)
}
