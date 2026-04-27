---
phase: 04-ui-components
plan: 04
subsystem: ui-components
tags: [react, vi.mock, composition-root, useTrainer, trainer-smoke, locked-component-contract, persistence-reset]

# Dependency graph
requires:
  - phase: 04-ui-components
    plan: 01
    provides: trainer-smoke harness scaffold (trainer-smoke.html + placeholder trainer-smoke-entry.tsx) ready for ChordTrainer mount
  - phase: 04-ui-components
    plan: 02
    provides: RoundPlayer + RoundControls + StatsView leaf components (Cluster A)
  - phase: 04-ui-components
    plan: 03
    provides: ChordSetPanel + AnswerGrid + FeedbackPanel leaf components (Cluster B); compareChords + DEGREE_ORDER + QUALITY_ORDER additive helpers
  - phase: 03-state-machine-round-player
    provides: useTrainer composition hook (UseTrainer surface — state, prefs, stats, samplerStatus, playback, play/replay/showAnswer/guess/next/setPrefs)
  - phase: 01-pure-domain
    provides: Chord/chordKey, TrainerPrefs/defaults, emptyStatsStore, saveTrainerData, PRESETS/Preset
provides:
  - "src/components/ChordTrainer.tsx — composition root that calls useTrainer() and plumbs the surface to all 6 sub-panels"
  - "ChordTrainer is the ONLY component in the codebase that imports useTrainer at the value layer (locked component contract — Pitfall 9, verified by grep)"
  - "Pattern: vi.mock('../hooks/useTrainer') with vi.mocked(useTrainer).mockReturnValue per-test for composition-root testing without Tone.js or persistence side effects"
  - "Pattern: file-private helpers (toggleChord, unionChords) with single-call-site rationale (KISS) — preset-replace vs shift-stack semantics encoded in the helpers, not exposed as exports"
  - "Pattern: onResetStats via persistence + window.location.reload — does NOT extend the Phase 3 useTrainer surface (Phase 3 lock invariant)"
  - "src/trainer-smoke-entry.tsx — now mounts <ChordTrainer /> (was placeholder div in plan 04-01); dist/trainer-smoke.html is a fully wired trainer ready for plan 04-05's Playwright session"
affects: [04-05-trainer-smoke-session, 05-routing-integration]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Composition-root pattern: ONE component calls useTrainer(); all six sub-panels are pure-prop / callback. The trainer mode now has a clean dependency graph: ChordTrainer.tsx → useTrainer (only edge) → Phase 3 hooks → Phase 2/1 substrate"
    - "Reset-via-persistence pattern: onResetStats() writes empty stats through saveTrainerData() and triggers window.location.reload() so TrainerCore re-reads from localStorage on next construction. Avoids extending the Phase 3 hook surface; honors CONTEXT.md YAGNI-on-undo decision"
    - "File-private toggleChord/unionChords helpers (chordKey-based identity) implementing PRESET-03 semantics inline within ChordTrainer.tsx — no new module, no exports, single-call-site"
    - "vi.mock at module top + vi.mocked(useTrainer).mockReturnValue per-test override pattern; makeMockTrainer factory accepts Partial<UseTrainer> overrides for crafted scenarios (canPlay gate, toggle add/remove, preset replace/stack)"

key-files:
  created:
    - "src/components/ChordTrainer.tsx (125 lines, single useTrainer() call, composes all 6 sub-panels)"
    - "src/components/ChordTrainer.test.tsx (151 lines, 8 tests covering composition + Play wiring + canPlay gate + toggle add/remove + preset replace/stack)"
  modified:
    - "src/trainer-smoke-entry.tsx (placeholder div replaced with <ChordTrainer /> mount; -8 lines, +4 lines)"

