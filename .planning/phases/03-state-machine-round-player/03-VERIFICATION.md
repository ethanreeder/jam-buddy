---
phase: 03-state-machine-round-player
verified: 2026-04-25T16:10:00Z
status: passed
score: 22/22 must-haves verified
re_verification: null
gaps: []
human_verification:
  - test: "Mount the trainer in a browser session and click Play; confirm tonic preview audibly precedes the progression and the now-playing highlight tracks each chord."
    expected: "Audio plays in the order: 1-bar tonic preview → progression at configured tempo, with each chord visually highlighted as it sounds."
    why_human: "Tone.js Transport timing, AudioContext gesture, and visual frame alignment cannot be verified without a real browser; tests use vi.mock('tone') and synthetic callback firing."
  - test: "After Play completes, click Replay multiple times and verify no stats penalty + FSM state unchanged."
    expected: "Sampler audibly re-fires the same progression with no UI state change beyond playback indicator; PLAYER-02 'no penalty' invariant holds."
    why_human: "Real audio playback + visual confirmation. Unit tests assert FSM identity via toBe but cannot confirm audible behavior."
  - test: "Toggle instrument in the sidebar (when Phase 4 lands) BEFORE the first Play vs. AFTER an instrument has loaded; confirm lazy-then-eager semantics."
    expected: "Pre-first-Play instrument changes are silent (just prefs update). Post-load changes trigger an immediate sample reload (eager)."
    why_human: "AUDIO-02 lazy-load + eager-reload behavior depends on real sampler status transitions and React effect timing; the unit test mocks status flags but cannot prove the user-perceived snappy toggle."
---

# Phase 3: State Machine + Round Player Verification Report

**Phase Goal:** Trainer runtime — useReducer FSM + composition hook — wires Phase 1 modules to Phase 2 sampler engine. Exposes 7 RoundControls. Implements Play/Replay/Show Answer/Next loop with `Tone.getDraw().schedule` for now-playing highlighting and AUDIO_FINISHED via `scheduleOnce`. Reducer is pure. Persistence wired immediate-on-change.
**Verified:** 2026-04-25T16:10:00Z
**Status:** passed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

Truths drawn from the must_haves blocks of plans 03-01 and 03-02 (combined 22 total — 14 reducer + 22 hook, deduplicated against shared invariants).

