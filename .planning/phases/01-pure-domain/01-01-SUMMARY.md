---
phase: 01-pure-domain
plan: 01
subsystem: testing
tags: [vitest, typescript, training, scaffolding, tdd]

# Dependency graph
requires: []
provides:
  - Vitest 4.1.5 test harness with node environment and v8 coverage
  - 6 typed module scaffolds under src/training/ (chordVocab, voicings, presets, stats, persistence, roundEngine)
  - 6 matching failing-test stubs proving import resolution
  - Sharp-canonical CHROMATIC_NOTES locked in chordVocab.ts
  - STORAGE_KEY='jam-buddy.trainer' and CURRENT_VERSION=1 locked in persistence.ts
  - npm scripts: test, test:watch, test:coverage
affects: [01-pure-domain plans 02-07, 02-audio-engine, 03-ui-shell, 04-settings-ui, 05-polish]

# Tech tracking
tech-stack:
  added: [vitest@4.1.5, "@vitest/coverage-v8@4.1.5"]
  patterns:
    - "Wave-0 scaffold pattern: stub functions throw 'not implemented — plan XX-YY' until replaced"
    - "Separate vitest.config.ts from vite.config.ts (React plugin incompatible with node test env)"
    - "All training module tests use node environment, no DOM"

key-files:
  created:
    - vitest.config.ts
    - src/training/chordVocab.ts
    - src/training/chordVocab.test.ts
    - src/training/voicings.ts
    - src/training/voicings.test.ts
    - src/training/presets.ts
    - src/training/presets.test.ts
    - src/training/stats.ts
    - src/training/stats.test.ts
    - src/training/persistence.ts
    - src/training/persistence.test.ts
    - src/training/roundEngine.ts
    - src/training/roundEngine.test.ts
  modified:
    - package.json

key-decisions:
  - "vitest.config.ts is separate from vite.config.ts: React plugin targets browser; node env is faster and avoids decode-audio-data/window-undefined surprises"
  - "CHROMATIC_NOTES is intentionally duplicated in chordVocab.ts (not imported from nashville.ts) — chordVocab is the new single source of truth for the trainer subsystem (VOCAB-01)"
  - "STORAGE_KEY has no version embedded in the key name — version lives inside the JSON body to enable migration detection"
  - "Placeholder tests shaped as expect(() => fn()).not.toThrow() against throwing stubs produces deterministic RED that proves (a) import resolves and (b) function symbol exists"

patterns-established:
  - "Stub pattern: function bodies throw new Error('not implemented — plan XX-YY')"
  - "Test file replacement: downstream plans replace .test.ts wholesale with real suites"
  - "Dependency proof: each module imports from ./chordVocab to verify the dependency graph compiles"

requirements-completed: [TEST-01]

# Metrics
duration: 8min
completed: 2026-04-25
---

# Phase 1 Plan 01: Test Harness and Module Scaffolds Summary

**Vitest 4.1.5 test harness with 6 typed training module scaffolds — all imports resolve, CHROMATIC_NOTES and STORAGE_KEY locked, 3 green tests prove the happy path works, 5 red tests prove the harness runs**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-04-25T21:29:44Z
- **Completed:** 2026-04-25T21:37:44Z
- **Tasks:** 5
- **Files modified:** 14 (1 modified, 13 created)

## Accomplishments
- Installed vitest@4.1.5 and @vitest/coverage-v8@4.1.5; added test/test:watch/test:coverage npm scripts
- Created vitest.config.ts with node environment, src/training/**/*.test.ts include glob, and v8 coverage
- Scaffolded all 6 src/training/ modules with strict-typed exports that throw 'not implemented — plan XX-YY'
- Locked sharp-canonical CHROMATIC_NOTES=['C','C#',...,'B'] in chordVocab.ts as trainer subsystem source of truth
- Locked STORAGE_KEY='jam-buddy.trainer' and CURRENT_VERSION=1 in persistence.ts
- `npm test` discovers all 6 test files, zero compile/import errors, 3 tests pass (CHROMATIC_NOTES, STORAGE_KEY, CURRENT_VERSION), 5 fail for correct 'not implemented' reason

