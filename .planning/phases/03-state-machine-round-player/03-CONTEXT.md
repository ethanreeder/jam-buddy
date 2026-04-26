# Phase 3: State Machine + Round Player — Context

**Gathered:** 2026-04-26
**Status:** Ready for planning
**Source:** Spec §4 (architecture), §5 (data flow), §6 (state machine), Phase 1 + Phase 2 outputs

<domain>
## Phase Boundary

Build the trainer's runtime: a `useReducer`-based state machine that wires Phase 1's pure modules (chordVocab, voicings, presets, roundEngine, stats, persistence) to Phase 2's `useSamplerEngine`. Expose all seven RoundControls; wire Play / Replay / Show Answer / Next; produce the now-playing highlight via `Tone.getDraw().schedule`; persist prefs across reload.

**In scope:**
- `src/hooks/useTrainerState.ts` — reducer + state machine, exposes the trainer state and dispatch
- `src/hooks/useTrainer.ts` — composition hook that combines `useSamplerEngine` + `useTrainerState` + persistence; this is what UI components in Phase 4 import
- Vitest unit tests for the reducer (state transitions are pure — testable without React)
- Mocked-engine integration tests for the round flow (Play → highlight → Replay → Show Answer → Next)

**Out of phase (deferred):**
- React UI components — Phase 4
- Sidebar / App wiring — Phase 5
- Playwright integration test — Phase 5
- Safari/WebKit guitar audio fix — Phase 5 polish (or earlier insertion)

</domain>

<decisions>
## Implementation Decisions (locked)

### State machine

```ts
export type Phase = 'idle' | 'playing' | 'guessing' | 'revealed'

export interface SlotState {
  guess: Chord | null            // null until correctly guessed or revealed
  status: 'open' | 'wrong-attempted' | 'locked-correct' | 'revealed-only'
  // 'wrong-attempted' is ephemeral toast state, cleared when next guess attempted
}

export interface TrainerState {
  phase: Phase
  round: Round | null            // populated on Play; cleared on Next
  currentSlot: number            // index into round.chords
  slots: SlotState[]             // one per round.chords entry
  showAnswerUsed: boolean        // tracks whether Show Answer was ever clicked this round
}

export type TrainerAction =
  | { type: 'PLAY'; round: Round }                          // Phase 'idle' → 'playing'
  | { type: 'AUDIO_FINISHED' }                              // 'playing' → 'guessing'
  | { type: 'GUESS'; chord: Chord }                          // 'guessing' → ('guessing' or 'revealed')
  | { type: 'SHOW_ANSWER' }                                  // 'guessing' → 'revealed'
  | { type: 'NEXT' }                                         // any non-idle → 'idle' (round cleared)
  | { type: 'CLEAR_WRONG' }                                  // ephemeral toast clear
```

**Transitions:**
- `idle + PLAY → playing` (round populated, slots reset to all 'open', currentSlot=0, showAnswerUsed=false)
- `playing + AUDIO_FINISHED → guessing` (audio playback done, ready for input)
- `guessing + GUESS(c)` →
  - if `c equals round.chords[currentSlot]` (compare via `chordKey`): mark slot `'locked-correct'`, advance currentSlot. If currentSlot === round.chords.length, transition to `'revealed'`.
  - else: mark slot `'wrong-attempted'` (ephemeral); stays in `guessing`. After 1.5s timeout dispatch CLEAR_WRONG.
- `guessing + SHOW_ANSWER → revealed` (showAnswerUsed=true, every still-`'open'` slot becomes `'revealed-only'`)
- `revealed + NEXT → idle` (commits stats: locked-correct → recordOutcome(true); revealed-only OR wrong-only → recordOutcome(false); persist)
- Any phase + Replay action does NOT touch the FSM — it just calls the sampler again.

### Round Player composition (`useTrainer.ts`)

Public surface:

```ts
export interface UseTrainer {
  state: TrainerState
  prefs: TrainerPrefs
  stats: StatsStore
  samplerStatus: { status: SamplerStatus; error: string | null }
  // Imperative actions
  play(): Promise<void>           // generates round, plays tonic + progression
  replay(): Promise<void>         // re-plays current round.chords (with releaseAll+50ms)
  showAnswer(): void
  guess(chord: Chord): void
  next(): void                    // commits stats, clears round
  // Pref mutators (each persists immediately)
  setPrefs(updater: (p: TrainerPrefs) => TrainerPrefs): void
}

export function useTrainer(): UseTrainer
```

### Tonic preview

Per CONTEXT in Phase 1:
- `'off'` → no preview audio
- `'root'` → play single root pitch of round key, 1 bar
- `'one-chord'` → 1-3-5-octave chord (root + 3rd + 5th + root_octave_above), 1 bar

Implemented in `useTrainer.play()` — before scheduling the progression, if `prefs.tonicPreview !== 'off'`, schedule the preview.

### onChordStart highlighting

