---
phase: 04-ui-components
plan: 01
subsystem: testing
tags: [vitest, jsdom, react-testing-library, jest-dom, vite-multipage, react-hooks, keyboard-shortcuts]

# Dependency graph
requires:
  - phase: 02-sampler-engine
    provides: vite multi-page input pattern (rollupOptions.input main+smoke); sibling smoke-entry.tsx mount template
  - phase: 03-state-machine-round-player
    provides: useTrainer composition hook (will mount in plan 04-04); 413 unit tests baseline
provides:
  - Vitest 4 projects[] config (unit/node + component/jsdom) with extension-based glob split (.test.ts vs .test.tsx)
  - @testing-library/react + jest-dom + user-event + jsdom devDeps locked for the rest of Phase 4
  - src/test-setup.ts (jest-dom/vitest matcher registration + RTL afterEach cleanup)
  - src/utils/browser.ts (isSafari helper for ANSWER-grid Safari guitar-audio note in plan 04-02)
  - src/hooks/useKeyboardShortcuts.ts (handler-ref pattern; ANSWER-07 prerequisite for plan 04-02)
  - trainer-smoke.html + src/trainer-smoke-entry.tsx (placeholder; ChordTrainer mount lands in plan 04-04)
affects: [04-02-leaf-components, 04-03-composite-components, 04-04-chord-trainer-root, 05-routing-integration]

# Tech tracking
tech-stack:
  added:
    - "@testing-library/react ^16.3.2"
    - "@testing-library/jest-dom ^6.9.1"
    - "@testing-library/user-event ^14.6.1"
    - "@testing-library/dom ^10.4.x (RTL 16 peer dep)"
    - "jsdom ^25.0.1"
  patterns:
    - "Vitest 4 projects[] for mixed environments (node for pure tests, jsdom for component tests)"
    - "Handler-ref pattern in custom hooks (useRef + assign on every render) to prevent stale-closure bugs"
    - "Negative-lookahead UA regex for Safari detection (excludes Chrome/Chromium/Edg/OPR/Brave)"
    - "Sibling vite multi-page entry per UI surface (smoke.html + trainer-smoke.html share the pattern)"

key-files:
  created:
    - "vitest.config.ts (rewritten — projects[] shape)"
    - "src/test-setup.ts"
    - "src/utils/browser.ts"
    - "src/utils/browser.test.ts"
    - "src/hooks/useKeyboardShortcuts.ts"
    - "src/hooks/useKeyboardShortcuts.test.tsx"
    - "trainer-smoke.html"
    - "src/trainer-smoke-entry.tsx"
    - ".planning/phases/04-ui-components/deferred-items.md"
  modified:
    - "package.json (added 5 devDeps)"
    - "package-lock.json"
    - "tsconfig.app.json (compilerOptions.types += vitest/globals + @testing-library/jest-dom)"
    - "vite.config.ts (rollupOptions.input += trainerSmoke)"

key-decisions:
  - "Vitest 4 projects[] used instead of two separate config files — single npm test runs both projects; coverage stays at root because Vitest 4 disallows per-project coverage block"
  - "Extension-based glob split: .test.ts → unit (node), .test.tsx → component (jsdom). Avoids per-file environment annotations; clean and grep-friendly"
  - "@testing-library/dom installed explicitly as a peer dep of RTL 16 — npm did not auto-install it on first pass, so unit-of-record commit logs the addition"
  - "Plan 04-01 ships a placeholder trainer-smoke mount, not the real ChordTrainer wiring (deferred to plan 04-04 per phase plan); this keeps 04-01 strictly an infra plan"
  - "Pre-existing peer-dep mismatch (vite 8 vs @tailwindcss/vite ^7) and pre-existing tsc-b errors logged in deferred-items.md; locked-files invariant prevented inline fixes for the _exhaustive: never sentinel in useTrainerState.ts"

patterns-established:
  - "Test-tier separation: unit tests in node project (fast, no DOM), component tests in jsdom project (full DOM, RTL); shared coverage at root"
  - "RTL setup-once: jest-dom/vitest entry path auto-registers matchers; afterEach(cleanup) prevents test bleed without manual unmount in every test"
  - "Sibling smoke-entry pattern: each Phase introducing a new full-screen UI surface adds a root-level *.html + src/*-entry.tsx pair behind rollupOptions.input"
  - "Handler-ref hook pattern: useRef stores latest props; useEffect with [] deps registers the listener once; ref.current[key] dispatches the freshest closure"

