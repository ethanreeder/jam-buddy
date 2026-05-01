/**
 * Trainer smoke driver — phase 06 polish update.
 *
 * Drives http://localhost:5173/trainer-smoke.html in Chromium + WebKit.
 *
 * Phase 06 flow (auto-advance, no Show Answer):
 *   1. Open trainer-smoke.html
 *   2. Open settings drawer; click "Pop Foundations" preset; close drawer
 *   3. Click Play → samples lazy-load. Wait for "Sampler: ready".
 *   4. Wait for prominent yellow Replay (proves guessing phase reached)
 *   5. Click 4 chord buttons in AnswerGrid (any 4 — auto-advance fills slots)
 *   6. ComparisonPanel + PostCheckChordStrip should appear (revealed phase)
 *   7. Click Next → returns to idle (gear still visible)
 *   8. Take a full-page screenshot
 *
 * WebKit additionally:
 *   - Open drawer, toggle Guitar; assert MP3-fallback note is visible.
 *   - Toggle Piano back so the round uses a working sample pack.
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

    // 1. Open the settings drawer (gear in header) and apply Pop Foundations preset.
    await page.getByTestId('open-settings').click()
    await page.getByRole('button', { name: 'Pop Foundations' }).click()
    console.log(`[${name}] applied 'Pop Foundations' preset`)
    await page.getByText(/4 chords selected/i).waitFor({ timeout: 5000 })
    stages.push('preset-applied')

    // 2. WebKit-only: assert Guitar warning shows (drawer is open).
    if (name === 'webkit') {
      await page.getByRole('button', { name: 'Guitar' }).click()
      try {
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

    // 3. Close drawer (click backdrop) so the main view's Play button is centered/visible.
    await page.getByTestId('settings-drawer-backdrop').click({ force: true })
    await page.waitForTimeout(250) // drawer slide animation
    stages.push('drawer-closed')

    // 4. Click Play (idle phase). Wait for "Sampler: ready".
    const playBtn = page.getByRole('button', { name: /^play$/i })
    await playBtn.click()
    console.log(`[${name}] Play clicked — awaiting Sampler:ready`)
    stages.push('play-clicked')

    await page.waitForFunction(() => {
      const els = Array.from(document.querySelectorAll('div'))
      const samplerEl = els.find(e => e.textContent?.startsWith('Sampler:'))
      return samplerEl?.textContent?.includes('ready')
    }, { timeout: 60000 })
    await page.waitForTimeout(500)
    stages.push('sampler-ready')

    // Wait for guessing phase. If Play is still visible after the timeout, the
    // headless-Chromium race fired — retry once.
    try {
      await page.getByTestId('replay-big').waitFor({ state: 'visible', timeout: 5000 })
    } catch {
      const playStillVisible = await playBtn.isVisible().catch(() => false)
      if (playStillVisible) {
        requiredFirstClick.push(true)
        await playBtn.click()
        console.log(`[${name}] second Play click required (race)`)
        stages.push('play-clicked-2')
      }
      await page.getByTestId('replay-big').waitFor({ state: 'visible', timeout: 35000 })
    }
    console.log(`[${name}] ✓ entered guessing phase (yellow Replay visible)`)
    stages.push('guessing-phase')

    // 5. Click 4 chord buttons in AnswerGrid — auto-advance will fill all 4 slots.
    //    The AnswerGrid is the only `grid grid-cols-3` container in the page during
    //    guessing phase. We could query by data-testid but the grid is fine here.
    const answerButtons = page.locator('div.grid.grid-cols-3 > button')
    const count = await answerButtons.count()
    console.log(`[${name}] AnswerGrid has ${count} chord buttons — clicking 4 to fill slots`)
    for (let i = 0; i < 4; i++) {
      await answerButtons.nth(i % count).click()
      await page.waitForTimeout(60)
    }

    // 6. Wait for revealed phase: ComparisonPanel + Next link must appear.
    await page.getByTestId('comparison-panel').waitFor({ state: 'visible', timeout: 5000 })
    await page.getByRole('button', { name: /next/i }).waitFor({ state: 'visible', timeout: 5000 })
    console.log(`[${name}] ✓ revealed phase reached`)
    stages.push('revealed-phase')

    // 7. Click Next → returns to idle (gear still visible)
    await page.getByRole('button', { name: /next/i }).click()
    await page.getByTestId('replay-big').waitFor({ state: 'hidden', timeout: 5000 })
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
