---
phase: 01-pure-domain
plan: 03
subsystem: music-theory
tags: [typescript, vitest, midi, voicings, guitar, piano]

# Dependency graph
requires:
  - phase: 01-pure-domain
    plan: 02
    provides: "chordVocab: chordRootPitch, chordIntervalsFromRoot, INTERVALS_BY_QUALITY, validateChord, CHROMATIC_NOTES"
provides:
  - "voicePianoChord: bass-up piano voicings for all quality x inversion combinations"
  - "voiceGuitarChord: idiomatic guitar voicings via GUITAR_RECIPES table, clamped to E2..A4"
  - "voiceChord: unified dispatcher for piano/guitar"
  - "midiToPitch/pitchToMidi: canonical MIDI math helpers"
  - "GUITAR_RANGE: locked to MIDI 40..69 (E2..A4)"
  - "GUITAR_RECIPES: full recipe table for all 16 qualities x 0..MAX_INVERSION inversions"
affects: [01-pure-domain-04, 01-pure-domain-05, phase-2-sampler]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Bass-placement via upper-boundary rule: drop one octave if raw bass >= (baseOctave+2)*12"
    - "Guitar recipes as semitone-offset tables from C-root (MIDI 48), transposed at runtime"
    - "Clamp+sort+dedup pattern for guitar voicings to handle all 12 keys within GUITAR_RANGE"
    - "Sort chordIntervalsFromRoot output to guard against extended-chord out-of-order intervals"

key-files:
  created: []
  modified:
    - src/training/voicings.ts
    - src/training/voicings.test.ts

key-decisions:
  - "GUITAR_RANGE.min locked at MIDI 40 (E2) to match actual OGG manifest — REQUIREMENTS.md VOICE-03 says A2 but spec example uses E2; reconcile in Phase 2"
  - "Bass placement rule: raw bass = rootMidi + bassInterval; drop 12 if raw bass >= (baseOctave+2)*12 — correctly handles G7 inv 1 (B3, no drop) vs G7 inv 2 (D3, drop) reference cases"
  - "Guitar recipe dedup is silent — high-key transpositions may reduce voice count but always stay in range and strictly ascending"
  - "Extended chord intervals (e.g. add9 inv 1) from chordIntervalsFromRoot can be out of order; sort before applying to bassMidi"

patterns-established:
  - "midiToPitch/pitchToMidi are the ONLY place MIDI math lives — all voice-ascending checks run through pitchToMidi"
  - "Parameterized tests iterate QUALITY_INVERSION_PAIRS x GUITAR_TEST_KEYS for full coverage"
  - "QUALITY_TEST_DEGREE map pairs each quality to a compatible degree for parameterized tests"

requirements-completed: [VOICE-01, VOICE-02, VOICE-03]

# Metrics
duration: 25min
completed: 2026-04-25
---

# Phase 1 Plan 03: Voicings Summary

**Piano and guitar voicings as pure functions with strictly-ascending-MIDI invariant across all 16 quality x inversion x key combinations, guitar clamped to E2..A4 (MIDI 40..69)**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-04-25T21:44Z
- **Completed:** 2026-04-25T21:53Z
- **Tasks:** 2 (RED + GREEN TDD)
- **Files modified:** 2

## Accomplishments

- Piano voicings: correct bass placement for all inversions matching research reference table exactly (C maj all inversions, G7 all 4 inversions, Dm7b5 all 4 inversions)
- Guitar voicings: GUITAR_RECIPES table covering all 16 qualities, clamp+sort+dedup algorithm keeps all voices within MIDI [40..69] across keys C, F, A#, G#
- 198 tests pass: TC-VOICE-01..09 including parameterized strictly-ascending-MIDI invariant

## Task Commits

1. **Task 1: Write failing tests (RED)** - `c65ddb0` (test)
2. **Task 2: Implement voicings.ts (GREEN)** - `6bd7aa6` (feat)

## Files Created/Modified

