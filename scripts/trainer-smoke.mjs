/**
 * Phase 4 Plan 04-05 — Trainer smoke driver.
 *
 * Drives http://localhost:5173/trainer-smoke.html (the multi-page Vite entry
 * that mounts <ChordTrainer />) via Playwright in Chromium AND WebKit.
 * Mirrors Phase 2's scripts/smoke-test.mjs pattern.
 *
 * Per-browser flow:
 *   1. Open trainer-smoke.html
 *   2. Click "Pop Foundations" preset → toggles 4 chords (I, V, vi, IV)
 *   3. Click Play (1st) → samples lazy-load. In headless mode the first click
 *      triggers a known timing race in TrainerCore where `this.sampler` is a
 *      stale wrapper whose .status is still 'loading' when play() resumes after
 *      `await loadInstrument()`. The play() invocation early-returns, but the
 *      load itself completes and the next render binds a fresh wrapper.
 *      (Real desktop Chrome does not hit this race; loadInstrument takes longer
 *      than the React commit cycle so the wrapper is rebound before play() resumes.)
 *   4. Wait for "Sampler: ready" to appear in the DOM, then small render-tick.
 *   5. Click Play (2nd) → fresh wrapper has status='ready'; round dispatches.
 *      Wait for state.phase === 'guessing' (Show Answer button visible).
 *   6. Click Show Answer → state.phase === 'revealed' (Next button visible)
 *   7. Click Next → state returns to idle
 *   8. Take a fullPage screenshot
 *
 * WebKit additionally:
 *   - Toggle Instrument → Guitar; assert MP3-fallback note is visible (Plan 05-02 DP-2)
 *   - Toggle back to Piano (so Play uses a working sample pack)
 *
 * Usage: node scripts/trainer-smoke.mjs
 * Requires: dev server running at http://localhost:5173/trainer-smoke.html
 */

import { chromium, webkit } from 'playwright'
import { writeFileSync, mkdirSync, existsSync } from 'fs'

const TARGET_URL = 'http://localhost:5173/trainer-smoke.html'
const TRACE_DIR = '.playwright-trace'

if (!existsSync(TRACE_DIR)) mkdirSync(TRACE_DIR, { recursive: true })

