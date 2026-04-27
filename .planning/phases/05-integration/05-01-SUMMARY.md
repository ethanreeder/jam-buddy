---
phase: 05-integration
plan: 01
subsystem: ui
tags: [react, vitest, rtl, mode-routing, integration]

requires:
  - phase: 04-ui-components
    provides: ChordTrainer composition root (built but not yet wired)
  - phase: 03-state-machine-round-player
    provides: useTrainer hook (consumed by ChordTrainer)
provides:
  - 'chord-trainer' added to Mode union
  - Sidebar NAV_ITEMS extended with Chord Trainer entry
  - App.tsx renderMode switch routes to <ChordTrainer />
  - Sidebar.test.tsx + App.test.tsx regression coverage for all 4 modes
  - REQUIREMENTS.md VOICE-03 wording reconciled (E2-A4)
affects:
  - 05-02 (Playwright integration test now has a wired UI surface to drive)
  - 05-03 (DP-3 build cleanup unblocked once tsc-b errors fixed)

tech-stack:
  added: []
  patterns:
    - 'vi.mock heavy mode children at module top before App import (mirrors ChordTrainer.test.tsx pattern)'
    - 'Sidebar.test.tsx co-located with component (.test.tsx co-location, picked up by component/jsdom Vitest project)'

key-files:
  created:
    - src/components/Sidebar.test.tsx
    - src/App.test.tsx
  modified:
    - src/types/index.ts
    - src/components/Sidebar.tsx
    - src/App.tsx
    - vitest.config.ts
    - .planning/REQUIREMENTS.md

key-decisions:
  - "ChordTrainer icon: '🎯' (target reticle, matches existing emoji-style nav)"
  - "App.tsx import placed alphabetically (ChordPlayer → ChordTrainer → Metronome → ScaleExplorer) for tidy import block"
  - "vitest.config.ts component project glob extended to include 'src/*.test.tsx' so App.test.tsx is discovered (Rule 3 deviation — additive, no semantic change)"

patterns-established:
  - "Mode union extension is purely additive — existing 3 members byte-identical, single new tail entry"
  - "Mode-router switch test uses vi.mock for ALL 4 mode children with identifiable headings, asserting routing without booting Tone.js / sample manifests"

requirements-completed:
  - MODE-01
  - MODE-02
  - DP-4

duration: ~3 min
completed: 2026-04-27
---

# Phase 5 Plan 01: Mode Wiring Summary

**Wired existing `<ChordTrainer />` composition root into the production app via 4-line additive edit (Mode union + NAV_ITEMS entry + App import + switch case) and reconciled VOICE-03 doc wording.**

## Performance

- **Duration:** ~3 min (epoch delta 148s)
- **Started:** 2026-04-27T17:00:09Z
- **Completed:** 2026-04-27T17:02:37Z
- **Tasks:** 3 (all auto, 2 with TDD red→green)
- **Files modified:** 5 production/config + 2 new tests
- **Test delta:** +9 tests (504 → 513), all green

## Accomplishments

- Mode union now includes `'chord-trainer'`; TypeScript exhaustiveness in `renderMode` is satisfied by the new switch case (no more compiler warning for the union)
- Sidebar renders the new "Chord Trainer" nav entry alongside the existing 3, and clicking it routes to `<ChordTrainer />`
- Regression coverage: Sidebar.test.tsx (4 tests) confirms all 4 nav items render and route correctly with active-class styling; App.test.tsx (5 tests) confirms each of the 4 modes routes to its component (existing 3 unchanged)
- VOICE-03 wording in REQUIREMENTS.md now reflects the locked E2-A4 sample-manifest reality (with overage to D5 acceptable per the actual `tonejs-instrument-guitar-acoustic-{ogg,mp3}` 37-note manifest), closing DP-4
- Locked-files invariant verified intact: `git diff --quiet` returns 0 across `src/utils/nashville.ts`, `src/components/ChordPlayer.tsx`, `src/components/Metronome.tsx`, `src/components/ScaleExplorer.tsx`, `src/hooks/useAudioEngine.ts`

## Task Commits

Each task committed atomically:

1. **Task 1 (RED): Sidebar 4-mode test scaffold** — `2d24644` (test)
2. **Task 1 (GREEN): Mode union + NAV_ITEMS entry** — `a120644` (feat)
3. **Task 2 (RED): App.tsx routing test scaffold + vitest.config glob fix** — `c2fe92e` (test)
4. **Task 2 (GREEN): App.tsx import + switch case** — `06416e4` (feat)
5. **Task 3: VOICE-03 wording reconciliation (DP-4)** — `4e9e57f` (docs)

**Plan metadata commit:** to follow (this SUMMARY + STATE.md + ROADMAP.md + REQUIREMENTS.md updates).

## Files Created/Modified

**Created:**
- `src/components/Sidebar.test.tsx` — 4 tests covering all-modes rendering, click-to-route wiring, active styling
- `src/App.test.tsx` — 5 tests covering default mode + each of the 4 mode routes via `vi.mock`-stubbed children

**Modified:**
- `src/types/index.ts` — single-line append: `| 'chord-trainer'` to `Mode` union
- `src/components/Sidebar.tsx` — single-line append: `{ id: 'chord-trainer', label: 'Chord Trainer', icon: '🎯' }` after the `scale-explorer` entry
- `src/App.tsx` — 2 added lines: `ChordTrainer` import + `case 'chord-trainer': return <ChordTrainer />` switch case
- `vitest.config.ts` — single line added to component-project `include` glob: `'src/*.test.tsx'` (so the root-level App.test.tsx is discovered)
- `.planning/REQUIREMENTS.md` — VOICE-03 wording: `(A2–A4 natural)` → `(E2–A4 natural, with overage to D5 acceptable per the actual 'tonejs-instrument-guitar-acoustic-{ogg,mp3}' 37-note manifest)`

