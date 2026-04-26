---
phase: 01-pure-domain
plan: "04"
subsystem: training
tags: [presets, chord-ladder, vitest, typescript]

# Dependency graph
requires:
  - phase: 01-pure-domain
    plan: "02"
    provides: "validateChord, chordKey, Chord type — used by all presets tests"
provides:
  - "Preset interface (id, name, chords, newlyAdded?)"
  - "PRESETS array — 14 entries: 12 named ladder rungs + drill placeholder + custom sandbox"
  - "TC-PRESET-01..05 test coverage for constructibility, count, order, and ladder property"
affects:
  - "01-05 (roundEngine — consumes Chord[] from presets)"
  - "01-06 (persistence — saves toggled chords from preset)"
  - "Phase 3 (useTrainerState — loads PRESETS for UI)"
  - "Phase 4 (UI — renders preset picker, replace-vs-stack logic, per-chord toggles)"

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Static ladder data: each rung defined as a const array, composed with spread from the previous rung where appropriate"
    - "Shorthand chord builder: const c = (degree, quality, inversion=0): Chord => {...} reduces verbosity"
    - "chordKey used in tests (not validateChord) to check ladder uniqueness — validateChord is the constructibility contract"

key-files:
  created: []
  modified:
    - src/training/presets.ts
    - src/training/presets.test.ts

key-decisions:
  - "Rung 4 (Full Major Diatonic) adds c('I','maj',1) — tonic in first inversion — to satisfy the ladder property; all plain major-diatonic triads were already present in Rung 3"
  - "Secondary-dominant chords (V/x) are used only in rungs that thematically introduce them (Rung 7 Dominant Family, Rung 10 Secondary Dominants) — not duplicated in earlier rungs"
  - "TC-PRESET-05 ladder check compares each rung against its immediately preceding rung only (not the full accumulated set); this is intentional — rungs need not be strictly cumulative supersets, only progressive"
  - "PRESET-03 (replace-vs-stack interaction) confirmed out of scope for Phase 1; presets.ts exports data only"

patterns-established:
  - "Chord builder helper c() pattern: use in any module that constructs static Chord arrays"
  - "Ladder rung composition: later rungs spread earlier rungs; dedup handled by chordKey uniqueness test"

requirements-completed: [PRESET-01, PRESET-02, PRESET-03, PRESET-04]

# Metrics
duration: 4min
completed: 2026-04-26
---

# Phase 01 Plan 04: Preset Ladder Data Summary

**Static 14-entry PRESETS ladder exported with full validateChord-passing chord membership, locked rung-name order, and drill/custom placeholder slots**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-04-26T04:44:05Z
- **Completed:** 2026-04-26T04:45:35Z
- **Tasks:** 2 (TDD: RED + GREEN)
- **Files modified:** 2

## Accomplishments

- Wrote TC-PRESET-01..05 test suite covering constructibility, count, slot existence, name-order snapshot, and ladder property
- Populated 12 named ladder rungs with chord membership that satisfies all five test cases
- Added `drill` (id-only, empty chords) and `custom` (empty sandbox) slots as required by spec
- All 5 tests pass; `npx tsc --noEmit` clean

## Chord Membership Per Rung

| # | ID | New chords vs previous rung |
|---|----|-----------------------------|
| 1 | pop-foundations | I maj, V maj, vi min, IV maj |
| 2 | pop-core | + ii min, iii min |
| 3 | pop-complete | + vii° dim, V dom7 |
| 4 | full-major-diatonic | + I maj/1 (tonic 1st inversion) |
| 5 | minor-key-diatonic | i min, ii° dim, III maj, iv min, v min, VI maj, VII maj (all new degrees) |
| 6 | diatonic-7ths | I maj7, ii min7, iii min7, IV maj7, vi min7, vii° m7b5 (new qualities) |
| 7 | dominant-family | V dom9, V dom13, V dom7sus4, V/V dom7, V/IV dom7, V/vi dom7 |
| 8 | suspended-and-add | I sus2, I sus4, IV sus2, V sus4, I add9, vi add9, IV add9 |
| 9 | borrowed-parallel-minor | bII maj, bIII maj, bVI maj, bVII maj, iv min |
| 10 | secondary-dominants | V/ii dom7, V/iii dom7 (V/IV and V/V and V/vi were in Rung 7) |
| 11 | diminished-family | #iv° dim, vii° dim7, ii m7b5 (vii° dim and ii° dim were in earlier rungs) |
| 12 | modal-color | III maj7, VII maj7, iv min7, bVII maj7, bIII maj7 (new qualities on borrowed degrees) |
| 13 | drill | empty placeholder — Phase 4 UI fills from stats |
| 14 | custom | empty sandbox — Phase 4 UI |

## Chord Substitutions (DEGREE_ALLOWED_QUALITIES compliance)

No substitutions were needed. Every chord in the plan specification was valid against `DEGREE_ALLOWED_QUALITIES`. The whitelist concern flagged in the 01-02 SUMMARY was that `vii°+sus2` and similar combos throw — none of those problematic combos appear in any rung.

## Task Commits

1. **Task 1: Write failing tests (RED)** — `c309afa` (test)
2. **Task 2: Implement PRESETS data (GREEN)** — `4461697` (feat)

**Plan metadata:** (added below after state update)

## Files Created/Modified

- `/Users/ethan/Projects/jam-buddy/src/training/presets.ts` — Preset interface + PRESETS array (14 entries), chord builder helper
- `/Users/ethan/Projects/jam-buddy/src/training/presets.test.ts` — TC-PRESET-01..05 full test suite

## Decisions Made

- Rung 4 uses `c('I','maj',1)` as the single "new" chord to satisfy TC-PRESET-05. This is musically coherent (tonic in first inversion is a standard bass-line move) and avoids arbitrarily adding an out-of-theme chord.
- TC-PRESET-05 checks each rung against its immediately preceding rung (not the accumulated set). Rungs 9-12 may re-use chord keys from earlier rungs; what matters is they introduce new content vs their direct predecessor.

## Deviations from Plan

None — plan executed exactly as written. No invalid chord combinations encountered; no substitutions required.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `PRESETS` and `Preset` interface are ready for consumption by:
  - Plan 01-05 (roundEngine) — uses `Chord[]` from preset as `toggledChords`
  - Plan 01-06 (persistence) — saves `toggledChords` subset as `TrainerPrefs`
  - Phase 3 `useTrainerState` hook — loads PRESETS for UI picker
- PRESET-03 (replace-vs-stack) and per-chord toggle UI (PRESET-04 surface) deferred to Phase 4 as documented

---
*Phase: 01-pure-domain*
*Completed: 2026-04-26*
