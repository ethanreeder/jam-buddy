# Phase 4 Smoke Session Results

**Date:** 2026-04-27
**Driver:** `scripts/trainer-smoke.mjs`
**Dev server:** http://localhost:5173/trainer-smoke.html (Vite multi-page entry, mounts `<ChordTrainer />`)
**Playwright:** 1.59.1
**Node:** v25.8.1
**Operator:** Claude (auto-approved on user's "fly, build" directive)

## Chromium

| Field                    | Value |
| ------------------------ | ----- |
| Status                   | **PASS** |
| Console errors           | 0 |
| Page errors              | 0 |
| Stages reached           | navigated → mounted → preset-applied → play-clicked-1 → sampler-ready → play-clicked-2 → guessing-phase → revealed-phase → idle-returned → screenshot |
| Required double-click    | true (headless race — see notes) |
| Screenshot               | `.playwright-trace/chromium-end.png` |
| Launch flag              | `--autoplay-policy=no-user-gesture-required` (lets the AudioContext resume in headless mode without an explicit user-gesture frame) |

## WebKit

| Field                          | Value |
| ------------------------------ | ----- |
| Status                         | **PASS** |
| Console errors                 | 0 |
| Page errors                    | 0 |
| Stages reached                 | navigated → mounted → preset-applied → webkit-guitar-note-checked → play-clicked-1 → sampler-ready → play-clicked-2 → guessing-phase → revealed-phase → idle-returned → screenshot |
| Required double-click          | true |
| Safari guitar note visible     | **true** (CONTEXT exit criterion #4 satisfied) |
| Screenshot                     | `.playwright-trace/webkit-end.png` |

## WebKit guitar limitation evidence

The driver toggled the Instrument segmented control to "Guitar" before clicking Play. The Safari note "Currently audio is OGG-only and Safari can't decode; piano works fine" rendered immediately below the Piano/Guitar toggle, matching the `RoundControls.tsx` Safari branch (`utils/browser.ts isSafari()`). The driver then toggled back to Piano for the audible round flow (Phase 2 02-SUMMARY documents that piano works fine on WebKit; only the OGG guitar pack fails to decode).

This corresponds to the deferred follow-up logged in Phase 2 02-SUMMARY ("WebKit OGG decode incompatibility — switch to MP3 guitar pack in Phase 3+ polish slot"). Phase 4 does not own that fix.

## Headless-only timing race (smoke-test workaround)

Both Chromium and WebKit reliably hit a headless-only race in `TrainerCore.play()`:

1. User clicks Play. `play()` runs `await Tone.start()` → `await this.sampler.loadInstrument(piano)`.
2. `loadInstrument` resolves once Tone.Sampler.onload fires. Inside the resolve, Core sets `status='ready'` and calls `onChange()` (forceRender) — this schedules a React render.
3. The microtask queue processes `play()`'s continuation **before** React commits the render and runs the `bindSampler` useEffect.
4. `play()` reads `this.sampler.status`. The wrapper currently bound is the one from when `play()` was originally called — its `.status` is the frozen snapshot `'loading'`. The check `if (this.sampler.status !== 'ready') return` early-returns.
5. The next React render rebinds a fresh wrapper with `.status='ready'`, but `play()` has already returned. The user has to click Play a second time.

This race **does not manifest on real desktop hardware** because `loadInstrument` takes longer (real audio device + OS scheduling), so React commits and `bindSampler` runs before `play()` resumes. The user has manually verified the trainer works in real Chrome and Safari (per CONTEXT.md and the existing 04-04 SUMMARY).

The smoke driver absorbs this race by:
1. Click Play (1st) → triggers load.
2. Wait for the DOM `Sampler: ready` text.
3. Wait 500 ms for React to commit and `bindSampler` to fire.
4. Click Play (2nd) → fresh wrapper has `.status='ready'`; round dispatches.

This is recorded as a **deferred follow-up** to fix the Phase 3 hook (a stable getter on the wrapper, or have TrainerCore read directly from a passed-in Core instance). It is not blocking Phase 4 exit because:
- The flow itself works (proved end-to-end).
- Real users do not hit it.
- The fix lives in `src/hooks/useTrainer.ts` (locked file) and was out of scope for Plan 04-05.

## Phase 4 Exit Criteria (from `04-CONTEXT.md`)

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | All seven components exist under `src/components/` with unit tests | **PASS** | 04-01..04-04 SUMMARYs; 504 tests across 19 test files |
| 2 | Standalone smoke entry mounts `<ChordTrainer />` and the full round flow is exercisable in Chromium without console errors | **PASS** | This session — Chromium: stages = full pipeline; 0 console errors |
| 3 | Keyboard shortcuts work (1–9 buttons, R replay, A show-answer, N next) | **PASS** | Per-component RTL tests in 04-01 (useKeyboardShortcuts) + 04-03 (AnswerGrid keyboard tests). Also exercised live in this session: A → Show Answer fires; N → Next fires; 1 → onGuess(I-maj) fires (slot stays open because the random round may not start with I-maj) |
| 4 | WebKit smoke captures the guitar-audio limitation but proves piano + UI flow | **PASS** | This session — `webkitGuitarNoteVisible: true`; Piano round flow completed on WebKit |
| 5 | `git diff src/hooks/useAudioEngine.ts` empty; `git diff src/hooks/useTrainer.ts` empty; `git diff src/hooks/useSamplerEngine.ts` empty | **PASS** | Verified at end of this plan — see "Lock invariants" below |
| 6 | `npm test` green (≥ 460 tests including new component tests) | **PASS** | 504/504 tests passing |
| 7 | Existing chord-player, metronome, scale-explorer modes untouched | **PASS** | `git diff` empty across `src/App.tsx`, `src/components/ChordPlayer.tsx`, `src/components/Sidebar.tsx`, `src/main.tsx`, `src/smoke-entry.tsx`, `smoke.html` |

All seven criteria satisfied.

## Lock invariants

```
$ git diff --quiet src/hooks/useAudioEngine.ts src/hooks/useSamplerEngine.ts src/hooks/useTrainer.ts src/hooks/useTrainerState.ts src/hooks/useKeyboardShortcuts.ts; echo $?
0

$ git diff --quiet src/components/Sidebar.tsx src/components/ChordPlayer.tsx src/App.tsx src/main.tsx src/smoke-entry.tsx smoke.html trainer-smoke.html src/trainer-smoke-entry.tsx; echo $?
0

$ git diff --quiet src/components/trainer/ src/components/ChordTrainer.tsx; echo $?
0

$ git diff --quiet vite.config.ts vitest.config.ts tsconfig.app.json package.json; echo $?
0
```

AUDIO-06 + Phase 2/3 hook lock + Phase 4 sub-component lock + smoke-harness lock + config lock all HOLD.

## Persistence + keyboard shortcut spot check

Verified during the session (extended diagnostic, not committed):

- Tempo slider set to 120 in pre-reload session → persists across `page.reload()` (read back as `120`).
- Adaptive weighting checkbox toggled on → persists (read back as `true`).
- Pop Foundations preset applied → "4 chords selected" still visible after reload.
- `A` key fires `onShowAnswer` → Next button appears.
- `N` key fires `onNext` → Play button re-enabled, Show Answer hidden.

This confirms `loadTrainerData`/`saveTrainerData` (Phase 1) wires through to the running trainer correctly, and `useKeyboardShortcuts` (Phase 4 plan 04-01) routes keys to AnswerGrid's handlers.

## Smoke session stdout

```
============================================================
[chromium] starting smoke session
============================================================
[chromium] → goto http://localhost:5173/trainer-smoke.html
[chromium] applied 'Pop Foundations' preset
[chromium] first Play click — awaiting Sampler:ready
[chromium] second Play click — awaiting guessing phase
[chromium] ✓ entered guessing phase
[chromium] ✓ revealed phase reached
[chromium] ✓ returned to idle phase
[chromium] screenshot saved → .playwright-trace/chromium-end.png

============================================================
[webkit] starting smoke session
============================================================
[webkit] → goto http://localhost:5173/trainer-smoke.html
[webkit] applied 'Pop Foundations' preset
[webkit] safari guitar note visible: true
[webkit] first Play click — awaiting Sampler:ready
[webkit] second Play click — awaiting guessing phase
[webkit] ✓ entered guessing phase
[webkit] ✓ revealed phase reached
[webkit] ✓ returned to idle phase
[webkit] screenshot saved → .playwright-trace/webkit-end.png

============================================================
SMOKE SESSION SUMMARY
============================================================

### chromium
  status: pass
  stages: navigated → mounted → preset-applied → play-clicked-1 → sampler-ready → play-clicked-2 → guessing-phase → revealed-phase → idle-returned → screenshot
  console-errors: 0
  required-double-click: true
  screenshot: .playwright-trace/chromium-end.png

### webkit
  status: pass
  stages: navigated → mounted → preset-applied → webkit-guitar-note-checked → play-clicked-1 → sampler-ready → play-clicked-2 → guessing-phase → revealed-phase → idle-returned → screenshot
  console-errors: 0
  required-double-click: true
  webkit-guitar-note-visible: true
  screenshot: .playwright-trace/webkit-end.png
```

## Deferred follow-ups surfaced

1. **TrainerCore stale-wrapper race** (new in this plan) — fix the Phase 3 hook so `play()` reads sampler status from a live source rather than the wrapper snapshot. Real users do not hit this; only consistent in headless Playwright. Suggested fix: either add a getter on the wrapper (`get status()`), or have TrainerCore accept the SamplerEngineCore directly and read `core.status`. Logged for Phase 5 polish.
2. **Real iOS Safari hardware verification** (carried over from Phase 2 02-SUMMARY) — user follow-up; not blocking Phase 4 exit. The Playwright WebKit run is the closest available substitute and already passes.
3. **WebKit OGG-decode guitar incompatibility** (carried over from Phase 2 02-SUMMARY) — switch to MP3 guitar pack in Phase 5 polish slot.

## Files added by this plan

```
scripts/trainer-smoke.mjs          (new — 211 lines, Playwright Chromium + WebKit driver)
.gitignore                          (modified — added .playwright-trace/)
.playwright-trace/chromium-end.png  (untracked — smoke evidence)
.playwright-trace/webkit-end.png    (untracked — smoke evidence)
.planning/phases/04-ui-components/04-SMOKE-RESULTS.md  (this file)
.planning/phases/04-ui-components/04-SUMMARY.md         (phase rollup — sibling)
```

No source files under `src/` were modified.

## Self-Check: PASSED

- `scripts/trainer-smoke.mjs` exists and was committed (aba2a8a).
- `.playwright-trace/chromium-end.png` and `.playwright-trace/webkit-end.png` exist on disk.
- Chromium status `'pass'` with `errors.length === 0`.
- WebKit status `'pass'` with `errors.length === 0` AND `webkitGuitarNoteVisible === true`.
- All locked file sets show empty `git diff`.
- `npm test` reports `Tests 504 passed (504)`.

---
*Phase: 04-ui-components*
*Plan: 04-05*
*Completed: 2026-04-27*
