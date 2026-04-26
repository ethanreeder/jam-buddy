---
phase: 03-state-machine-round-player
plan: 02
subsystem: trainer-runtime
tags: [composition-hook, trainer-core, react-adapter, async-orchestration, tone-draw, tdd, mocked-engine]

requires:
  - phase: 01-pure-domain
    provides: generateRound (roundEngine), weakChords/recordOutcome (stats), voiceChord (voicings), loadTrainerData/saveTrainerData/defaults/TrainerPrefs (persistence), Chord (chordVocab)
  - phase: 02-sampler-engine
    provides: useSamplerEngine hook, SamplerEngine interface, AUDIO-06 invariant (useAudioEngine.ts byte-identical), Tone.Draw routing inside playProgression
  - phase: 03-state-machine-round-player (Plan 03-01)
    provides: trainerReducer (pure FSM), initialTrainerState constant, TrainerState/TrainerAction types, PLAYER-03 SHOW_ANSWER reducer-side invariant
provides:
  - TrainerCore class — orchestration core unit-testable without React (mirrors SamplerEngineCore from Phase 2)
  - useTrainer() React adapter — Phase 4 UI components import this single hook
  - PlaybackState type — { isPlaying, currentChordIndex } exposed for now-playing highlight
  - UseTrainer interface — locked surface area for Phase 4 button bindings
  - Tone.start gesture chain at the consumer side (AUDIO-03 second half)
  - AUDIO_FINISHED dispatch via Tone.getTransport().scheduleOnce + Tone.getDraw().schedule (Pitfall 2 fix)
  - 1500ms wrong-attempt toast timer with leak-safe cleanup (Pitfall 3 fix)
  - Lazy-then-eager loadInstrument lifecycle — preserves AUDIO-02 first-play laziness while making sidebar instrument toggles responsive
affects:
  - 04-* (UI components) — bind buttons to play/replay/showAnswer/guess/next; render state.slots, state.phase, prefs, stats, playback.currentChordIndex
  - 05-* (App routing) — mount the trainer route; consume useTrainer() at the page level

tech-stack:
  added: []
  patterns:
    - "TrainerCore class extracted from React adapter — orchestration unit-testable without @testing-library/react (Phase 2 SamplerEngineCore precedent)"
    - "vi.hoisted + vi.mock factory pattern for ./useSamplerEngine and tone — captures scheduleOnce + getDraw.schedule callbacks in arrays so tests can fast-forward audio time deterministically"
    - "Promise-chain orchestration in play(): await Tone.start → lazy loadInstrument → generateRound → voiceChord → optional tonic preview → playProgression → scheduleOnce(AUDIO_FINISHED)"
    - "AUDIO_FINISHED via Tone.getTransport().scheduleOnce wrapped in Tone.getDraw().schedule — solves Pitfall 2 where playProgression Promise resolves at scheduling time, not audio finish"
    - "Wrong-attempt timer stored as TrainerCore field (not React state) — clearTimeout on next guess, on next(), and on dispose() prevents stale CLEAR_WRONG against fresh idle state"
    - "Stats commit BEFORE dispatching NEXT — Plan 03-01 reducer NEXT case clears the round; hook records outcomes per slot status first, then saves storage, then dispatches"
    - "computePreviewNotes synthesizes octave-up root when piano voicing returns 3-voice triad — guarantees consistent 4-note 1-3-5-octave shape across instruments"
    - "noPreviewDefaults() in test fixture overrides defaults().tonicMode='chord' to 'off' — prevents the 2.67s wallclock setTimeout from running in tests that don't exercise tonic preview (suite time 45s → 200ms)"
    - "useTrainer adapter rebinds sampler closure on every render via bindSampler — Pitfall 1 mitigation for Phase 2 hook returning fresh wrapper object identity per render"
    - "Lazy-then-eager loadInstrument: first play() loads if status==='idle' (AUDIO-02); subsequent prefs.instrument changes load eagerly via useEffect once an instrument is already loaded"

key-files:
  created:
    - src/hooks/useTrainer.ts
    - src/hooks/useTrainer.test.ts
  modified: []