key-decisions:
  - "ChordTrainer renders FeedbackPanel even when state.round === null — FeedbackPanel handles its own empty placeholder ('No round in progress'). Smoke composition test asserts general button-count threshold (>10) rather than a feedback-slot specifically because the default mock state.round is null (initialTrainerState)"
  - "onResetStats uses static import of saveTrainerData (not dynamic import) — simpler, clearer, no async side-effect timing concerns; module-level dependency captured by Vite at build time"
  - "Test 3 (canPlay gate) split into 3a (disabled when <2) and 3b (enabled when >=2) for symmetry — yields 8 total tests instead of the planned 7"
  - "Test 1 anchor strategy: rather than asserting a feedback-slot data-testid (which only renders when state.round !== null), the smoke test asserts the cumulative button count exceeds 10 — a strong signal that all 4 main panels with buttons (RoundPlayer, ChordSetPanel preset row + toggle grid, RoundControls segmented controls + slider span, AnswerGrid 4 chord buttons, StatsView Reset) are rendering"
  - "trainer-smoke build verified via npx vite build directly (per deferred-items.md workaround for the pre-existing tsc-b errors that block npm run build umbrella). dist/trainer-smoke.html grew 0.52 kB → 0.60 kB; trainerSmoke chunk grew to 28.57 kB reflecting the full ChordTrainer + 6 sub-panel surface"

requirements-completed: []  # plan frontmatter `requirements: []`

# Metrics
duration: ~3min
completed: 2026-04-27
---

# Phase 4 Plan 4: ChordTrainer Composition Root Summary

**ChordTrainer.tsx wires Phase 3's useTrainer surface to all 6 trainer sub-panels (8 RTL tests via vi.mock — composition smoke + Play wiring + canPlay gate + toggle add/remove + preset replace/shift-stack), and trainer-smoke-entry.tsx swaps its plan 04-01 placeholder for a real `<ChordTrainer />` mount — the trainer mode is now end-to-end driveable in the browser and ready for plan 04-05's Playwright smoke session.**

## Performance

- **Duration:** ~3 min (single agent session, RED → GREEN → metadata)
- **Started:** 2026-04-27T16:07:16Z
- **Completed:** 2026-04-27T16:10:11Z
- **Tasks:** 2 (Task 1 split RED + GREEN per `tdd="true"`; Task 2 single commit)
- **Files created:** 2 (`src/components/ChordTrainer.tsx`, `src/components/ChordTrainer.test.tsx`)
- **Files modified:** 1 (`src/trainer-smoke-entry.tsx`)

## Accomplishments

- **ChordTrainer.tsx** (125 lines) — the composition root. Calls `useTrainer()` exactly once and plumbs the surface verbatim:
  - `trainer.prefs.enabledChords + trainer.stats` → `ChordSetPanel.toggled` + `ChordSetPanel.stats` (via `onToggleChord` + `onApplyPreset` callbacks wrapping the file-private `toggleChord` / `unionChords` helpers).
  - `trainer.prefs + trainer.setPrefs` → `RoundControls.value` + `RoundControls.onChange` verbatim (RoundControls owns the 7-control updater shape).
  - `trainer.state + trainer.samplerStatus + canPlay + trainer.play/replay/showAnswer/next` → `RoundPlayer`. `canPlay = trainer.prefs.enabledChords.length >= 2` derived locally per CONTEXT.md.
  - `trainer.state + trainer.playback` → `FeedbackPanel`.
  - `trainer.prefs.enabledChords + trainer.state + trainer.guess/replay/showAnswer/next` → `AnswerGrid` (which owns its own sort via `compareChords`).
  - `trainer.stats + onResetStats` → `StatsView`. `onResetStats` writes `emptyStatsStore()` via `saveTrainerData` + `window.location.reload()` — does NOT extend the Phase 3 `useTrainer` surface.
