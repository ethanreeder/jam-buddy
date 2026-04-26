---
phase: 01-pure-domain
plan: 02
subsystem: training
tags: [typescript, music-theory, chord-vocabulary, vitest, tdd]

# Dependency graph
requires:
  - phase: 01-pure-domain plan 01
    provides: vitest config, module scaffolds with stub signatures

provides:
  - Full chord vocabulary implementation: CHROMATIC_NOTES, KEYS, INTERVALS_BY_QUALITY, MAX_INVERSION, DEGREE_SEMITONES_MAJOR, DEGREE_ALLOWED_QUALITIES
  - validateChord — throws on invalid inversion or structurally-incompatible (degree, quality) combo
  - chordKey / parseChordKey — stable round-trip string key, safe for secondary dominants (V/V notation)
  - chordLabel — canonical UI strings (V7, V7/3, iim7b5, bVII, V/V7)
  - chordRootPitch — sharp-canonical root note lookup for any key × degree combination
  - chordIntervalsFromRoot — bass-up semitone offsets for all quality/inversion combos
  - TC-VOCAB-01..08 test suite (74 tests, all passing)

affects: [voicings, presets, roundEngine, stats, persistence, hooks, UI]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Sharp-canonical pitch spelling: CHROMATIC_NOTES locked as sharp-only array; every pitch function returns only values from this array"
    - "Single semitone map (DEGREE_SEMITONES_MAJOR) covers both major and minor diatonic degrees — modal context carried by the DegreeSymbol itself"
    - "validateChord called at parse time (parseChordKey) so invalid chords never exist as values in the system"
    - "chordIntervalsFromRoot returns bass-relative intervals starting at 0 — voicings.ts stacks upward from this"

key-files:
  created: []
  modified:
    - src/training/chordVocab.ts
    - src/training/chordVocab.test.ts

key-decisions:
  - "chordLabel for secondary dominants: quality suffix appended after full degree symbol — V/V + dom7 → 'V/V7' (not 'V7/V'). Inversion appended last: V/V7/1."
  - "DEGREE_ALLOWED_QUALITIES whitelist: diminished degrees (vii°, ii°, #iv°) allow only {dim, dim7, m7b5}; major-context degrees allow maj/dom7/sus/aug; minor-context degrees allow min/min7/dom7/m7b5/etc."
  - "add9 max inversion is 2 (not 3) — placing the major 9th (14 semitones) in the bass is musically incoherent even though add9 has 4 notes"

patterns-established:
  - "Explicit throw with actionable message: every throw includes the invalid value and the valid alternatives"
  - "No any, no silent catches — all type assertions are named (as DegreeSymbol, as Quality)"

requirements-completed: [VOCAB-01, VOCAB-02, VOCAB-03, VOCAB-04, VOCAB-05]

# Metrics
duration: 3min
completed: 2026-04-26
---

# Phase 1 Plan 02: chordVocab Implementation Summary

**Sharp-canonical chord vocabulary with structural validation, label generation, and pitch lookup covering all 24 degrees, 17 qualities, and 4 inversions**

## Performance

- **Duration:** 3 min
- **Started:** 2026-04-26T04:37:53Z
- **Completed:** 2026-04-26T04:41:11Z
- **Tasks:** 2 (RED + GREEN TDD)
- **Files modified:** 2

## Accomplishments
- Full chordVocab.ts implementation replacing all `throw new Error('not implemented')` stubs
- 74-test suite covering round-trip keys, sharp-canonical pitch output across 12 keys x 24 degrees, interval tables, inversion enforcement, structural validation, label formatting, and known reference values
- All tests pass; `npx tsc --noEmit` clean

## Exported API Surface