| #   | Truth                                                                                                              | Status     | Evidence                                                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------ | ---------- | ----------------------------------------------------------------------------------------------------- |
| 1   | trainerReducer is a pure function (no Date.now, setTimeout, Math.random, localStorage, Tone)                       | VERIFIED   | grep on `useTrainerState.ts` for forbidden patterns returns zero hits; reducer has no React/Tone imports |
| 2   | Initial state is `{ phase: 'idle', round: null, currentSlot: 0, slots: [], showAnswerUsed: false }`                | VERIFIED   | `useTrainerState.ts:34-40` defines `initialTrainerState` with exactly these fields                     |
| 3   | All 6 TrainerAction transitions implemented with phase guards                                                       | VERIFIED   | `useTrainerState.ts:52-103` switch covers PLAY/AUDIO_FINISHED/GUESS/SHOW_ANSWER/NEXT/CLEAR_WRONG       |
| 4   | SHOW_ANSWER preserves locked-correct slots untouched (PLAYER-03)                                                    | VERIFIED   | `useTrainerState.ts:87-94` `.map` returns `s` by reference for non-open/non-wrong-attempted slots      |
| 5   | Discriminated-union exhaustiveness via `const _exhaustive: never = action`                                          | VERIFIED   | `useTrainerState.ts:99` default branch has the exhaustive assertion                                    |
| 6   | useTrainer() returns the locked UseTrainer interface                                                                | VERIFIED   | `useTrainer.ts:42-54` declares full UseTrainer; `:380-392` returns all required fields                 |
| 7   | TrainerCore class exported and unit-testable without React                                                          | VERIFIED   | `useTrainer.ts:107` `export class TrainerCore`; 42 mocked-engine tests run via TrainerCore directly    |
| 8   | On hook mount, prefs/stats loaded from injected storage via loadTrainerData()                                       | VERIFIED   | `useTrainer.ts:124-126` constructor calls `this.storage.load()`; adapter wires `loadTrainerData`       |
| 9   | play() awaits `Tone.start()` BEFORE sampler invocation (consumer-side AUDIO-03)                                     | VERIFIED   | `useTrainer.ts:168` `await Tone.start()` is first line of play(); 2 occurrences in code (play+replay)  |
| 10  | play() calls `generateRound(cfg, weakChords(stats))` every invocation (CTRL-06 fresh)                               | VERIFIED   | `useTrainer.ts:189-190` queries weakChords at play time, no snapshotting                               |
| 11  | RoundConfig built from prefs covering CTRL-02/03/06/07                                                              | VERIFIED   | `useTrainer.ts:179-187` cfg uses prefs.length, keyMode, fixedKey, adaptiveWeighting, startOnTonic     |
| 12  | play() voices each chord via voiceChord and passes to sampler.playProgression with tempo + onChordStart             | VERIFIED   | `useTrainer.ts:197-219` voicing + playProgression call with prefs.tempo + idx callback                 |
| 13  | AUDIO_FINISHED scheduled via `Tone.getTransport().scheduleOnce` wrapped in `Tone.getDraw().schedule`                | VERIFIED   | `useTrainer.ts:223-229` exact pattern present                                                          |
| 14  | Tonic preview gated by `prefs.tonicMode !== 'off'` (CTRL-01)                                                        | VERIFIED   | `useTrainer.ts:203-213` preview branch + `computePreviewNotes` returns [] for 'off'                    |
| 15  | playback.currentChordIndex set to -1 during preview, 0..N-1 during progression (PLAYER-05)                          | VERIFIED   | `useTrainer.ts:206` sets -1 during preview; `:217` sets idx during progression callback               |
| 16  | replay() does not modify FSM (PLAYER-02 — no penalty)                                                               | VERIFIED   | `useTrainer.ts:237-251` calls playProgression but does NOT dispatch any reducer action                 |
| 17  | guess() schedules 1500ms CLEAR_WRONG timer with leak-safe cleanup (Pitfall 3)                                       | VERIFIED   | `useTrainer.ts:118` constant; `:264-277` clears prior timer + sets new one on wrong-attempted          |
| 18  | next() commits stats BEFORE dispatching NEXT (PLAYER-04)                                                            | VERIFIED   | `useTrainer.ts:295-311` records per-slot outcomes + storage.save THEN dispatches NEXT                  |
| 19  | setPrefs immediately persists via storage.save (no debounce)                                                        | VERIFIED   | `useTrainer.ts:141-145` setPrefs calls storage.save synchronously                                      |
| 20  | Lazy-then-eager loadInstrument lifecycle (AUDIO-02 preserved + responsive sidebar)                                  | VERIFIED   | `useTrainer.ts:172-175` lazy on first play; `:367-374` eager useEffect on prefs.instrument             |
| 21  | dispose() clears wrongTimer + adapter useEffect cleanup invokes dispose                                             | VERIFIED   | `useTrainer.ts:320-326` dispose; `:377` adapter useEffect cleanup hook                                 |
| 22  | Lock invariants — useAudioEngine.ts, useSamplerEngine.ts, useSamplerEngine.test.ts, useTrainerState.ts byte-identical | VERIFIED   | `git diff` returns 0 lines for all four files                                                          |

**Score:** 22/22 truths verified.

### Required Artifacts

| Artifact                                | Expected                                                     | Status     | Details                                                                        |
| --------------------------------------- | ------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------ |
| `src/hooks/useTrainerState.ts`          | Pure reducer + types (≥60 LOC, contains _exhaustive default) | VERIFIED   | 103 LOC; exports Phase, SlotState, TrainerState, TrainerAction, initialTrainerState, trainerReducer; `_exhaustive: never = action` present at line 99 |
| `src/hooks/useTrainerState.test.ts`     | Reducer test suite (≥200 LOC, 30+ cases)                     | VERIFIED   | 386 LOC; 35 passing tests organized into 8 describes                           |
| `src/hooks/useTrainer.ts`               | TrainerCore class + useTrainer adapter (≥200 LOC)            | VERIFIED   | 393 LOC; exports TrainerCore, useTrainer, UseTrainer, PlaybackState, TrainerCoreDeps |
| `src/hooks/useTrainer.test.ts`          | Mocked-engine integration tests (≥350 LOC)                   | VERIFIED   | 714 LOC; 42 passing tests across 11 describes; uses `vi.mock('./useSamplerEngine')` and `vi.mock('tone')` |

### Key Link Verification

