---
phase: 01-pure-domain
plan: "07"
subsystem: training
tags: [vitest, typescript, rng, seeded, adaptive-weighting, round-engine]

requires:
  - phase: 01-pure-domain plan 02
    provides: "Chord type, chordKey(), KEYS constant from chordVocab.ts"
  - phase: 01-pure-domain plan 05
    provides: "weakChords() return type (Chord[]) from stats.ts"

provides:
  - "generateRound(cfg, weakChords, rng?) — pure, seedable, deterministic round generator"
  - "mulberry32(seed) — inlined 32-bit PRNG with no npm dependency"
  - "WEAK_WEIGHT_MULTIPLIER = 3 — exported constant for adaptive weight bias"
  - "RoundConfig and Round interfaces — stable type contracts for Phase 3 state machine"

affects: [phase-02-sampler, phase-03-state-machine, phase-04-ui]

tech-stack:
  added: []
  patterns:
    - "Injectable RNG: Math.random as default param, mulberry32(seed) in tests — zero-cost seeding"
    - "Statistical testing: 100-seed and 1000-seed loops proving probabilistic invariants"
    - "Weighted pick via cumulative reduction — floating-point safe last-element fallback"

key-files:
  created: []
  modified:
    - src/training/roundEngine.ts
    - src/training/roundEngine.test.ts

key-decisions:
  - "mulberry32 inlined directly (not imported) — avoids new npm dependency per research"
  - "Math.random appears only as default parameter value; function body never calls it directly — verified by grep"
  - "Edge case: allowRepeats=false with single toggled chord falls back to repeat — documented in code, not an error"
  - "weightedPick returns last item on floating-point rounding edge (r > 0 after loop) — correct fallback behavior"
  - "startOnTonic does not consume an RNG call — tonic chord found deterministically, no weight applied"

patterns-established:
  - "Seeded RNG injection: all test suites using random behavior inject mulberry32(seed) for full reproducibility"
  - "Statistical assertions: use fixed seed ranges (100 or 1000) with tight bounds to catch algorithmic drift"

requirements-completed: [ROUND-01, ROUND-02, ROUND-03, ROUND-04, STATS-06]

duration: 8min
completed: 2026-04-26
---

# Phase 1 Plan 07: Round Engine Summary

**Seedable generateRound() with adaptive weight bias verified at 59.9% over 1000 seeded runs (theoretical 60.0%), mulberry32 inlined, all 309 Phase 1 tests green**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-04-26T04:56:58Z
- **Completed:** 2026-04-26T05:04:00Z
- **Tasks:** 3 (Task 1 RED, Task 2 GREEN, Task 3 verification)
- **Files modified:** 2

## Accomplishments

- Implemented `generateRound()` — pure, deterministic when seeded, covering all 8 behavioral invariants
- Inlined `mulberry32` (no new npm dependency) — seedable RNG producing values in [0, 1)
- Adaptive weighting verified statistically: 599/1000 seeds selected the weak chord (theoretical 60.0%, bounds [50%, 75%] passed)
- All 6 Phase 1 module suites passing: 309 tests, 0 failures
- Coverage: 86.88% statements, 92.3% functions across `src/training/`

## Task Commits

1. **Task 1: Write failing tests for roundEngine (RED)** - `6734186` (test)
2. **Task 2: Implement roundEngine.ts (GREEN)** - `4f19890` (feat)

## TC-ROUND-05 Statistical Result

| Parameter | Value |
|-----------|-------|
| Toggled chords | 3 (ii/min, I/maj, IV/maj) |
| WEAK_WEIGHT_MULTIPLIER | 3 |
| Theoretical weak weight fraction | 3 / (3+1+1) = 60.0% |
| Observed weak rate (1000 seeds) | 599/1000 = 59.9% |
| Bounds check [0.50, 0.75] | PASSED |

## Coverage Summary (npm run test:coverage)

| File | Stmts | Branch | Funcs | Lines |
|------|-------|--------|-------|-------|
| chordVocab.ts | 92.98% | 72.72% | 100% | 92.72% |
| persistence.ts | 72.72% | 50% | 71.42% | 73.33% |
| roundEngine.ts | 85.71% | 80.64% | 100% | 89.58% |
| stats.ts | 75% | 72.22% | 75% | 80.95% |
| voicings.ts | 91.52% | 80% | 100% | 92.3% |
| **All files** | **86.88%** | **72.72%** | **92.3%** | **88.63%** |

Note: Coverage is not a hard gate per CONTEXT.md. Uncovered lines are edge cases (error paths, floating-point fallbacks).

## Files Created/Modified

- `src/training/roundEngine.ts` — Full implementation: mulberry32, generateRound, weightedPick, uniformPick, buildWeights, RoundConfig, Round, WEAK_WEIGHT_MULTIPLIER
- `src/training/roundEngine.test.ts` — 14 tests: TC-ROUND-01..08 plus mulberry32 unit tests

## Decisions Made

- `mulberry32` inlined directly (not imported) — avoids new npm dependency, small code, no license concern
- `Math.random` only as default parameter; grep confirms zero direct calls in function bodies
- `startOnTonic` does not consume an RNG call — deterministic first-chord selection is intentional
- Edge case (allowRepeats=false + single toggled chord) falls back to repeat with a code comment — documented rather than thrown, as it's a valid degenerate config

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

Pre-existing TypeScript strict-mode errors in `chordVocab.test.ts` and `persistence.test.ts` (from earlier plans) surfaced during `npx tsc --noEmit`. These are out-of-scope for plan 01-07; logged to `deferred-items.md`. The errors do not affect runtime or Vitest test execution.

## Phase 1 Exit Checklist

The following items must be resolved before Phase 2 (Sampler Engine) begins:

- [ ] **U-of-Iowa license verified** — Visit `theremin.music.uiowa.edu` directly to confirm "without restrictions" policy applies to public hosting. The research agent received a 401 and could not confirm. If policy cannot be confirmed, fall back to self-hosting the 36 OGG files from jsDelivr at `/public/samples/guitar/`.
- [ ] **CDN-vs-self-host decision locked** — Decide whether to stream guitar samples from jsDelivr CDN or bundle under `/public/samples/guitar/`. This decision gates Phase 2 `samples.ts` manifest construction.
- [ ] **All 6 src/training/ module suites green** — Confirmed: 309/309 tests pass as of this plan.
- [ ] **Sharp-canonical CHROMATIC_NOTES locked** — Confirmed: `['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']` in `chordVocab.ts`.
- [ ] **STORAGE_KEY 'jam-buddy.trainer' (version-in-body) locked** — Confirmed: `persistence.ts` uses `jam-buddy.trainer` with `version: 1` inside JSON body.
- [ ] **GUITAR_RANGE locked at MIDI 40..69** — Confirmed: `voicings.ts` GUITAR_RANGE.min = 40 (E2). REQUIREMENTS.md VOICE-03 A2 wording reconciliation deferred to Phase 2.

## Next Phase Readiness

Phase 1 domain layer is complete. `generateRound` is the last and highest-level module in the pure domain:

- **Ready:** All 6 training modules implemented and tested. Types (Chord, RoundConfig, Round, StatsStore) are stable contracts for Phases 2–4.
- **Blocker for Phase 2:** U-of-Iowa license verification + CDN/self-host decision must be locked before writing sampler code.

---
*Phase: 01-pure-domain*
*Completed: 2026-04-26*
