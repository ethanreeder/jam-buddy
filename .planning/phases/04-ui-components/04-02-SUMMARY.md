---
phase: 04-ui-components
plan: 02
subsystem: ui-components
tags: [react, rtl, jest-dom, user-event, jsdom, leaf-components, pure-prop, tailwind, vi.mock, vi.spyOn]

# Dependency graph
requires:
  - phase: 04-ui-components
    provides: plan 04-01 substrate (Vitest projects[] config, RTL/jest-dom/user-event/jsdom devDeps, src/test-setup.ts, src/utils/browser.ts)
  - phase: 03-state-machine-round-player
    provides: TrainerState type + Phase union + initialTrainerState (consumed read-only by RoundPlayer)
  - phase: 02-sampler-engine
    provides: SamplerStatus type (consumed read-only by RoundPlayer)
  - phase: 01-pure-domain
    provides: TrainerPrefs + defaults() (consumed by RoundControls); StatsStore + emptyStatsStore + recordOutcome + weakChords (consumed by StatsView); KEYS (consumed by RoundControls); chordLabel + parseChordKey (consumed by StatsView heatmap aggregation + weak-list bullets)
provides:
  - "src/components/trainer/RoundPlayer.tsx — stateless 4-button transport (Play/Replay/Show Answer/Next) + sampler status; visibility/disabled derived purely from props"
  - "src/components/trainer/RoundControls.tsx — stateless 7-control prefs editor (tonic preview, key mode + fixedKey, length slider, tempo slider, instrument, adaptive weighting, start on tonic); Safari note conditional via isSafari()"
  - "src/components/trainer/StatsView.tsx — stateless heatmap (per (degree, quality) aggregated over inversions) + weak-list + Reset button gated on window.confirm; exports accuracyColor helper for unit testability"
  - "Pattern: pure-prop leaf components — Pitfall 9 (composition hook lives only in ChordTrainer root); Pitfall 5 (literal Tailwind class strings only)"
  - "Pattern: vi.mock('../../utils/browser') with vi.mocked(isSafari).mockReturnValue toggling per test for environment-dependent rendering branches"
  - "Pattern: vi.spyOn(window, 'confirm').mockReturnValueOnce(true|false) for confirm-gated callbacks — both branches asserted in same suite"
affects: [04-04-chord-trainer-root]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Pure-prop leaf components: zero internal trainer state; edits flow exclusively through onChange(updater) callback returning prev → next prefs"
    - "Updater-shape assertion: invoke onChange.mock.calls[0][0] on the previous prefs and assert equality on the produced delta — guards against accidental partial-update bugs"
    - "Heatmap aggregation over inversions via Map<`${degree}:${quality}`, HeatmapEntry> — drops inversion at the heatmap layer per 04-RESEARCH.md Open Q recommendation; weak-list keeps full Chord with inversion"
    - "accuracyColor exported helper using literal Tailwind class strings (bg-zinc-700/bg-red-600/bg-yellow-500/bg-green-600) — Pitfall 5 protection for Tailwind JIT scanner"
    - "fireEvent.change for range input value changes (user-event v14's setSelectionRange model is awkward for sliders); userEvent.click for buttons/checkboxes"

key-files:
  created:
    - "src/components/trainer/RoundPlayer.tsx"
    - "src/components/trainer/RoundPlayer.test.tsx"
    - "src/components/trainer/RoundControls.tsx"
    - "src/components/trainer/RoundControls.test.tsx"
    - "src/components/trainer/StatsView.tsx"
    - "src/components/trainer/StatsView.test.tsx"
  modified: []