key-decisions:
  - "Lazy-then-eager loadInstrument resolves the open question from CONTEXT.md — first play() loads only if sampler.status==='idle' (preserves AUDIO-02); subsequent prefs.instrument changes via the React adapter's useEffect load eagerly because the user has already gestured."
  - "1500ms wrong-clear delay committed as TrainerCore.WRONG_CLEAR_DELAY_MS — Phase 4 UI may expose as user-configurable but the implementation default is locked here."
  - "AUDIO_FINISHED dispatch path: scheduleOnce(`${totalBars}m`) → Tone.getDraw().schedule → dispatch — Research §4 Option C; tests fast-forward by capturing both scheduled callbacks in arrays and firing them synchronously."
  - "replay() does NOT schedule its own AUDIO_FINISHED — FSM stays unchanged per PLAYER-02 (no penalty); the next play() resets currentChordIndex to null on PLAY dispatch."
  - "computePreviewNotes synthesizes the octave-up root for piano (3-voice triad) so the 'chord' preview is always 4 notes regardless of instrument (was a Rule-1 deviation discovered during GREEN B — voicePianoChord returns only 3 voices for I-maj inv-0)."
  - "noPreviewDefaults() in test fixture defaults tonicMode to 'off' — was a Rule-1 deviation: defaults().tonicMode is 'chord', which made every play()-driven test wait 2.67s real-time on the preview setTimeout. Tests that need preview semantics override this initial explicitly."
  - "useTrainer adapter's eager-instrument-load useEffect gates on (sampler.currentInstrument !== null && sampler.currentInstrument !== prefs.instrument) — self-evidently safe, no firstRenderRef plumbing needed."

patterns-established:
  - "TrainerCore + React adapter mirrors SamplerEngineCore + useSamplerEngine — second confirmation that Core extraction is the project's testability pattern when @testing-library/react is unavailable."
  - "Mocked-engine integration tests fast-forward Tone.Transport time by capturing scheduleOnce + getDraw.schedule callbacks in vi.hoisted arrays — pattern usable for any future AUDIO_FINISHED-style tests in Phase 4+."
  - "Wallclock setTimeout for 1-bar tonic preview gap is fine in production but requires test fixtures to disable preview when not under test — the noPreviewDefaults() pattern documents this."

requirements-completed:
  - CTRL-01
  - CTRL-02
  - CTRL-03
  - CTRL-04
  - CTRL-05
  - CTRL-06
  - CTRL-07
  - PLAYER-01
  - PLAYER-02
  - PLAYER-04
  - PLAYER-05

duration: 11 min
completed: 2026-04-26
---

# Phase 3 Plan 02: TrainerCore + useTrainer Composition Hook Summary

**TrainerCore orchestration class (~221 LOC) wires Plan 03-01's pure reducer to Phase 2's useSamplerEngine plus Phase 1's roundEngine/voicings/stats/persistence; thin useTrainer React adapter (~50 LOC) is what Phase 4 UI imports. AUDIO_FINISHED dispatch routes through Tone.getTransport().scheduleOnce wrapped in Tone.getDraw().schedule. 42 mocked-engine integration tests cover all CTRL-* (01..07) and PLAYER-01/02/04/05.**

## Performance

- **Duration:** 11 min (estimated; ~674s wallclock from start to final commit)
- **Started:** 2026-04-26T22:51:25Z
- **Completed:** 2026-04-26T23:02:39Z
- **Tasks:** 3 (RED + GREEN A + GREEN B)
- **Files created:** 2 (`useTrainer.ts` 393 LOC, `useTrainer.test.ts` 714 LOC)
- **Files modified:** 0

## Accomplishments

- 42-case TrainerCore test suite organized into 10 `describe` blocks: construction & loading, setPrefs, play() orchestration, lazy instrument load, tonic preview, replay, now-playing highlight, next() commits stats, guess() + wrong-attempt timer, showAnswer, dispose
- TrainerCore class (~221 LOC) implements all 10 public methods plus dispatch/bindSampler/dispose; orchestration core unit-testable without React (mirrors SamplerEngineCore from Phase 2)
- useTrainer React adapter (~50 LOC) — lazy-init coreRef, useSamplerEngine wired, bindSampler on every render, eager loadInstrument after first instrument loaded, dispose on unmount
- computePreviewNotes helper (~22 LOC) — synthesizes octave-up root for piano triads to guarantee 4-note 1-3-5-octave preview shape on every instrument
- AUDIO_FINISHED dispatch path: `Tone.getTransport().scheduleOnce(time, '${totalBars}m')` → `Tone.getDraw().schedule(cb, time)` → `dispatch({type:'AUDIO_FINISHED'})` — Pitfall 2 fix
- Wrong-attempt 1500ms timer with leak-safe cleanup (clearTimeout on next-guess/next/dispose) — Pitfall 3 fix
- Stats commit BEFORE NEXT dispatch in next() — strict ordering verified by mock invocationCallOrder
- All 42 useTrainer tests GREEN; full vitest suite **413/413 passing** across 10 test files (target ≥380)

