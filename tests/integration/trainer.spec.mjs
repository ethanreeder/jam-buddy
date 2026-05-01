/**
 * Phase 5 integration test (phase 06 polish update).
 *
 * Drives the PRODUCTION app at http://localhost:5173/ (NOT trainer-smoke.html).
 * Proves the integration path Plan 05-01 wired: App.tsx → Sidebar.tsx → ChordTrainer.tsx.
 *
 * Phase 06 changes:
 *   - ChordSetPanel + RoundControls + StatsView now live inside a slide-in
 *     SettingsDrawer. Open it via the gear icon (data-testid="open-settings").
 *   - Show Answer is gone. To reach the revealed phase, click 4 AnswerGrid
 *     buttons — auto-advance fills the slots regardless of correctness.
 *   - Replay during guessing is a yellow card (data-testid="replay-big").
 *   - ComparisonPanel (data-testid="comparison-panel") is the revealed-phase
 *     landmark instead of "Show Answer" / Next.
 *
 * Runs Chromium only (per VALIDATION.md: "Chromium at gate; WebKit bonus").
 *
 * Requires: dev server running at http://localhost:5173/. Run `npm run dev` in a
 * separate terminal first, then `npm run test:e2e`.
 *
 * Flow:
 *   1.  Visit dev server URL
 *   2.  Verify sidebar shows all 4 modes
 *   3.  Click "Chord Trainer"
 *   4.  Verify ChordTrainer heading + gear icon
 *   5.  Open drawer, apply "Pop Foundations" preset (4 chords), close drawer
 *   6.  Click Play
 *   7.  Wait for guessing phase (yellow Replay visible)
 *   8.  Click 4 AnswerGrid chord buttons → auto-advance fills all 4 slots
 *   9.  ComparisonPanel + Next link appear
 *   10. Click Next → return to idle
 *   11. Reload the page
 *   12. Switch back to chord-trainer
 *   13. Open drawer, assert "4 chords selected" persisted (PERSIST-01)
 *   14. Switch to Chord Player — assert no regression / zero console errors
 */

import { chromium } from 'playwright'
import { mkdirSync, existsSync } from 'fs'

const TARGET_URL = 'http://localhost:5173/'
const TRACE_DIR = '.playwright-trace'

if (!existsSync(TRACE_DIR)) mkdirSync(TRACE_DIR, { recursive: true })

