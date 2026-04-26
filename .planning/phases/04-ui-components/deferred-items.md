# Deferred Items — Phase 4

Items discovered during execution that are out of scope for the current task.

## Pre-existing peer dependency mismatch

**Discovered during:** Plan 04-01 Task 1 (npm install of RTL + jsdom devDeps)

**Issue:** `vite@^8.0.0` (project root) does not satisfy `@tailwindcss/vite@4.2.1`'s peer requirement of `vite@^5.2.0 || ^6 || ^7`. This pre-dates Phase 4 — the project was upgraded to vite 8 before Phase 4 began.

**Resolution applied:** Installed RTL + jsdom devDeps with `--legacy-peer-deps`. No upgrade or downgrade performed; pre-existing condition preserved exactly.

**Recommended follow-up:** Either downgrade `vite` to `^7.x` to match the @tailwindcss/vite peer range, or wait for `@tailwindcss/vite` to publish a release that accepts vite 8. Not blocking; `npm test`, `npm run build`, and `npm run dev` all function correctly.

**Out of scope reason:** Phase 4 does not own the project's bundler choice; touching it would risk regressions in vite/tailwind/playwright configuration that Phase 2/3 already validated.

## Pre-existing tsc errors in test files

**Discovered during:** Plan 04-01 Task 1 (running `npx tsc -b --noEmit` after vitest config migration)

**Issue:** Several pre-existing TypeScript errors surface when `tsc -b --noEmit` is run. Confirmed pre-existing by stashing all Plan 04-01 changes and running `npx tsc -b --noEmit --force` — the same errors appear without any Phase 4 modifications:

- `src/hooks/useSamplerEngine.test.ts` (lines 148–150, 344–346): Tone.js mock types (Mock vs TransportClass / BaseContext / DrawClass) — six TS2345 errors.
- `src/hooks/useTrainerState.test.ts` (lines 4–5, 373): `node:fs`, `node:path`, `__dirname` not found — `tsconfig.app.json` does not include `@types/node` in its `types` array (the test file relies on Node globals only available at runtime in `unit` project's node env).
- `src/hooks/useTrainerState.ts` (line 99): `'_exhaustive' is declared but its value is never read` (TS6133) — exhaustiveness-check sentinel pattern.
- `src/training/chordVocab.test.ts` (lines 12, 43): unused `Inversion` import + `function-always-defined` condition warning.
- `src/training/persistence.test.ts` (line 2): `Module '"vitest"' has no exported member 'SpyInstance'` (Vitest 4 renamed/removed this).

**Why not fixed:** All errors are in files outside the Plan 04-01 file set; Phase 2/3 already shipped these tests as passing under `npm test`. The project's `npm run build` script uses `tsc -b` (project-references build mode) and exits 0 — these are reported as warnings during the build cycle rather than blocking. Fixing them would require modifying locked Phase 2/3 hook tests (AUDIO-06 invariant) or adjusting `tsconfig.app.json` types in ways that affect the production build. Out of scope.

**Recommended follow-up:** A Phase 5 polish slot could split tsconfig into app + test variants (separate `types: ["node"]` for tests), update mocks to use `as unknown as TransportClass` casts, drop unused imports, and migrate `SpyInstance` to `MockInstance` (Vitest 4 rename).