| From                            | To                                                  | Via                                                            | Status | Details                                                                              |
| ------------------------------- | --------------------------------------------------- | -------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------ |
| `useTrainerState.ts`            | `chordVocab.ts` (chordKey)                          | GUESS case compares via chordKey()                             | WIRED  | `useTrainerState.ts:69` `chordKey(action.chord) === chordKey(target)`                |
| `useTrainerState.ts`            | `roundEngine.ts` (Round type)                       | TrainerState.round + PLAY action                               | WIRED  | `useTrainerState.ts:5` `import type { Round } from '../training/roundEngine'`        |
| `useTrainer.ts`                 | `useSamplerEngine.ts`                               | Adapter calls useSamplerEngine() and binds to Core             | WIRED  | `useTrainer.ts:22` import; `:346` call site; `:359` bindSampler                      |
| `useTrainer.ts`                 | `useTrainerState.ts`                                | TrainerCore.dispatch calls trainerReducer                      | WIRED  | `useTrainer.ts:25` import; `:136` `trainerReducer(this.state, action)`               |
| `useTrainer.ts`                 | `roundEngine.ts` (generateRound)                    | play() calls generateRound(cfg, weakChords(stats))             | WIRED  | `useTrainer.ts:13` import; `:190` `generateRound(cfg, weak)`                         |
| `useTrainer.ts`                 | `stats.ts` (weakChords, recordOutcome)              | play() uses weakChords; next() commits via recordOutcome       | WIRED  | `useTrainer.ts:14` import; `:189` weakChords; `:300/302/306` recordOutcome           |
| `useTrainer.ts`                 | `voicings.ts` (voiceChord)                          | play() and replay() voice each chord                           | WIRED  | `useTrainer.ts:15` import; `:198` (play) + `:244` (replay)                           |
| `useTrainer.ts`                 | `persistence.ts` (loadTrainerData, saveTrainerData) | Adapter wires storage.load/save to functions                   | WIRED  | `useTrainer.ts:17-20` imports; `:352` adapter binds them                             |
| `useTrainer.ts`                 | `Tone.getTransport().scheduleOnce` + Tone.Draw      | AUDIO_FINISHED dispatched at totalBars in transport time       | WIRED  | `useTrainer.ts:224-229` exact pattern present                                         |
| `useTrainer.ts`                 | `Tone.start()`                                      | play()/replay() top-of-method gesture chain (AUDIO-03)         | WIRED  | `useTrainer.ts:168` (play) + `:238` (replay)                                          |
| `useTrainer.ts`                 | wrong-attempt timer                                 | setTimeout 1500ms + clearTimeout on next/guess/dispose         | WIRED  | `useTrainer.ts:118` `WRONG_CLEAR_DELAY_MS = 1500`; `:265-276` timer logic; `:291-294` next() clears; `:321-324` dispose() clears |

All 11 key links WIRED.

### Requirements Coverage

| Requirement | Source Plan | Description                                                              | Status    | Evidence                                                                         |
| ----------- | ----------- | ------------------------------------------------------------------------ | --------- | -------------------------------------------------------------------------------- |
| CTRL-01     | 03-02       | Tonic preview switchable off / root / 1-3-5-octave chord                 | SATISFIED | `useTrainer.ts:82-103` computePreviewNotes; `:203-213` gated tonic preview branch; 4 dedicated tests in 'tonic preview' describe |
| CTRL-02     | 03-02       | Key mode fixed-C / random-per-round                                      | SATISFIED | `useTrainer.ts:181-183` cfg.keyMode + cfg.fixedKey from prefs; test asserts cfg flow |
| CTRL-03     | 03-02       | Progression length slider (range 2-8, default 4)                          | SATISFIED | `useTrainer.ts:181` cfg.length from prefs.length; reducer covers length 2-8 in PLAY case |
| CTRL-04     | 03-02       | Tempo control                                                             | SATISFIED | `useTrainer.ts:216` playProgression called with prefs.tempo                       |
| CTRL-05     | 03-02       | Instrument switch piano (default) / guitar                                | SATISFIED | `useTrainer.ts:198/244` voiceChord uses prefs.instrument; `:367-374` eager re-load on change |
| CTRL-06     | 03-02       | Adaptive weighting biases (does not dominate) toward weak chords          | SATISFIED | `useTrainer.ts:184-189` cfg.adaptiveWeighting + weakChords queried at play time   |
| CTRL-07     | 03-02       | Start-on-tonic toggle                                                     | SATISFIED | `useTrainer.ts:186` cfg.startOnTonic from prefs                                   |
| PLAYER-01   | 03-02       | Play starts a round (preview + progression at configured tempo)           | SATISFIED | `useTrainer.ts:166-230` play() — 9 tests in 'play() orchestration (PLAYER-01)'    |
| PLAYER-02   | 03-02       | Replay any number of times, no penalty                                    | SATISFIED | `useTrainer.ts:237-251` replay() — no FSM mutation; 5 tests in 'replay (PLAYER-02)' |
| PLAYER-03   | 03-01       | Show Answer reveals unguessed slots; locked-correct slots remain locked   | SATISFIED | `useTrainerState.ts:87-94` SHOW_ANSWER reducer; reference-identity preserved in 6 SHOW_ANSWER tests |
| PLAYER-04   | 03-02       | Next advances manually with stats commit                                  | SATISFIED | `useTrainer.ts:290-314` next() commits stats BEFORE dispatch; 2 tests in 'next() commits stats' |
| PLAYER-05   | 03-02       | "Now playing" highlight via Tone.getDraw().schedule                        | SATISFIED | `useTrainer.ts:225` Tone.getDraw().schedule wraps AUDIO_FINISHED dispatch; onChordStart routed via sampler; 3 tests in 'now-playing highlight (PLAYER-05)' |

