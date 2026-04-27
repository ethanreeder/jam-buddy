/**
 * verify-sample-urls.mjs
 *
 * HEAD-fetches every URL in SAMPLE_MANIFESTS and asserts HTTP 200.
 * Exits 0 if all URLs return 200, non-zero if any fail.
 *
 * Usage: node scripts/verify-sample-urls.mjs
 */

// Note: We import via tsx-compatible path resolution.
// Since this is an .mjs file, we use a dynamic import with the compiled output.
// The samples.ts file must be transpiled or we use a workaround.

import { createRequire } from 'module'
import { execSync } from 'child_process'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import path from 'path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.join(__dirname, '..')

// Read and parse samples.ts directly to extract URL data without full transpilation
const samplesPath = path.join(projectRoot, 'src/training/samples.ts')
const content = readFileSync(samplesPath, 'utf8')

// Extract baseUrls and url maps by parsing the TypeScript source
// Piano baseUrl
const pianoBaseMatch = content.match(/piano:\s*\{[^}]*baseUrl:\s*'([^']+)'/)
const guitarBaseMatch = content.match(/guitar:\s*\{[^}]*baseUrl:\s*'([^']+)'/)
// MP3 fallback baseUrl (Plan 05-02 DP-2 — `export const GUITAR_MP3_MANIFEST = { ... }`)
const guitarMp3BaseMatch = content.match(/GUITAR_MP3_MANIFEST[^{]*\{[^}]*baseUrl:\s*'([^']+)'/)

if (!pianoBaseMatch || !guitarBaseMatch || !guitarMp3BaseMatch) {
  console.error('Could not parse baseUrl values from samples.ts')
  process.exit(2)
}

const pianoBase = pianoBaseMatch[1]
const guitarBase = guitarBaseMatch[1]
const guitarMp3Base = guitarMp3BaseMatch[1]

// Extract all URL entries as key-value pairs from the file content
// Match patterns like: 'A0': 'A0.mp3', or 'C#3': 'Cs3.ogg',
const urlEntryRegex = /'([^']+)':\s*'([^']+\.(?:mp3|ogg))'/g

const pianoUrls = []
const guitarUrls = []
const guitarMp3Urls = []

// Split content into sections at the three manifest markers.
// Order in samples.ts: SAMPLE_MANIFESTS = { piano: { ... }, guitar: { ... } }
// followed by GUITAR_MP3_MANIFEST = { ... }
const [pianoSection, restAfterPiano] = content.split(/guitar:\s*\{/)
const [guitarSection, mp3Section] = (restAfterPiano ?? '').split(/GUITAR_MP3_MANIFEST/)

const pianoMatches = [...pianoSection.matchAll(urlEntryRegex)]
for (const match of pianoMatches) {
  const value = match[2]
  if (value.endsWith('.mp3')) {
    pianoUrls.push({ key: match[1], filename: value })
  }
}

if (guitarSection) {
  const guitarMatches = [...guitarSection.matchAll(urlEntryRegex)]
  for (const match of guitarMatches) {
    const value = match[2]
    if (value.endsWith('.ogg')) {
      guitarUrls.push({ key: match[1], filename: value })
    }
  }
}

if (mp3Section) {
  const mp3Matches = [...mp3Section.matchAll(urlEntryRegex)]
  for (const match of mp3Matches) {
    const value = match[2]
    if (value.endsWith('.mp3')) {
      guitarMp3Urls.push({ key: match[1], filename: value })
    }
  }
}

const allUrls = [
  ...pianoUrls.map(({ key, filename }) => ({ instrument: 'piano', key, url: pianoBase + filename })),
  ...guitarUrls.map(({ key, filename }) => ({ instrument: 'guitar-ogg', key, url: guitarBase + filename })),
  ...guitarMp3Urls.map(({ key, filename }) => ({ instrument: 'guitar-mp3', key, url: guitarMp3Base + filename })),
]

console.log(`Verifying ${allUrls.length} URLs (${pianoUrls.length} piano + ${guitarUrls.length} guitar OGG + ${guitarMp3Urls.length} guitar MP3)...\n`)

let failures = 0

const results = await Promise.all(
  allUrls.map(async ({ instrument, key, url }) => {
    try {
      const response = await fetch(url, { method: 'HEAD' })
      return { instrument, key, url, status: response.status, ok: response.ok }
    } catch (err) {
      return { instrument, key, url, status: 0, ok: false, error: err.message }
    }
  })
)

for (const result of results) {
  if (result.ok) {
    console.log(`OK   ${result.instrument}/${result.key} → ${result.url}`)
  } else {
    console.error(`FAIL ${result.instrument}/${result.key} → ${result.url} [${result.status}${result.error ? ': ' + result.error : ''}]`)
    failures++
  }
}

console.log(`\n${results.length - failures}/${results.length} URLs OK`)

if (failures > 0) {
  console.error(`\n${failures} URL(s) FAILED — fix samples.ts before proceeding`)
  process.exit(1)
}

console.log('\nAll URLs verified OK.')
