# Roadmap: Jam Buddy — Chord Recognition Trainer

## Overview

Build the Chord Trainer as a self-contained additive subsystem on an existing React 19 + Tone.js app. The work follows a strict bottom-up dependency order: pure domain logic first (zero React, fully unit-testable), then the Tone.Sampler audio engine (highest-risk surface, isolated deliberately), then the useReducer state machine wired to the engine, then all UI components rendered against the stable contract, and finally the three surgical additive edits to existing files plus the Playwright integration test. Granularity is coarse — five phases that each deliver one coherent, independently verifiable capability.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Pure Domain** - All `src/training/` modules built and unit-tested; sharp-canonical spelling and version-in-body localStorage locked as load-bearing early decisions (completed 2026-04-26)
- [x] **Phase 2: Sampler Engine** - `useSamplerEngine.ts` with all four Tone.js pitfalls handled; both instruments load from CDN; sample budget verified (combined 8.17 MB ≤ 10 MB); chord-player byte-identical (completed 2026-04-26)
- [x] **Phase 3: State Machine + Round Player** - `useTrainerState.ts` FSM + `useTrainer.ts` composition hook + TrainerCore class; Play / Replay / Show Answer / Next functional; AUDIO_FINISHED via scheduleOnce + Tone.Draw; 1500ms wrong-attempt timer; lazy-then-eager instrument lifecycle (completed 2026-04-26, awaiting /gsd:verify-work gate)
- [x] **Phase 4: UI Components** - All seven trainer components rendered against stable hooks; full session loop driveable in Chromium + WebKit via scripts/trainer-smoke.mjs
- [x] **Phase 5: Integration** - `ChordTrainer.tsx` composed; three surgical additive edits to existing files; Playwright integration test passing (completed 2026-04-27)

## Phase Details

### Phase 1: Pure Domain
**Goal**: All pure-TypeScript training modules exist, are tested, and establish the load-bearing implementation decisions that all subsequent phases build on
**Depends on**: Nothing (first phase)
**Requirements**: VOCAB-01, VOCAB-02, VOCAB-03, VOCAB-04, VOCAB-05, VOICE-01, VOICE-02, VOICE-03, PRESET-01, PRESET-02, PRESET-03, PRESET-04, PRESET-05, ROUND-01, ROUND-02, ROUND-03, ROUND-04, STATS-01, STATS-02, STATS-03, STATS-04, STATS-06, PERSIST-01, PERSIST-02, PERSIST-03, PERSIST-04, TEST-01
**Success Criteria** (what must be TRUE):
  1. `vitest run` passes with zero failures covering chordVocab, voicings, presets, roundEngine, stats, and persistence — including the strictly-ascending-MIDI invariant asserted in every voicings test
  2. `chordRootPitch` returns sharp-spelled strings (never `Bb`, `Eb`, `Ab`, `Db`, `Gb`) for every DegreeSymbol in every key, verified by unit test
  3. `persistence.loadTrainerData()` on a version-mismatched or corrupt JSON payload returns defaults and logs a console warning without throwing
  4. `roundEngine.generateRound()` with `startOnTonic = true` always produces `I` or `i` as the first chord across 100 seeded runs; adaptive weighting demonstrably biases distribution toward supplied weak chords
  5. Guitar license verified (University of Iowa "without restrictions" policy confirmed or self-host fallback chosen) and CDN-vs-self-host delivery decision locked before Phase 2 begins
**Plans**: TBD

### Phase 2: Sampler Engine
**Goal**: `useSamplerEngine.ts` is a verified audio primitive — both instruments load correctly, all four Tone.js pitfalls are explicitly handled, and the hook is manually confirmed on Safari/iOS
**Depends on**: Phase 1
**Requirements**: AUDIO-01, AUDIO-02, AUDIO-03, AUDIO-04, AUDIO-05, AUDIO-06, AUDIO-07, TEST-03
**Success Criteria** (what must be TRUE):
  1. Piano and guitar both play audible, correct-pitch chords from CDN samples with no console errors on Chrome and Safari (manual smoke: 3 chords on each instrument)
  2. `Tone.context.state === "running"` immediately after the Play button click on iOS Safari — verified manually; no silent audio on first load
  3. Switching from piano to guitar while loading completes with the guitar sampler active and no residual piano voices — the stale-load abort (generation counter) works correctly
  4. Rapid Replay clicks produce no doubled volume or pop artifacts — `releaseAll()` + 50 ms gap sequence is effective
  5. Total fetched sample bytes: piano ≤ 8 MB, guitar ≤ 6 MB, combined ≤ 10 MB — confirmed via DevTools network tab
**Plans**: 3 plans (all complete)
- [x] 02-01-PLAN.md — Wave 1: Test scaffolds, vitest config glob, sample manifest with all 67 URLs, hook scaffold with locked SamplerEngine interface and RED tests (AUDIO-01)
- [x] 02-02-PLAN.md — Wave 2 (TDD): Implement useSamplerEngine via SamplerEngineCore class — status FSM, generation counter, releaseAll+50ms gap, Tone.Draw scheduling (AUDIO-02, AUDIO-03, AUDIO-04, AUDIO-05, AUDIO-07)
- [x] 02-03-PLAN.md — Wave 3: Playwright smoke (Chromium + WebKit) + iOS Safari real-device follow-up + bundle byte recording + chord-player regression (AUDIO-06, TEST-03)