async function run() {
  console.log(`\n${'='.repeat(60)}\nPhase 6 integration test (Chromium)\n${'='.repeat(60)}`)

  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required'],
  })
  const context = await browser.newContext()
  const page = await context.newPage()

  const errors = []
  page.on('pageerror', e => {
    errors.push({ kind: 'pageerror', message: e.message })
    console.log(`PAGEERROR: ${e.message}`)
  })
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push({ kind: 'console.error', message: msg.text() })
      console.log(`CONSOLE.ERROR: ${msg.text()}`)
    }
  })

  let stepsCompleted = 0

  try {
    // STEP 1
    console.log(`→ goto ${TARGET_URL}`)
    await page.goto(TARGET_URL, { waitUntil: 'networkidle', timeout: 30000 })
    stepsCompleted = 1

    // STEP 2
    const sidebar = page.getByRole('complementary')
    for (const label of ['Chord Player', 'Metronome', 'Scale Explorer', 'Chord Trainer']) {
      await sidebar.getByRole('button', { name: new RegExp(label, 'i') }).waitFor({ timeout: 5000 })
    }
    console.log('✓ sidebar renders all 4 modes')
    stepsCompleted = 2

    // STEP 3
    await sidebar.getByRole('button', { name: /chord trainer/i }).click()
    stepsCompleted = 3

    // STEP 4
    await page.getByRole('heading', { name: /chord trainer/i }).waitFor({ timeout: 5000 })
    await page.getByTestId('open-settings').waitFor({ timeout: 5000 })
    console.log('✓ ChordTrainer route mounted')
    stepsCompleted = 4

    // STEP 5: Open drawer, apply preset, close drawer
    await page.getByTestId('open-settings').click()
    await page.getByRole('button', { name: 'Pop Foundations' }).click()
    await page.getByText(/4 chords selected/i).waitFor({ timeout: 5000 })
    console.log('✓ Pop Foundations preset applied (4 chords selected)')
    await page.getByTestId('settings-drawer-backdrop').click({ force: true })
    await page.waitForTimeout(250)
    stepsCompleted = 5

    // STEP 6: Click Play
    const playBtn = page.getByRole('button', { name: /^play$/i })
    await playBtn.click()
    console.log('→ Play clicked — awaiting sample load + round dispatch')
    stepsCompleted = 6

    // STEP 7: Wait for guessing phase. Allow up to 60s for first-time sample download.
    try {
      await page.getByTestId('replay-big').waitFor({ state: 'visible', timeout: 8000 })
    } catch {
      // Race regression fallback: if Play is still visible, click again.
      const playStillVisible = await playBtn.isVisible().catch(() => false)
      if (playStillVisible) {
        console.log('  Play still visible — second click required')
        await playBtn.click()
      }
      await page.getByTestId('replay-big').waitFor({ state: 'visible', timeout: 60000 })
    }
    console.log('✓ entered guessing phase (yellow Replay visible)')
    stepsCompleted = 7

    // STEP 8: Click 4 AnswerGrid buttons — auto-advance fills slots regardless of correctness.
    const answerButtons = page.locator('div.grid.grid-cols-3 > button')
    const count = await answerButtons.count()
    console.log(`  AnswerGrid has ${count} chord buttons — clicking 4 to fill slots`)
    for (let i = 0; i < 4; i++) {
      await answerButtons.nth(i % count).click()
      await page.waitForTimeout(60)
    }
    stepsCompleted = 8

    // STEP 9: ComparisonPanel + Next visible
    await page.getByTestId('comparison-panel').waitFor({ state: 'visible', timeout: 5000 })
    await page.getByRole('button', { name: /next/i }).waitFor({ state: 'visible', timeout: 5000 })
    console.log('✓ revealed phase reached (ComparisonPanel + Next)')
    stepsCompleted = 9

    // STEP 10: Click Next → idle
    await page.getByRole('button', { name: /next/i }).click()
    await page.getByTestId('replay-big').waitFor({ state: 'hidden', timeout: 5000 })
    console.log('✓ returned to idle phase')
    stepsCompleted = 10

    // STEP 11: Reload
    await page.reload({ waitUntil: 'networkidle' })
    console.log('→ page reloaded')
    stepsCompleted = 11

    // STEP 12: Switch back to chord-trainer
    const sidebarPostReload = page.getByRole('complementary')
    await sidebarPostReload.getByRole('button', { name: /chord trainer/i }).click()
    await page.getByRole('heading', { name: /chord trainer/i }).waitFor({ timeout: 5000 })
    stepsCompleted = 12

    // STEP 13: Open drawer, assert toggled chord set persisted
    await page.getByTestId('open-settings').click()
    await page.getByText(/4 chords selected/i).waitFor({ timeout: 5000 })
    console.log('✓ toggled chord set persisted across reload (PERSIST-01)')
    stepsCompleted = 13

    // STEP 14: Switch to "Chord Player" — no regression
    await page.getByTestId('settings-drawer-backdrop').click({ force: true })
    await page.waitForTimeout(250)
    await sidebarPostReload.getByRole('button', { name: /chord player/i }).click()
    await page.getByRole('heading', { name: /chord trainer/i }).waitFor({ state: 'hidden', timeout: 5000 })
    console.log('✓ switched to Chord Player without regression')
    stepsCompleted = 14

    const endShot = `${TRACE_DIR}/integration-end.png`
    await page.screenshot({ path: endShot, fullPage: true })
    console.log(`screenshot saved → ${endShot}`)

    if (errors.length > 0) {
      console.error('\nCONSOLE/PAGE ERRORS:', JSON.stringify(errors, null, 2))
      process.exit(1)
    }

    console.log(`\nPASS — all 14 steps green (${stepsCompleted}/14)`)
  } catch (err) {
    console.error(`\nFAIL at step ${stepsCompleted + 1}: ${err.message}`)
    const failShot = `${TRACE_DIR}/integration-failure.png`
    try {
      await page.screenshot({ path: failShot, fullPage: true })
      console.error(`failure screenshot → ${failShot}`)
    } catch {}
    process.exit(1)
  } finally {
    await browser.close()
  }
}

run().catch(e => {
  console.error('Fatal:', e)
  process.exit(1)
})