## Task Commits

1. **Task 1: RED — TrainerCore stub + 42-test scaffold with vi.hoisted mock harness** — `c880e9d` (test)
2. **Task 2: GREEN A — TrainerCore play/replay orchestration + AUDIO_FINISHED scheduling** — `f3d20bf` (feat)
3. **Task 3: GREEN B — tonic preview, guess+timer, next stats commit, showAnswer, useTrainer adapter** — `9c063a6` (feat)

_TDD plan executed exactly as written; no REFACTOR pass needed. Two minor test-file edits in Task 3 — both Rule-1 deviations from incorrect test assumptions (see Deviations below)._

## Files Created/Modified

- `src/hooks/useTrainer.ts` — TrainerCore class + computePreviewNotes helper + useTrainer React adapter. 393 LOC. Imports React (useEffect/useRef/useState), Tone (* import for Tone.start/getTransport/getDraw), Phase 1 modules (roundEngine, stats, voicings, persistence), Phase 2 sampler hook + types, Plan 03-01 reducer + types.
- `src/hooks/useTrainer.test.ts` — 42 mocked-engine integration tests in 10 describes. 714 LOC. vi.hoisted harness captures scheduleOnce + getDraw.schedule callbacks in arrays so tests fast-forward audio time deterministically. noPreviewDefaults() fixture default disables 2.67s wallclock setTimeout in non-preview tests.

## Decisions Made

- **Lazy-then-eager loadInstrument** (resolves CONTEXT open question): first play() loads only if `sampler.status === 'idle'` (preserves AUDIO-02 lazy-load semantics); the React adapter's useEffect on `prefs.instrument` reloads eagerly only after an instrument has already loaded once (`sampler.currentInstrument !== null`). This delivers responsive instrument toggling in the sidebar (Phase 4) without violating "load on first Play."
- **1500ms wrong-clear delay** committed as `TrainerCore.WRONG_CLEAR_DELAY_MS` — Phase 4 UI may expose this as configurable later, but the value is locked at 1500 ms here.
- **AUDIO_FINISHED via scheduleOnce + Tone.Draw double-callback** (Research §4 Option C). Pitfall 2 mitigation: `playProgression()` returns a Promise that resolves at scheduling time, not audio-finish time. The transport-time-driven `scheduleOnce(time, '${totalBars}m')` fires when the audio actually completes; wrapping the dispatch in `Tone.getDraw().schedule` keeps the React state update frame-aligned to the audio.
- **replay() does NOT schedule its own AUDIO_FINISHED** — FSM stays unchanged per PLAYER-02 (no penalty). The next `play()` resets currentChordIndex to null on PLAY dispatch.
- **computePreviewNotes synthesizes octave-up root for piano** — Rule-1 deviation discovered during GREEN B: voicePianoChord returns a 3-voice triad for I-maj inv-0, not 4 voices. The helper now appends a synthesized octave-up root via pitchToMidi/midiToPitch when fullVoicing has fewer than 4 notes, guaranteeing the 1-3-5-octave shape on every instrument. Spec text: "1-3-5-octave chord (root + 3rd + 5th + octave-up root)".
- **noPreviewDefaults() test fixture** — Rule-1 deviation: `defaults().tonicMode === 'chord'`, so every play()-driven test was awaiting a 2.67s wallclock setTimeout (default tempo 90 BPM × 4 beats / bar). Test fixture default disables preview unless explicitly overridden by tonic-preview tests. Reduced suite time from 45s to 200ms.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] computePreviewNotes returned only 3 notes for piano in 'chord' mode**