## Task Commits

1. **Task 1: Install Vitest and add npm scripts** - `7e726ee` (chore)
2. **Task 2: Write vitest.config.ts** - `7b5e8cf` (chore)
3. **Task 3: Create chordVocab scaffold + failing test stub** - `ffc54b3` (feat)
4. **Task 4: Create voicings, presets, roundEngine, stats, persistence scaffolds** - `e6823a5` (feat)
5. **Task 5: Run vitest harness end-to-end** - verified via be6a07c (no harness-specific files)

**Plan metadata:** _(pending final commit)_

## Files Created/Modified
- `package.json` - Added vitest/coverage-v8 devDependencies and test scripts
- `vitest.config.ts` - Node env, src/training include glob, v8 coverage config
- `src/training/chordVocab.ts` - CHROMATIC_NOTES, KEYS, DegreeSymbol, Quality, Inversion, Chord; 6 stub functions
- `src/training/chordVocab.test.ts` - Failing stub; CHROMATIC_NOTES sharp-canonical test passes
- `src/training/voicings.ts` - Instrument type; voiceChord, voicePianoChord, voiceGuitarChord stubs
- `src/training/voicings.test.ts` - Failing stub for plan 01-03
- `src/training/presets.ts` - Preset interface; empty PRESETS array
- `src/training/presets.test.ts` - Failing stub (expects PRESETS.length === 14)
- `src/training/stats.ts` - ChordStat, StatsStore interfaces; emptyStatsStore, recordOutcome, weakChords stubs
- `src/training/stats.test.ts` - Failing stub for plan 01-05
- `src/training/persistence.ts` - STORAGE_KEY='jam-buddy.trainer', CURRENT_VERSION=1, TrainerPrefs interface, 5 function stubs
- `src/training/persistence.test.ts` - STORAGE_KEY and CURRENT_VERSION tests pass
- `src/training/roundEngine.ts` - RoundConfig, Round interfaces; generateRound stub
- `src/training/roundEngine.test.ts` - Failing stub for plan 01-07

## Decisions Made
- Separate vitest.config.ts from vite.config.ts to avoid React plugin conflicts in node test environment
- CHROMATIC_NOTES duplicated intentionally (not imported from nashville.ts) per VOCAB-01 constraint
- STORAGE_KEY is versionless (version inside JSON body) per Phase 1 decision lock

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## Failing Assertions (for plans 01-02 through 01-07 to replace)

| File | Test | Replaced by |
|------|------|-------------|
| chordVocab.test.ts | `placeholder fails until plan 01-02 implements logic` | plan 01-02 |
| voicings.test.ts | `placeholder fails until plan 01-03 implements logic` | plan 01-03 |
| presets.test.ts | `placeholder fails until plan 01-04 populates PRESETS` | plan 01-04 |
| stats.test.ts | `placeholder fails until plan 01-05 implements logic` | plan 01-05 |
| roundEngine.test.ts | `placeholder fails until plan 01-07 implements logic` | plan 01-07 |

## Vitest Version Installed

- `vitest`: 4.1.5
- `@vitest/coverage-v8`: 4.1.5

## Next Phase Readiness
- Plans 01-02 through 01-07 can immediately run `npm test` with no scaffolding work
- Each plan replaces its corresponding .test.ts file wholesale with real tests + implementation
- feedback latency ~162ms — well within the <5s target

## Self-Check: PASSED

All 13 created files confirmed present on disk. All 4 task commits confirmed in git log (7e726ee, 7b5e8cf, ffc54b3, e6823a5).

---
*Phase: 01-pure-domain*
*Completed: 2026-04-25*
