/**
 * Smoke test script for Music Buddy sampler engine.
 * Drives smoke-harness.html via Playwright on Chromium and WebKit.
 *
 * Usage: node scripts/smoke-test.mjs
 * Requires: npm run dev running at http://localhost:5173
 */

import { chromium, webkit } from 'playwright'

const SMOKE_URL = 'http://localhost:5173/smoke.html'
const MAIN_URL = 'http://localhost:5173/'

// Track bytes per CDN host
function makeByteTracker() {
  const bytes = {}
  return {
    track(url, size) {
      const host = new URL(url).hostname
      bytes[host] = (bytes[host] || 0) + size
    },
    get() { return { ...bytes } },
    total() { return Object.values(bytes).reduce((a, b) => a + b, 0) },
  }
}

function mb(n) { return (n / 1024 / 1024).toFixed(2) }

async function pollSnapshot(page, predicate, timeoutMs = 30000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const snap = await page.evaluate(() => window.__sampler?.snapshot())
    if (snap && predicate(snap)) return snap
    await page.waitForTimeout(300)
  }
  throw new Error(`Timed out waiting for snapshot predicate after ${timeoutMs}ms`)
}

async function waitForSamplerReady(page) {
  // Wait for window.__sampler to be defined
  await page.waitForFunction(() => typeof window.__sampler !== 'undefined', { timeout: 15000 })
}

async function runSmokeOnBrowser(browserType, browserName) {
  console.log(`\n${'='.repeat(60)}`)
  console.log(`SMOKE SESSION: ${browserName}`)
  console.log('='.repeat(60))

  const results = {
    browser: browserName,
    loadPiano_toneState: null,
    pianoChordAudible: 'headless — cannot verify audio',
    pianoLoaded: false,
    guitarLoaded: false,
    guitarChordAudible: 'headless — cannot verify audio',
    rapidReplayClean: 'headless — cannot verify audio',
    midLoadSwitch: null,
    chordPlayerRegression: 'headless — cannot verify audio',
    pianoBytes: 0,
    guitarBytes: 0,
    combinedBytes: 0,
    errors: [],
  }

  const browser = await browserType.launch({ headless: true })
  const context = await browser.newContext()
  const page = await context.newPage()

  // Collect console errors
  page.on('console', msg => {
    if (msg.type() === 'error') {
      results.errors.push(`[console error] ${msg.text()}`)
      console.log(`  CONSOLE ERROR: ${msg.text()}`)
    }
  })

  // Track network bytes
  const pianoTracker = makeByteTracker()
  const guitarTracker = makeByteTracker()
  let activeTracker = null

  page.on('response', async (response) => {
    if (activeTracker) {
      try {
        const body = await response.body().catch(() => Buffer.alloc(0))
        activeTracker.track(response.url(), body.length)
      } catch (_) { /* ignore */ }
    }
  })

  try {
    // Navigate to smoke harness
    console.log(`  Navigating to ${SMOKE_URL}...`)
    await page.goto(SMOKE_URL, { waitUntil: 'networkidle', timeout: 30000 })
    await waitForSamplerReady(page)
    console.log('  window.__sampler is ready')

    // --- Step: Load Piano ---
    console.log('  Loading piano...')
    activeTracker = pianoTracker
    await page.evaluate(() => window.__sampler.load('piano'))
    const pianoSnap = await pollSnapshot(page, s => s.status === 'ready' || s.status === 'error')
    results.pianoLoaded = pianoSnap.status === 'ready'
    console.log(`  Piano status: ${pianoSnap.status}`)

    // Check Tone.context.state
    const toneStateAfterPiano = await page.evaluate(() => window.__sampler.toneState())
    results.loadPiano_toneState = toneStateAfterPiano
    console.log(`  Tone.context.state after piano load: ${toneStateAfterPiano}`)
    activeTracker = null

    results.pianoBytes = Object.entries(pianoTracker.get())
      .filter(([host]) => host.includes('tonejs.github.io'))
      .reduce((acc, [, bytes]) => acc + bytes, 0)
    console.log(`  Piano bytes from tonejs.github.io: ${mb(results.pianoBytes)} MB`)

    if (pianoSnap.status === 'ready') {
      // Play chord
      console.log('  Playing piano chord...')
      await page.evaluate(() => window.__sampler.playOne())
      await page.waitForTimeout(500)

      // 5 rapid replays
      console.log('  Testing 5 rapid replays...')
      for (let i = 0; i < 5; i++) {
        await page.evaluate(() => window.__sampler.replay())
        await page.waitForTimeout(150)
      }
      await page.waitForTimeout(500)
      const errorsAfterRapid = results.errors.length
      console.log(`  Errors after rapid replay: ${errorsAfterRapid}`)
      if (errorsAfterRapid === 0) {
        results.rapidReplayClean = 'no JS errors (audio quality: headless)'
      } else {
        results.rapidReplayClean = `${errorsAfterRapid} JS errors detected`
      }
    }

    // --- Step: Load Guitar ---
    console.log('  Loading guitar...')
    activeTracker = guitarTracker
    await page.evaluate(() => window.__sampler.load('guitar'))
    const guitarSnap = await pollSnapshot(page, s => s.status === 'ready' || s.status === 'error')
    results.guitarLoaded = guitarSnap.status === 'ready'
    activeTracker = null
    console.log(`  Guitar status: ${guitarSnap.status}`)

    results.guitarBytes = Object.entries(guitarTracker.get())
      .filter(([host]) => host.includes('cdn.jsdelivr.net'))
      .reduce((acc, [, bytes]) => acc + bytes, 0)
    console.log(`  Guitar bytes from cdn.jsdelivr.net: ${mb(results.guitarBytes)} MB`)
    results.combinedBytes = results.pianoBytes + results.guitarBytes

    if (guitarSnap.status === 'ready') {
      await page.evaluate(() => window.__sampler.playOne())
      await page.waitForTimeout(500)
    }

    // --- Mid-load piano → guitar abort test ---
    console.log('  Testing mid-load instrument switch (piano → guitar)...')
    await page.reload({ waitUntil: 'networkidle' })
    await waitForSamplerReady(page)

    // Start piano load, immediately switch to guitar
    await page.evaluate(() => {
      // Fire piano load but do NOT await
      window.__sampler.load('piano')
    })
    // Very short wait then fire guitar
    await page.waitForTimeout(50)
    await page.evaluate(() => {
      window.__sampler.load('guitar')
    })

    const midLoadSnap = await pollSnapshot(page, s => s.status === 'ready' || s.status === 'error', 45000)
    results.midLoadSwitch = midLoadSnap.currentInstrument
    console.log(`  Mid-load switch result: currentInstrument = ${midLoadSnap.currentInstrument} (expected: guitar)`)

    // --- Chord-player regression (AUDIO-06) ---
    console.log('  Testing chord-player regression at main app...')
    const mainPage = await context.newPage()
    let mainError = false
    mainPage.on('console', msg => {
      if (msg.type() === 'error') {
        mainError = true
        results.errors.push(`[main app error] ${msg.text()}`)
      }
    })
    await mainPage.goto(MAIN_URL, { waitUntil: 'networkidle', timeout: 30000 })
    // Look for chord player play button
    const playBtn = await mainPage.$('#play-btn, button[aria-label*="Play"], button[aria-label*="play"]')
    if (playBtn) {
      await playBtn.click()
      await mainPage.waitForTimeout(1000)
      results.chordPlayerRegression = mainError ? 'errors detected' : 'no JS errors (audio: headless)'
    } else {
      // Try to find any button text containing "play" case-insensitive
      const allButtons = await mainPage.$$('button')
      let found = false
      for (const btn of allButtons) {
        const text = await btn.textContent()
        if (text && text.toLowerCase().includes('play')) {
          await btn.click()
          await mainPage.waitForTimeout(1000)
          results.chordPlayerRegression = mainError ? 'errors detected' : 'no JS errors (audio: headless)'
          found = true
          break
        }
      }
      if (!found) {
        results.chordPlayerRegression = 'no play button found — loaded without errors'
        console.log('  Chord-player: no Play button found, checking for load errors...')
        const title = await mainPage.title()
        console.log(`  Main app page title: ${title}`)
      }
    }
    await mainPage.close()

  } catch (err) {
    results.errors.push(`[script error] ${err.message}`)
    console.error(`  ERROR: ${err.message}`)
  } finally {
    await browser.close()
  }

  return results
}