- `src/training/voicings.ts` — Full implementation: midiToPitch, pitchToMidi, GUITAR_RANGE, GUITAR_RECIPES, voicePianoChord, voiceGuitarChord, voiceChord
- `src/training/voicings.test.ts` — TC-VOICE-01..09 with parameterized strictly-ascending-MIDI invariant and QUALITY_TEST_DEGREE map

## Decisions Made

**GUITAR_RANGE locked to MIDI 40 (E2):** REQUIREMENTS.md VOICE-03 says "A2-A4" but the spec open-C example `[E2,C3,E3,G3,C4,E4]` uses E2. `GUITAR_RANGE = { min: 40, max: 69 }` matches the actual OGG manifest. Reconciling REQUIREMENTS.md wording is a Phase-2 concern.

**Bass placement via upper-boundary rule:** The formula `bassDropFromRoot = 12 - interval` from the plan is incorrect — it drops too much for 1st inversions. The correct rule: compute `rawBass = rootMidi + bassInterval`; drop one octave if `rawBass >= (baseOctave+2)*12`. This correctly produces:
- G7 inv 1: B3 (rawBass=59 < 60, no drop) ✓
- G7 inv 2: D3 (rawBass=62 >= 60, drop) ✓
- C maj inv 1: E3 (rawBass=52 < 60, no drop) ✓

**Extended chord interval sort:** `chordIntervalsFromRoot` for extended chords with intervals > 12 (e.g. `add9` intervals [0,4,7,14]) can return out-of-order bass-up intervals when an inversion wraps the root. Sorting the result in voicings.ts (not modifying chordVocab.ts) fixes ascending order.

**Guitar recipe dedup:** 6-voice recipes (e.g. `maj/0 = [-8,0,4,7,12,16]`) cannot fit all 12 keys in MIDI [40..69] without octave collisions. Silent dedup after clamp+sort reduces voice count for high keys while always staying in range and strictly ascending. TC-VOICE-07 tests only C key (the full 6-voice shape), TC-VOICE-06 tests range bounds only.

## GUITAR_RECIPES Table

All recipes are semitone offsets from chord root at C3 (MIDI 48):

| Quality | Inv 0 | Inv 1 | Inv 2 | Inv 3 |
|---------|-------|-------|-------|-------|
| maj | [-8,0,4,7,12,16] | [4,7,12,16,19] | [7,12,16,19,24] | — |
| min | [0,3,7,12,15] | [3,7,12,15,19] | [7,12,15,19,24] | — |
| dim | [0,3,6,12,15] | [3,6,12,15,18] | [6,12,15,18,21] | — |
| aug | [0,4,8,12,16] | [4,8,12,16,20] | [8,12,16,20,24] | — |
| sus2 | [0,2,7,12,14] | [2,7,12,14,19] | [7,12,14,19,24] | — |
| sus4 | [0,5,7,12,17] | [5,7,12,17,19] | [7,12,17,19,24] | — |
| dom7 | [0,4,7,10,16] | [4,7,10,16,19] | [7,10,16,19,22] | [10,12,16,19,22] |
| maj7 | [0,4,7,11,16] | [4,7,11,16,19] | [7,11,16,19,23] | [11,12,16,19,23] |
| min7 | [0,3,7,10,15] | [3,7,10,15,19] | [7,10,15,19,22] | [10,12,15,19,22] |
| m7b5 | [0,3,6,10,15] | [3,6,10,15,18] | [6,10,15,18,21] | [10,12,15,18,21] |
| dim7 | [0,3,6,9,12] | [3,6,9,12,15] | [6,9,12,15,18] | [9,12,15,18,21] |
| dom7sus4 | [0,5,7,10,17] | [5,7,10,17,19] | [7,10,17,19,22] | [10,12,17,19,22] |
| add9 | [0,4,7,14,16] | [4,7,14,16,19] | [7,14,16,19,24] | — |
| maj9 | [0,4,7,11,14] | [4,7,11,14,19] | [7,11,14,19,23] | [11,12,14,19,23] |
| min9 | [0,3,7,10,14] | [3,7,10,14,19] | [7,10,14,19,22] | [10,12,14,19,22] |
| dom9 | [0,4,7,10,14] | [4,7,10,14,19] | [7,10,14,19,22] | [10,12,14,19,22] |
| dom13 | [0,4,7,10,14] | [4,7,10,14,19] | [7,10,14,19,22] | [10,12,14,19,22] |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed piano bass placement formula**
- **Found during:** Task 2 (GREEN implementation)
- **Issue:** Plan's `bassDropFromRoot = 12 - INTERVALS_BY_QUALITY[quality][inversion]` produces incorrect bass MIDI for 1st inversions. G7 inv 1 should have bass B3=59 but formula gives B2=47.
- **Fix:** Upper-boundary rule: `rawBass = rootMidi + bassInterval`; drop 12 if `rawBass >= (baseOctave+2)*12`.
- **Files modified:** src/training/voicings.ts
- **Verification:** TC-VOICE-03 inv 1 `[B3,D4,F4,G4]` and TC-VOICE-04 inv 1/2 pass exactly.
- **Committed in:** 6bd7aa6