`useSamplerEngine.playProgression(voicedChords, tempo, onChordStart)` already routes `onChordStart` through `Tone.getDraw().schedule`. `useTrainer.play()` wires this callback to dispatch nothing FSM-changing — it's a pure UI signal. Expose the current playing index via state extension:

```ts
export interface PlaybackState {
  isPlaying: boolean
  currentChordIndex: number | null   // -1 during tonic preview, 0..N-1 during progression
}
```

UI (Phase 4) reads `playbackState.currentChordIndex` to highlight.

### Persistence wiring

- `useTrainer` loads `{ prefs, stats }` from localStorage on mount via `loadTrainerData()`.
- Every prefs mutation calls `saveTrainerData()` debounced or immediate (immediate is simplest; localStorage is sync but fast enough at our payload sizes).
- Stats are saved on `next()` after `recordOutcome` calls — already specified in spec §5.

### Coexistence guards

- Phase 2's pitfall mitigations live in `useSamplerEngine` — `useTrainer` does not need to redo them.
- `useTrainer.play()` MUST `await Tone.start()` before any sampler call (this is the consumer-side gesture handling, AUDIO-03's other half).
- The chord-player's existing `useAudioEngine` is still untouched — verified by `git diff` after each commit.

### Round generation integration

- `useTrainer.play()` calls `generateRound(cfg, weakChords(stats))` from `roundEngine.ts`.
- The `weakChords(stats)` query is computed at play time, not stored — keeps adaptive bias responsive to recent outcomes.
- `cfg` is built from `prefs` (the toggled set, length, key mode, fixedKey, adaptive flag, startOnTonic, allowRepeats=true default).

### Test strategy

- **Pure reducer tests:** Every transition + action combination via dispatch — fully unit-testable in node.
- **Mocked-engine integration tests:** `useTrainer` with `vi.mock('useSamplerEngine')` to assert the round flow (play() voices each chord, calls playProgression with correct args, dispatches AUDIO_FINISHED on resolution; replay() bypasses FSM; etc.).
- **No DOM tests yet** — `renderHook` would help here, and Phase 2 deferred adding `@testing-library/react`. Prefer testing the reducer + the `useTrainer` core class extracted out the same way `SamplerEngineCore` was extracted in Phase 2 — unit-test the `TrainerCore` class directly without React.

### Claude's Discretion

- Whether to fold tonic preview into `playProgression` (as a synthetic first event) or keep it as a separate `playChord` call before the progression. Keep them separate for clarity unless there's a real coordination problem.
- Exact debounce interval for prefs autosave (suggested: immediate, no debounce, given the sync localStorage cost is sub-millisecond).
- The 1.5s "wrong attempt" toast timeout — settable via `setTimeout` in the reducer dispatch chain. UI in Phase 4 may make it adjustable, but the value is set here.

</decisions>

<specifics>
## Specific References

- **Spec:** §4 architecture (state machine types), §5 data flow, §6 round phase transitions
- **Phase 1 outputs to import:** `chordVocab` (`Chord`, `chordKey`, `parseChordKey`), `voicings` (`voiceChord`), `presets` (`PRESETS`, `Preset`), `roundEngine` (`generateRound`, `RoundConfig`, `Round`), `stats` (`recordOutcome`, `weakChords`, `StatsStore`, `ChordStat`), `persistence` (`loadTrainerData`, `saveTrainerData`, `TrainerPrefs`)
- **Phase 2 outputs to import:** `useSamplerEngine` (hook), `SamplerEngine` (interface), `SamplerEngineCore`
- **Existing pattern reference (DO NOT MODIFY):** `src/hooks/useAudioEngine.ts`

## Phase exit criteria

1. `useTrainerState` reducer covers all transitions; pure unit tests green.
2. `useTrainer` composition hook returns the documented `UseTrainer` interface; tests green via Core extraction.
3. Tonic preview, key mode, length, tempo, instrument, adaptive flag, start-on-tonic — all 7 controls applied to round generation and persisted.
4. Replay works in any non-idle phase; uses the Phase 2 sampler's releaseAll+50ms gap.
5. Show Answer transitions to `revealed` and surfaces remaining chord names.
6. Next dispatch saves stats and clears round; new round generates from current prefs.
7. `git diff src/hooks/useAudioEngine.ts` empty.
8. `npm test` still green (no regressions); ≥ 360 tests total expected after Phase 3.

</specifics>

<deferred>
## Deferred to later phases

- All React UI rendering — Phase 4
- Sidebar entry, App routing — Phase 5
- Playwright integration test — Phase 5
- Real iOS hardware audio confirmation — user follow-up; tracked in 02-SUMMARY
- WebKit OGG decode incompatibility (guitar audio on Safari) — deferred; mitigation options documented in 02-SUMMARY

</deferred>

---

*Phase: 03-state-machine-round-player*
*Context gathered: 2026-04-26 from spec + Phase 1/2 locked decisions*
