---
phase: 05-integration
plan: 02
subsystem: audio
tags: [tone.js, sampler, mp3, ogg, safari, webkit, playwright, getter, react]

# Dependency graph
requires:
  - phase: 02-sampler-engine
    provides: SamplerEngineCore class + useSamplerEngine wrapper + SAMPLE_MANIFESTS shape
  - phase: 03-state-machine-round-player
    provides: TrainerCore.play() flow that awaits loadInstrument and reads sampler.status
  - phase: 04-ui-components
    provides: trainer-smoke harness, RoundControls Safari hint, isSafari helper
  - phase: 05-integration
    provides: ChordTrainer wired into App.tsx (Plan 05-01)
provides:
  - "GUITAR_MP3_MANIFEST + pickInstrumentManifest selector for Safari MP3 fallback (DP-2)"
  - "useSamplerEngine wrapper exposes status/error/currentInstrument as live getters (DP-1)"
  - "TrainerCore race-simulation tests asserting live-status read semantics"
  - "Smoke driver detects round dispatch via Replay-button visibility (single-click suffices)"
  - "isSafari(ua?: string) accepts an optional UA argument for deterministic testing"
affects: [05-03, post-v1-mobile-verification]

# Tech tracking
tech-stack:
  added:
    - "tonejs-instrument-guitar-acoustic-mp3@1.1.2 (CDN-hosted via jsDelivr — 37 MP3s)"
  patterns:
    - "React adapter exposes mutable engine fields via property getters (live reads, not snapshots)"
    - "UA-injectable feature-detection helpers for deterministic unit tests (isSafari(ua?))"
    - "Manifest-selector pattern: pickInstrumentManifest(instrument, ua) returns format-appropriate manifest"

key-files:
  created:
    - ".planning/phases/05-integration/05-02-smoke-results.json (Chromium + WebKit single-click evidence)"
  modified:
    - "src/training/samples.ts (GUITAR_MP3_MANIFEST + pickInstrumentManifest)"
    - "src/training/samples.test.ts (8 new tests — selector coverage + key-set equality)"
    - "src/hooks/useSamplerEngine.ts (wrapper getters + manifest-selector wiring)"
    - "src/hooks/useTrainer.test.ts (3 new race-simulation tests)"
    - "src/utils/browser.ts (isSafari now accepts optional UA arg)"
    - "src/components/trainer/RoundControls.tsx (Safari note rephrased — MP3 fallback positive framing)"
    - "src/components/trainer/RoundControls.test.tsx (Safari assertion updated to /MP3 samples on Safari/i)"
    - "scripts/trainer-smoke.mjs (Replay-button detection + new copy matcher)"
    - "scripts/verify-sample-urls.mjs (extended to HEAD-fetch the MP3 manifest)"

key-decisions:
  - "DP-1 fix uses Open Question option (a): wrapper-level property getters; TrainerCoreDeps shape unchanged, useTrainer.ts byte-identical"
  - "isSafari signature extended to isSafari(ua?: string) so the manifest selector can be unit-tested with hardcoded UA strings (no global stubbing required)"
  - "verify-sample-urls.mjs and scripts/trainer-smoke.mjs added to scope (deviation Rule 3 — blocking issues for test/automation completeness); plan listed neither in files_modified"
  - "Smoke driver detection of single-click success switched from Show-Answer-visibility (which triggers a false positive during the audio playback window) to Replay-button-visibility (proves state.phase !== 'idle' immediately after click)"

patterns-established:
  - "React-wrapper-as-live-view: when the underlying core holds mutable state, the wrapper returned per render exposes those fields via getters so consumers reading post-await still see the latest value (closes Pitfall 1 / stale-snapshot-after-await race)"
  - "MP3/OGG fallback selector keyed on UA — additive sample manifest (does not modify the existing OGG entry); piano is path-independent; the original SAMPLE_MANIFESTS export is unchanged"

requirements-completed: [DP-1, DP-2]