### Phase 3: State Machine + Round Player
**Goal**: The `useTrainerState` FSM wires domain and audio into a working training loop — Play starts a round, guessing advances slots, Show Answer reveals, Next saves stats and queues the next round
**Depends on**: Phase 2
**Requirements**: CTRL-01, CTRL-02, CTRL-03, CTRL-04, CTRL-05, CTRL-06, CTRL-07, PLAYER-01, PLAYER-02, PLAYER-03, PLAYER-04, PLAYER-05
**Success Criteria** (what must be TRUE):
  1. Clicking Play triggers tonic preview (when enabled) then the full progression at configured tempo; the "now playing" highlight advances in sync with audio via `Tone.getDraw().schedule`
  2. Replay from any state (playing, guessing, revealed) re-triggers the progression with no doubled attack or click artifact — transport cancel sequence fires before every replay
  3. Show Answer transitions to `revealed` state; locked-correct slots remain locked; stats are saved only on Next dispatch (not mid-round)
  4. All seven RoundControls (tonic preview, key mode, length, tempo, instrument, adaptive weighting, start-on-tonic) update the active config and the change persists across page reload
**Plans**: 2 plans (all complete)
- [x] 03-01-PLAN.md — Wave 1: Pure trainerReducer (FSM transitions, SHOW_ANSWER preserves locked-correct) (completed 2026-04-26)
- [x] 03-02-PLAN.md — Wave 2: TrainerCore + useTrainer adapter (play/replay/showAnswer/guess/next, tonic preview, prefs autosave, stats commit, instrument lifecycle) (completed 2026-04-26)

### Phase 4: UI Components
**Goal**: All six trainer sub-components are rendered and interactive; the complete session loop (configure → play → guess → feedback → next) is fully usable in the browser
**Depends on**: Phase 3
**Requirements**: ANSWER-01, ANSWER-02, ANSWER-03, ANSWER-04, ANSWER-05, ANSWER-06, ANSWER-07, STATS-05
**Success Criteria** (what must be TRUE):
  1. Tapping a correct chord button in AnswerGrid locks that slot visually; tapping wrong shows ephemeral "that's not right" feedback without ending the round or advancing the slot
  2. After Show Answer or all-correct, FeedbackPanel plays the correct progression with each chord name highlighted in time with the audio
  3. Keyboard shortcuts submit guesses for all visible answer-grid buttons and a hotkey triggers Replay — no mouse required
  4. StatsView accuracy heatmap grays out cells below `minExposures` (8); weak-chords list matches chords below 75% rolling accuracy with ≥ 8 exposures
  5. Preset replace-on-click vs. modifier-key stack both work; a "chord set replaced" indicator prevents accidental replacement
**Plans**: 5 plans
- [x] 04-01-PLAN.md — Wave 1: Test infra migration (vitest projects[] + RTL/jsdom devDeps + test-setup) + scaffolds (useKeyboardShortcuts, isSafari, trainer-smoke harness placeholder)
- [x] 04-02-PLAN.md — Wave 2: Leaf cluster A — RoundPlayer + RoundControls + StatsView (covers ANSWER-06, STATS-05)
- [x] 04-03-PLAN.md — Wave 2: Leaf cluster B — ChordSetPanel + AnswerGrid + FeedbackPanel + chordVocab additive sort helpers (covers ANSWER-01..05, ANSWER-07)
- [x] 04-04-PLAN.md — Wave 3: ChordTrainer root composition + trainer-smoke-entry mount swap
- [ ] 04-05-PLAN.md — Wave 4: Playwright smoke session (Chromium + WebKit) + 04-SMOKE-RESULTS.md (has human-verify checkpoint)

### Phase 5: Integration
**Goal**: The Chord Trainer mode is reachable from the sidebar, existing modes are untouched, and the Playwright integration test passes end-to-end
**Depends on**: Phase 4
**Requirements**: MODE-01, MODE-02, TEST-02
**Success Criteria** (what must be TRUE):
  1. "Chord Trainer" appears in the sidebar and renders the trainer; all three existing modes (chord-player, metronome, scale-explorer) remain reachable and produce no regressions
  2. Playwright test passes all six steps: load → navigate to trainer → select preset → play seeded round → tap correct buttons → assert feedback → reload → assert persistence
  3. The three edited existing files (`types/index.ts`, `Sidebar.tsx`, `App.tsx`) contain only additive changes — no existing behavior is modified
**Plans**: 3 plans
- [x] 05-01-PLAN.md — Wave 1: Sidebar/App.tsx/Mode union wiring + REQUIREMENTS.md VOICE-03 doc fix (MODE-01, MODE-02, DP-4) (completed 2026-04-27)
- [x] 05-02-PLAN.md — Wave 2: DP-1 headless race fix (live status reads) + DP-2 Safari MP3 fallback (pickInstrumentManifest) (completed 2026-04-27)
- [x] 05-03-PLAN.md — Wave 3: TEST-02 Playwright integration test + DP-3 build cleanup (tsc -b errors) + phase rollup SUMMARY (completed 2026-04-27)

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Pure Domain | 7/7 | Complete    | 2026-04-26 |
| 2. Sampler Engine | 3/3 | Complete    | 2026-04-26 |
| 3. State Machine + Round Player | 2/2  | Complete    | 2026-04-26 |
| 4. UI Components | 5/5 | Complete    | 2026-04-27 |
| 5. Integration | 3/3 | Complete    | 2026-04-27 |