**2. [Rule 1 - Bug] Sorted chordIntervalsFromRoot output for extended chords**
- **Found during:** Task 2 (GREEN implementation) — add9/maj9/min9/dom9/dom13 inversions failing
- **Issue:** `chordIntervalsFromRoot('add9', 1)` returns `[0, 3, 10, 8]` — not ascending — because the root (interval 0) wraps adding +12 but the 9th (interval 14) at index 3 does not, placing the root above the 9th in the output array.
- **Fix:** `const sortedIntervals = [...bassIntervals].sort((a, b) => a - b)` before applying to bassMidi. Cannot modify chordVocab.ts (plan 01-02 artifact).
- **Files modified:** src/training/voicings.ts
- **Verification:** TC-VOICE-01 all quality x inversion combinations now pass.
- **Committed in:** 6bd7aa6

**3. [Rule 1 - Bug] Fixed parameterized test degree compatibility**
- **Found during:** Task 1 (RED phase) — discovered during Task 2 GREEN run
- **Issue:** TC-VOICE-01/05/06 used `degree: 'I'` for all qualities. `validateChord` rejects minor/diminished qualities on degree I.
- **Fix:** Added `QUALITY_TEST_DEGREE` map pairing each quality to a compatible degree (I for major context, ii for minor context, vii° for diminished context).
- **Files modified:** src/training/voicings.test.ts
- **Verification:** All 198 parameterized test variants pass.
- **Committed in:** 6bd7aa6

---

**Total deviations:** 3 auto-fixed (3 Rule 1 bugs)
**Impact on plan:** All fixes required for correctness. The bass formula deviation is a plan specification error. No scope creep.

## Issues Encountered

- The `bassDropFromRoot` formula in the plan (`12 - interval`) is incorrect for 1st inversions across all chords. Derived the correct upper-boundary rule from first principles by tabulating reference cases from the research table.
- `chordIntervalsFromRoot` silently produces non-monotonic output for extended chords (add9, maj9, min9, dom9, dom13) with inversions — a bug in the plan 01-02 implementation that is hidden by the docstring's "strictly ascending" claim. Fixed in consumer without modifying chordVocab.ts.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- `voiceChord`/`voicePianoChord`/`voiceGuitarChord` are ready for Phase 2 sampler integration
- `GUITAR_RANGE.min = 40 (E2)` must be reconciled with REQUIREMENTS.md VOICE-03 "A2" wording before Phase 2 sampler lookup table is built — locked here as a Phase 2 concern
- `chordIntervalsFromRoot` extended-chord sort bug should be fixed in a future chordVocab pass (deferred — not blocking any Phase 1 plans)

---
*Phase: 01-pure-domain*
*Completed: 2026-04-25*