key-decisions:
  - "Test 6/7/8 in RoundPlayer.test.tsx split into sub-cases per phase (idle/guessing/revealed/hidden) for cleaner assertions — yields 11 tests total instead of the planned 9, all under one describe block with ANSWER-06 explicitly grouped"
  - "RoundControls Test 1 (tonic preview) split into 3 sub-cases (Off/Root/1-3-5-octave) for symmetry — yields 15 tests total instead of the planned 8"
  - "StatsView Test 4 (weak list — populated) refined to scope queries to the weak-list <ul> via container.querySelector('ul') because the heatmap cells AND weak-list items legitimately co-render the same chord labels (intentional design per 04-CONTEXT.md). Refinement is query-precision only; component behavior unchanged"
  - "accuracyColor signature kept as (correct, exposures) — boundary tests pin the exact thresholds (exposures<8, accuracy<0.5, accuracy<0.75, accuracy>=0.75) with 14 individual expect calls across 5 sub-tests"
  - "Heatmap key drops inversion (`${degree}:${quality}`) — exposed in deduplicated, sorted order (alphabetical by groupKey for stable rendering); cell label uses chordLabel on a representative inversion-0 Chord to avoid leaking inversion into the heatmap label"
  - "RoundControls slider tests use fireEvent.change rather than userEvent.type (user-event v14 keyboard-driven slider drag is fragile for range inputs in jsdom)"

requirements-completed: [ANSWER-06, STATS-05]

# Metrics
duration: ~9min
completed: 2026-04-27
---

# Phase 4 Plan 2: Leaf Components Cluster A (RoundPlayer + RoundControls + StatsView) Summary

**Three stateless leaf components built with full RTL/jest-dom/user-event coverage: RoundPlayer (ANSWER-06: Replay button visible in both 'guessing' and 'revealed' phases), RoundControls (7 prefs controls + Safari note), StatsView (STATS-05: heatmap aggregated over inversions + weak-list + Reset gated on window.confirm with both branches asserted) — 36 new component tests added; pure-prop contract intact (zero useTrainer composition-hook imports); AUDIO-06 + Phase 2/3 file-lock invariant holds.**

## Performance

- **Duration:** ~9 min (RED → GREEN cycles for 3 tasks executed sequentially with one test refinement)
- **Started:** 2026-04-26T23:50:57Z
- **Completed:** 2026-04-27T07:30:52Z (wall-clock includes a context-limit pause; active execution ~9 min)
- **Tasks:** 3 (each split RED + GREEN per `tdd="true"`)
- **Files created:** 6 (3 components + 3 test files); files modified: 0

## Accomplishments

- **RoundPlayer** (`src/components/trainer/RoundPlayer.tsx`, 77 lines): stateless transport surface — Play (disabled when `!canPlay || sampler.status === 'loading' || sampler.status === 'error'`), Replay (visible whenever `state.phase !== 'idle'` — covers both 'guessing' AND 'revealed' for ANSWER-06), Show Answer (only when `state.phase === 'guessing'`), Next (only when `state.phase === 'revealed'`); sampler.error surfaced verbatim in the DOM when `status === 'error'`.
- **RoundControls** (`src/components/trainer/RoundControls.tsx`, 178 lines): stateless prefs editor with 7 controls — tonic preview segmented (Off/Root/1-3-5-octave), key mode segmented (Fixed/Random) + 12-key picker grid when keyMode==='fixed', length range slider 2..8, tempo range slider 40..160 BPM, instrument segmented (Piano/Guitar) with conditional Safari OGG-decode note, adaptive weighting checkbox, start on tonic checkbox. Edits flow exclusively through the onChange(updater) callback — component owns no prefs state.
- **StatsView** (`src/components/trainer/StatsView.tsx`, 168 lines): stateless stats surface — accuracy heatmap (one cell per (degree, quality), aggregated over inversions per 04-RESEARCH.md Open Q recommendation), weak-chord list (full Chord with inversion preserved at this layer), Reset button gated on `window.confirm()`. Exports `accuracyColor(correct, exposures)` helper using literal Tailwind class strings.
- **Pitfall 9 (locked component contract):** `grep useTrainer src/components/trainer/{RoundPlayer,RoundControls,StatsView}.tsx` returns no value-import matches; only the legitimate type-only `import type { TrainerState } from '../../hooks/useTrainerState'` in RoundPlayer (the reducer module, not the composition hook).
- **AUDIO-06 + Phase 2/3 file-lock invariant intact:** `git diff` empty for `src/hooks/useAudioEngine.ts`, `src/hooks/useSamplerEngine.ts`, `src/hooks/useTrainer.ts`, `src/hooks/useTrainerState.ts`.
- Total test count attributable to this plan: **+36 component tests** (RoundPlayer 11, RoundControls 15, StatsView 10).

## Task Commits

Each task was split into RED + GREEN per the plan's `tdd="true"` flag and committed atomically:

1. **Task 1 RED:** failing tests for RoundPlayer (ANSWER-06) — `ac4d231` (test)
2. **Task 1 GREEN:** RoundPlayer implementation — `9469d02` (feat)
3. **Task 2 RED:** failing tests for RoundControls (7 controls) — `79dc607` (test)
4. **Task 2 GREEN:** RoundControls implementation — `c5fcc61` (feat)
5. **Task 3 RED:** failing tests for StatsView (STATS-05) — `92be7f4` (test)
6. **Task 3 GREEN:** StatsView implementation + Test-4 query-scope refinement — `8cee213` (feat)

## Test Counts Per Component

| Component      | Test File                                          | Count | Coverage Notes                                                                                                                                                    |
| -------------- | -------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RoundPlayer    | `src/components/trainer/RoundPlayer.test.tsx`      | 11    | Play accessible name + click; Play disabled (3 branches: !canPlay, loading, error); ANSWER-06 sub-suite (idle hidden, guessing visible+clickable, revealed visible+clickable); Show Answer guessing-only + click; Next revealed-only + click; sampler status text + verbatim error |
| RoundControls  | `src/components/trainer/RoundControls.test.tsx`    | 15    | Tonic preview 3 sub-cases (Off/Root/1-3-5-octave); Key mode 3 sub-cases (fixed shows picker, click D# sets fixedKey, click Random hides picker); Length slider 2..8 produces length=6; Tempo slider 40..160 produces tempo=120; Instrument 3 sub-cases (click Guitar, Safari note when isSafari()===true, absent when ===false); Adaptive weighting checkbox toggle; Start on tonic checkbox toggle; smoke render of all 7 controls with default TrainerPrefs |
| StatsView      | `src/components/trainer/StatsView.test.tsx`        | 10    | accuracyColor 5 sub-cases (zinc<8, red<50%, yellow 50-75%, green >=75%, boundary transitions at exactly 8/50%/75%); StatsView empty state; heatmap renders 1 cell per exposed (degree,quality) pair with correct color classes; weak-list scoped query; Reset confirm TRUE invokes onReset; Reset confirm FALSE does NOT invoke onReset |
| **Total**      |                                                    | **36** |                                                                                                                                                                   |

## ANSWER-06 Coverage Confirmation

REQ ANSWER-06 (Replay availability after submission/Show Answer reveal) is asserted explicitly in `RoundPlayer.test.tsx` under a dedicated `describe('ANSWER-06: Replay availability', ...)` block with 3 sub-tests:

1. **Replay hidden when state.phase === 'idle'** (negative case)
2. **Replay visible AND clickable when state.phase === 'guessing'** — `screen.getByRole('button', { name: /replay/i })` + `user.click(...)` → asserts onReplay spy called
3. **Replay visible AND clickable when state.phase === 'revealed'** — same pattern

Implementation derives Replay visibility purely from `state.phase !== 'idle'` (single boolean derivation in component) — guaranteed correct for any current and future phase that isn't idle.

## STATS-05 Coverage Confirmation

REQ STATS-05 (per-chord accuracy view + weak-chords list + reset path) is fully asserted in `StatsView.test.tsx`:

| Aspect                        | Test                                | Assertion                                                                                                |
| ----------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Per-chord accuracy heatmap    | Test 1 (heatmap render)             | 3 cells render for 3 exposed (degree, quality) pairs; each carries the correct accuracyColor class       |
| Per-chord accuracy color logic | accuracyColor 5 sub-tests           | All 4 thresholds + boundary cases (exposures=8, accuracy=50%, accuracy=75%) pinned                      |
| Weak-chords list — empty      | Test 3 (empty state)                | "No weak chords yet — keep practicing." renders                                                          |
| Weak-chords list — populated  | Test 4 (populated weak list)        | weak-list `<ul>` contains chordLabel(V:dom7:0)='V7' and chordLabel(IV:maj:0)='IV'; not 'I' (100% accurate) |
| Reset confirm = TRUE          | Test 5 (Reset confirm-true)         | `vi.spyOn(window, 'confirm').mockReturnValueOnce(true)`; click Reset → onReset called once               |
| Reset confirm = FALSE         | Test 6 (Reset confirm-false)        | `vi.spyOn(window, 'confirm').mockReturnValueOnce(false)`; click Reset → onReset NOT called               |

**Both confirm branches asserted (mandatory must-have).** Tests verify the `confirmSpy` itself was called once in both branches before checking `onReset` invocation count, so a regression that bypasses `window.confirm()` entirely would fail Test 5's spy-call assertion as well.

## accuracyColor Threshold Boundaries Tested

| Input (correct, exposures) | Accuracy | Expected class                      | Boundary                              |
| --------------------------- | -------- | ----------------------------------- | ------------------------------------- |
| (0, 0)                      | n/a      | `bg-zinc-700 text-zinc-500`         | exposures < 8                         |
| (7, 7)                      | 100%     | `bg-zinc-700 text-zinc-500`         | exposures < 8 even with 100% accuracy |
| (0, 5)                      | 0%       | `bg-zinc-700 text-zinc-500`         | exposures < 8 even with 0% accuracy   |
| (3, 8)                      | 37.5%    | `bg-red-600 text-white`             | exposures = 8 + accuracy < 50%        |
| (4, 8)                      | 50%      | `bg-yellow-500 text-zinc-900`       | exact 50% boundary (red → yellow)     |
| (4, 10)                     | 40%      | `bg-red-600 text-white`             | red zone interior                     |
| (7, 10)                     | 70%      | `bg-yellow-500 text-zinc-900`       | yellow zone interior                  |
| (11, 16)                    | 68.75%   | `bg-yellow-500 text-zinc-900`       | yellow zone interior                  |
| (6, 8)                      | 75%      | `bg-green-600 text-white`           | exact 75% boundary (yellow → green)   |
| (8, 10)                     | 80%      | `bg-green-600 text-white`           | green zone interior                   |
| (12, 12)                    | 100%     | `bg-green-600 text-white`           | green zone max                        |
| (0, 8)                      | 0%       | `bg-red-600 text-white`             | red zone min with exact 8 exposures   |

All four classes are static literal strings — Pitfall 5 protection for the Tailwind JIT.

## isSafari Mock Pattern Used

`RoundControls.test.tsx` uses `vi.mock('../../utils/browser', () => ({ isSafari: vi.fn(() => false) }))` at module top (vi.mock is hoisted before imports), then per-test toggling via:

```typescript
import { isSafari } from '../../utils/browser'
// ...
vi.mocked(isSafari).mockReturnValue(true)   // for Safari-positive branch
vi.mocked(isSafari).mockReturnValue(false)  // for Safari-negative branch (default in beforeEach)
```

The `beforeEach(() => vi.mocked(isSafari).mockReturnValue(false))` ensures clean per-test state — only the 1 test that explicitly opts into `mockReturnValue(true)` gets the Safari note rendered.

Both branches asserted:
- **Safari = true:** `screen.getByText(/OGG-only and Safari/i)` finds the note in the DOM.
- **Safari = false:** `expect(container.textContent).not.toMatch(/OGG-only/i)` — the entire component's text content does not contain "OGG-only" (no DOM element, not just hidden).

## AUDIO-06 + Phase 2/3 + Phase 1 Lock Confirmation

```bash
$ git diff --stat src/hooks/useAudioEngine.ts src/hooks/useSamplerEngine.ts src/hooks/useTrainer.ts src/hooks/useTrainerState.ts
(empty output — no diff)
```

Per `<verification>` block: locked-files invariant holds.

Plan 04-01 substrate also untouched by this plan:
- `vitest.config.ts`, `src/test-setup.ts`, `src/utils/browser.ts`, `src/hooks/useKeyboardShortcuts.ts` — all byte-identical (this plan only consumed them via imports).

Note: 04-03 (running in parallel) added `DEGREE_ORDER`, `QUALITY_ORDER`, `compareChords` to `src/training/chordVocab.ts` between Tasks 2 and 3 of this plan. This addition is purely additive (new exports) and orthogonal to the StatsView heatmap aggregation, which uses `parseChordKey` only for the inversion-drop step. No conflict.

## Total Test Count Before/After

| Metric                              | Before Plan 04-02 | After Plan 04-02 | Delta            |
| ----------------------------------- | ------------------ | ---------------- | ---------------- |
| Total tests (all projects)          | 424                | 480              | **+56**          |
| Component (jsdom) test files        | 1                  | 4                | +3               |
| Component (jsdom) tests             | 6                  | 42               | +36              |
| Unit (node) test files              | 11                 | 11               | 0                |
| Unit (node) tests                   | 418                | 428              | +10 (from 04-03) |

This plan contributed **+36 component tests across 3 new files** (RoundPlayer 11, RoundControls 15, StatsView 10). The +10 unit-tests delta is from 04-03's `compareChords` work running in parallel and is documented here only for transparency; not attributable to this plan.

Note: At the time of this summary, two test FILES (ChordSetPanel.test.tsx, FeedbackPanel.test.tsx) are present on disk but uncommitted — they are 04-03's in-flight RED-phase artifacts and are excluded from the test counts above (tests count only includes their own commits + this plan's commits). The full-suite `npm test` invocation reports `Test Files 2 failed | 16 passed (18); Tests 480 passed (480)` — the 2 file-level failures are import-resolution failures for 04-03's RED tests against components that haven't been written yet (expected for in-flight RED-phase work in a parallel plan); zero individual test cases fail.

