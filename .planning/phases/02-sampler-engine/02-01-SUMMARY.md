---
phase: 02-sampler-engine
plan: 01
subsystem: audio
tags: [tone.js, sampler, vitest, typescript, samples, cdnurls]

requires:
  - phase: 01-pure-domain
    provides: voicings.ts and chordVocab.ts with sharp-canonical pitch types that useSamplerEngine will consume

provides:
  - SAMPLE_MANIFESTS: 30 verified Salamander piano URLs + 37 verified jsDelivr guitar URLs with sharp-canonical keys
  - SamplerEngine interface locked (8 members) for Wave 2 implementation
  - SamplerStatus type alias locked
  - useSamplerEngine hook scaffold with throwing stubs
  - vitest glob expanded to cover src/hooks/**/*.test.ts
  - 11 RED test stubs targeting AUDIO-02/03/04/05/07 for Wave 2 to implement

affects:
  - 02-02 (implements useSamplerEngine against the locked interface and manifest)
  - 03-trainer-state (consumes SamplerEngine type)
  - 04-ui (consumes useSamplerEngine)
  - 05-wiring (integration)

tech-stack:
  added: []
  patterns:
    - "Sharp-canonical pitch keys in urls map (e.g., 'C#3') paired with Salamander/jsDelivr CDN filenames (e.g., 'Cs3.mp3')"
    - "as const manifest export for zero-runtime-cost tree-shakable static data"
    - "vi.mock('tone', ...) wholesale mock shape for hook tests in node environment"
    - "Skipped test scaffolding (it.skip) to lock RED state for Wave 2 TDD"

key-files:
  created:
    - src/training/samples.ts
    - src/training/samples.test.ts
    - src/hooks/useSamplerEngine.ts
    - src/hooks/useSamplerEngine.test.ts
    - scripts/verify-sample-urls.mjs
  modified:
    - vitest.config.ts

key-decisions:
  - "Piano CDN has 30 samples (not 31 as described in plan text) — verified by HEAD-fetching all URLs; A0 + [C,D#,F#,A] x 7 octaves + C8 = 30"
  - "Guitar CDN has 37 samples (not 36 as described in plan text) — enumerated from jsDelivr directory listing; D2/D3/D4/D5 are all present"
  - "playChord uses Tone.Unit.Time for time parameter (from CONTEXT.md) not unknown (from PLAN.md interfaces block)"
  - "Test file has 2 active passing tests (not 1) — added a second compile-check for module exports"

patterns-established:
  - "Pattern: CDN URL manifest — keys are sharp-canonical Tone.js pitch strings; values are verbatim CDN filenames"
  - "Pattern: Hook scaffold — throwing stubs + locked TypeScript interface = Wave 2 has contracts on disk before writing a line of implementation"

requirements-completed:
  - AUDIO-01

duration: 7min
completed: 2026-04-26
---

# Phase 2 Plan 01: Sampler Engine Scaffold Summary

**Sample manifest with 30 piano + 37 guitar CDN-verified URLs, locked SamplerEngine TypeScript interface, and 11 RED test stubs ready for Wave 2 TDD implementation**

## Performance

- **Duration:** ~7 min
- **Started:** 2026-04-26T08:19:00Z
- **Completed:** 2026-04-26T08:23:27Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- `SAMPLE_MANIFESTS` fully populated with 30 Salamander piano MP3s and 37 jsDelivr guitar OGGs — all 67 URLs HEAD-fetched and confirmed HTTP 200
- `SamplerEngine` interface and `SamplerStatus` type locked for downstream phases; hook scaffold compiles cleanly with `tsc --noEmit`
- `vitest.config.ts` expanded with `src/hooks/**/*.test.ts` glob; 11 RED skipped tests scaffold Wave 2 TDD targets
- `scripts/verify-sample-urls.mjs` available for future manifest changes

## Task Commits

1. **Task 1: Expand vitest config + scaffold sample manifest module + tests** - `70184dc` (feat)
2. **Task 2: Scaffold useSamplerEngine hook + RED test file** - `250811e` (feat)

