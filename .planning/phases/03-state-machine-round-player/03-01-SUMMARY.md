---
phase: 03-state-machine-round-player
plan: 01
subsystem: state-machine
tags: [reducer, fsm, discriminated-union, tdd, pure-function, react-pattern]

requires:
  - phase: 01-pure-domain
    provides: chordKey/Chord (chordVocab), Round type (roundEngine)
  - phase: 02-sampler-engine
    provides: AUDIO-06 invariant — useAudioEngine.ts byte-identical
provides:
  - Pure trainerReducer (FSM) for the trainer runtime
  - initialTrainerState constant (PLAYER-04 reset target)
  - Discriminated-union types: Phase, SlotState, TrainerState, TrainerAction
  - Locked-correct slot preservation invariant under SHOW_ANSWER (PLAYER-03)
  - 35-case reducer test suite (every action × every phase + purity)
affects:
  - 03-02 (composition hook useTrainer.ts) — imports the locked reducer
  - 04-* (UI components) — read TrainerState directly

tech-stack:
  added: []
  patterns:
    - "Pure reducer in standalone module — React's useReducer call lives in the hook (Plan 03-02), not here"
    - "Type-only imports for cross-subsystem references (Round) to keep the bundle decoupled"
    - "Exhaustive discriminated-union default branch via `const _exhaustive: never = action` for compile-time guarantee"
    - "Static-grep purity guard run inside the test suite (forbidden patterns: setTimeout/setInterval/Date.now/Math.random/localStorage/window./tone/react)"
    - "Reducer returns the imported `initialTrainerState` by reference on NEXT — enables `.toBe` assertion of round-cleared semantics; hook commits stats BEFORE dispatch"
    - "SHOW_ANSWER preserves locked-correct slots by reference (`.map` returns same `s` in else branch) — testable via `.toBe` identity"

key-files:
  created:
    - src/hooks/useTrainerState.ts
    - src/hooks/useTrainerState.test.ts
  modified: []

key-decisions:
  - "trainerReducer is the only Phase 3 module unit-testable without mocking React or Tone — building it test-first in Wave 1 means Plan 03-02 has a frozen contract"
  - "NEXT returns `initialTrainerState` (the imported constant) — hook (Plan 03-02) MUST commit stats BEFORE dispatching NEXT; reducer has no access to slot history after dispatch"
  - "GUESS wrong-path flips status only — `guess` field stays null; `guess` is populated only on lock-correct or reveal (per spec — attempted-but-wrong is ephemeral)"
  - "Imports limited to `chordKey`+`Chord` (value/type from chordVocab) and `Round` (type-only from roundEngine) — no React, no Tone, no persistence/stats; reducer is leaf-pure"

patterns-established:
  - "TDD plan structure with explicit RED → GREEN commit pair, where RED's stub satisfies `tsc --noEmit` so the test file compiles but every reducer call throws"
  - "AUDIO-06 invariant verified at every commit (`git diff src/hooks/useAudioEngine.ts` empty) — Phase 2 outputs treated as immutable from Phase 3 onward"
  - "Phase-2 outputs (useSamplerEngine.ts/.test.ts) byte-identical guard documented in commit messages"

requirements-completed:
  - PLAYER-03

duration: 3 min
completed: 2026-04-26
---

# Phase 3 Plan 01: Pure FSM Reducer Summary

**Pure discriminated-union FSM (`trainerReducer`) with PLAYER-03 locked-correct preservation under SHOW_ANSWER, built test-first with a 35-case suite covering every action × every phase plus a 1000-call determinism guard and a static-grep purity guard.**

## Performance

- **Duration:** 3 min
- **Started:** 2026-04-26T22:43:08Z
- **Completed:** 2026-04-26T22:46:29Z
- **Tasks:** 2 (RED + GREEN)
- **Files created:** 2 (`useTrainerState.ts` 103 LOC, `useTrainerState.test.ts` 386 LOC)
- **Files modified:** 0

## Accomplishments

- 35-case reducer test suite organized into 8 `describe` blocks (initialTrainerState, PLAY, AUDIO_FINISHED, GUESS, SHOW_ANSWER, NEXT, CLEAR_WRONG, purity)
- Pure `trainerReducer` (~70 effective LOC) implementing all six TrainerAction transitions
- PLAYER-03 invariant verified: SHOW_ANSWER preserves locked-correct slots by reference; flips open/wrong-attempted to revealed-only; sets phase→'revealed' and showAnswerUsed=true
- Exhaustive discriminated-union switch with `const _exhaustive: never = action` compile-time guarantee
- Full vitest suite remains green: **371/371 passing** (Phase 1+2 baseline 336 + 35 new reducer tests)

## Task Commits

1. **Task 1: RED — failing reducer test suite** — `9f6e8ac` (test)
2. **Task 2: GREEN — implement trainerReducer** — `a6cb2d7` (feat)

_TDD plan, no REFACTOR pass needed — implementation matched the locked skeleton with only formatting adaptation._

## Files Created/Modified

- `src/hooks/useTrainerState.ts` — Pure reducer + types (Phase, SlotState, TrainerState, TrainerAction) + initialTrainerState. 103 LOC. Imports limited to `chordKey`/`Chord` from `../training/chordVocab` and type-only `Round` from `../training/roundEngine`.
- `src/hooks/useTrainerState.test.ts` — 35-case reducer suite. 386 LOC. Includes 1000-call determinism test and static-grep purity test reading the source file with `node:fs.readFileSync`.

