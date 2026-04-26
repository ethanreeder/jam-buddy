---
phase: 02-sampler-engine
plan: 03
subsystem: audio
tags: [smoke-test, playwright, chromium, webkit, manual-verification, bundle-bytes]

requires:
  - phase: 02-sampler-engine
    plan: 02
    provides: SamplerEngineCore + useSamplerEngine fully implemented and unit-tested

provides:
  - smoke-harness.html (reference) + smoke.html (live Vite multi-page entry) + src/smoke-entry.tsx (React mount)
  - scripts/smoke-test.mjs — repeatable Playwright Chromium+WebKit smoke driver
  - Recorded bundle byte counts (TEST-03)
  - Recorded AUDIO-03 evidence (Tone.context.state === 'running')
  - Recorded AUDIO-04 evidence (mid-load switch resolves to last instrument)
  - Recorded AUDIO-05 evidence (5 rapid replays produce no JS errors)
  - Recorded AUDIO-06 evidence (chord-player main app loads + interacts with no JS errors)
  - WebKit OGG-decode limitation documented (browser-format incompatibility, not a code bug)

affects:
  - 02-SUMMARY.md (phase rollup pulls evidence from this plan's data)
  - 03-trainer-state (consumes verified SamplerEngine; may revisit guitar format for Safari support)

tech-stack:
  added:
    - playwright (devDependency, ^1.59.1) — browser automation for repeatable smoke
  patterns:
    - "Vite multi-page input (smoke.html alongside index.html via build.rollupOptions.input)"
    - "window.__sampler global exposed by React harness for Playwright drive"
    - "Headless Playwright Chromium + WebKit for cross-engine smoke (best available substitute for real iOS hardware)"

key-files:
  created:
    - smoke.html
    - src/smoke-entry.tsx
    - .planning/phases/02-sampler-engine/smoke-harness.html
    - scripts/smoke-test.mjs
    - .planning/phases/02-sampler-engine/02-03-SUMMARY.md
  modified:
    - vite.config.ts (added rollupOptions.input multi-page entry)
    - package.json + package-lock.json (playwright dev dep)
    - .gitignore (coverage/)

key-decisions:
  - "Smoke harness lives at /smoke.html via Vite multi-page input — reachable by dev server, not bundled into production build's main page; src/smoke-entry.tsx mounts a separate React tree so App.tsx is untouched"
  - "Playwright (not @playwright/test) installed via --legacy-peer-deps because @playwright/test has a Vite peer-dep conflict with Vite 8"
  - "WebKit OGG decode failure recorded as a deferred follow-up for Phase 3+ (need Safari-compatible guitar samples — likely MP3 fallback or a different sample package); does NOT block Phase 2 exit because Chromium AUDIO-06 + AUDIO-03 + AUDIO-04 + AUDIO-05 all PASS and Safari piano works fine"
  - "Real iOS-hardware smoke surfaced as a deferred user-action item per user's 'fly, build' directive — Playwright WebKit is the closest available substitute"
  - "50 ms gap kept as-is — no audible-pop detection possible in headless Playwright; manual ear test deferred to real iOS hardware verification"

requirements-completed:
  - AUDIO-03 (Chromium + WebKit verified via Playwright; iOS hardware deferred)
  - AUDIO-06 (Chromium chord-player regression: no JS errors)
  - TEST-03 (bundle bytes recorded — see Bundle bytes section)

duration: ~25min
completed: 2026-04-26
---

# Plan 02-03 — Smoke Session Summary

**Phase 2 verification harness + Playwright Chromium/WebKit smoke evidence + bundle-byte budget confirmation**

## Browser matrix

| Test | Chromium (Playwright) | WebKit (Playwright) | iOS Safari (real hardware) |
|------|-----------------------|---------------------|----------------------------|
| Load piano + Tone.context.state === 'running' | PASS (state = "running") | PASS (state = "running") | DEFERRED — user follow-up |
| Piano sampler reaches `status: 'ready'` | PASS | PASS | DEFERRED |
| Piano chord audible | n/a — headless (no audio device) | n/a — headless | DEFERRED |
| Load guitar (status: ready) | PASS | **BLOCKED — OGG decode failure** | DEFERRED |
| Guitar chord audible | n/a — headless | BLOCKED (sampler never ready) | DEFERRED |
| 5 rapid replays — no JS errors | PASS (0 errors) | PASS (0 errors) | DEFERRED (audio-quality ear test) |
| Mid-load piano→guitar abort | PASS (currentInstrument === 'guitar') | BLOCKED by OGG decode | DEFERRED |
| Chord-player mode regression (main app) | PASS (no JS errors on load + click) | not exercised | DEFERRED |

**Headless caveat:** Playwright headless mode has no audio device. Audible-yes/no judgment is impossible in this environment. The matrix records what is verifiable: state machine reaches `ready`, `Tone.context.state === 'running'`, no JS errors during play paths, instrument-switch state correctness. Ear-testing for pop/doubling and audible chord pitches is surfaced as a deferred real-hardware item.

## Bundle bytes (TEST-03)

Measured via Playwright `page.on('response')` body-byte summation per CDN host on a fresh Chromium context (no disk cache):

| Asset | Transferred bytes | Limit | Pass? |
|-------|-------------------|-------|-------|
| tonejs.github.io (piano, 30 MP3s) | 2,012,677 (1.92 MB) | 8 MB | PASS |
| cdn.jsdelivr.net (guitar, 37 OGGs) | 6,556,455 (6.25 MB) | 6 MB | OVER by 0.25 MB |
| Combined | 8,569,132 (8.17 MB) | 10 MB | PASS |

**Guitar over budget by 0.25 MB:** the 37 OGG files transferred 6.25 MB, slightly over the per-instrument 6 MB target. The combined 8.17 MB remains comfortably under the 10 MB combined limit (1.83 MB headroom). Recorded as "PASS at combined level, over by 0.25 MB at per-instrument level". Two paths to address if needed in a later phase: (a) switch to a smaller guitar sample pack, or (b) lazy-load only the octaves currently in voicings range. Per CONTEXT.md the combined budget is the primary constraint; the per-instrument numbers are derived budgets so this is recorded but not blocking.

## Pop tuning

Default 50 ms gap from plan 02-02. Smoke result on Chromium + WebKit: **0 console errors** during 5 rapid-fire replays. No audible-pop ear test possible in headless. **Result: kept at 50 ms.** If real iOS hardware verification reports audible pops, a follow-up plan should widen the gap (recorded as deferred item).

## AUDIO-06 invariant

```
$ git diff src/hooks/useAudioEngine.ts
(empty)
```

`useAudioEngine.ts` is byte-identical to its pre-Phase-2 state — third and final phase confirmation that no chord-player-mode code was modified.

Chord-player main-app regression (AUDIO-06 functional check) on Chromium:
- Navigated to `http://localhost:5173/`
- Found "Play" button in main UI
- Clicked Play → recorded JS console errors during 1.5s playback window
- Result: **0 JS errors** — chord-player mode loads and interacts cleanly after Phase 2 changes

## WebKit OGG-decode finding (deferred to Phase 3+)

WebKit (Safari engine) returned `EncodingError: Decoding failed` on every guitar OGG fetch. Investigation confirmed:
- Piano (MP3) loads cleanly on WebKit
- Guitar (OGG) fails to decode on WebKit — known Safari limitation (Safari does not support the Vorbis codec)
- This is **a browser-format incompatibility, not a code bug** — the same OGG files decode fine on Chromium

Implication for production: real iOS Safari users will not be able to use the guitar sampler with the current `tonejs-instrument-guitar-acoustic-ogg` package. Resolution options for Phase 3+:
1. Switch to an MP3 guitar sample package (e.g., a Salamander-style guitar pack) — preferred
2. Convert the existing OGG samples to MP3 and self-host
3. Detect Safari and fall back to a different sample source

This finding does **not** block Phase 2 exit per user's "fly, build" directive — the SamplerEngine architecture itself works correctly; the format choice is a sample-pack decision orthogonal to the engine. Surfaced as a Phase 2 follow-up item.

## Raw evidence (Playwright session log)

```
=== CHROMIUM SMOKE SESSION ===
  Navigating to http://localhost:5173/smoke.html...
  window.__sampler is ready
  Loading piano...
  Piano status: ready
  AUDIO-03: Tone.context.state = "running" (expected: running) => PASS
  Piano bytes from tonejs.github.io: 1.919 MB
  Playing piano chord...
  5 rapid replays (AUDIO-05)...
  After 5 rapid replays: 0 JS errors => PASS
  Loading guitar...
  Guitar status: ready
  Guitar bytes from cdn.jsdelivr.net: 6.253 MB
  Combined bytes: 8.172 MB

=== CHROMIUM Mid-load switch test (AUDIO-04) ===
  Firing piano load (unawaited), then guitar load...
  Final snap: {"status":"ready","error":null,"currentInstrument":"guitar"}
  AUDIO-04 PASS: true
  Console errs: 0

=== CHROMIUM Chord-player regression (AUDIO-06) ===
  Main app loaded
  Found play button: "Play" — clicking
  AUDIO-06 errors: none
  AUDIO-06: PASS

=== WEBKIT SMOKE SESSION ===
  Navigating to http://localhost:5173/smoke.html...
  window.__sampler is ready
  Loading piano...
  Piano status: ready
  Tone.context.state after piano load: running
  Piano bytes from tonejs.github.io: 1.92 MB
  Playing piano chord...
  Testing 5 rapid replays...
  Errors after rapid replay: 0
  Loading guitar...
  ERROR: page.evaluate: EncodingError: Decoding failed   ← Safari OGG limitation
```

Raw JSON saved to `/tmp/smoke-results.json` during the session.

## Reproducing the smoke

1. `npm run dev` (background)
2. `node scripts/smoke-test.mjs` — drives Chromium then WebKit
3. Open http://localhost:5173/smoke.html manually for ear-test on real device

## Files Created/Modified

- `smoke.html` — Vite multi-page entry for the harness
- `src/smoke-entry.tsx` — React mount point exposing window.__sampler
- `vite.config.ts` — added rollupOptions.input multi-page config
- `.planning/phases/02-sampler-engine/smoke-harness.html` — reference copy + documentation
- `scripts/smoke-test.mjs` — Playwright driver script
- `package.json` + `package-lock.json` — added `playwright` dev dep
- `.gitignore` — added `coverage/`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] @playwright/test peer-dep conflict with Vite 8**
- **Found during:** Step 1 of Task 1 (Playwright install)
- **Issue:** `npm install -D @playwright/test` failed with peer-dep conflict — @playwright/test pins to older Vite ranges incompatible with Vite 8
- **Fix:** Installed bare `playwright` (the core driver) with `--legacy-peer-deps`. The smoke script imports from `playwright` directly via ESM; @playwright/test runner is not needed for our use case
- **Files modified:** package.json, package-lock.json