## Files Created/Modified

**Created (6):**
- `src/components/trainer/RoundPlayer.tsx` — 77 lines
- `src/components/trainer/RoundPlayer.test.tsx` — 147 lines, 11 tests
- `src/components/trainer/RoundControls.tsx` — 178 lines
- `src/components/trainer/RoundControls.test.tsx` — 192 lines, 15 tests
- `src/components/trainer/StatsView.tsx` — 168 lines (incl. exported accuracyColor + buildHeatmap helpers)
- `src/components/trainer/StatsView.test.tsx` — 130 lines, 10 tests

**Modified:** none (this plan does not modify any existing files — strict additive).

## Decisions Made

1. **Test-count expansions over the plan's minima** — Plan said RoundPlayer 9, RoundControls 8+, StatsView 6+; landed at 11/15/10 for clarity (e.g. ANSWER-06 split into 3 sub-tests under a dedicated describe block; tonic-preview into 3 sub-cases). All plan must-haves still asserted.
2. **Heatmap groupKey drops inversion via `${degree}:${quality}`** — per 04-RESEARCH.md Open Q recommendation; reflected in `buildHeatmap` aggregation. Weak-list keeps full Chord (with inversion) since `weakChords()` returns `Chord[]` from Phase 1 unchanged.
3. **Cell label via representative inversion-0 Chord + chordLabel** — keeps the heatmap label clean (no `/1`, `/2` suffix in heatmap cells) while still flowing through the canonical labeller for consistency with the weak-list bullets.
4. **fireEvent.change for sliders, userEvent.click for buttons/checkboxes** — pragmatic split given user-event v14's slider-drag model is awkward in jsdom.
5. **Static-literal class palette in RoundControls** — extracted to top-of-file constants (`SECTION`, `LABEL`, `SEG_ON`, `SEG_OFF`, etc.). Each constant is itself a single literal string. Pitfall 5 protection (Tailwind JIT scanner sees every class).
6. **StatsView Test 4 query-scope refinement** — the heatmap and weak-list legitimately co-render the same chord labels (intentional design — heatmap shows accuracy color for the chord type, weak-list highlights chords needing work). The original `screen.getByText` query was too broad; refined to `container.querySelector('ul')` + `Array.from(...).map(li => li.textContent)` to scope the assertion to the weak-list specifically. **Component behavior unchanged** — only test-query precision.
7. **vi.spyOn(window, 'confirm') with mockReturnValueOnce** — prefer `Once` so each test's spy auto-clears at next call, then `vi.restoreAllMocks()` in `afterEach` for belt-and-suspenders cleanup. Avoids accidental cross-test confirm-spy bleed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 — Test bug] StatsView Test 4 (populated weak list) initial query was too broad**
- **Found during:** Task 3 GREEN run
- **Issue:** `screen.getByText(/^V7$/)` matched both the heatmap cell and the weak-list `<li>` for V7 (same chord label rendered twice — once per surface, by design). Vitest reported "Found multiple elements matching" and the test failed.
- **Fix:** Scoped the query to the weak-list `<ul>` via `container.querySelector('ul')` + `Array.from(...)`; asserted weak items via `toContain('V7')` / `toContain('IV')` / `not.toContain('I')`. The component behavior was correct — the test query needed precision.
- **Files modified:** `src/components/trainer/StatsView.test.tsx`
- **Verification:** `npm test -- --project component StatsView` → 10/10 pass
- **Committed in:** `8cee213` (Task 3 GREEN commit, alongside the StatsView.tsx implementation since the test refinement and the implementation landed in the same atomic GREEN step)
- **Tracked as:** [Rule 1 — Test bug] StatsView weak-list query precision