## Decisions Made

- **Stub strategy for RED phase:** Stub exports the type signatures and a structurally-valid `initialTrainerState` (so test factories that spread into it don't crash during fixture construction) but the reducer body throws. Result: 33/35 tests fail at the reducer call (true RED for behavior); 2 introspection tests on `initialTrainerState` and the static-grep pass on the stub (because the stub is already pure). All reducer-logic assertions are verifiably failing in RED — meeting the spirit of "tests prove they run before code lands".
- **NEXT returns the imported constant:** `case 'NEXT': return initialTrainerState` — same reference. This lets tests assert `.toBe(initialTrainerState)` to confirm round cleared. **Trade-off documented:** hook layer (Plan 03-02) MUST commit stats BEFORE dispatching NEXT, because the reducer no longer has access to the previous round's slots after dispatch.
- **Type-only `Round` import:** `import type { Round } from '../training/roundEngine'` — TS erases at runtime, keeping Plan 03-02's bundle decoupled from any runtime artifacts of roundEngine that aren't already used by chordKey.

## Deviations from Plan

None — plan executed exactly as written. Both tasks (RED + GREEN) committed with the specified commit messages and bullet content. The locked skeleton from `<interfaces>` was used verbatim with only whitespace/formatting adaptations.

## Issues Encountered

None. Both phases passed first run:
- RED: 33 failed | 2 passed (35 total) — both passing tests are non-reducer-invoking (initialTrainerState shape inspection, static-grep purity guard); their passing in RED state is expected and consistent with TDD.
- GREEN: 35 passed | 0 failed (35 total) on first execution.

## Verification Evidence

### Reducer test suite
- `npm test -- useTrainerState`: **35 passed (35)** — single test file, no failures.

### Full test suite
- `npm test`: **371 passed (371)** across 9 test files. No regressions.

### TypeScript
- `npx tsc --noEmit`: exit 0.

### Static purity grep (zero hits required, all confirmed)
| Pattern | Hits in `useTrainerState.ts` |
|---|---|
| `setTimeout` | 0 |
| `setInterval` | 0 |
| `Date.now` | 0 |
| `Math.random` | 0 |
| `localStorage` | 0 |
| `window.` | 0 |
| `from 'tone'` / `from "tone"` | 0 |
| `from 'react'` / `from "react"` | 0 |

(Confirmed both via Vitest's `purity > static grep guard` test (assertion-level, runs in CI) and via standalone `grep -E` on the source file.)

### Action × phase coverage matrix (PLAYER-03 must-have)
Every TrainerAction tested in every Phase. 35 cases organised:

| Action | idle | playing | guessing | revealed | Total |
|---|---|---|---|---|---|
| PLAY | 2 (4-chord+2-chord) | 1 (no-op) | 1 (no-op) | 1 (no-op) | 5 |
| AUDIO_FINISHED | 1 (no-op) | 1 (transition) | 1 (no-op) | 1 (no-op) | 4 |
| GUESS | 1 (no-op) | 1 (no-op) | 4 (correct/wrong/last/multi) + 1 (round=null guard) | 1 (no-op) | 8 |
| SHOW_ANSWER | 1 (no-op) | 1 (no-op) | 2 (mixed-slot preserve / all-open) + 1 (round=null guard) | 1 (no-op) | 6 |
| NEXT | 1 | 1 | 1 | 1 (canonical) | 4 |
| CLEAR_WRONG | 1 (no-op) | 1 (no-op) | 2 (with/without wrong) | 1 (no-op) | 5 |
| `initialTrainerState` shape | — | — | — | — | 1 |
| purity (1000-call + grep) | — | — | — | — | 2 |
| **Total** | | | | | **35** |

### Discriminated-union exhaustiveness
- `const _exhaustive: never = action` present in default branch — verified by `grep`.

### Phase-2/Phase-1 invariants
- `git diff src/hooks/useAudioEngine.ts`: **0 lines** (AUDIO-06 holds).
- `git diff src/hooks/useSamplerEngine.ts`: **0 lines**.
- `git diff src/hooks/useSamplerEngine.test.ts`: **0 lines**.
- No `src/training/*` files modified — Phase 1 outputs untouched.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- **Plan 03-02 ready:** The reducer surface is locked. Plan 03-02 (`useTrainer.ts` composition hook) can `import { trainerReducer, initialTrainerState, type TrainerState, type TrainerAction } from './useTrainerState'` with confidence — types and behavior are frozen.
- **PLAYER-03 marked complete:** SHOW_ANSWER reducer-side invariant is verified by 6 SHOW_ANSWER tests including the locked-correct preservation by-reference assertion.
- **Note for Plan 03-02:** Stats commit MUST happen BEFORE dispatching NEXT. The reducer NEXT case clears the round; if the hook dispatches first, slot history is gone.

---
*Phase: 03-state-machine-round-player*
*Completed: 2026-04-26*

## Self-Check: PASSED

- `src/hooks/useTrainerState.ts` exists (verified)
- `src/hooks/useTrainerState.test.ts` exists (verified)
- Commit `9f6e8ac` (RED) exists in git log (verified)
- Commit `a6cb2d7` (GREEN) exists in git log (verified)
- 35/35 reducer tests passing (verified)
- 371/371 full suite passing (verified)
- All purity grep guards return zero hits (verified)
- AUDIO-06 invariant holds: `git diff src/hooks/useAudioEngine.ts` is empty (verified)
- Phase 2 outputs untouched (verified)
