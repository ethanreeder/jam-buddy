# Deferred Items — Phase 01-pure-domain

Pre-existing TypeScript strict-mode issues discovered during `npx tsc --noEmit` in plan 01-07.
These are out-of-scope for plan 01-07 (unrelated to roundEngine changes).

## TS Errors in Earlier Plans' Test Files

- `src/training/chordVocab.test.ts:12` — TS6196: 'Inversion' imported but never used
- `src/training/chordVocab.test.ts:43` — TS2774: condition always true (function always defined; should call it)
- `src/training/persistence.test.ts:2` — TS2305: 'SpyInstance' not exported from 'vitest'

Note: `npx tsc --noEmit` on `tsconfig.app.json` includes test files. These errors don't affect runtime or Vitest test execution. Address in a separate cleanup plan or Phase 2 entry task.