requirements-completed: []

# Metrics
duration: 6min
completed: 2026-04-26
---

# Phase 4 Plan 1: Test Infrastructure + Hook & Smoke Scaffolds Summary

**Vitest 4 projects[] migration (unit/node + component/jsdom) with RTL/jest-dom/user-event/jsdom devDeps, useKeyboardShortcuts handler-ref hook, isSafari helper, and a placeholder trainer-smoke vite multi-page entry — all required substrate for plans 04-02 through 04-04.**

## Performance

- **Duration:** 6 min
- **Started:** 2026-04-26T23:40:31Z
- **Completed:** 2026-04-26T23:46:22Z
- **Tasks:** 3 (Task 2 split into RED + GREEN per TDD)
- **Files modified:** 12 (8 created, 4 modified)

## Accomplishments

- Migrated `vitest.config.ts` to Vitest 4 `projects[]` shape with extension-based glob split — existing 413 tests run unchanged in the new `unit` (node) project; new `component` (jsdom) project added with 6 tests on day one.
- Installed and pinned the RTL stack (`@testing-library/react ^16.3`, `jest-dom ^6.9`, `user-event ^14.6`, `@testing-library/dom ^10.4`, `jsdom ^25.0`) — none of these were previously in the project.
- Shipped `useKeyboardShortcuts` (handler-ref pattern, INPUT/TEXTAREA/SELECT/contenteditable suppression) with 6 jsdom tests covering keydown match, focus suppression, unmount cleanup, and stale-closure protection.
- Shipped `isSafari()` helper using MDN's negative-lookahead regex with 5 unit tests (Safari/Chrome/Edge/Firefox UA + navigator-undefined guard).
- Wired the trainer-smoke harness end-to-end: `trainer-smoke.html` at project root, `src/trainer-smoke-entry.tsx` mounting a Tailwind-styled placeholder, and `vite.config.ts` rollupOptions.input updated to emit `dist/trainer-smoke.html` from production builds.
- Total test count: **413 → 424** (+5 unit, +6 component). Both projects green.
- AUDIO-06 + Phase 2/3 file-lock invariant intact: `git diff` empty for `useAudioEngine.ts`, `useSamplerEngine.ts`, `useTrainer.ts`, `useTrainerState.ts`, plus `smoke-entry.tsx` and `smoke.html`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Vitest projects[] migration + devDeps + test-setup + tsconfig types** — `752a122` (chore)
2. **Task 2 RED: failing tests for useKeyboardShortcuts + isSafari** — `51db9b1` (test)
3. **Task 2 GREEN: implementations of useKeyboardShortcuts + isSafari** — `62608e4` (feat)
4. **Task 3: trainer-smoke harness with placeholder mount + vite entry** — `233cb87` (feat)

_Note: Task 2 was a TDD task per the plan (`tdd="true"`) and was split into RED + GREEN commits._

## Vitest CLI Output Snippet

Both projects register and run independently:

```
$ npm test -- --project unit
 Test Files  11 passed (11)
      Tests  418 passed (418)         # 413 pre-existing + 5 browser

$ npm test -- --project component
 Test Files  1 passed (1)
      Tests  6 passed (6)             # useKeyboardShortcuts only (jsdom)

$ npm test
 Test Files  12 passed (12)
      Tests  424 passed (424)         # 418 + 6
```

Verbose reporter prints `|unit|` and `|component|` tags on each test, confirming the project mapping is honored. No `environmentMatchGlobs` deprecation warnings (Vitest 4 removed that option; `projects[]` is the canonical replacement).

## Confirmation: Existing Pure Tests Stay in Node

The `unit` project's `include` glob is `src/training/**/*.test.ts`, `src/hooks/**/*.test.ts`, `src/utils/**/*.test.ts`. The `component` project's glob is `src/components/**/*.test.tsx`, `src/hooks/**/*.test.tsx`. All pre-Phase-4 test files use the `.test.ts` extension and are picked up by the `unit` project under the `node` environment — no jsdom overhead, no environment leakage. Spot-checked: `useSamplerEngine.test.ts`, `useTrainer.test.ts`, `useTrainerState.test.ts`, `chordVocab.test.ts`, `roundEngine.test.ts`, `persistence.test.ts`, `presets.test.ts`, `trainerReducer.test.ts`, `nashville.test.ts` — all run under `|unit|` per verbose output.

## Test Count Before/After

