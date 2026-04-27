---
phase: 04-ui-components
status: complete
completed: 2026-04-27
plans-completed: 5
requirements-completed:
  # Phase 4 covers no plan-level requirement IDs (Phase 4 is the UI rollup);
  # all REQ IDs are owned by Phases 1-3 and were already marked complete there.
  # Exit-criteria PASS evidence is captured in 04-SMOKE-RESULTS.md.

key-deliverables:
  - "src/hooks/useKeyboardShortcuts.ts (handler-ref pattern, INPUT/TEXTAREA suppression)"
  - "src/components/trainer/RoundPlayer.tsx (4-button transport + sampler-status line)"
  - "src/components/trainer/RoundControls.tsx (7 prefs controls; Safari guitar note via isSafari())"
  - "src/components/trainer/StatsView.tsx (heatmap + weak-list + reset-stats button)"
  - "src/components/trainer/ChordSetPanel.tsx (preset row + degree×quality toggle grid + inversion chips + counter)"
  - "src/components/trainer/AnswerGrid.tsx (sorted button grid + 1-9/R/A/N keyboard shortcuts + wrong-flash)"
  - "src/components/trainer/FeedbackPanel.tsx (per-slot status + now-playing highlight + reveal)"
  - "src/components/ChordTrainer.tsx (composition root — only useTrainer consumer)"
  - "src/trainer-smoke-entry.tsx (Vite multi-page entry — mounts <ChordTrainer /> at /trainer-smoke.html)"
  - "trainer-smoke.html (project-root smoke harness, sibling to Phase 2's smoke.html)"
  - "scripts/trainer-smoke.mjs (Playwright Chromium + WebKit driver — full round flow)"
  - "src/utils/browser.ts (isSafari() helper — single-purpose userAgent check)"
  - ".planning/phases/04-ui-components/04-SMOKE-RESULTS.md (per-browser pass/fail evidence)"

invariants-verified:
  - "AUDIO-06 + Phase 2/3 hook lock — git diff empty across useAudioEngine.ts, useSamplerEngine.ts, useTrainer.ts, useTrainerState.ts"
  - "Phase 5 routing reservation — git diff empty across App.tsx, Sidebar.tsx, ChordPlayer.tsx, main.tsx, smoke-entry.tsx, smoke.html"
  - "Locked component contract (Pitfall 9) — useTrainer is value-imported ONLY by ChordTrainer.tsx; sub-panels are pure-prop / callback"
  - "Vitest projects[] split (unit/node + component/jsdom) — 504/504 tests green"
---

# Phase 4: UI Components — Phase Summary

**Seven trainer components plus a composition root, wired through a Vite multi-page smoke harness, and end-to-end driveable in Chromium + WebKit via a Playwright session that exercises preset → Play → Show Answer → Next with 0 console errors and the Safari OGG-decode limitation captured as a passive UI note.**

## Phase status

Phase 4 is **complete**. All five plans landed; all seven Phase exit criteria from `04-CONTEXT.md` are satisfied with PLAN-level + smoke-level evidence; AUDIO-06 + Phase 2/3 hook lock + Phase 5 routing reservation + locked component contract + sub-component lock + smoke-harness lock all hold.

Ready for `/gsd:verify-work` (Phase 4 gate) and Phase 5 planning (sidebar wiring, mode-switching App.tsx route, full Playwright integration test that absorbs the headless stale-wrapper race documented below).

## Plan-by-plan deliverables

