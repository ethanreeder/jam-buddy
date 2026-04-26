---
phase: 01-pure-domain
plan: "06"
subsystem: storage
tags: [localStorage, persistence, typescript, vitest, injectable-storage]

# Dependency graph
requires:
  - phase: 01-pure-domain-02
    provides: Chord type from chordVocab.ts
  - phase: 01-pure-domain-05
    provides: StatsStore + emptyStatsStore from stats.ts

provides:
  - STORAGE_KEY constant ('jam-buddy.trainer')
  - CURRENT_VERSION constant (1)
  - TrainerPrefs interface (enabledChords, instrument, tonicMode, keyMode, fixedKey, length, tempo, adaptiveWeighting, startOnTonic)
  - defaults() returning starter prefs (I, IV, V, vi in C major) + empty stats
  - serialize(prefs, stats) — writes version:1 inside JSON body
  - parse(raw) — throws on corrupt JSON; returns null on version mismatch
  - loadTrainerDataWith(storage) — injectable wrapper, never throws
  - saveTrainerDataWith(storage, data) — injectable wrapper, swallows quota errors
  - loadTrainerData() — top-level localStorage wrapper with window guard
  - saveTrainerData(data) — top-level localStorage wrapper with window guard

affects:
  - Phase 3 (useTrainerState hook — reads/writes via loadTrainerData/saveTrainerData)
  - Phase 4 (UI settings panel — mutates prefs and calls saveTrainerData)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Injectable storage via Pick<Storage, 'getItem' | 'setItem'> — lets node-env tests pass stubs without DOM
    - Pure-logic / I/O wrapper split — serialize/parse/defaults are deterministic functions; loadTrainerDataWith/saveTrainerDataWith own all side effects
    - Version-in-body migration pattern — STORAGE_KEY is permanently 'jam-buddy.trainer'; version integer inside JSON enables future migration detection

key-files:
  created: []
  modified:
    - src/training/persistence.ts
    - src/training/persistence.test.ts

key-decisions:
  - "STORAGE_KEY = 'jam-buddy.trainer' (no .v1 suffix) — key is permanent; version field lives inside the JSON body as { version: 1 }"
  - "parse() throws on syntactically invalid JSON (intentional); only the I/O wrapper layer catches and resets — pure-logic core never silently swallows errors"
  - "Pick<Storage, 'getItem' | 'setItem'> instead of full Storage interface — allows minimal stubs in node-env tests without implementing length/key()/removeItem()/clear()"
  - "console.warn messages are human-readable and prefix with 'jam-buddy:' — Phase 4 banner UI can match on this prefix if needed"

patterns-established:
  - "Injectable storage pattern: any function touching localStorage takes Pick<Storage, 'getItem' | 'setItem'> so tests run without a DOM"
  - "Failure-safe I/O: wrapper functions catch ALL errors, log with console.warn, return defaults — caller never crashes from storage issues"

requirements-completed: [PRESET-05, PERSIST-01, PERSIST-02, PERSIST-03, PERSIST-04]

# Metrics
duration: 8min
completed: 2026-04-25
---

# Phase 01 Plan 06: Persistence Summary

**localStorage persistence with version-in-body schema, injectable storage injection for node-env tests, and console.warn failure-safe reset on corrupt JSON, version mismatch, and quota errors**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-04-25T21:44:00Z
- **Completed:** 2026-04-25T21:46:31Z
- **Tasks:** 2 (RED + GREEN)
- **Files modified:** 2

## Accomplishments

- Locked STORAGE_KEY as `'jam-buddy.trainer'` forever — version lives inside JSON body as `{ version: 1, prefs, stats }`
- Implemented pure-logic core (defaults, serialize, parse) fully decoupled from browser I/O
- Implemented injectable I/O wrappers (loadTrainerDataWith / saveTrainerDataWith) using `Pick<Storage, 'getItem' | 'setItem'>` — tests run in node env with no DOM
- All 7 persistence test cases (TC-PERSIST-01..07) pass including round-trip, version mismatch, corrupt JSON, empty storage, and quota error swallow

## Task Commits

1. **Task 1: Write failing tests (RED)** - `6ede321` (test)
2. **Task 2: Implement persistence.ts (GREEN)** - `3578002` (feat)

## Files Created/Modified

- `src/training/persistence.ts` — Full implementation: STORAGE_KEY, CURRENT_VERSION, TrainerPrefs, StoredBlob, defaults, serialize, parse, loadTrainerDataWith, saveTrainerDataWith, loadTrainerData, saveTrainerData
- `src/training/persistence.test.ts` — TC-PERSIST-01..07 covering round-trip, version mismatch, corrupt JSON, empty storage, warn spy assertions, and quota error swallow

## Defaults Reference

For Phase 4 UI and Phase 3 state hooks:

```ts
defaults().prefs = {
  enabledChords: [
    { degree: 'I',  quality: 'maj', inversion: 0 },
    { degree: 'IV', quality: 'maj', inversion: 0 },
    { degree: 'V',  quality: 'maj', inversion: 0 },
    { degree: 'vi', quality: 'min', inversion: 0 },
  ],
  instrument: 'piano',
  tonicMode: 'chord',
  keyMode: 'fixed',
  fixedKey: 'C',
  length: 4,
  tempo: 90,
  adaptiveWeighting: false,
  startOnTonic: false,
}
```

## console.warn Message Strings

Phase 4 banner UI can match on these exact prefixes:

| Scenario | Message |
|---|---|
| Version mismatch | `'jam-buddy: trainer storage version mismatch. Resetting to defaults.'` |
| Corrupt JSON | `'jam-buddy: trainer storage corrupt. Resetting to defaults.'` |
| Quota exceeded | `'jam-buddy: failed to save trainer data.'` |
| No localStorage | `'jam-buddy: window.localStorage is unavailable. Using defaults.'` |

All messages are prefixed with `jam-buddy:`.

## Decisions Made

- Used `Pick<Storage, 'getItem' | 'setItem'>` so tests don't need to implement the full Storage interface
- `parse()` intentionally re-throws JSON.parse errors — the I/O wrapper is the only place errors are caught
- `loadTrainerData()` guards `typeof window === 'undefined'` before accessing `window.localStorage` (SSR / node safety)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed invalid Vitest assertion `toHaveBeenCalledAtLeastOnce`**
- **Found during:** Task 2 (GREEN run)
- **Issue:** `toHaveBeenCalledAtLeastOnce()` is not a valid Chai/Vitest property — threw "Invalid Chai property" at runtime
- **Fix:** Replaced all three occurrences with `toHaveBeenCalled()` (the correct Vitest API)
- **Files modified:** src/training/persistence.test.ts
- **Verification:** All 10 tests passed GREEN after fix
- **Committed in:** `3578002` (GREEN commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 - Bug in test assertion API)
**Impact on plan:** Trivial API name correction. No scope creep.

## Issues Encountered

None beyond the assertion API fix above.

## Next Phase Readiness

- persistence.ts is complete and exports all required symbols
- `loadTrainerData` / `saveTrainerData` are the top-level entry points for Phase 3 `useTrainerState` hook
- `loadTrainerDataWith` / `saveTrainerDataWith` can be used in any future test or SSR context
- STORAGE_KEY and console.warn message strings are now locked references for Phase 4 UI

---
*Phase: 01-pure-domain*
*Completed: 2026-04-25*