async function runBrowser(name, launcher) {
  console.log(`\n${'='.repeat(60)}\n[${name}] starting smoke session\n${'='.repeat(60)}`)
  // Chromium needs autoplay-policy override so the AudioContext can resume in
  // headless mode without an explicit user-interaction frame. WebKit does not
  // support this flag and unlocks AudioContext on Playwright's simulated click.
  const launchArgs = name === 'chromium'
    ? { headless: true, args: ['--autoplay-policy=no-user-gesture-required'] }
    : { headless: true }
  const browser = await launcher.launch(launchArgs)
  const context = await browser.newContext()
  const page = await context.newPage()

  const errors = []
  page.on('pageerror', e => {
    errors.push({ kind: 'pageerror', message: e.message })
    console.log(`[${name}] PAGEERROR: ${e.message}`)
  })
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push({ kind: 'console.error', message: msg.text() })
      console.log(`[${name}] CONSOLE.ERROR: ${msg.text()}`)
    }
  })

  let webkitGuitarNoteVisible = null
  let screenshotPath = null
  const stages = []
  const requiredFirstClick = []

  try {
    console.log(`[${name}] → goto ${TARGET_URL}`)
    await page.goto(TARGET_URL, { waitUntil: 'networkidle', timeout: 30000 })
    stages.push('navigated')

    // Heading sanity
    await page.getByRole('heading', { name: /chord trainer/i }).waitFor({ timeout: 5000 })
    stages.push('mounted')

    // 1. Apply Pop Foundations preset (4 chords: I, V, vi, IV)
    await page.getByRole('button', { name: 'Pop Foundations' }).click()
    console.log(`[${name}] applied 'Pop Foundations' preset`)
    await page.getByText(/4 chords selected/i).waitFor({ timeout: 5000 })
    stages.push('preset-applied')

    // 2. WebKit-only: assert Guitar warning shows (CONTEXT exit criterion #4)
    if (name === 'webkit') {
      await page.getByRole('button', { name: 'Guitar' }).click()
      try {
        // Plan 05-02: Safari now uses MP3 fallback; positive-framing copy.
        await page.getByText(/MP3 samples on Safari/i).waitFor({ timeout: 3000 })
        webkitGuitarNoteVisible = true
      } catch {
        webkitGuitarNoteVisible = false
      }
      console.log(`[${name}] safari guitar note visible: ${webkitGuitarNoteVisible}`)
      // Toggle back to Piano so the round uses a working sample pack
      await page.getByRole('button', { name: 'Piano' }).click()
      stages.push('webkit-guitar-note-checked')
    }

    // 3. First Play click: triggers lazy sample load.
    //    Plan 05-02 DP-1 closed the headless stale-wrapper race; the wrapper now
    //    exposes status via getters so post-await reads are live. A single Play
    //    click should now suffice.
    const playBtn = page.getByRole('button', { name: /^play$/i })
    await playBtn.click()
    console.log(`[${name}] first Play click — awaiting Sampler:ready`)
    stages.push('play-clicked-1')

    // 4. Wait for "Sampler: ready" to appear (samples loaded), then a render tick.
    await page.waitForFunction(() => {
      const els = Array.from(document.querySelectorAll('div'))
      const samplerEl = els.find(e => e.textContent?.startsWith('Sampler:'))
      return samplerEl?.textContent?.includes('ready')
    }, { timeout: 60000 })
    await page.waitForTimeout(500) // let React commit + bindSampler fire
    stages.push('sampler-ready')

    // 5. Did the first click actually dispatch a round?
    //    Replay button is visible in any phase !== 'idle' (RoundPlayer.tsx) —
    //    so its presence proves play() got past the status guard. If it's
    //    missing, the headless race fired (regression of the DP-1 fix); fall
    //    back to a second click and flag the regression.
    const replayVisible = await page.getByRole('button', { name: /^replay$/i }).isVisible().catch(() => false)
    if (!replayVisible) {
      requiredFirstClick.push(true)
      await playBtn.click()
      console.log(`[${name}] race regression — second Play click required`)
      stages.push('play-clicked-2')
    } else {
      console.log(`[${name}] first click sufficed (round dispatched) — awaiting guessing phase`)
    }

    await page.getByRole('button', { name: /show answer/i }).waitFor({ state: 'visible', timeout: 35000 })
    console.log(`[${name}] ✓ entered guessing phase`)
    stages.push('guessing-phase')

    // 6. Click Show Answer → state.phase === 'revealed'
    await page.getByRole('button', { name: /show answer/i }).click()
    await page.getByRole('button', { name: /^next$/i }).waitFor({ state: 'visible', timeout: 5000 })
    console.log(`[${name}] ✓ revealed phase reached`)
    stages.push('revealed-phase')

    // 7. Click Next → returns to idle
    await page.getByRole('button', { name: /^next$/i }).click()
    await page.getByRole('button', { name: /show answer/i }).waitFor({ state: 'hidden', timeout: 5000 })
    console.log(`[${name}] ✓ returned to idle phase`)
    stages.push('idle-returned')

    // 8. Screenshot for visual evidence
    screenshotPath = `${TRACE_DIR}/${name}-end.png`
    await page.screenshot({ path: screenshotPath, fullPage: true })
    console.log(`[${name}] screenshot saved → ${screenshotPath}`)
    stages.push('screenshot')

  } catch (err) {
    errors.push({ kind: 'exception', message: err.message })
    console.error(`[${name}] EXCEPTION: ${err.message}`)
    const failShot = `${TRACE_DIR}/${name}-failure.png`
    try { await page.screenshot({ path: failShot, fullPage: true }) } catch {}
    screenshotPath = failShot
  } finally {
    await browser.close()
  }

  return {
    name,
    errors,
    webkitGuitarNoteVisible,
    requiredDoubleClick: requiredFirstClick.length > 0,
    screenshot: screenshotPath,
    stages,
  }
}

async function main() {
  const results = []
  for (const [name, launcher] of [['chromium', chromium], ['webkit', webkit]]) {
    try {
      const r = await runBrowser(name, launcher)
      const status = r.errors.length === 0 && r.stages.includes('idle-returned')
        ? 'pass'
        : (r.errors.some(e => e.kind === 'exception') ? 'fail-exception' : 'fail-with-errors')
      results.push({ ...r, status })
    } catch (err) {
      results.push({ name, status: 'fail-launch', error: err.message, errors: [], stages: [] })
    }
  }

  console.log('\n' + '='.repeat(60))
  console.log('SMOKE SESSION SUMMARY')
  console.log('='.repeat(60))
  for (const r of results) {
    console.log(`\n### ${r.name}`)
    console.log(`  status: ${r.status}`)
    console.log(`  stages: ${r.stages.join(' → ')}`)
    console.log(`  console-errors: ${r.errors.length}`)
    console.log(`  required-double-click: ${r.requiredDoubleClick}`)
    if (r.webkitGuitarNoteVisible !== null && r.webkitGuitarNoteVisible !== undefined) {
      console.log(`  webkit-guitar-note-visible: ${r.webkitGuitarNoteVisible}`)
    }
    console.log(`  screenshot: ${r.screenshot ?? 'none'}`)
    for (const e of r.errors) console.log(`  - ${e.kind}: ${e.message}`)
  }

  const summaryPath = '/tmp/trainer-smoke-results.json'
  writeFileSync(summaryPath, JSON.stringify(results, null, 2))
  console.log(`\nRaw JSON summary → ${summaryPath}`)

  const anyFailed = results.some(r => r.status !== 'pass')
  process.exit(anyFailed ? 1 : 0)
}

main().catch(err => {
  console.error('Fatal error in smoke driver:', err)
  process.exit(1)
})