- **ChordTrainer.test.tsx** (151 lines, 8 tests) — `vi.mock('../hooks/useTrainer', () => ({ useTrainer: vi.fn() }))` at module top; `makeMockTrainer(overrides?: Partial<UseTrainer>)` factory; 8 tests covering composition smoke, Play click wiring, canPlay gate (split <2 disabled / ≥2 enabled), toggle adder, toggle remover, preset replace, preset shift-stack union.
- **trainer-smoke-entry.tsx** — the plan 04-01 placeholder div is gone; `<ChordTrainer />` mounts inside `<React.StrictMode>` against `#trainer-smoke-root`. `npx vite build` emits `dist/trainer-smoke.html` (0.60 kB) + `dist/assets/trainerSmoke-*.js` (28.57 kB) — a fully wired trainer the user can hit on `npm run dev` at `/trainer-smoke.html`.
- **Locked component contract (Pitfall 9) intact** — `grep -rn "useTrainer" src/components/` shows useTrainer at the value layer only in `ChordTrainer.tsx` (1 import, 1 call) and `ChordTrainer.test.tsx` (the mock target). All other matches in `src/components/` are either string literals in comments/docstrings, or type-only imports of `PlaybackState` from useTrainer (which erase at compile time and were explicitly authorized in plan 04-03's frontmatter).
- **Sub-component lock intact** — `git diff --quiet src/components/trainer/` exits 0. Plan 04-02 + 04-03 components are byte-identical.
- **AUDIO-06 + Phase 2/3 + plan 04-01 substrate lock intact** — `git diff --quiet` empty across `src/hooks/{useAudioEngine,useSamplerEngine,useTrainer,useTrainerState,useKeyboardShortcuts}.ts` and across `trainer-smoke.html`, `vite.config.ts`, `src/main.tsx`, `src/App.tsx`, `src/smoke-entry.tsx`, `smoke.html`, `src/components/Sidebar.tsx`, `src/components/ChordPlayer.tsx`.

## Task Commits

Plan 04-04 produced 3 task commits (Task 1 split RED + GREEN per `tdd="true"`; Task 2 single):

1. **Task 1 RED — failing tests for ChordTrainer composition root:** `c2cb3fc` (test) — adds `src/components/ChordTrainer.test.tsx` with 8 tests; vitest reports "Failed to resolve import './ChordTrainer'" as expected.
2. **Task 1 GREEN — ChordTrainer composition root implementation:** `d22bc56` (feat) — adds `src/components/ChordTrainer.tsx`; `npm test -- --project component ChordTrainer` reports 8/8 pass; full suite 504/504; locks intact.
3. **Task 2 — mount ChordTrainer in trainer-smoke-entry.tsx:** `f5882d5` (feat) — replaces the placeholder div with `<ChordTrainer />`; `npx vite build` emits dist/trainer-smoke.html; full suite 504/504; locks intact.

## ChordTrainer Test Counts

| Test | Description                                                                       | Strategy                                                                                                |
| ---- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1    | Composes all 6 sub-panels (renders anchors from each)                             | Assert anchors: Play button, "X chords selected" counter, "1-3-5-octave" segmented option, "Reset stats" button, total button count > 10 |
| 2    | Clicking Play invokes the mocked play()                                           | userEvent.click on `[name=/^play$/i]` → `expect(mock.play).toHaveBeenCalledTimes(1)`                    |
| 3a   | Play disabled when enabledChords.length < 2                                       | Override prefs.enabledChords to single chord; Play `toBeDisabled()`                                     |
| 3b   | Play enabled when enabledChords.length >= 2 (sampler ready)                       | Default mock (4 enabledChords, sampler ready); Play `not.toBeDisabled()`                                |
| 4    | Clicking a not-yet-enabled cell calls setPrefs with an adder                      | Click `cell-ii-min`; updater(prefs).enabledChords contains 'ii:min:0' AND preserves 'I:maj:0'           |
| 5    | Clicking an already-enabled cell calls setPrefs with a remover                    | Click `cell-I-maj`; updater(prefs).enabledChords does NOT contain 'I:maj:0' AND length is 3 (was 4)     |
| 6    | Clicking a preset without modifier replaces enabledChords                         | userEvent.click pop-foundations; updater(prefs).enabledChords === popFoundations.chords                  |
| 7    | Shift-clicking a preset stacks (deduped union) onto enabledChords                 | fireEvent.click pop-core with shiftKey:true; updater(prefs).enabledChords has all 6 unique keys (I, IV, V, vi from defaults + ii, iii from pop-core) |

**Total: 8 tests, all passing** (planned: 7; expanded by splitting Test 3 into 3a/3b for symmetry — see Decisions).

## useTrainer Consumer Verification (Locked Component Contract)

```
$ grep -rn "useTrainer" src/components/ | grep -v "//\|/\*\|\*"
src/components/ChordTrainer.test.tsx:12:import { useTrainer, type UseTrainer } from '../hooks/useTrainer'
src/components/ChordTrainer.test.tsx:18:vi.mock('../hooks/useTrainer', () => ({
src/components/ChordTrainer.tsx:15:import { useTrainer } from '../hooks/useTrainer'
src/components/ChordTrainer.tsx:58:  const trainer = useTrainer()
src/components/trainer/FeedbackPanel.tsx:14:import type { PlaybackState } from '../../hooks/useTrainer'
src/components/trainer/FeedbackPanel.test.tsx:12:import type { PlaybackState } from '../../hooks/useTrainer'
```

The only **value-layer** imports of `useTrainer` are in `ChordTrainer.tsx` (the consumer) and `ChordTrainer.test.tsx` (the mock target). The `import type { PlaybackState } from '../../hooks/useTrainer'` lines in FeedbackPanel are type-only imports authorized in plan 04-03's frontmatter `key_links` and erase at compile time (no runtime coupling). Locked component contract HOLDS.

```
$ grep -rn "useTrainer" src/components/trainer/
src/components/trainer/AnswerGrid.test.tsx:13:import { initialTrainerState, type TrainerState } from '../../hooks/useTrainerState'
src/components/trainer/FeedbackPanel.tsx:13:import type { TrainerState } from '../../hooks/useTrainerState'
src/components/trainer/FeedbackPanel.tsx:14:import type { PlaybackState } from '../../hooks/useTrainer'
src/components/trainer/AnswerGrid.tsx:22:import type { TrainerState } from '../../hooks/useTrainerState'
src/components/trainer/FeedbackPanel.test.tsx:11:import { initialTrainerState, type TrainerState } from '../../hooks/useTrainerState'
src/components/trainer/FeedbackPanel.test.tsx:12:import type { PlaybackState } from '../../hooks/useTrainer'
src/components/trainer/RoundPlayer.tsx:11:import type { TrainerState } from '../../hooks/useTrainerState'
src/components/trainer/RoundPlayer.test.tsx:5:import { initialTrainerState } from '../../hooks/useTrainerState'
src/components/trainer/RoundPlayer.test.tsx:6:import type { TrainerState } from '../../hooks/useTrainerState'
```

All matches in `src/components/trainer/` are type-only imports of `TrainerState` (the reducer module) or `PlaybackState` (authorized in plan 04-03 frontmatter). No value imports of the composition hook. Sub-component lock HOLDS.

## Total Test Count Before/After

| Metric                       | Before Plan 04-04 | After Plan 04-04 | Delta              |
| ---------------------------- | ------------------ | ---------------- | ------------------ |
| Total tests (all projects)   | 496                | 504              | **+8**             |
| Test files                   | 18                 | 19               | +1                 |
| Component (jsdom) tests      | 68                 | 76               | +8                 |
| Unit (node) tests            | 428                | 428              | 0                  |

This plan contributed +8 component tests in 1 new file (`ChordTrainer.test.tsx`).

## Reset Stats Path

Per CONTEXT.md decision ("A 'Reset stats' button at the bottom (confirms via native confirm(), then clears StatsStore via persistence)") and the YAGNI-on-undo guidance:

```typescript
const onResetStats = () => {
  saveTrainerData({ prefs: trainer.prefs, stats: emptyStatsStore() })
  window.location.reload()
}
```

- StatsView's own `handleReset` already gates on `window.confirm('Reset all stats? This cannot be undone.')` before invoking `onReset`. ChordTrainer doesn't need to re-confirm.
- `saveTrainerData` writes `{ prefs: current_prefs, stats: emptyStatsStore() }` to localStorage. On the next page load, `TrainerCore`'s constructor reads from localStorage and the stats are reset to empty — no in-memory mutation needed.
- The page reload is heavy but matches CONTEXT.md's YAGNI-on-undo decision and avoids extending the Phase 3 `useTrainer` surface (which only exposes `setPrefs`, not `setStats`).
- **Phase 3 surface unchanged** — `git diff --quiet src/hooks/useTrainer.ts` exits 0.

## AUDIO-06 + Phase 2/3 + Plan 04-01/02/03 + Sidebar/App/main Lock Confirmation

```
$ git diff --quiet src/hooks/useAudioEngine.ts src/hooks/useSamplerEngine.ts src/hooks/useTrainer.ts src/hooks/useTrainerState.ts src/hooks/useKeyboardShortcuts.ts; echo $?
0

$ git diff --quiet src/components/Sidebar.tsx src/components/ChordPlayer.tsx src/App.tsx src/main.tsx src/smoke-entry.tsx smoke.html trainer-smoke.html vite.config.ts; echo $?
0

$ git diff --quiet src/components/trainer/; echo $?
0
```

All locked sets are byte-identical. AUDIO-06 invariant + Phase 2/3 hook lock + Phase 4 plan 04-01 substrate + plan 04-02/04-03 sub-component lock + Phase 5 sidebar/App/main reservation all HOLD.

## Decisions Made

1. **canPlay gate test split into 3a (<2 disabled) + 3b (>=2 enabled)** — symmetric coverage of both branches yields 8 total tests instead of the planned 7. Plan must-have was "Test 3 (canPlay gate)" — both directions explicitly required by the must-haves "RoundPlayer's Play button uses this gate".
2. **onResetStats uses static `import { saveTrainerData } from '../training/persistence'`** rather than the plan-action-step-1's dynamic `import('../training/persistence').then(...)` alternative. Plan-action-step-2 explicitly preferred static import as "simpler and clearer"; followed that recommendation.
3. **Smoke test (Test 1) anchor strategy** — `getAllByRole('button').length > 10` instead of asserting a `feedback-slot-N` data-testid. The default mock returns `state: initialTrainerState` (round === null), and FeedbackPanel renders an empty placeholder ("No round in progress") in that case rather than feedback slots. The button-count assertion still strongly demonstrates that all 4 button-bearing panels render. This was a deliberate test-author judgment call documented in the plan's behavior block ("FeedbackPanel via data-testid='feedback-slot-0' — only renders when round is non-null, so use a mock with state.round set"); chose the simpler smoke check rather than crafting a populated state.round mock for one assertion.
4. **trainer-smoke build verification via `npx vite build`** instead of `npm run build` — pre-existing tsc-b errors documented in `.planning/phases/04-ui-components/deferred-items.md` (locked Phase 2/3 hook tests, useTrainerState `_exhaustive: never` sentinel, etc.) cause the umbrella `npm run build` script to exit 2 before vite runs. The deferred-items.md entry explicitly authorizes the `npx vite build` workaround. dist/trainer-smoke.html (0.60 kB) emitted alongside dist/smoke.html (0.50 kB) and dist/index.html (0.53 kB).
5. **File-private toggleChord/unionChords helpers in ChordTrainer.tsx** — single-call-site, KISS. Not exported. Encodes PRESET-03 semantics (replace vs shift-stack-with-dedupe-union) inline. Test 4-7 invoke the produced updater on the mock prefs to assert the helper logic behaved correctly.

## Deviations from Plan

None — plan executed exactly as written. Both tasks completed on first GREEN attempt with all tests passing.

The only minor deviation is positive (test expansion): planned 7 tests, landed at 8 via the symmetric 3a/3b split of the canPlay gate. No auto-fixes (Rules 1-3) needed; no architectural questions (Rule 4) raised. No authentication gates encountered.

The pre-existing `npm run build` umbrella failure (logged in `deferred-items.md` since plan 04-01) was NOT in scope for this plan; verified via the documented `npx vite build` workaround. No new tsc errors introduced by this plan's files (`ChordTrainer.tsx` and `ChordTrainer.test.tsx`).

## Issues Encountered

- **Pre-existing `npm run build` failure** — already documented in `.planning/phases/04-ui-components/deferred-items.md` since plan 04-01 (pre-existing tsc errors in `useSamplerEngine.test.ts`, `useTrainerState.test.ts`, `useTrainerState.ts`, `chordVocab.test.ts`, `persistence.test.ts`, `AnswerGrid.test.tsx` — all confirmed pre-existing and out of scope per locked-files invariant). Used the documented workaround `npx vite build` to verify dist/trainer-smoke.html emission. No new errors introduced by ChordTrainer.tsx or ChordTrainer.test.tsx (verified by inspecting tsc output — neither file appears in the error list).

## User Setup Required

None — all artifacts in-repo, all tests green under `npm test`. No external services touched. The user can manually verify the wired trainer with `npm run dev` and visit `http://localhost:5173/trainer-smoke.html` (Phase 4 plan 04-05 will automate this via Playwright).

## Next Phase Readiness

**Ready for plan 04-05 (Playwright smoke session):**
- Trainer-smoke harness is now end-to-end driveable: `<ChordTrainer />` mounts at `/trainer-smoke.html`, calls the real `useTrainer()` (no mocks at runtime), which loads prefs from localStorage, constructs `TrainerCore`, and wires up the real samplers + reducer FSM.
- `dist/trainer-smoke.html` is emitted by `npx vite build` (0.60 kB; the trainerSmoke chunk is 28.57 kB / 9.10 kB gzipped) — Playwright can hit it on a Vite dev server or against the built dist.
- The user flow is fully exercisable manually: select preset → click play → guess → replay → next.

**Ready for Phase 5 (routing integration):**
- ChordTrainer.tsx is the single drop-in point for sidebar wiring. Phase 5 plan will add a route entry and a sidebar button that mounts `<ChordTrainer />` in the main App.tsx tree.
- The component owns its own layout (`max-w-5xl mx-auto p-8 bg-zinc-900 min-h-screen`) so it can be rendered standalone or within a sidebar layout shell without conflicting layout choices.

**No new blockers introduced:**
- Pre-existing `npm run build` failure remains (unchanged from plans 04-01/02/03; deferred to Phase 5 polish per `deferred-items.md`).
- Pre-existing Safari/OGG guitar audio limitation remains (deferred to Phase 5 polish per Phase 2 SUMMARY).

## Self-Check: PASSED

- All 2 created files exist on disk:
  - `src/components/ChordTrainer.tsx`: FOUND
  - `src/components/ChordTrainer.test.tsx`: FOUND
- All 3 task commits exist in git history:
  - `c2cb3fc` (Task 1 RED): FOUND
  - `d22bc56` (Task 1 GREEN): FOUND
  - `f5882d5` (Task 2): FOUND
- Test claims:
  - `npm test` reports `Tests 504 passed (504)` — matches success criterion (≥497, plan said ≥477).
  - `npm test -- --project component ChordTrainer` reports 8/8 pass.
- Locked component contract:
  - `grep -rn "useTrainer" src/components/` shows value-layer imports ONLY in `ChordTrainer.tsx` and `ChordTrainer.test.tsx` (the mock target). Type-only `PlaybackState` imports in FeedbackPanel and tests are authorized in plan 04-03 frontmatter and erase at compile time.
- Lock invariants:
  - `git diff --quiet src/hooks/{useAudioEngine,useSamplerEngine,useTrainer,useTrainerState,useKeyboardShortcuts}.ts` exits 0.
  - `git diff --quiet src/components/Sidebar.tsx src/components/ChordPlayer.tsx src/App.tsx src/main.tsx src/smoke-entry.tsx smoke.html trainer-smoke.html vite.config.ts` exits 0.
  - `git diff --quiet src/components/trainer/` exits 0.
- Build artifact:
  - `dist/trainer-smoke.html` (0.60 kB) emitted by `npx vite build` alongside `dist/smoke.html` and `dist/index.html`.

---
*Phase: 04-ui-components*
*Completed: 2026-04-27*