## Decisions Made

- **Icon choice — `🎯`:** Per CONTEXT.md "or another suitable emoji — keep consistent with existing icon style"; `🎯` (target reticle) reads as a precision/training metaphor and visually distinguishes from the three instrument emojis (🎸 🥁 🎹).
- **Import alphabetical:** Placed `ChordTrainer` import between `ChordPlayer` and `Metronome` rather than at the bottom, keeping the import block tidy. Plan said "alphabetical placement after the existing 3 component imports — keep the import block tidy"; I read that as alphabetical *within* the existing component-import block, which yields C-C-M-S order and is the cleanest reading.
- **vitest.config.ts glob fix (Rule 3):** Plan put App.test.tsx at `src/App.test.tsx` but the existing component-project `include` was `src/components/**/*.test.tsx` + `src/hooks/**/*.test.tsx` only — App.test.tsx wouldn't be discovered. Smallest blocking-fix is to prepend `'src/*.test.tsx'` to the include array. Additive, no other test files affected, no semantic change to existing test discovery.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 — Blocking] vitest.config.ts component-project glob did not cover `src/App.test.tsx`**
- **Found during:** Task 2 RED step (running `npm test -- App.test`)
- **Issue:** `vitest run App.test` returned "No test files found, exiting with code 1" because the component project's `include` array was scoped to `src/components/**` and `src/hooks/**` — root-level `src/App.test.tsx` matched neither pattern.
- **Fix:** Prepended `'src/*.test.tsx'` to the component-project `include` array in `vitest.config.ts`. Existing test files are unaffected; only newly-discovered file is `src/App.test.tsx`.
- **Files modified:** `vitest.config.ts` (1 line added inside the existing component project's `include` array)
- **Verification:** `npm test -- App.test` discovered and ran the 5 new tests; `npm test` total went from 504 → 513 (5 from App.test.tsx + 4 from Sidebar.test.tsx = +9, exactly the predicted delta).
- **Committed in:** `c2fe92e` (folded into the Task 2 RED commit alongside the test file)

---

**Total deviations:** 1 auto-fixed (Rule 3 — Blocking)
**Impact on plan:** Necessary to make the planned App.test.tsx discoverable. Single-line additive change to test config; production code surface and existing test discovery semantics are unchanged.

## Issues Encountered

- **Pre-existing tsc-b error surfaces in test file too:** `npx tsc --noEmit -p tsconfig.app.json` reports `src/components/Sidebar.test.tsx(49,21): error TS2322: Type '"chord-trainer"' is not assignable to type 'Mode'` only when checked BEFORE the production-code edits land — this is the expected RED state in TDD and resolves cleanly once the Mode union extension lands. Vitest's esbuild-based transform strips types so RED tests still execute. This is the SAME class of pre-existing tsc-b noise tracked under DP-3 (Plan 05-03). No action taken here per scope boundary.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

Ready for Plan 05-02 (Playwright integration test + DP-1 headless race + DP-2 Safari MP3 fallback):
- ChordTrainer is now reachable via the production sidebar nav, so a Playwright test can drive the real route (no longer needs `trainer-smoke.html`)
- `useTrainer` stale-wrapper race (DP-1) is unchanged here — Plan 05-02 will fix it (CONTEXT.md decisions section documents the approach: pass `SamplerEngineCore` instance directly into `TrainerCore` rather than the React-snapshot wrapper)
- Safari OGG decode failure (DP-2) is unchanged here — Plan 05-02 will add the MP3 fallback via `pickInstrumentManifest(instrument, ua)` in `src/training/samples.ts`

Plan 05-03 (DP-3 build cleanup) remains independent — `npm run build` still exits non-zero due to pre-existing `tsc -b` errors (the `_exhaustive: never = action` pattern in `useTrainerState.ts` is one known offender). Out of scope for this plan.

## Self-Check: PASSED

Verification of claims in this SUMMARY:
- `src/components/Sidebar.test.tsx` — FOUND
- `src/App.test.tsx` — FOUND
- `src/types/index.ts` contains `'chord-trainer'` — FOUND (line 1)
- `src/components/Sidebar.tsx` contains `id: 'chord-trainer'` — FOUND (line 13)
- `src/App.tsx` contains `import { ChordTrainer }` — FOUND (line 4)
- `src/App.tsx` contains `case 'chord-trainer'` — FOUND (line 15)
- `.planning/REQUIREMENTS.md` VOICE-03 contains `E2–A4` — FOUND (line 25)
- Commit `2d24644` (Sidebar RED) — FOUND
- Commit `a120644` (Mode union + Sidebar GREEN) — FOUND
- Commit `c2fe92e` (App RED + vitest config) — FOUND
- Commit `06416e4` (App GREEN) — FOUND
- Commit `4e9e57f` (VOICE-03 docs) — FOUND
- Locked-files invariant: `git diff --quiet src/utils/nashville.ts src/components/ChordPlayer.tsx src/components/Metronome.tsx src/components/ScaleExplorer.tsx src/hooks/useAudioEngine.ts` exits 0 — VERIFIED
- `npm test`: 513/513 passing — VERIFIED

---
*Phase: 05-integration*
*Completed: 2026-04-27*
