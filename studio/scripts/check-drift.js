import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const STUDIO_ROOT = path.resolve(__dirname, '..')
const FRANCHISES_ROOT = path.resolve(STUDIO_ROOT, '..', '01_Franchises')

const [, , franchiseId, episodeId, ...flags] = process.argv
if (!franchiseId || !episodeId) {
  console.error('Usage: node scripts/check-drift.js <franchiseId> <episodeId> [--export]')
  process.exit(1)
}

const epDir = path.join(FRANCHISES_ROOT, franchiseId, episodeId)
const scriptPath = path.join(epDir, '01_Episode_Script.md')
const matrixPath = path.join(epDir, '02_Prompt_Matrix.md')
const audioDir = path.join(epDir, 'audio')
const imagesDir = path.join(epDir, 'images')

if (!fs.existsSync(scriptPath)) {
  console.error(`[ERROR] Missing script: ${scriptPath}`)
  process.exit(1)
}

const scriptLines = fs.readFileSync(scriptPath, 'utf-8').split(/\r?\n/)
const scenes = []
for (let i = 0; i < scriptLines.length; i++) {
  const m = scriptLines[i].trim().match(/^\[(IMG_\d{3})\]$/i)
  if (!m) continue
  const tag = m[1].toUpperCase()
  let spoken = ''
  for (let j = i + 1; j < Math.min(i + 6, scriptLines.length); j++) {
    const t = scriptLines[j].trim()
    if (!t || t.startsWith('<!--') || t.startsWith('#') || t.startsWith('>')) continue
    if (t.startsWith('[IMG_')) break
    spoken = t
    break
  }
  scenes.push({ tag, idx: parseInt(tag.replace('IMG_', ''), 10), spoken })
}

const scriptMtime = fs.statSync(scriptPath).mtimeMs
const matrixMtime = fs.existsSync(matrixPath) ? fs.statSync(matrixPath).mtimeMs : 0
const matrixText = fs.existsSync(matrixPath) ? fs.readFileSync(matrixPath, 'utf-8') : ''

// Map <narrative_sync> from 02_Prompt_Matrix.md
const matrixSyncMap = new Map()
const syncRe = /<scene\s+id="(IMG_\d{3})"[\s\S]*?<narrative_sync>([\s\S]*?)<\/narrative_sync>/gi
let sm
while ((sm = syncRe.exec(matrixText)) !== null) {
  matrixSyncMap.set(sm[1].toUpperCase(), sm[2].trim())
}

const audioStale = []
const matrixOutOfSync = []
const imageOlderThanMatrix = []

for (const sc of scenes) {
  const scTag = `SC${String(sc.idx).padStart(2, '0')}`
  const metaPath = path.join(audioDir, `${episodeId}_${scTag}.meta.json`)
  const mp3Path = path.join(audioDir, `${episodeId}_${scTag}.mp3`)
  if (fs.existsSync(metaPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'))
      const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim()
      if (meta.text && norm(meta.text) !== norm(sc.spoken)) {
        audioStale.push(sc.tag)
      } else if (meta.hash) {
        const curHash = crypto.createHash('md5').update(norm(sc.spoken)).digest('hex')
        if (meta.hash !== curHash && (!fs.existsSync(mp3Path) || fs.statSync(mp3Path).mtimeMs < scriptMtime)) {
          audioStale.push(sc.tag)
        }
      }
    } catch {
      audioStale.push(sc.tag)
    }
  } else if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).mtimeMs < scriptMtime) {
    audioStale.push(sc.tag)
  }

  const syncText = matrixSyncMap.get(sc.tag)
  if (syncText !== undefined && syncText.replace(/\s+/g, ' ').trim() !== sc.spoken.replace(/\s+/g, ' ').trim()) {
    matrixOutOfSync.push(sc.tag)
  }

  const imgPath = path.join(imagesDir, `${sc.tag}.jpg`)
  if (fs.existsSync(imgPath) && matrixMtime > 0 && fs.statSync(imgPath).mtimeMs < matrixMtime) {
    imageOlderThanMatrix.push(sc.tag)
  }
}

console.log('='.repeat(78))
console.log(`  NARRATIVE & ASSET DRIFT CHECKER — ${franchiseId} / ${episodeId}`)
console.log('='.repeat(78))
console.log(`Total Scenes       : ${scenes.length}`)
console.log(`Audio Text Drift   : ${audioStale.length}${audioStale.length ? ` -> ${audioStale.join(', ')}` : ' (0 stale)'}`)
console.log(`Matrix Sync Drift  : ${matrixOutOfSync.length}${matrixOutOfSync.length ? ` -> ${matrixOutOfSync.join(', ')}` : ' (0 stale)'}`)
console.log(`Images Older Matrix: ${imageOlderThanMatrix.length}${imageOlderThanMatrix.length ? ` -> ${imageOlderThanMatrix.slice(0, 12).join(', ')}${imageOlderThanMatrix.length > 12 ? '...' : ''}` : ' (0 stale)'}`)
console.log('='.repeat(78))

if (flags.includes('--export')) {
  const toExport = [...new Set([...matrixOutOfSync, ...audioStale])]
  if (toExport.length > 0) {
    execSync(`node scripts/export-fix-batch.js ${franchiseId} ${episodeId} ${toExport.join(',')}`, { cwd: STUDIO_ROOT, stdio: 'inherit' })
  } else {
    console.log('[OK] Zero drifted scenes to export.')
  }
}
