---
phase: 01-pure-domain
plan: 05
subsystem: training
tags: [vitest, typescript, stats, pure-functions, ring-buffer]

requires:
  - phase: 01-pure-domain
    plan: 02
    provides: chordKey, parseChordKey, Chord type from chordVocab.ts

provides:
  - ChordStat interface (exposures, correct, recent boolean[], lastSeenAt)
  - StatsStore interface (byChord Record, version: 1)
  - emptyStatsStore() pure constructor
  - recordOutcome(store, chord, correct) — pure, immutable, 20-entry rolling buffer
  - weakChords(store, threshold?, minExposures?) — accuracy < 0.75 AND exposures >= 8 gate
  - recentAccuracy(store, chord) helper

affects:
  - 01-07 (roundEngine — consumes weakChords for adaptive weighting)
  - Phase 3 (useTrainerState reducer — StatsStore flows through React state; purity required for re-render correctness)
  - Phase 4 (StatsView UI — reads ChordStat shape)

tech-stack:
  added: []
  patterns:
    - Pure function stats: all mutation avoided via spread and slice; no input aliasing
    - Rolling buffer via slice(-(N-1)) + append — no shift() mutation on input arrays
    - minExposures gate before accuracy check prevents "100% on 1 exposure" anti-pattern

key-files:
  created: []
  modified:
    - src/training/stats.ts
    - src/training/stats.test.ts

key-decisions:
  - "Ring buffer truncation uses slice(-(RECENT_BUFFER_SIZE - 1)) + append rather than shift() — guarantees no aliasing of input array even if shift were called on a fresh local copy"
  - "weakChords skips chords with stat.recent.length === 0 as a safety guard (can't occur in normal usage but makes the predicate safe)"
  - "recentAccuracy exported as a named helper for Phase 4 UI consumption (not required by plan but zero cost)"

patterns-established:
  - "Stats are key-agnostic: recordOutcome(store, chord, correct) — no round key parameter ever"
  - "StatsStore flows immutably; every recordOutcome returns a new store via spread operators"

requirements-completed: [STATS-01, STATS-02, STATS-03, STATS-04]

duration: 4min
completed: 2026-04-26
---

# Phase 01 Plan 05: Stats Store Summary

**Pure stats store with 20-entry rolling accuracy buffer, minExposures gate, and immutable recordOutcome for use by the Phase 3 state reducer and Phase 1 round engine.**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-04-26T04:44:03Z
- **Completed:** 2026-04-26T04:48:00Z
- **Tasks:** 2 (TDD: RED + GREEN)
- **Files modified:** 2

## Accomplishments

- TC-STATS-01..08 suite written and passing — covers purity, ring buffer cap, recent-only accuracy, minExposures gate, lastSeenAt update, key-agnostic API, emptyStatsStore shape
- recordOutcome is fully pure: input StatsStore unchanged after call (immutability test TC-STATS-01)
- Rolling buffer caps at exactly 20 entries; the 21st outcome evicts the oldest via slice(-(N-1))
- weakChords correctly gates on both accuracy < threshold AND exposures >= minExposures
- TypeScript strict-mode passes (`npx tsc --noEmit` clean)

## Task Commits

1. **Task 1: Write failing tests (RED)** - `94ae928` (test)
2. **Task 2: Implement stats.ts (GREEN)** - `f4c48c8` (feat)

## Files Created/Modified

- `src/training/stats.ts` - ChordStat, StatsStore, emptyStatsStore, recordOutcome, weakChords, recentAccuracy
- `src/training/stats.test.ts` - TC-STATS-01..08, full behavioral coverage

## Decisions Made

- **Ring buffer approach:** `slice(-(RECENT_BUFFER_SIZE - 1))` + append instead of `[...prev.recent, correct]` + shift. Both are correct per the plan; the slice approach avoids any mutation risk on a local copy and is slightly more readable.
- **recentAccuracy helper added:** Zero-cost export for Phase 4 UI. Not in the plan but trivial and directly useful.
- **weakChords guards `recent.length === 0`:** Defensive check; cannot occur in normal usage (any exposed chord has at least 1 recent entry), but the predicate is safe regardless.

## Deviations from Plan

None — plan executed exactly as written. The `slice` vs `shift` choice was an allowed implementation preference documented in the plan's notes.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- stats.ts exports are stable and ready for roundEngine (01-07) to consume weakChords
- StatsStore shape is locked — Phase 3 reducer can rely on immutability guarantee
- All STATS-01..04 requirements fulfilled

---
*Phase: 01-pure-domain*
*Completed: 2026-04-26*
