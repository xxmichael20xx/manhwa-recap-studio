#!/usr/bin/env node
import fs from 'fs/promises'
import fsSync from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'
import { TtsService } from '../server/services/ttsService.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '../../')

const DEFAULT_VARIANTS = [
  {
    slug: 'V1_AndrewMultilingual_WarmStoryteller',
    label: 'V1 — Warm Natural Storyteller (AndrewMultilingual)',
    voice: 'en-US-AndrewMultilingualNeural',
    prosody: { rate: '-4%' },
    scenePauseMs: 350,
    notes: 'Warm, conversational v2 Neural voice; easy to follow over 2h+ recaps.'
  },
  {
    slug: 'V2_BrianMultilingual_DeepCalm',
    label: 'V2 — Deep Calm Narrator (BrianMultilingual)',
    voice: 'en-US-BrianMultilingualNeural',
    prosody: { rate: '-4%', pitch: '-1Hz' },
    scenePauseMs: 350,
    notes: 'Deeper, relaxed audiobook cadence; low ear fatigue for long binge sessions.'
  },
  {
    slug: 'V3_Steffan_CrispRecap',
    label: 'V3 — Crisp Energetic Recap (Steffan)',
    voice: 'en-US-SteffanNeural',
    prosody: { rate: '-3%' },
    scenePauseMs: 350,
    notes: 'Clean, punchy articulation with recap momentum and zero Ryan clipping.'
  }
]

const BASELINE_VARIANTS = [
  {
    slug: 'V0_Current_Ryan_48k_0ms',
    label: 'V0 — Current Default Voice (Ryan, 48k, 0ms pause — Series 07-15)',
    voice: 'en-GB-RyanNeural',
    prosody: {},
    scenePauseMs: 0,
    format: OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
    notes: 'Current voice on Series 07, 08, 10, 11, 12, 13, 14, 15 (pre-upgrade 48k/0ms).'
  },
  {
    slug: 'V0b_Current_Christopher_48k_0ms',
    label: 'V0b — Current Legacy Voice (Christopher, 48k, 0ms pause — Series 04 & 09)',
    voice: 'en-US-ChristopherNeural',
    prosody: {},
    scenePauseMs: 0,
    format: OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
    notes: 'Current voice on Series 04 and Series 09 (pre-upgrade 48k/0ms).'
  }
]

const args = process.argv.slice(2)
let sceneCount = 4
let startScene = 1
let outDir = path.join(os.homedir(), 'Downloads', 'Voice_Benchmark')
const includeBaseline = args.includes('--include-baseline')
const baselineOnly = args.includes('--baseline-only')
const positional = []

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--scenes' && args[i + 1]) {
    sceneCount = Math.max(1, Math.min(10, parseInt(args[++i], 10) || 4))
  } else if (args[i] === '--start' && args[i + 1]) {
    startScene = Math.max(1, parseInt(args[++i], 10) || 1)
  } else if (args[i] === '--out' && args[i + 1]) {
    outDir = path.resolve(args[++i])
  } else if (!args[i].startsWith('--')) {
    positional.push(args[i])
  }
}

const franchiseId = positional[0] || 'Series_14_Crown_Fall_Bare_Handed_Overlord'
const episodeId = positional[1] || 'EP05_The_Ashen_Market'
const scriptPath = path.join(projectRoot, '01_Franchises', franchiseId, episodeId, '01_Episode_Script.md')

if (!fsSync.existsSync(scriptPath)) {
  console.error(`[ERROR] Script not found: ${scriptPath}`)
  process.exit(1)
}

function extractSpokenScenes(scriptContent, fromIdx, count) {
  const tagMatches = [...scriptContent.matchAll(/(?:^|\n)\s*\[(IMG_\d+)\]\s*([\s\S]*?)(?=(?:\n\s*\[IMG_\d+\]|$))/gi)]
  const scenes = []
  for (const m of tagMatches) {
    const tag = m[1].toUpperCase()
    const clean = TtsService.sanitizeSpokenSegment(
      m[2]
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/^#{1,6}\s+[^\n]+/gm, '')
        .replace(/^>\s+[^\n]+/gm, '')
        .replace(/\[END OF .*?\]/gi, '')
        .replace(/---+/g, '')
    )
    if (clean) scenes.push({ tag, text: clean })
  }
  return scenes.slice(fromIdx - 1, fromIdx - 1 + count)
}