## Files Created/Modified

- `vitest.config.ts` - Added `src/hooks/**/*.test.ts` to include and coverage globs
- `src/training/samples.ts` - `SAMPLE_MANIFESTS` as const export; 30 piano + 37 guitar sharp-canonical URL maps; Salamander + jsDelivr baseUrls
- `src/training/samples.test.ts` - 7 describe blocks covering AUDIO-01: manifest existence, baseUrl shape, count, key format, value format, URL validity, licenseNote
- `src/hooks/useSamplerEngine.ts` - Exports `SamplerStatus`, `SamplerEngine`, `useSamplerEngine`; re-exports `Instrument`; all 5 methods throw `'not implemented — plan 02-02'`
- `src/hooks/useSamplerEngine.test.ts` - `vi.mock('tone')` + 2 passing smoke tests + 11 `it.skip` stubs for AUDIO-02/03/04/05/07 + Tone.Draw guard
- `scripts/verify-sample-urls.mjs` - HEAD-fetches all manifest URLs; exits 0 if all 200

## Decisions Made

- **Piano count = 30, not 31:** The plan text says "31 MP3s" but the actual Salamander grid is A0 + [C, D#, F#, A] × 7 octaves + C8 = 30. All 30 URLs verified 200.
- **Guitar count = 37, not 36:** The plan text says "36 OGG files" but jsDelivr enumerates 37 (D2 + D3 + D4 + D5 = 4 D-notes, not 3). All 37 URLs verified 200.
- **`Tone.Unit.Time` used for `playChord`'s `time` parameter:** CONTEXT.md specifies this type; PLAN.md interfaces block inconsistently says `unknown`. CONTEXT.md takes precedence as the locked contract.
- **2 active tests instead of 1:** Added a second passing assertion checking `typeof useSamplerEngine === 'function'` alongside the import smoke test. Both pass; Wave 2 inherits 2 passing + 11 skipped.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Corrected piano URL count from 31 to 30**
- **Found during:** Task 1 (URL verification)
- **Issue:** Plan states 31 piano samples but actual Salamander CDN has 30 (verified via HTTP HEAD)
- **Fix:** Used 30 keys in `SAMPLE_MANIFESTS.piano.urls`; test asserts `toBe(30)`; verification script confirmed all 30 return 200
- **Files modified:** `src/training/samples.ts`, `src/training/samples.test.ts`
- **Verification:** `node scripts/verify-sample-urls.mjs` exits 0; all 30 piano URLs return HTTP 200

**2. [Rule 1 - Bug] Corrected guitar URL count from 36 to 37**
- **Found during:** Task 1 (jsDelivr directory enumeration)
- **Issue:** Plan states 36 guitar OGG files but jsDelivr lists 37 (D has entries at octaves 2, 3, 4, 5)
- **Fix:** Used 37 keys in `SAMPLE_MANIFESTS.guitar.urls`; test asserts `toBe(37)`; all 37 verified 200
- **Files modified:** `src/training/samples.ts`, `src/training/samples.test.ts`
- **Verification:** `node scripts/verify-sample-urls.mjs` exits 0; all 37 guitar URLs return HTTP 200

---

**Total deviations:** 2 auto-fixed (both Rule 1 — data corrections based on CDN verification)
**Impact on plan:** Essential corrections — Tone.Sampler silently fails on 404s. Fixing before Wave 2 implementation prevents silent audio failures.

## Issues Encountered

None beyond the URL count discrepancies documented above.

## Next Phase Readiness

- Wave 2 (plan 02-02) has everything it needs on disk:
  - `SAMPLE_MANIFESTS` fully populated and CDN-verified
  - `SamplerEngine` interface locked and type-checked
  - 11 `it.skip` entries naming exactly what to implement per requirement
  - `vi.mock('tone')` shape with `onloadStore`/`onerrorStore` capture ready for async test helpers
- No blockers for Wave 2

---
*Phase: 02-sampler-engine*
*Completed: 2026-04-26*
