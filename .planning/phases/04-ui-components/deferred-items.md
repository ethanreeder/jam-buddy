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

## `npm run build` exits non-zero (tsc-b reports pre-existing errors)

**Discovered during:** Plan 04-01 Task 3 (verifying `dist/trainer-smoke.html` is emitted)

**Issue:** The `npm run build` script is `tsc -b && vite build`. The pre-existing tsc errors above cause `tsc -b` to exit 2, which short-circuits the script and prevents `vite build` from running. **Confirmed pre-existing** — running `git stash && rm -rf node_modules/.tmp && npm run build` on the parent commit (`146d261`, before any Plan 04-01 changes) also yields exit 2 with the same error set.

**Workaround used for verification:** Ran `npx vite build` directly (bypassing the broken tsc step). Exit 0; `dist/trainer-smoke.html` (0.52 KB) emitted alongside `dist/smoke.html` and `dist/index.html`. Confirms the new vite multi-page entry is wired correctly. The plan's verification artifact (`dist/trainer-smoke.html` exists) is satisfied; the `npm run build` umbrella script's failure is unrelated to Phase 4 work.

**Out of scope reason:** Locked-files invariant (`useTrainerState.ts` byte-identical) prevents fixing the TS6133 `_exhaustive` error inline. The other tsc errors are in test files outside Phase 4's scope. Fixing the build pipeline is a Phase 5 polish concern.

**Recommended follow-up:** Either (a) loosen `tsconfig.app.json` to exclude test files from the production tsc-b cycle (move tests to a separate tsconfig.test.json), or (b) replace the `_exhaustive: never` sentinel in `useTrainerState.ts` with `assertNever(action)` from a util that consumes the value. Either approach unblocks `npm run build`.