async function synthesizeVariant(variant, scenes, targetDir) {
  const tmpDir = path.join(targetDir, `_tmp_${variant.slug}`)
  await fs.mkdir(tmpDir, { recursive: true })
  const prosody = TtsService.normalizeProsodyOptions(variant.prosody)
  const streamProsody = {
    rate: prosody.rate || '+0%',
    pitch: prosody.pitch || '+0Hz',
    volume: prosody.volume || '+0%'
  }
  const format = variant.format || OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3
  const sceneFiles = []
  let totalWords = 0
  let client = null

  const openClient = async () => {
    if (client) {
      try { client.close() } catch (_) {}
      client = null
    }
    const next = new MsEdgeTTS({ synthesisTimeoutMs: 25000 })
    await next.setMetadata(variant.voice, format, {
      wordBoundaryEnabled: true,
      sentenceBoundaryEnabled: true
    })
    client = next
    return client
  }

  try {
    await openClient()

    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i]
      let buf = null
      let scWords = 0
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const active = client || await openClient()
          const res = await active.toStream(sc.text, streamProsody)
          const chunks = []
          scWords = 0
          if (res.metadataStream) {
            res.metadataStream.on('data', d => {
              const matches = d.toString().match(/WordBoundary/g)
              if (matches) scWords += matches.length
            })
          }
          for await (const c of res.audioStream) chunks.push(c)
          buf = Buffer.concat(chunks)
          if (buf.length > 500) break
          throw new Error(`Incomplete audio buffer for ${variant.slug} ${sc.tag}`)
        } catch (err) {
          if (attempt === 3) throw err
          await new Promise(r => setTimeout(r, attempt * 1500))
          await openClient()
        }
      }
      totalWords += scWords
      const scFile = path.join(tmpDir, `${sc.tag}.mp3`)
      await fs.writeFile(scFile, buf)
      sceneFiles.push(scFile)
    }

    let pauseFile = null
    if (variant.scenePauseMs > 0) {
      pauseFile = path.join(tmpDir, `_pause_${variant.scenePauseMs}ms.mp3`)
      await TtsService.createSilenceAudioFile(pauseFile, variant.scenePauseMs)
    }

    const outPath = path.join(targetDir, `${variant.slug}.mp3`)
    await TtsService.concatenateAudioFiles(sceneFiles, outPath, pauseFile)
    const durationSec = await TtsService.getAudioDuration(outPath)
    const stat = await fs.stat(outPath)

    return {
      ...variant,
      filePath: outPath,
      durationSec: Number(durationSec.toFixed(2)),
      sizeKb: Number((stat.size / 1024).toFixed(1)),
      wordBoundaries: totalWords
    }
  } finally {
    if (client) {
      try { client.close() } catch (_) {}
    }
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
  }
}

const scriptContent = await fs.readFile(scriptPath, 'utf-8')
const scenes = extractSpokenScenes(scriptContent, startScene, sceneCount)
if (scenes.length === 0) {
  console.error('[ERROR] No spoken scenes extracted from script.')
  process.exit(1)
}

const variants = baselineOnly
  ? [...BASELINE_VARIANTS]
  : (includeBaseline ? [...BASELINE_VARIANTS, ...DEFAULT_VARIANTS] : [...DEFAULT_VARIANTS])

await fs.mkdir(outDir, { recursive: true })
console.log('='.repeat(76))
console.log('  MANHWA RECAP STUDIO — VOICE BENCHMARK GENERATOR (OPTION 1: 96k + PROSODY)')
console.log('='.repeat(76))
console.log(`Source : ${franchiseId} / ${episodeId} (${scenes.map(s => s.tag).join(', ')})`)
console.log(`Output : ${outDir}`)
console.log('-'.repeat(76))

const summary = []
for (const v of variants) {
  process.stdout.write(`Synthesizing ${v.slug} (${v.voice})... `)
  const res = await synthesizeVariant(v, scenes, outDir)
  summary.push(res)
  console.log(`DONE (${res.durationSec}s | ${res.sizeKb} KB | ${res.wordBoundaries} word cues)`)
}

const manifestPath = path.join(outDir, 'benchmark_manifest.json')
let existingVariants = []
if (baselineOnly && fsSync.existsSync(manifestPath)) {
  try {
    const prev = JSON.parse(await fs.readFile(manifestPath, 'utf-8'))
    if (Array.isArray(prev.variants)) {
      const newSlugs = new Set(summary.map(s => s.slug))
      existingVariants = prev.variants.filter(v => !newSlugs.has(v.slug))
    }
  } catch (_) {}
}
await fs.writeFile(manifestPath, JSON.stringify({
  generatedAt: new Date().toISOString(),
  source: { franchiseId, episodeId, scenes: scenes.map(s => s.tag) },
  variants: [...summary, ...existingVariants]
}, null, 2), 'utf-8')

console.log('-'.repeat(76))
console.log(`[SUCCESS] Generated ${summary.length} voice benchmark tracks -> ${outDir}`)
console.log(`Manifest: ${manifestPath}`)
process.exit(0)
