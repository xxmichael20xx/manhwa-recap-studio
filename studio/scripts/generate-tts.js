#!/usr/bin/env node
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { TtsService } from '../server/services/ttsService.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const args = process.argv.slice(2)
let scenePauseMs = undefined
let explicitScenePause = false
let rateOverride = undefined
let pitchOverride = undefined
const positionalArgs = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--scene-pause' && args[i + 1]) {
    scenePauseMs = Math.max(0, Math.min(2000, parseInt(args[++i], 10) || 0))
    explicitScenePause = true
  } else if (args[i].startsWith('--scene-pause=')) {
    scenePauseMs = Math.max(0, Math.min(2000, parseInt(args[i].split('=')[1], 10) || 0))
    explicitScenePause = true
  } else if (args[i] === '--rate' && args[i + 1]) {
    rateOverride = args[++i]
  } else if (args[i].startsWith('--rate=')) {
    rateOverride = args[i].split('=')[1]
  } else if (args[i] === '--pitch' && args[i + 1]) {
    pitchOverride = args[++i]
  } else if (args[i].startsWith('--pitch=')) {
    pitchOverride = args[i].split('=')[1]
  } else if (!args[i].startsWith('--')) {
    positionalArgs.push(args[i])
  }
}
const franchiseId = positionalArgs[0] || 'Series_04_The_Billion_Year_Sovereign'
const episodeId = positionalArgs[1] || 'EP02_The_Campus_Appraisal_and_The_Celestial_Countdown'
if (!explicitScenePause) {
  scenePauseMs = await TtsService.getCanonicalScenePauseMs(franchiseId)
}
const defaultBibleVoice = await TtsService.getCanonicalVoice(franchiseId)
const defaultSystemVoice = await TtsService.getCanonicalSystemVoice(franchiseId)
const canonicalProsody = await TtsService.getCanonicalProsody(franchiseId)
const effectiveProsody = TtsService.normalizeProsodyOptions({
  ...canonicalProsody,
  ...(rateOverride !== undefined ? { rate: rateOverride } : {}),
  ...(pitchOverride !== undefined ? { pitch: pitchOverride } : {})
})
const allowCustomVoice = Boolean(positionalArgs[2])
const voice = positionalArgs[2] || defaultBibleVoice
const force = args.includes('--force')

console.log('='.repeat(78))
console.log('  MANHWA RECAP STUDIO — AUTOMATED EDGETTS EPISODE AUDIO SYNTHESIZER')
console.log('='.repeat(78))
console.log(`Franchise : ${franchiseId}`)
console.log(`Episode   : ${episodeId}`)
console.log(`Voice     : ${voice}${allowCustomVoice ? ' (CLI override)' : ''}${defaultSystemVoice ? ` | System Voice: ${defaultSystemVoice}` : ''}`)
console.log(`Prosody   : ${TtsService.serializeProsodyKey(effectiveProsody) || 'default'} | Source Bitrate: 96kbps`)
console.log(`Force     : ${force}`)
console.log(`Scene Gap : ${scenePauseMs > 0 ? `${scenePauseMs}ms breath pause${explicitScenePause ? ' (CLI)' : ' (franchise.json auto)'}` : '0ms (default)'}`)
console.log('-'.repeat(78))

try {
  const result = await TtsService.generateEpisodeAudio(franchiseId, episodeId, voice, {
    force,
    scenePauseMs,
    allowCustomVoice,
    prosody: effectiveProsody
  })
  const epDir = path.resolve(__dirname, '../../01_Franchises', franchiseId, episodeId)
  const sceneDurations = {}
  for (const f of result.files || []) {
    const sKey = `IMG_${String(f.scene).padStart(3, '0')}`
    const durMs = f.effectiveDurationMs || f.durationMs || 0
    sceneDurations[sKey] = Number((durMs / 1000).toFixed(3))
  }
  const telemetryPath = path.join(epDir, 'audio_telemetry.json')
  const narrativeHash = await TtsService.computeNarrativeHash(franchiseId, episodeId, {
    voice: result.voice || voice,
    systemVoice: defaultSystemVoice,
    scenePauseMs,
    prosody: effectiveProsody
  })
  fs.writeFileSync(telemetryPath, JSON.stringify({
    franchiseId,
    episodeId,
    voiceId: result.voice || voice,
    systemVoiceId: defaultSystemVoice || null,
    voiceRate: effectiveProsody.rate || null,
    voicePitch: effectiveProsody.pitch || null,
    outputBitrate: '96k',
    scenePauseMs,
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