| Metric            | Before Plan 04-01 | After Plan 04-01 |
|-------------------|-------------------|------------------|
| Total tests       | 413               | 424              |
| Test files        | 10                | 12               |
| Unit (node) count | 413               | 418              |
| Component (jsdom) count | 0           | 6                |

## AUDIO-06 + Phase 2/3 File-Lock Confirmation

```
$ git diff --stat src/hooks/useAudioEngine.ts src/hooks/useSamplerEngine.ts src/hooks/useTrainer.ts src/hooks/useTrainerState.ts
(empty output — no diff)
```

Plus the Phase 2 smoke-entry/smoke.html files were also untouched per Task 3 done criteria:

```
$ git diff --stat src/smoke-entry.tsx smoke.html
(empty output — no diff)
```

## Files Created/Modified

**Created:**
- `vitest.config.ts` — projects[] shape with `unit` (node) + `component` (jsdom); coverage at root
- `src/test-setup.ts` — registers `@testing-library/jest-dom/vitest` matchers + `afterEach(cleanup)`
- `src/utils/browser.ts` — `isSafari()` negative-lookahead regex
- `src/utils/browser.test.ts` — 5 cases for `isSafari()`
- `src/hooks/useKeyboardShortcuts.ts` — `ShortcutMap` type + handler-ref hook
- `src/hooks/useKeyboardShortcuts.test.tsx` — 6 cases (renderHook + window.dispatchEvent)
- `trainer-smoke.html` — root-level vite multi-page entry HTML
- `src/trainer-smoke-entry.tsx` — placeholder createRoot mount
- `.planning/phases/04-ui-components/deferred-items.md` — pre-existing issues out of scope

**Modified:**
- `package.json` + `package-lock.json` — 5 new devDeps
- `tsconfig.app.json` — `compilerOptions.types += vitest/globals, @testing-library/jest-dom`
- `vite.config.ts` — `rollupOptions.input += trainerSmoke: resolve(__dirname, 'trainer-smoke.html')`

## Final Installed devDep Versions

| Package | Installed Range | Notes |
|---------|-----------------|-------|
| `@testing-library/react` | `^16.3.2` | React 19 support since 16.1 |
| `@testing-library/jest-dom` | `^6.9.1` | `/vitest` entry auto-registers matchers |
| `@testing-library/user-event` | `^14.6.1` | v14 API: `userEvent.setup()` per test |
| `@testing-library/dom` | `^10.4.x` | RTL 16 peer dep — installed explicitly |
| `jsdom` | `^25.0.1` | Required by `component` project |

## Decisions Made

- **Vitest 4 `projects[]` over two separate config files** — single `npm test` invocation runs both; per-project coverage isn't supported in Vitest 4 (root-level coverage covers both).
- **Extension-based glob split (.test.ts/.test.tsx)** — clean, no per-file pragmas, grep-friendly for future contributors.
- **Placeholder trainer-smoke mount in this plan** — Plan 04-01 is pure infra; ChordTrainer wiring lands in plan 04-04 once leaf components exist.
- **`@testing-library/dom` installed explicitly** — RTL 16 declares it as a peer dep but npm 11 didn't auto-install it on the first `--legacy-peer-deps` pass, so a follow-up `npm install -D @testing-library/dom@^10.4.0 --legacy-peer-deps` was added; logged as Rule-3 deviation.
- **Pre-existing repo issues left out of scope** — vite 8 vs `@tailwindcss/vite` peer mismatch and pre-existing tsc-b errors documented in `deferred-items.md`; the locked `useTrainerState.ts` `_exhaustive: never` sentinel cannot be touched in this plan.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Used `--legacy-peer-deps` for the RTL/jsdom install**
- **Found during:** Task 1 (`npm install -D @testing-library/...`)
- **Issue:** Pre-existing peer-dep mismatch — `vite@^8.0.0` (project root) does not satisfy `@tailwindcss/vite@4.2.1`'s `vite@^5.2.0 || ^6 || ^7` peer requirement. The vanilla `npm install` aborted with `ERESOLVE`.
- **Fix:** Re-ran `npm install -D --legacy-peer-deps` to honor the project's existing dependency state without forcing an unrelated upgrade.
- **Files modified:** `package.json`, `package-lock.json`
- **Verification:** `npm test` and `npx vite build` both succeed; pre-existing condition preserved exactly. Logged in `deferred-items.md` for Phase 5 follow-up.
- **Committed in:** `752a122` (Task 1 commit)