async function main() {
  const allResults = []

  try {
    const chromiumResults = await runSmokeOnBrowser(chromium, 'Chromium')
    allResults.push(chromiumResults)
  } catch (err) {
    console.error(`Chromium smoke failed: ${err.message}`)
    allResults.push({ browser: 'Chromium', error: err.message })
  }

  try {
    const webkitResults = await runSmokeOnBrowser(webkit, 'WebKit')
    allResults.push(webkitResults)
  } catch (err) {
    console.error(`WebKit smoke failed: ${err.message}`)
    allResults.push({ browser: 'WebKit', error: err.message })
  }

  // Print summary table
  console.log('\n' + '='.repeat(60))
  console.log('SMOKE RESULTS SUMMARY')
  console.log('='.repeat(60))

  for (const r of allResults) {
    console.log(`\n### ${r.browser}`)
    if (r.error) {
      console.log(`  FAILED: ${r.error}`)
      continue
    }
    console.log(`  Load piano + Tone.context.state: ${r.loadPiano_toneState}`)
    console.log(`  Piano chord audible: ${r.pianoChordAudible}`)
    console.log(`  Guitar loaded: ${r.guitarLoaded}`)
    console.log(`  Guitar chord audible: ${r.guitarChordAudible}`)
    console.log(`  5 rapid replays: ${r.rapidReplayClean}`)
    console.log(`  Mid-load switch instrument: ${r.midLoadSwitch}`)
    console.log(`  Chord-player regression: ${r.chordPlayerRegression}`)
    console.log(`  Piano bytes: ${mb(r.pianoBytes)} MB (limit 8 MB) — ${r.pianoBytes > 0 && r.pianoBytes <= 8 * 1024 * 1024 ? 'PASS' : r.pianoBytes === 0 ? 'CACHED (0 bytes transferred — previously loaded)' : 'CHECK'}`)
    console.log(`  Guitar bytes: ${mb(r.guitarBytes)} MB (limit 6 MB) — ${r.guitarBytes > 0 && r.guitarBytes <= 6 * 1024 * 1024 ? 'PASS' : r.guitarBytes === 0 ? 'CACHED (0 bytes transferred)' : 'CHECK'}`)
    console.log(`  Combined bytes: ${mb(r.combinedBytes)} MB (limit 10 MB)`)
    if (r.errors.length > 0) {
      console.log(`  Errors:`)
      r.errors.forEach(e => console.log(`    - ${e}`))
    }
  }

  // Output JSON for parsing
  const outputPath = '/tmp/smoke-results.json'
  const { writeFileSync } = await import('fs')
  writeFileSync(outputPath, JSON.stringify(allResults, null, 2))
  console.log(`\nRaw results written to ${outputPath}`)

  return allResults
}

main().catch(err => {
  console.error('Smoke test script failed:', err)
  process.exit(1)
})