### Out-of-scope items (NOT touched)

- 04-03's parallel work on ChordSetPanel.test.tsx + FeedbackPanel.test.tsx (currently in their own RED phase, uncommitted on disk) is left strictly alone per parallel-plan boundary.
- Pre-existing tsc-b errors (logged in `.planning/phases/04-ui-components/deferred-items.md` by Plan 04-01) are NOT in this plan's scope; ran `npm test` (which uses Vitest's own type-checking-disabled fast path) for verification.

---

**Total deviations:** 1 (Rule-1 test bug, fixed inline within the same GREEN commit)
**Impact on plan:** Plan completed exactly as designed. The Rule-1 test bug surfaced because the heatmap and weak-list legitimately co-render the same chord labels (by design); the implementation was correct on first pass.

## Issues Encountered

- One Rule-1 test bug as documented in Deviations. Resolved within the same GREEN commit. No other issues; all 36 new tests pass on the first run after the fix.

## User Setup Required

None — no external service configuration. All artifacts are in-repo.

## Next Phase Readiness

**Ready for plan 04-04 (ChordTrainer root component):**
- All three leaf components in this plan are stateless pure-prop, with clean callback shapes that map directly to UseTrainer's surface (per the locked component contract in 04-CONTEXT.md):
  - `RoundPlayer({ state, sampler, canPlay, onPlay, onReplay, onShowAnswer, onNext })` ↔ `useTrainer().{state, samplerStatus, prefs.enabledChords.length>=2, play, replay, showAnswer, next}`
  - `RoundControls({ value, onChange })` ↔ `useTrainer().{prefs, setPrefs}`
  - `StatsView({ stats, onReset })` ↔ `useTrainer().{stats, setStats(emptyStatsStore())}`