- **Found during:** Task 3 GREEN B (test "tonicMode === 'chord' → 4-element notes array" failed: expected 4, got 3)
- **Issue:** voicePianoChord on a synthetic I-maj inv-0 chord returns 3 voices (root + 3rd + 5th); slice(0,4) couldn't produce a 4th note. Plan/spec specify "1-3-5-octave chord (root + 3rd + 5th + octave-up root)" which is 4 notes.
- **Fix:** When the base voicing has fewer than 4 voices, computePreviewNotes synthesizes the octave-up root via pitchToMidi/midiToPitch and appends it to the returned array. Imports updated to include pitchToMidi + midiToPitch from voicings.ts.
- **Files modified:** src/hooks/useTrainer.ts
- **Commit:** 9c063a6

**2. [Rule 1 - Bug] Test for "voiceChord called once per round chord" assumed no tonic preview**

- **Found during:** Task 3 GREEN B (test "calls voiceChord for each chord in the generated round" failed: expected 4 calls, got 5)
- **Issue:** `defaults().tonicMode === 'chord'`, so play() invokes voiceChord on the synthetic I-maj for the preview AND on each round chord — 1+N calls total. Original test asserted exactly N.
- **Fix:** Test now constructs an `initial` with `tonicMode: 'off'` to isolate progression voicings. Documented as test-only setup.
- **Files modified:** src/hooks/useTrainer.test.ts
- **Commit:** 9c063a6

**3. [Rule 1 - Bug] Default test fixture caused 2.67s wallclock wait per play()-driven test**

- **Found during:** Task 3 GREEN B (suite duration jumped from 200ms to 45s after tonic preview implementation landed)
- **Issue:** `defaults().tonicMode === 'chord'` made every play() in tests await a real `setTimeout((60/90)*4*1000)` = 2.67s. Aggregate cost across ~17 play()-driven tests was 45 seconds.
- **Fix:** Added `noPreviewDefaults()` factory that flips tonicMode to 'off'; used as the default initial for `stubStorage()`. Tests that exercise tonic preview semantics explicitly override their own `initial` (see the four tonic preview tests). Suite time recovered to 196ms.
- **Files modified:** src/hooks/useTrainer.test.ts
- **Commit:** 9c063a6

## Issues Encountered

None blocking. All three deviations above were inline test/code fixes during GREEN B — the implementation produced exactly the expected behavior; the fixes were to the assumptions baked into the original test scaffolding and to the preview-shape contract for piano triads.

## Verification Evidence

### TrainerCore test suite

- `npm test -- useTrainer`: **77 passed (77)** across 2 files (42 useTrainer + 35 useTrainerState).

### Full test suite

- `npm test`: **413 passed (413)** across 10 test files. No regressions. Phase 3 brings full-suite total to 413 (Phase 1 baseline 336 + Plan 03-01 35 + Plan 03-02 42).

### TypeScript

- `npx tsc --noEmit`: exit 0.

### Lock invariants (zero-diff guards)

| File | Diff |
|---|---|
| src/hooks/useAudioEngine.ts | 0 lines (AUDIO-06 holds) |
| src/hooks/useSamplerEngine.ts | 0 lines (Phase 2 lock) |
| src/hooks/useSamplerEngine.test.ts | 0 lines |
| src/hooks/useTrainerState.ts | 0 lines (Plan 03-01 lock) |
| src/hooks/useTrainerState.test.ts | 0 lines |

### Grep self-checks (all PASS)

| Pattern | Count | Required |
|---|---|---|
| `await Tone.start()` (in code; play + replay) | 2 | ≥2 |
| `voiceChord(` (play + replay + computePreviewNotes) | 3 | ≥2 |
| `weakChords(this.stats)` | 1 (call site) | ≥1 |
| `scheduleOnce` | 1 (call site) | ≥1 |
| `Tone.getDraw().schedule` | 1 (call site) | ≥1 |
| `WRONG_CLEAR_DELAY_MS = 1500` | 1 | present |
| `recordOutcome(this.stats` | 3 (locked-correct + revealed-only + defensive) | ≥1 |
| `computePreviewNotes` | 2 (defn + call) | ≥1 |
| `currentChordIndex: -1` | 1 | present |
| `CLEAR_WRONG` | 2 (action type ref + dispatch) | ≥1 |
| `this.storage.save` | 2 (setPrefs + next) | ≥1 |
| `useSamplerEngine()` | 1 (call site) | ≥1 |
| `bindSampler(sampler)` | 1 (adapter) | ≥1 |
| `class TrainerCore` | 1 | present |
| `useTrainer not implemented` | 0 | must be 0 |

### Requirement → test mapping