# Metrics
duration: 8min
completed: 2026-04-27
---

# Phase 5 Plan 02: Audio polish (DP-1 + DP-2) Summary

**Closed two deferred audio-subsystem items: TrainerCore now reads live sampler status via wrapper getters (single-click headless playback), and Safari/WebKit gets an MP3 guitar fallback (`tonejs-instrument-guitar-acoustic-mp3@1.1.2`) selected by an additive `pickInstrumentManifest(instrument, ua)` helper.**

## Performance

- **Duration:** 8 min
- **Started:** 2026-04-27T17:05:56Z
- **Completed:** 2026-04-27T17:14:48Z
- **Tasks:** 3
- **Files modified:** 10
- **Tests:** 524 passing (was 513 — +11: 8 selector + 3 race-simulation)

## Accomplishments

- **DP-1 closed:** `useSamplerEngine` now returns `{ get status(), get error(), get currentInstrument() }` via property getters. The wrapper, even when its object identity is captured by `TrainerCore.sampler`, reflects live `SamplerEngineCore` state on every read. `TrainerCore.play()` resuming after `await loadInstrument()` sees `status === 'ready'` immediately. `useTrainer.ts` was not modified — the fix is purely at the wrapper layer (Open Question option (a)).
- **DP-2 closed:** Safari/WebKit users on `guitar` instrument now load the MP3 sample pack from `cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-mp3@1.1.2/`. All 37 keys verified reachable via HEAD-fetch (`scripts/verify-sample-urls.mjs` extended to cover the MP3 manifest). Chrome/Firefox continue to load OGG (smaller). Piano is path-independent (already MP3).
- **Smoke driver evidence:** Both Chromium and WebKit now report `requiredDoubleClick: false` and reach the full `idle-returned` stage on a single Play click. WebKit additionally renders the new positive-framing Safari note (`webkit-guitar-note-visible: true`).

## Task Commits

Each task was committed atomically (TDD where applicable):

1. **Task 1 RED:** `df58ba8` test(05-02): add pickInstrumentManifest coverage (RED)
2. **Task 1 GREEN:** `c497e00` feat(05-02): add MP3 guitar fallback + pickInstrumentManifest selector (DP-2)
3. **Task 1 chore:** `78a45d3` chore(05-02): extend verify-sample-urls.mjs to cover MP3 manifest
4. **Task 2 tests:** `91e7c35` test(05-02): add TrainerCore race-simulation tests (DP-1)
5. **Task 2 fix:** `3dd1571` fix(05-02): expose live sampler status via wrapper getters (DP-1)
6. **Task 2 chore:** `716e46d` chore(05-02): update smoke driver to detect single-click round dispatch (DP-1 verified)
7. **Task 3:** `d22c7d8` feat(05-02): rephrase Safari note for MP3 fallback (positive framing)

## Files Created/Modified