All 12 declared requirements SATISFIED. No orphans (REQUIREMENTS.md maps the same 12 IDs to Phase 3, all covered by plans 03-01/03-02 must_haves).

### Anti-Patterns Found

None. Specifically:
- Zero TODO/FIXME/XXX/HACK/PLACEHOLDER comments in either hook file (verified via grep on the two files in this phase's diff).
- Zero stub `return null`/`return {}`/empty arrow patterns.
- Reducer purity holds — zero hits for setTimeout/setInterval/Date.now/Math.random/localStorage/window in `useTrainerState.ts`.
- Only `1500` numeric literal in useTrainer.ts is the locked WRONG_CLEAR_DELAY_MS constant (and a JSDoc reference) — no other magic numbers.

### Human Verification Required

See frontmatter `human_verification` block. The three deferred items (audible playback timing, replay no-penalty audible behavior, sidebar instrument toggle responsiveness) all involve real-browser AudioContext, Tone.Transport scheduling, and visual frame alignment that the mocked-engine test harness cannot reach. None of these block goal achievement at the runtime layer; they are forward-looking smoke tests for Phase 4 UI integration.

### Gaps Summary

No gaps. Phase 3 goal achieved end-to-end:

1. **Pure FSM reducer locked** — 35 deterministic tests cover every action × every phase + a 1000-call determinism guard + a static-grep purity guard. Reducer file is 103 LOC, imports only `chordKey`/`Chord` and type-only `Round`.
2. **TrainerCore + useTrainer adapter wires the runtime** — TrainerCore exposes the full UseTrainer surface (state/prefs/stats/samplerStatus/playback + play/replay/showAnswer/guess/next/setPrefs). Adapter is the lazy-init thin wrapper.
3. **AUDIO_FINISHED via scheduleOnce + Tone.Draw** is the exact Pitfall 2 mitigation specified in 03-RESEARCH §4 Option C.
4. **PLAYER-05 highlight** routes onChordStart through the sampler's Tone.getDraw().schedule (verified by Phase 2 sampler tests + Phase 3 mocked-engine assertion that the captured callback is invoked).
5. **Persistence is immediate on change** — setPrefs writes synchronously; next() saves before dispatch.
6. **All 7 controls covered** — CTRL-01..07 each map to a code path in TrainerCore.play() or the adapter useEffect; each has a dedicated test describe.
7. **Lock invariants hold** — `git diff` empty for useAudioEngine.ts, useSamplerEngine.ts, useSamplerEngine.test.ts, useTrainerState.ts (Wave 1 lock holds for Wave 2).
8. **Full vitest suite green: 413/413 across 10 files** (336 Phase 1+2 baseline + 35 reducer + 42 hook).
9. **`npx tsc --noEmit` exits 0**.

Phase 3 is ready to hand off to Phase 4 (UI components). Phase 4 imports `useTrainer()` and binds buttons to `play/replay/showAnswer/guess/next` and renders `state`/`prefs`/`stats`/`playback.currentChordIndex` — no further glue required at the trainer-runtime layer.

---

_Verified: 2026-04-25T16:10:00Z_
_Verifier: Claude (gsd-verifier)_