| Req | Test(s) | Status |
|---|---|---|
| CTRL-01 (tonic preview) | tonic preview describe (4 tests: off/root/chord/-1 indexing) | Green |
| CTRL-02 (key mode) | play() orchestration > "calls generateRound with cfg derived from current prefs" (asserts cfg.keyMode = prefs.keyMode) | Green |
| CTRL-03 (length) | same generateRound cfg test (asserts cfg.length = prefs.length) | Green |
| CTRL-04 (tempo) | play() orchestration > "calls sampler.playProgression with the voiced array AND prefs.tempo" + replay equivalent | Green |
| CTRL-05 (instrument) | lazy instrument load describe (2 tests) + play voicings test asserts instrument arg | Green |
| CTRL-06 (adaptive) | play() orchestration > "calls weakChords with the current stats AT play time (not snapshot)" + cfg test asserts adaptiveWeighting flow | Green |
| CTRL-07 (start on tonic) | generateRound cfg test asserts startOnTonic flow | Green |
| PLAYER-01 (Play orchestration) | play() orchestration describe (9 tests) | Green |
| PLAYER-02 (Replay no penalty) | replay describe (5 tests; FSM identity preserved via toBe) | Green |
| PLAYER-04 (Next manual + stats commit) | next() commits stats describe (2 tests; recordOutcome invocationCallOrder before storage.save before NEXT dispatch) | Green |
| PLAYER-05 (Now-playing highlight) | now-playing highlight describe (3 tests; via mocked playProgression invoking onChordStart) | Green |

PLAYER-03 (Show Answer reveals; locked-correct preserved) was completed in Plan 03-01's reducer suite; verified again here in showAnswer describe by reference-identity assertion on slot[0].

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- **Plan 03-02 → Phase 3 complete.** Phase exit criteria from CONTEXT.md `<specifics>`:
  1. ✓ useTrainerState reducer covers all transitions; pure unit tests green (Plan 03-01)
  2. ✓ useTrainer composition hook returns documented UseTrainer interface; tests green via TrainerCore extraction
  3. ✓ All 7 controls (tonic preview, key mode, length, tempo, instrument, adaptive, start-on-tonic) applied to round generation and persisted
  4. ✓ Replay works in any non-idle phase; uses Phase 2 sampler's releaseAll+50ms gap (lives in sampler, not duplicated here)
  5. ✓ Show Answer transitions to revealed and surfaces remaining chord names (via reducer + TrainerCore.showAnswer())
  6. ✓ Next dispatch saves stats and clears round; new round generates from current prefs
  7. ✓ git diff src/hooks/useAudioEngine.ts empty
  8. ✓ npm test green; 413 tests total (target was ≥360 — exceeded)
- **Phase 4 (UI components) ready:** Phase 4 imports `useTrainer()` and binds buttons to `play/replay/showAnswer/guess/next`, renders `state.slots`, `state.phase`, `prefs`, `stats`, `playback.currentChordIndex`. No further glue at the trainer-runtime layer.
- **Open carryover items unchanged:**
  - Real iOS Safari hardware verification (deferred from 02-03)
  - Guitar OGG → MP3 sample-pack swap for Safari support
  - VOICE-03 wording reconciliation in REQUIREMENTS.md

---
*Phase: 03-state-machine-round-player*
*Completed: 2026-04-26*

## Self-Check: PASSED

- `src/hooks/useTrainer.ts` exists (verified, 393 LOC)
- `src/hooks/useTrainer.test.ts` exists (verified, 714 LOC)
- `03-02-SUMMARY.md` exists at `.planning/phases/03-state-machine-round-player/` (verified)
- Commit `c880e9d` (Task 1 RED) exists in git log (verified)
- Commit `f3d20bf` (Task 2 GREEN A) exists in git log (verified)
- Commit `9c063a6` (Task 3 GREEN B) exists in git log (verified)
- 42/42 useTrainer tests passing (verified)
- 413/413 full suite passing across 10 test files (verified)
- All grep self-checks pass (verified above)
- AUDIO-06 invariant holds: `git diff src/hooks/useAudioEngine.ts` empty (verified)
- Phase 2 outputs untouched: useSamplerEngine.ts, useSamplerEngine.test.ts byte-identical (verified)
- Plan 03-01 outputs untouched: useTrainerState.ts, useTrainerState.test.ts byte-identical (verified)
- TypeScript clean: `npx tsc --noEmit` exit 0 (verified)