- ChordTrainer composition in plan 04-04 should be a straightforward wiring exercise once 04-03's ChordSetPanel + FeedbackPanel land.

**Concerns for downstream plans:**
- StatsView's `onReset` callback expects the parent to swap the StatsStore for `emptyStatsStore()` on confirmed reset; this requires a `setStats` method on UseTrainer that doesn't exist today. Plan 04-04 will need to either (a) add `setStats` to UseTrainer, or (b) wrap the reset in a `setPrefs`-like updater pattern. Not a blocker for this plan; documented for downstream visibility.

## Self-Check: PASSED

- All 6 claimed artifact files exist on disk:
  - `src/components/trainer/RoundPlayer.tsx`: FOUND
  - `src/components/trainer/RoundPlayer.test.tsx`: FOUND
  - `src/components/trainer/RoundControls.tsx`: FOUND
  - `src/components/trainer/RoundControls.test.tsx`: FOUND
  - `src/components/trainer/StatsView.tsx`: FOUND
  - `src/components/trainer/StatsView.test.tsx`: FOUND
- All 6 claimed task commits exist in git history: `ac4d231` (T1 RED), `9469d02` (T1 GREEN), `79dc607` (T2 RED), `c5fcc61` (T2 GREEN), `92be7f4` (T3 RED), `8cee213` (T3 GREEN).
- `npm test -- --project component RoundPlayer RoundControls StatsView` reports 36 passed (36) — matches success criterion.
- `git diff --stat` is empty for the four locked Phase 2/3 hook files (AUDIO-06 invariant intact).
- `grep -n "useTrainer" src/components/trainer/{RoundPlayer,RoundControls,StatsView}.tsx` shows only the legitimate `import type ... from '../../hooks/useTrainerState'` (the reducer module) in RoundPlayer; no matches in RoundControls or StatsView; no value-import of `useTrainer` (the composition hook) anywhere.

---
*Phase: 04-ui-components*
*Completed: 2026-04-27*