- `src/training/samples.ts` — Adds `GUITAR_MP3_MANIFEST` (37 entries, MIT/CC-BY) and `pickInstrumentManifest(instrument, ua?)` selector. Imports `isSafari` from `../utils/browser`. The original `SAMPLE_MANIFESTS` export is unchanged.
- `src/training/samples.test.ts` — Adds an 8-test `describe('pickInstrumentManifest', …)` block: piano path-independence, OGG on Chrome/Firefox, MP3 on Safari + WebKit Playwright UA, set-equality between OGG and MP3 keys, default-UA argument doesn't throw.
- `src/hooks/useSamplerEngine.ts` — (1) Switches manifest lookup from `SAMPLE_MANIFESTS[instrument]` to `pickInstrumentManifest(instrument)`; (2) returns wrapper with `get status() / get error() / get currentInstrument()` getters delegating to `core` (was: snapshot fields).
- `src/hooks/useTrainer.test.ts` — Adds an `describe('DP-1 race-simulation: TrainerCore reads live sampler status', …)` block with 3 tests using a getter-backed fake sampler: race-resolves-during-await (playProgression IS called), regression (status stuck at 'loading' → playProgression NOT called), live currentInstrument propagation.
- `src/utils/browser.ts` — `isSafari` now accepts optional `ua` argument; defaults to `navigator.userAgent` when omitted. Existing `isSafari()` callers unchanged.
- `src/components/trainer/RoundControls.tsx` — Safari note rephrased from `"Currently audio is OGG-only and Safari can't decode; piano works fine"` to `"Guitar uses MP3 samples on Safari for full compatibility."`.
- `src/components/trainer/RoundControls.test.tsx` — Safari note assertions updated to match `/MP3 samples on Safari/i`.
- `scripts/trainer-smoke.mjs` — (1) WebKit guitar-note matcher updated to `/MP3 samples on Safari/i`; (2) round-dispatch detection switched from "Show Answer visible" (false-positive during audio window) to "Replay button visible" (proves `state.phase !== 'idle'` immediately).
- `scripts/verify-sample-urls.mjs` — Now also parses the `GUITAR_MP3_MANIFEST` block and HEAD-fetches all 37 MP3 URLs. Total verified: 104 (30 piano + 37 OGG + 37 MP3) — all return 200.
- `.planning/phases/05-integration/05-02-smoke-results.json` — Captured Chromium + WebKit single-click pass evidence.

## Smoke-driver evidence (single-click verification)

```json
[
  {
    "name": "chromium",
    "errors": [],
    "requiredDoubleClick": false,
    "stages": ["navigated", "mounted", "preset-applied", "play-clicked-1", "sampler-ready",
               "guessing-phase", "revealed-phase", "idle-returned", "screenshot"],
    "status": "pass"
  },
  {
    "name": "webkit",
    "errors": [],
    "webkitGuitarNoteVisible": true,
    "requiredDoubleClick": false,
    "stages": ["navigated", "mounted", "preset-applied", "webkit-guitar-note-checked",
               "play-clicked-1", "sampler-ready", "guessing-phase", "revealed-phase",
               "idle-returned", "screenshot"],
    "status": "pass"
  }
]
```

Both browsers: zero console errors, single Play click suffices, full transport flow exercised.

## Locked-files invariant

```
$ git diff --quiet HEAD~7 -- src/utils/nashville.ts src/components/ChordPlayer.tsx \
                              src/components/Metronome.tsx src/components/ScaleExplorer.tsx \
                              src/hooks/useAudioEngine.ts; echo $?
0
```

All five locked files byte-identical across Plan 05-02. AUDIO-06 + Phase 5 modifications-list scope intact.

`git diff src/hooks/useTrainer.ts` is also empty — DP-1 was solved purely at the wrapper layer (Open Question option (a)).

## Decisions Made

1. **DP-1 — Option (a) over option (b):** wrapper-level property getters. Single-call-site change inside `useSamplerEngine`'s React adapter; `SamplerEngine` interface unchanged; `TrainerCoreDeps` unchanged; `useTrainer.ts` unchanged. Validated by the new race-simulation tests (TrainerCore reads through whatever the wrapper exposes — the wrapper is now live-by-getter).
2. **`isSafari` extended to accept optional UA:** plan's interfaces section showed `isSafari(ua?: string)` — current implementation took no args. Extending it to accept a UA string is a minimal, additive change that lets `pickInstrumentManifest` be tested with hardcoded UA strings instead of stubbing globals. Existing call sites (`isSafari()` in RoundControls + 5 browser.test.ts cases) unchanged.
3. **Smoke-driver detection of single-click success:** the existing driver checked "Show Answer visible immediately after Sampler:ready" — but Show Answer only appears after AUDIO_FINISHED dispatches at the end of all chord bars (~12 s). That's well after Sampler:ready, so even a successful first click would fail the check and prompt a (no-op) second click. Switched to checking "Replay button visible" because RoundPlayer.tsx renders Replay whenever `state.phase !== 'idle'` — a direct, immediate signal that play() got past the status guard.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 — Blocking] Extended `isSafari` to accept an optional UA argument**
- **Found during:** Task 1 (writing pickInstrumentManifest tests)
- **Issue:** The plan's `pickInstrumentManifest(instrument, ua)` selector calls `isSafari(ua)`, but `src/utils/browser.ts`'s `isSafari` took no arguments — it always read `navigator.userAgent`. Tests with hardcoded UA strings (Chrome/Firefox/Safari/WebKit) would have required global stubbing.
- **Fix:** Added an optional `ua?: string` parameter. When omitted, falls back to `navigator.userAgent` (existing behavior — preserves the 5 existing browser.test.ts assertions and the RoundControls call site).
- **Files modified:** `src/utils/browser.ts`
- **Verification:** All 5 existing browser tests still pass; new selector tests can now drive UA-specific assertions deterministically.
- **Committed in:** `c497e00` (Task 1 GREEN)