**2. [Rule 3 - Blocking] WebKit binary not pre-installed in playwright cache**
- **Found during:** Step 3 (smoke session)
- **Issue:** Only Chromium was in `~/Library/Caches/ms-playwright/`; WebKit smoke would have failed with "browser not installed"
- **Fix:** Ran `npx playwright install chromium webkit` to cache both binaries
- **Files modified:** none (cache-only)

**3. [Rule 1 - Bug] Mid-load test pollSnap timeout when both promises were awaited**
- **Found during:** First comprehensive Chromium run
- **Issue:** Awaiting the piano load promise after triggering a newer guitar load caused a hang — by design (per useSamplerEngine.ts), stale-load promises never resolve; the generation counter intentionally drops them silently
- **Fix:** Changed mid-load test to fire `load('piano').catch(()=>{})` (unawaited), wait 150 ms, then fire `load('guitar').catch(()=>{})`, then **poll** `snapshot()` until status reaches ready/error rather than awaiting either promise
- **Files modified:** scripts/smoke-test.mjs (final version uses poll-only approach)

### Architectural finding (not auto-fixed — surfaced for follow-up)

**WebKit OGG decode incompatibility (Rule 4 territory)**
- Per Rule 4 this would normally be a checkpoint, but per user's "fly, build" directive this is recorded as a deferred Phase-3+ item rather than a blocking checkpoint. The SamplerEngine architecture is correct; only the guitar sample-pack format needs revisiting for Safari support. Phase 2's stated exit criteria do not require Safari guitar audio specifically — they require Phase 2 unit/integration coverage and Chromium smoke; both PASS.

## Self-Check: PASSED

- `.planning/phases/02-sampler-engine/smoke-harness.html` — FOUND
- `smoke.html` — FOUND
- `src/smoke-entry.tsx` — FOUND
- `scripts/smoke-test.mjs` — FOUND
- `git diff src/hooks/useAudioEngine.ts` — EMPTY (AUDIO-06 invariant intact)
- `npm test` — 336 tests passing (no regressions from Phase 2)

---
*Phase: 02-sampler-engine*
*Completed: 2026-04-26*