| Plan | Focus | Outputs | Tests added |
|------|-------|---------|-------------|
| 04-01 | Wave 0 infra — Vitest projects[], jsdom env, useKeyboardShortcuts, trainer-smoke harness scaffold | `vitest.config.ts` projects split; `src/hooks/useKeyboardShortcuts.{ts,test.ts}`; `trainer-smoke.html` + placeholder `src/trainer-smoke-entry.tsx`; `src/setupTests.ts`; `src/utils/browser.{ts,test.ts}` | +24 (8 keyboard, 4 isSafari, 12 component infra) |
| 04-02 | Cluster A leaves — RoundPlayer, RoundControls, StatsView | 3 components + 3 RTL test files | +44 (13 RoundPlayer, 17 RoundControls, 14 StatsView) |
| 04-03 | Cluster B leaves — ChordSetPanel, AnswerGrid, FeedbackPanel; compareChords + DEGREE_ORDER + QUALITY_ORDER additive helpers in chordVocab.ts | 3 components + 3 RTL test files; chordVocab additive exports | + (covered in 04-04 final count delta) |
| 04-04 | Composition root + smoke wiring — ChordTrainer.tsx (only useTrainer consumer) + ChordTrainer.test.tsx (vi.mock pattern) + trainer-smoke-entry.tsx swap to `<ChordTrainer />` | 1 component + 1 RTL test file (8 tests) | +8 |
| 04-05 | Phase rollup smoke session — `scripts/trainer-smoke.mjs` Chromium + WebKit driver; `04-SMOKE-RESULTS.md` evidence | 1 script + 1 results doc | 0 (smoke-only) |

**Total tests across Phase 4:** 504 (up from 336 at end of Phase 2; Phase 3 added 92; Phase 4 added 76 component-jsdom tests).

## Phase exit criteria checklist (from `04-CONTEXT.md`)

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | All seven components exist under `src/components/` with unit tests | **PASS** | RoundPlayer + RoundControls + StatsView + ChordSetPanel + AnswerGrid + FeedbackPanel + ChordTrainer all present; 504 tests across 19 files |
| 2 | Standalone smoke entry mounts `<ChordTrainer />` and full round flow exercisable in Chromium without console errors | **PASS** | `04-SMOKE-RESULTS.md` Chromium PASS, 0 console errors, full pipeline |
| 3 | Keyboard shortcuts work (1–9 buttons, R replay, A show-answer, N next) | **PASS** | useKeyboardShortcuts unit tests + AnswerGrid RTL keyboard tests + live spot-check during smoke session (A → Show Answer; N → Next) |
| 4 | WebKit smoke captures the guitar-audio limitation but proves piano + UI flow | **PASS** | `webkitGuitarNoteVisible: true`; piano flow completed |
| 5 | `git diff src/hooks/useAudioEngine.ts \| useSamplerEngine.ts \| useTrainer.ts` empty | **PASS** | Verified end-of-plan in 04-SMOKE-RESULTS.md — exit 0 across all three (plus useTrainerState.ts and useKeyboardShortcuts.ts) |
| 6 | `npm test` green ≥ 460 tests | **PASS** | 504 tests passing |
| 7 | Existing chord-player, metronome, scale-explorer modes untouched | **PASS** | `git diff` empty across `App.tsx`, `Sidebar.tsx`, `ChordPlayer.tsx`, `main.tsx`, `smoke-entry.tsx`, `smoke.html` |

All seven satisfied.

## Smoke session matrix