**2. [Rule 3 — Blocking] Extended `scripts/verify-sample-urls.mjs` to cover the MP3 manifest**
- **Found during:** Task 1 (verifying success criterion "HEAD-fetch verifies all MP3 URLs are reachable")
- **Issue:** The plan's success criteria explicitly require HEAD-fetch verification of the MP3 manifest, but the verifier script only parsed `SAMPLE_MANIFESTS` (the legacy OGG/MP3 record) — it had no awareness of the new `GUITAR_MP3_MANIFEST` constant. `verify-sample-urls.mjs` was not in the plan's `files_modified`.
- **Fix:** Added a `GUITAR_MP3_MANIFEST` parse step (regex-based, mirrors the existing approach for `SAMPLE_MANIFESTS.guitar`); now verifies 104 URLs total (30 piano + 37 OGG + 37 MP3). All return 200.
- **Files modified:** `scripts/verify-sample-urls.mjs`
- **Verification:** `node scripts/verify-sample-urls.mjs` exits 0 and prints `104/104 URLs OK`.
- **Committed in:** `78a45d3` (separate chore commit so the production code change in `c497e00` stays surgical)

**3. [Rule 3 — Blocking] Replaced flaky single-click detection in `scripts/trainer-smoke.mjs`**
- **Found during:** Task 2 verification (running smoke driver post-DP-1-fix)
- **Issue:** After applying the DP-1 wrapper-getter fix, smoke driver still reported `requiredDoubleClick: true`. Root cause: the existing detection checked Show-Answer-button visibility ~500 ms after Sampler:ready, but Show Answer only appears in the 'guessing' phase — i.e. AFTER the audio finishes (~12 s). A successful first click leaves the UI in 'playing' phase for those 12 s, so the detection always saw "no Show Answer yet" and triggered a (no-op) second click.
- **Fix:** Switched to detecting Replay-button visibility, which `RoundPlayer.tsx` shows whenever `state.phase !== 'idle'` — an immediate signal that `play()` got past the status guard and dispatched PLAY. Also updated the WebKit guitar-note matcher to match the new MP3 copy.
- **Files modified:** `scripts/trainer-smoke.mjs`
- **Verification:** Re-running the smoke driver against the dev server now reports `requiredDoubleClick: false` for both Chromium and WebKit.
- **Committed in:** `716e46d` (separate chore commit)

**4. [Rule 3 — Blocking] Appended new tests to existing `useTrainer.test.ts` instead of creating a new file**
- **Found during:** Task 2 (writing race-simulation tests)
- **Issue:** Plan said "NEW test file `src/hooks/useTrainer.test.ts`" but that file already existed at 714 lines (Phase 3 deliverable, 77 active tests).
- **Fix:** Appended a new `describe('DP-1 race-simulation: ...', ...)` block at the bottom of the existing file. Self-contained: provides its own `makeLiveStatusSampler` factory and `makeCoreWithSampler` helper; doesn't touch the existing `mockSampler` or `makeCore` — so existing 77 tests are unaffected.
- **Files modified:** `src/hooks/useTrainer.test.ts`
- **Verification:** All 80 useTrainer tests pass (77 + 3 new); no flakiness.
- **Committed in:** `91e7c35` (Task 2 tests commit)