```typescript
// Constants
export const CHROMATIC_NOTES: readonly string[]               // sharp-canonical chromatic scale
export const KEYS: readonly string[]                          // same 12 values
export const INTERVALS_BY_QUALITY: Record<Quality, readonly number[]>
export const MAX_INVERSION: Record<Quality, 0|1|2|3>
export const DEGREE_SEMITONES_MAJOR: Record<DegreeSymbol, number>
export const DEGREE_ALLOWED_QUALITIES: Record<DegreeSymbol, ReadonlySet<Quality>>

// Types
export type DegreeSymbol = 'I'|'ii'|...|'V/vi'   // 24 members
export type Quality = 'maj'|'min'|...|'dom7sus4'  // 17 members
export type Inversion = 0|1|2|3
export interface Chord { degree: DegreeSymbol; quality: Quality; inversion: Inversion }

// Functions
export function validateChord(c: Chord): void
export function chordKey(c: Chord): string
export function parseChordKey(s: string): Chord
export function chordLabel(c: Chord): string
export function chordRootPitch(key: string, degree: DegreeSymbol): { note: string; octaveOffset: number }
export function chordIntervalsFromRoot(quality: Quality, inversion: Inversion): number[]
```

## chordLabel Convention (secondary dominants)

Quality suffix attaches after the full secondary-dominant symbol:
- `V/V + dom7 + inv 0` → `"V/V7"`
- `V/V + dom7 + inv 1` → `"V/V7/1"`

This preserves the slash-chord notation intact and appends quality+inversion at the end. Phase 4 (UI) reads `chordLabel` directly.

For plain degrees, inversion > 0 appends `/${inversion}` after the quality suffix: `"V7/3"`.

## validateChord: Rejected (degree, quality) combos

Plan 01-04 PRESETS must not use these combinations:

| Degree group | Allowed qualities | Rejected examples |
|---|---|---|
| `vii°`, `ii°`, `#iv°` | `dim`, `dim7`, `m7b5` | `vii°+sus2`, `ii°+min7` |
| `I`, `IV`, `bII`, `bIII`, `bVI`, `bVII`, `III`, `VI`, `VII` | `maj`, `maj7`, `dom7`, `dom7sus4`, `sus2`, `sus4`, `add9`, `maj9`, `dom9`, `dom13`, `aug` | `I+m7b5`, `IV+min` |
| `V`, `V/ii`, `V/iii`, `V/IV`, `V/V`, `V/vi` | `dom7`, `dom9`, `dom13`, `dom7sus4`, `maj`, `sus4`, `sus2`, `aug` | `V+min7`, `V/V+min` |
| `ii`, `iii`, `vi`, `i`, `iv`, `v` | `min`, `min7`, `m7b5`, `sus2`, `sus4`, `dom7`, `dom9`, `min9`, `add9`, `dim`, `dim7` | `ii+maj7`, `vi+dom13` |

Also rejected by inversion range:
- Inversion 3 on any triad quality (`maj`, `min`, `dim`, `aug`, `sus2`, `sus4`)
- Inversion 3 on `add9` (capped at 2)

## Task Commits

1. **Task 1: Write failing tests (RED)** - `a373d2c` (test)
2. **Task 2: Implement chordVocab.ts (GREEN)** - `ded4155` (feat)

## Files Created/Modified
- `src/training/chordVocab.ts` — Full implementation (290 lines; was 52-line stub)
- `src/training/chordVocab.test.ts` — 74-test suite TC-VOCAB-01..08 (was 14-line placeholder)

## Decisions Made
- chordLabel secondary-dominant convention: `V/V7` not `V7/V` — plan had conflicting specs in behavior vs implementation sections; implementation examples take precedence
- DEGREE_ALLOWED_QUALITIES whitelist built from 4 quality groups rather than per-degree repetition — DRY, easier to audit
- DEGREE_SEMITONES_MAJOR merges major and minor diatonic into a single table; modal context is carried by the DegreeSymbol case (I vs i, IV vs iv, etc.)

## Deviations from Plan

None — plan executed exactly as written (the chordLabel format discrepancy was within the plan's stated conventions; implementation examples were definitive).

## Issues Encountered
- Plan TC-VOCAB-06 had conflicting label spec for V/V: behavior section said `"V7/V"`, implementation section said `"V/V7"`. Resolved by trusting the implementation examples section (more specific, closer to the pinned convention).

## Next Phase Readiness
- chordVocab.ts is the load-bearing root; all downstream plans (voicings, presets, roundEngine, stats, persistence) may safely import its types and helpers
- DEGREE_ALLOWED_QUALITIES whitelist is the gating contract for presets — plan 01-04 must only use combinations in the allowed sets
- Sharp-canonical spelling is locked end-to-end

---
*Phase: 01-pure-domain*
*Completed: 2026-04-26*