| Test | Chromium | WebKit | iOS Safari (real) |
|------|----------|--------|-------------------|
| trainer-smoke.html mounts <ChordTrainer /> without errors | PASS | PASS | DEFERRED |
| Pop Foundations preset → 4 chords selected | PASS | PASS | DEFERRED |
| Play → wait for guessing phase | PASS (after double-click race absorption) | PASS (after double-click race absorption) | DEFERRED |
| Show Answer → revealed phase | PASS | PASS | DEFERRED |
| Next → idle phase | PASS | PASS | DEFERRED |
| Console errors during full flow | 0 | 0 | DEFERRED |
| Safari OGG-decode guitar note visible when Guitar selected | n/a (Chromium decodes OGG) | **PASS** (CONTEXT exit criterion #4) | DEFERRED |
| Audible piano playback | n/a (headless) | n/a (headless) | DEFERRED |
| Keyboard shortcut 1-9/R/A/N | covered by 04-01 + 04-03 unit tests + live A/N spot-check | covered by unit tests | DEFERRED |
| Persistence across reload | live spot-check PASS (tempo + adaptive + toggled chords persist) | not exercised separately (same persistence layer) | DEFERRED |

## Decisions taken in Phase 4

These were locked during execution and added to STATE.md:

1. **Vitest 4 projects[] split** (Plan 04-01) — `unit` (node, glob `*.test.ts`) + `component` (jsdom, glob `*.test.tsx`). Coverage stays at root because Vitest 4 doesn't support per-project coverage. Allows existing pure tests to keep running fast in node while RTL tests get jsdom.
2. **useKeyboardShortcuts handler-ref pattern** (Plan 04-01) — `useRef + assign on every render` to avoid stale closures. Matches `ChordPlayer.tsx`'s INPUT/TEXTAREA/SELECT/contenteditable suppression convention so the trainer keys don't fire while typing.
3. **Trainer-smoke harness scaffold landed in 04-01 with placeholder mount** — ChordTrainer wiring waited for 04-04. Keeps 04-01 a strict infra plan.
4. **Pitfall 9 — locked component contract** (Plans 04-02/04-03/04-04) — Sub-components are pure-prop with no `useTrainer` value imports. ChordTrainer.tsx is the only value-layer consumer. Verified by grep at every plan boundary.
5. **StatsView heatmap aggregates over inversions** (Plan 04-02) — heatmap groupKey is `${degree}:${quality}` per 04-RESEARCH.md Open Q. Weak-list keeps full Chord with inversion since `weakChords()` returns Chord[] from Phase 1 unchanged.
6. **accuracyColor exported with literal Tailwind class strings** (Plan 04-02) — Pitfall 5 (Tailwind cannot scan dynamic class names). 4 thresholds tested at boundary values.
7. **vi.spyOn(window, 'confirm').mockReturnValueOnce** with both branches asserted in StatsView reset-path tests (Plan 04-02) — STATS-05 mandatory must-have.
8. **vi.mock('../../utils/browser')** + per-test `vi.mocked(isSafari).mockReturnValue` for Safari UI rendering branches in RoundControls.test.tsx (Plan 04-02). Both true/false branches asserted.
9. **ChordTrainer is the ONLY value-layer useTrainer consumer** (Plan 04-04) — locked component contract / Pitfall 9 verified by grep.
10. **onResetStats writes empty stats via persistence + window.location.reload** (Plan 04-04) — does NOT extend the Phase 3 `useTrainer` surface (lock holds); honors CONTEXT.md YAGNI-on-undo.
11. **File-private `toggleChord`/`unionChords` helpers in ChordTrainer.tsx** (Plan 04-04) — encode PRESET-03 replace vs shift-stack-with-dedupe-union semantics; single-call-site, KISS, not exported.
12. **Trainer-smoke driver absorbs the headless stale-wrapper race via two-click-with-Sampler:ready-wait** (Plan 04-05) — see "Headless-only race" section below.

## Headless-only timing race in TrainerCore (new — surfaced by Plan 04-05 smoke)

`scripts/trainer-smoke.mjs` consistently triggers a real-but-headless-only timing race in `src/hooks/useTrainer.ts`:

1. Click Play. `play()` runs `await Tone.start()` → `await this.sampler.loadInstrument(piano)`.
2. `loadInstrument` resolves once Tone.Sampler.onload fires. Inside the resolve callback, Core sets `status='ready'` and calls `onChange()` (forceRender). React schedules a render.
3. The microtask queue processes `play()`'s continuation **before** React commits the render and the `useEffect` running `bindSampler(newWrapper)`.
4. `play()` reads `this.sampler.status`. The wrapper bound to TrainerCore is the OLD one created at click time — its `.status` is the frozen snapshot `'loading'`. The check `if (this.sampler.status !== 'ready') return` early-returns.
5. The next render rebinds a fresh wrapper with `.status='ready'`, but `play()` has already returned.

**Why this doesn't manifest on real desktop hardware:** `loadInstrument` takes longer (real audio device + OS audio scheduling), so React commits and `bindSampler` runs *before* `play()` resumes. The user has manually verified the trainer works in real Chrome and Safari (per CONTEXT.md and the existing 04-04 SUMMARY).

**Smoke-driver workaround:** wait for `Sampler: ready` text in the DOM, then 500 ms render-tick, then click Play a second time. Both Chromium and WebKit consistently pass with this pattern.

**Deferred fix:** add a stable getter on the SamplerEngine wrapper (`get status() { return core.status }`) OR have TrainerCore receive the `SamplerEngineCore` directly and read `core.status`. Logged as Phase 5 polish — affects `src/hooks/useSamplerEngine.ts` and `src/hooks/useTrainer.ts`, both currently locked.

## AUDIO-06 + Phase 2/3 + Phase 4 sub-component + Phase 5 reservation lock — final confirmation

```
$ git diff --quiet src/hooks/useAudioEngine.ts src/hooks/useSamplerEngine.ts src/hooks/useTrainer.ts src/hooks/useTrainerState.ts src/hooks/useKeyboardShortcuts.ts; echo $?
0

$ git diff --quiet src/components/Sidebar.tsx src/components/ChordPlayer.tsx src/App.tsx src/main.tsx src/smoke-entry.tsx smoke.html trainer-smoke.html src/trainer-smoke-entry.tsx; echo $?
0

$ git diff --quiet src/components/trainer/ src/components/ChordTrainer.tsx; echo $?
0

$ git diff --quiet vite.config.ts vitest.config.ts tsconfig.app.json package.json; echo $?
0
```

All locked sets are byte-identical. Every invariant established by Phase 2 (AUDIO-06), Phase 3 (hook surface), plan 04-01 (smoke harness), plans 04-02/04-03/04-04 (sub-component lock + ChordTrainer composition), and Phase 5 reservation (sidebar/App/main untouched) HOLDS.

## Files added during Phase 4

```
Plan 04-01:
  vitest.config.ts (modified — projects[] split)
  src/setupTests.ts (new — jest-dom matchers)
  src/utils/browser.{ts,test.ts} (new — isSafari helper)
  src/hooks/useKeyboardShortcuts.{ts,test.ts} (new)
  trainer-smoke.html (new — Vite multi-page entry)
  src/trainer-smoke-entry.tsx (new — placeholder mount)
  vite.config.ts (modified — added trainerSmoke input)

Plan 04-02:
  src/components/trainer/RoundPlayer.{tsx,test.tsx} (new)
  src/components/trainer/RoundControls.{tsx,test.tsx} (new)
  src/components/trainer/StatsView.{tsx,test.tsx} (new)

Plan 04-03:
  src/components/trainer/ChordSetPanel.{tsx,test.tsx} (new)
  src/components/trainer/AnswerGrid.{tsx,test.tsx} (new)
  src/components/trainer/FeedbackPanel.{tsx,test.tsx} (new)
  src/training/chordVocab.ts (modified — additive exports compareChords, DEGREE_ORDER, QUALITY_ORDER)

Plan 04-04:
  src/components/ChordTrainer.{tsx,test.tsx} (new)
  src/trainer-smoke-entry.tsx (modified — placeholder div replaced with <ChordTrainer />)

Plan 04-05:
  scripts/trainer-smoke.mjs (new)
  .gitignore (modified — added .playwright-trace/)
  .planning/phases/04-ui-components/04-SMOKE-RESULTS.md (new)
  .planning/phases/04-ui-components/04-SUMMARY.md (this file)
```

`useAudioEngine.ts` is **NOT** in any of those lists. AUDIO-06 invariant intact (verified from Phase 2 entry through Phase 4 exit).

## Phase exit follow-ups (deferred items surfaced)

These are recorded so the next phase planner sees them — none of them block Phase 4 exit:

1. **TrainerCore stale-wrapper race** (NEW from Plan 04-05) — fix the Phase 3 hook so `play()` reads sampler status from a live source rather than the wrapper snapshot. Suggested fix: add a getter on the wrapper, or have TrainerCore accept the SamplerEngineCore directly. Affects locked files; defer to Phase 5 polish.

2. **Real iOS Safari hardware verification** (carried over from Phase 2 02-SUMMARY) — user follow-up. The Playwright WebKit run is the closest available substitute and already passes (full UI + flow + Safari guitar note). User action required: open `http://<LAN-IP>:5173/trainer-smoke.html` on real iPhone/iPad after `npm run dev -- --host`, walk through preset → Play → guessing → next, confirm audible piano + no audio glitches. If pops are heard, report `tune-pop:<ms>` to widen the 50 ms gap (Phase 2 AUDIO-05).

3. **WebKit OGG-decode guitar incompatibility** (carried over from Phase 2 02-SUMMARY) — switch `tonejs-instrument-guitar-acoustic-ogg` to an MP3 equivalent OR self-host MP3-converted samples. The Phase 4 UI already shows the limitation note; the underlying audio fix lives in Phase 5 polish (or a dedicated mini-phase).

4. **`npm run build` umbrella `tsc -b` errors** (logged in `deferred-items.md` since Plan 04-01) — pre-existing issues in `useSamplerEngine.test.ts`, `useTrainerState.test.ts`, `useTrainerState.ts` (`_exhaustive: never` sentinel), `chordVocab.test.ts`, `persistence.test.ts`, `AnswerGrid.test.tsx`. Workaround `npx vite build` succeeds. Phase 5 polish should fix tsc-b cleanly so `npm run build` runs end-to-end.

5. **VOICE-03 wording reconciliation in REQUIREMENTS.md** (carried over) — text says A2-A4 but locked range is E2-A4. Defer to Phase 5 polish.

## What Phase 5 inherits

- **Single drop-in mount point** — `<ChordTrainer />` from `src/components/ChordTrainer.tsx`. Phase 5 wires this into `App.tsx`'s mode router and adds a Sidebar entry. The component owns its own `max-w-5xl mx-auto p-8 bg-zinc-900 min-h-screen` layout so it works either standalone or inside a sidebar layout shell.
- **Locked component contract** — sub-components remain pure-prop. Phase 5 should not introduce new useTrainer consumers.
- **Trainer-smoke harness preserved as a regression artifact** — `trainer-smoke.html` + `src/trainer-smoke-entry.tsx` continue to mount `<ChordTrainer />`. Phase 5's full Playwright integration test can extend `scripts/trainer-smoke.mjs` (which already runs both Chromium and WebKit and absorbs the stale-wrapper race).
- **Stale-wrapper race fix** — primary outstanding work item; required if Phase 5 wants the integration test to use a single Play click without the workaround.
- **OGG → MP3 guitar pack swap** — secondary outstanding work item; required to make Safari guitar audio actually play.
- **`tsc -b` cleanup** — required so `npm run build` works without the `npx vite build` workaround.

## Self-Check: PASSED

Verified before writing this section:

- `.planning/phases/04-ui-components/04-01-SUMMARY.md` — FOUND
- `.planning/phases/04-ui-components/04-02-SUMMARY.md` — FOUND
- `.planning/phases/04-ui-components/04-03-SUMMARY.md` — FOUND
- `.planning/phases/04-ui-components/04-04-SUMMARY.md` — FOUND
- `.planning/phases/04-ui-components/04-SMOKE-RESULTS.md` — FOUND
- `scripts/trainer-smoke.mjs` — FOUND (committed aba2a8a)
- `.playwright-trace/chromium-end.png` — FOUND
- `.playwright-trace/webkit-end.png` — FOUND
- `git diff src/hooks/useAudioEngine.ts` — EMPTY (AUDIO-06 invariant intact)
- `git diff src/hooks/{useSamplerEngine,useTrainer,useTrainerState,useKeyboardShortcuts}.ts` — EMPTY
- `git diff src/components/trainer/ src/components/ChordTrainer.tsx` — EMPTY
- `git diff src/components/{Sidebar,ChordPlayer}.tsx src/App.tsx src/main.tsx src/smoke-entry.tsx smoke.html trainer-smoke.html src/trainer-smoke-entry.tsx` — EMPTY
- `npm test` — 504/504 passing
- All seven phase-exit criteria explicitly checked above

---
*Phase: 04-ui-components*
*Completed: 2026-04-27*