---

**Total deviations:** 4 auto-fixed (all Rule 3 — blocking issues for test/verification completeness)
**Impact on plan:** All four were necessary to satisfy the plan's stated success criteria. None of them change scope. The locked-files invariant is intact and `useTrainer.ts` is byte-identical (option (a) for DP-1 succeeded as predicted in Open Questions).

## Issues Encountered

- **Race-simulation tests passed against pre-fix TrainerCore** (per plan Step 4 fallback). Reason: `TrainerCore.play()` reads `this.sampler.status` via property access, which honors a getter when the wrapper exposes one. The "snapshot vs live" distinction is determined by the wrapper, not by TrainerCore. The wrapper getter fix in `useSamplerEngine.ts` provides the integration guarantee the unit tests assert. End-to-end verification was the smoke-driver run, where the production wrapper now flows live status to TrainerCore.

## User Setup Required

None — no external service configuration. Existing CDN-hosted sample packs (jsDelivr OGG + MP3) require no auth.

## Next Phase Readiness

**Plan 05-03 (next):**
- DP-3 (build cleanup — `tsc -b` errors): Already-known offenders include `_exhaustive: never` in `useTrainerState.ts` (line 99 — `error TS6133`) plus pre-existing test-file errors in `useSamplerEngine.test.ts`, `useTrainerState.test.ts`, `chordVocab.test.ts`, `persistence.test.ts`, `AnswerGrid.test.tsx`. None of these are touched by Plan 05-02 (no new tsc-b warnings on this plan's modified files).
- TEST-02 (Playwright integration test): The existing smoke-driver detection improvements (Replay-button visibility) are immediately reusable. Single-click flow is now reliable in headless across both Chromium and WebKit, so the integration test does not need the legacy two-click workaround.

**Open follow-ups (deferred):**
- Real iOS Safari hardware verification — user follow-up; not automatable.
- Real-hardware audible-MP3 confirmation on Safari — depends on the user-action above.

---

## Self-Check: PASSED

Verified before final commit:
- `.planning/phases/05-integration/05-02-SUMMARY.md` — FOUND
- `.planning/phases/05-integration/05-02-smoke-results.json` — FOUND
- `src/training/samples.ts`, `samples.test.ts` — FOUND
- `src/hooks/useSamplerEngine.ts`, `useTrainer.test.ts` — FOUND
- `src/utils/browser.ts`, `src/components/trainer/RoundControls.tsx`, `RoundControls.test.tsx` — FOUND
- `scripts/trainer-smoke.mjs`, `scripts/verify-sample-urls.mjs` — FOUND
- All 7 task commits present in `git log`: df58ba8, c497e00, 78a45d3, 91e7c35, 3dd1571, 716e46d, d22c7d8
- `npm test` — 524/524 passing (was 513 at plan entry; +11 net: 8 selector tests + 3 race-simulation tests)
- Locked-files invariant: `git diff --quiet HEAD~7 -- src/utils/nashville.ts src/components/ChordPlayer.tsx src/components/Metronome.tsx src/components/ScaleExplorer.tsx src/hooks/useAudioEngine.ts; echo $?` → 0
- `git diff src/hooks/useTrainer.ts` — empty (DP-1 fix lives entirely in `useSamplerEngine.ts`; option (a) succeeded)
- Smoke driver: `requiredDoubleClick: false` for both Chromium and WebKit; `webkitGuitarNoteVisible: true` (matches new MP3 copy)
- All 104 sample URLs HEAD-fetched 200 (30 piano + 37 OGG + 37 MP3)

---

*Phase: 05-integration*
*Completed: 2026-04-27*