**2. [Rule 3 - Blocking] Installed missing `@testing-library/dom` peer dep**
- **Found during:** Task 2 RED (`npm test -- --project component` failed with `Cannot find module '@testing-library/dom'`)
- **Issue:** `@testing-library/react@16.x` declares `@testing-library/dom@^10.0.0` as a peer dep. With `--legacy-peer-deps`, peer deps are not auto-installed, so RTL crashed at module load.
- **Fix:** `npm install -D --legacy-peer-deps @testing-library/dom@^10.4.0`.
- **Files modified:** `package.json`, `package-lock.json`
- **Verification:** RTL `renderHook` imports cleanly; 6 component tests now run.
- **Committed in:** `51db9b1` (Task 2 RED commit, since the RED phase surfaced it)

**3. [Out-of-scope, deferred] Pre-existing tsc-build break on `npm run build`**
- **Found during:** Task 3 (`npm run build` to verify `dist/trainer-smoke.html`)
- **Issue:** `npm run build` is `tsc -b && vite build`. Pre-existing tsc errors in `useSamplerEngine.test.ts`, `useTrainerState.test.ts`, `useTrainerState.ts` (line 99 `_exhaustive: never` TS6133), `chordVocab.test.ts`, `persistence.test.ts` make `tsc -b` exit 2, short-circuiting the script. **Confirmed pre-existing** by stashing all Plan 04-01 changes and running on the parent commit `146d261` — same exit 2.
- **Workaround:** Used `npx vite build` directly to verify `dist/trainer-smoke.html` is emitted (exit 0; 0.52 KB output alongside `dist/smoke.html` and `dist/index.html`).
- **Why not fixed:** The locked-files invariant prevents touching `useTrainerState.ts` (where the most stubborn TS6133 lives). Other errors are in test files outside Phase 4's file set.
- **Logged in:** `.planning/phases/04-ui-components/deferred-items.md` — recommended Phase 5 polish slot to split tsconfig.app/test or refactor the exhaustive sentinel.
- **Committed in:** `233cb87` (Task 3 commit) + deferred-items update at plan-metadata commit.

---

**Total deviations:** 3 (2 auto-fixed Rule-3 blockers, 1 out-of-scope deferred)
**Impact on plan:** Plan completed exactly as designed. The two Rule-3 blockers were predictable npm peer-dep mechanics. The deferred tsc-build break is pre-existing and orthogonal to Phase 4's scope.

## Issues Encountered

- Pre-existing `npm run build` script broken at the `tsc -b` step (see Deviation 3 above) — verified via `vite build` directly that the new entry emits correctly. No regression introduced; the script was already broken before Phase 4 began.

## User Setup Required

None — no external service configuration required. All artifacts are in-repo.

## Next Phase Readiness

**Ready for plan 04-02 (leaf components):**
- `component` (jsdom) project active and green; component tests can be written immediately.
- `@testing-library/jest-dom` matchers (`toBeInTheDocument`, `toHaveClass`, `toBeDisabled`) auto-registered via `src/test-setup.ts` — no manual `expect.extend` in any test file.
- `@testing-library/user-event` available for `userEvent.setup()` patterns in click/keyboard tests.
- `useKeyboardShortcuts` hook available for AnswerGrid (REQ ANSWER-07) — handler-ref pattern guards against stale closures.
- `isSafari()` helper available for the RoundControls Safari-guitar note.

**Concerns for downstream plans:**
- Plan 04-04 must replace the trainer-smoke placeholder with `<ChordTrainer />`; the entry file already imports `./index.css` so Tailwind is wired.
- Pre-existing `npm run build` tsc-b break should be tackled before Phase 5 ships (logged in `deferred-items.md`); component tests pass under `vitest` regardless.

## Self-Check: PASSED

- All 10 claimed artifact files exist on disk (vitest.config.ts, src/test-setup.ts, src/utils/browser.ts + .test.ts, src/hooks/useKeyboardShortcuts.ts + .test.tsx, trainer-smoke.html, src/trainer-smoke-entry.tsx, deferred-items.md, 04-01-SUMMARY.md).
- All 4 claimed task commits exist in git history: `752a122`, `51db9b1`, `62608e4`, `233cb87`.
- `npm test` reports 424 passed (424) — matches the success criterion of ≥424.
- `git diff --stat` is empty for the four locked Phase 2/3 hook files (AUDIO-06 invariant).

---
*Phase: 04-ui-components*
*Completed: 2026-04-26*
