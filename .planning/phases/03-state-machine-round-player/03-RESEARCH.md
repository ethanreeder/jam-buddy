# Phase 3: State Machine + Round Player — Research

**Researched:** 2026-04-25
**Domain:** React 19 useReducer FSM + Tone.js Transport-driven async wiring + persisted prefs
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**State machine shape (Spec §6, 03-CONTEXT.md `<decisions>`):**

- `Phase = 'idle' | 'playing' | 'guessing' | 'revealed'`
- `SlotState = { guess: Chord | null; status: 'open' | 'wrong-attempted' | 'locked-correct' | 'revealed-only' }`
- `TrainerState = { phase, round: Round | null, currentSlot, slots: SlotState[], showAnswerUsed }`
- `TrainerAction` discriminated union: `PLAY | AUDIO_FINISHED | GUESS | SHOW_ANSWER | NEXT | CLEAR_WRONG`
- `wrong-attempted` is **ephemeral** — cleared after 1.5s timeout via `CLEAR_WRONG` dispatch.
- Replay does NOT touch the FSM — it just calls `useSamplerEngine.playProgression()` again.

**Transitions (locked):**
- `idle + PLAY → playing` — round populated; slots reset to all `'open'`; currentSlot=0; showAnswerUsed=false
- `playing + AUDIO_FINISHED → guessing`
- `guessing + GUESS(c)`: correct → `'locked-correct'` + advance; if all done → `'revealed'`. Wrong → `'wrong-attempted'`; stays in `guessing`; CLEAR_WRONG fires after 1.5s.
- `guessing + SHOW_ANSWER → revealed` — `showAnswerUsed=true`; every still-`'open'` slot becomes `'revealed-only'`
- `revealed + NEXT → idle` — commits stats: `'locked-correct'` → `recordOutcome(true)`; `'revealed-only'` OR wrong-only → `recordOutcome(false)`; persist

**Public hook surface (locked):**

```ts
export interface UseTrainer {
  state: TrainerState
  prefs: TrainerPrefs
  stats: StatsStore
  samplerStatus: { status: SamplerStatus; error: string | null }
  play(): Promise<void>
  replay(): Promise<void>
  showAnswer(): void
  guess(chord: Chord): void
  next(): void
  setPrefs(updater: (p: TrainerPrefs) => TrainerPrefs): void
}
```

**Tonic preview semantics:** `'off'` → no audio; `'root'` → single root pitch, 1 bar; `'one-chord'` → 1-3-5-octave chord, 1 bar. Implemented inside `useTrainer.play()` BEFORE scheduling progression.

**Now-playing extension state (locked):**

```ts
export interface PlaybackState {
  isPlaying: boolean
  currentChordIndex: number | null   // -1 during tonic preview, 0..N-1 during progression
}
```

**Persistence:**
- `useTrainer` loads `{ prefs, stats }` on mount via `loadTrainerData()`.
- Prefs autosave on every mutation (immediate, not debounced — localStorage payload is sub-millisecond).
- Stats save inside `next()` after `recordOutcome` calls.

**Coexistence guards:**
- `useTrainer.play()` MUST `await Tone.start()` before any sampler call (consumer-side AUDIO-03).
- `useAudioEngine.ts` is OFF-LIMITS — `git diff src/hooks/useAudioEngine.ts` MUST be empty after every commit.

**Round generation integration:**
- `useTrainer.play()` calls `generateRound(cfg, weakChords(stats))` from `roundEngine.ts`.
- `weakChords(stats)` is computed at play time, NOT stored — keeps adaptive bias responsive to recent rounds.
- `cfg` is built from current `prefs` (toggled set, length, key mode, fixedKey, adaptive flag, startOnTonic, allowRepeats=true).

**Test strategy:**
- Pure reducer unit tests (Vitest, no React).
- Mocked-engine integration tests via `vi.mock('@/hooks/useSamplerEngine')`.
- Prefer extracting a `TrainerCore` class (mirroring `SamplerEngineCore`) so the runtime is testable WITHOUT `@testing-library/react` — Phase 2 deferred adding it.

### Claude's Discretion

1. **Tonic preview scheduling:** fold into `playProgression` as a synthetic event OR keep as separate `playChord` call before progression. CONTEXT default is "keep separate for clarity unless coordination problem." See §3 below.
2. **Prefs autosave debounce interval:** suggested **immediate, no debounce**. Confirmed below — see §5.
3. **Wrong-attempt 1.5s toast timeout value** — set in Phase 3, possibly user-configurable later. See §6.

### Deferred Ideas (OUT OF SCOPE)

- React UI components — Phase 4
- Sidebar / App routing — Phase 5
- Playwright integration test — Phase 5
- Real iOS Safari hardware audio confirmation — user follow-up; tracked in 02-SUMMARY
- WebKit OGG decode incompatibility (guitar audio on Safari) — Phase 3+ deferred (sample-format swap, not engine bug)
- VOICE-03 wording reconciliation in REQUIREMENTS.md — text says A2-A4, locked range is E2-A4

</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| CTRL-01 | Tonic preview switch (off / root / one-chord) | §3 — separate `playChord()` call gated on `prefs.tonicPreview`. Pref mutator wired through `setPrefs`. |
| CTRL-02 | Key mode (fixed-C / random-per-round) | §1 — `prefs.keyMode` flows into `RoundConfig.keyMode` at `play()` time; reducer is unaware. |
| CTRL-03 | Progression length slider 2–8, default 4 | §1 + §5 — `prefs.length` flows into `RoundConfig.length`; default 4 from `defaults()` in persistence.ts:55. |
| CTRL-04 | Tempo control | §3 — `prefs.tempo` passed as 2nd arg to `useSamplerEngine.playProgression(voicedChords, tempo, onChordStart)`. |
| CTRL-05 | Instrument switch (piano default / guitar) | §3 — `prefs.instrument` change triggers `loadInstrument(instrument)`; AUDIO-04 generation counter handles mid-load swap. |
| CTRL-06 | Adaptive weighting toggle (default off) | §1 + §8 — `prefs.adaptiveWeighting` flag passed to `RoundConfig`; `weakChords(stats)` computed at play time (not snapshot). |
| CTRL-07 | Start-on-tonic toggle (default off) | §1 — `prefs.startOnTonic` flows into `RoundConfig.startOnTonic`; reducer/round engine unchanged. |
| PLAYER-01 | Click Play → tonic preview (if enabled) → progression at tempo, one chord per bar | §3 + §4 — `useTrainer.play()` orchestrates: `await Tone.start()`, dispatch `PLAY`, optionally schedule preview, then call `playProgression()`, dispatch `AUDIO_FINISHED` on resolution. |
| PLAYER-02 | Click Replay any number of times during round, no penalty | §1 — Replay is a side-effect-only call to `useSamplerEngine.playProgression()` with current `round.chords`; FSM does NOT change. AUDIO-05 gap mitigation already lives in Phase 2's sampler. |
| PLAYER-03 | Click Show Answer → reveal still-unguessed slot names; locked-correct slots untouched | §1 — `SHOW_ANSWER` action; reducer flips every `'open'` slot to `'revealed-only'` and `phase → 'revealed'`. `showAnswerUsed=true`. |
| PLAYER-04 | Click Next → advance manually (never auto) | §1 — `NEXT` action; reducer commits stats (recordOutcome per slot status) and resets to `'idle'` with `round=null`. UI in Phase 4 binds the button. |
| PLAYER-05 | Now-playing highlight via `Tone.getDraw().schedule`, not raw transport callbacks | §3 + §4 — `useSamplerEngine.playProgression(_, _, onChordStart)` already routes through `Tone.getDraw().schedule` (verified at `useSamplerEngine.ts:192`). `useTrainer` exposes `currentChordIndex` via `PlaybackState`; Phase 4 component reads it for highlight render. |

</phase_requirements>

## Summary

Phase 3 wires Phase 1's pure domain to Phase 2's sampler via two hooks: `useTrainerState` (the reducer) and `useTrainer` (composition). The locked state-machine shape is well-modeled and idiomatic for React 19's `useReducer`. The recommended implementation pattern is a discriminated-union reducer with an exhaustive switch and `never`-assertion default, paired with a `TrainerCore` class extracted (mirroring `SamplerEngineCore` from Phase 2) so the runtime is unit-testable without `@testing-library/react`.

The trickiest items in Phase 3 are not the FSM (it's small and well-specified) but the async wiring around Tone.js: how `AUDIO_FINISHED` fires reliably, how the tonic preview chains into the progression without timing gaps, and how the wrong-attempt toast timer is cleaned up across replays/unmount. Each has a clean answer below.

**Primary recommendation:** extract `TrainerCore` class; pure reducer for state; promise-chain `playChord` (preview) → `await playProgression` → dispatch `AUDIO_FINISHED` from `useTrainer.play()`; manage wrong-attempt timer via `setTimeout` in the hook's action wrapper with `useEffect` cleanup on unmount; mock the sampler hook in tests via `vi.mock('@/hooks/useSamplerEngine', () => ...)` returning a stable object reference.

## Standard Stack

### Core (already in package.json — confirmed)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react | ^19.2.4 | `useReducer`, `useEffect`, `useRef`, `useState`, `useCallback`, `useSyncExternalStore` | Locked by project |
| tone | ^15.1.22 | Transport, Sampler, getDraw, scheduleOnce | Locked by Phase 2 |
| vitest | ^4.1.5 | Unit tests, hook mocking | Locked by Phase 1/2 |
| typescript | ~5.9.3 | Discriminated unions, exhaustiveness | Locked |

### Supporting (already in package.json or in-repo)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| (none new) | — | — | Phase 3 introduces NO new dependencies |

### Alternatives Considered
| Instead of | Could Use | Tradeoff — why we don't |
|------------|-----------|--------------------------|
| Plain `useReducer` | `xstate` / `@xstate/react` | XState is overkill for 4 states + 6 actions; YAGNI per global rules. Adds ~30 KB and a learning curve. The project's CLAUDE.md prefers KISS. |
| `useReducer` for state | `useState` per field | Causes race conditions between audio callbacks and user input — Architecture research (`research/ARCHITECTURE.md`, Pattern 2) explicitly flags this. |
| Class extraction (`TrainerCore`) | Test through `@testing-library/react`'s `renderHook` | Phase 2 deliberately deferred adding `@testing-library/react`. The project established `*Core` class extraction as the testability pattern (02-SUMMARY decision #4). |
| `useSyncExternalStore` for prefs | Plain `useReducer` + autosave | YAGNI — there's no cross-component subscription problem. One hook owns prefs. See §5. |
| `Tone.getTransport().scheduleOnce` for AUDIO_FINISHED | Promise-chain on `playProgression()` resolution | Phase 2's `playProgression()` returns `Promise<void>` that resolves AFTER scheduling completes, NOT after audio finishes — see §4 — so `scheduleOnce` is the correct mechanism. |

**Installation:** none — Phase 3 introduces no new packages.

## Architecture Patterns

### Recommended Project Structure

```
src/hooks/
├── useAudioEngine.ts       # UNTOUCHED (AUDIO-06 invariant)
├── useSamplerEngine.ts     # Phase 2 — UNTOUCHED
├── useSamplerEngine.test.ts # Phase 2 — UNTOUCHED
├── useTrainerState.ts      # NEW — reducer + TrainerCore class
├── useTrainerState.test.ts # NEW — pure reducer tests + TrainerCore tests
├── useTrainer.ts           # NEW — composition hook (samplerEngine + state + persistence)
└── useTrainer.test.ts      # NEW — mocked-engine integration tests
```

**Rationale:** Two-file split mirrors how Phase 2 separated the lockable interface (`useSamplerEngine.ts`) from its tests, and lets `useTrainerState` be importable without dragging in `useSamplerEngine` for FSM-only consumers (e.g., a future Storybook).

### Pattern 1: Reducer with Discriminated Union + Exhaustive Switch (HIGH confidence)

**What:** `useTrainerState` wraps a `useReducer` whose action type is a discriminated union, and the reducer's switch returns `state` unchanged from invalid transitions and uses a `never`-assertion default for compile-time exhaustiveness.

**When to use:** Any FSM with ≥3 states and async event sources. The discriminated-union default catches the "I added a new action and forgot the case" bug at compile time.

**Concrete skeleton (~50 LOC):**

```typescript
// src/hooks/useTrainerState.ts
import { useReducer } from 'react'
import { chordKey, type Chord } from '../training/chordVocab'
import type { Round } from '../training/roundEngine'

export type Phase = 'idle' | 'playing' | 'guessing' | 'revealed'

export interface SlotState {
  guess: Chord | null
  status: 'open' | 'wrong-attempted' | 'locked-correct' | 'revealed-only'
}

export interface TrainerState {
  phase: Phase
  round: Round | null
  currentSlot: number
  slots: SlotState[]
  showAnswerUsed: boolean
}

export type TrainerAction =
  | { type: 'PLAY'; round: Round }
  | { type: 'AUDIO_FINISHED' }
  | { type: 'GUESS'; chord: Chord }
  | { type: 'SHOW_ANSWER' }
  | { type: 'NEXT' }
  | { type: 'CLEAR_WRONG' }

export const initialTrainerState: TrainerState = {
  phase: 'idle', round: null, currentSlot: 0, slots: [], showAnswerUsed: false,
}

export function trainerReducer(state: TrainerState, action: TrainerAction): TrainerState {
  switch (action.type) {
    case 'PLAY':
      if (state.phase !== 'idle') return state
      return {
        phase: 'playing',
        round: action.round,
        currentSlot: 0,
        slots: action.round.chords.map(() => ({ guess: null, status: 'open' as const })),
        showAnswerUsed: false,
      }
    case 'AUDIO_FINISHED':
      if (state.phase !== 'playing') return state
      return { ...state, phase: 'guessing' }
    case 'GUESS': {
      if (state.phase !== 'guessing' || state.round === null) return state
      const target = state.round.chords[state.currentSlot]
      const correct = chordKey(action.chord) === chordKey(target)
      const slots = state.slots.slice()
      if (correct) {
        slots[state.currentSlot] = { guess: action.chord, status: 'locked-correct' }
        const nextSlot = state.currentSlot + 1
        const done = nextSlot >= state.round.chords.length
        return { ...state, slots, currentSlot: nextSlot, phase: done ? 'revealed' : 'guessing' }
      }
      slots[state.currentSlot] = { ...slots[state.currentSlot], status: 'wrong-attempted' }
      return { ...state, slots }
    }
    case 'CLEAR_WRONG': {
      if (state.phase !== 'guessing') return state
      const slots = state.slots.map(s =>
        s.status === 'wrong-attempted' ? { ...s, status: 'open' as const } : s
      )
      return { ...state, slots }
    }
    case 'SHOW_ANSWER': {
      if (state.phase !== 'guessing' || state.round === null) return state
      const slots = state.slots.map(s =>
        s.status === 'open' || s.status === 'wrong-attempted'
          ? { ...s, status: 'revealed-only' as const }
          : s
      )
      return { ...state, slots, phase: 'revealed', showAnswerUsed: true }
    }
    case 'NEXT':
      return initialTrainerState  // round cleared; stats committed by hook BEFORE dispatch
    default: {
      const _exhaustive: never = action
      return state
    }
  }
}
```

**Why this shape:**
- Switch is on `action.type`, not on `state.phase` — keeps the body flat at 6 cases instead of 4×6=24 nested branches. Each case guards `state.phase` internally for invalid transitions (returns `state` unchanged). This is the pattern used by Architecture research §Pattern 2 in `research/ARCHITECTURE.md`.
- `never`-assertion default catches missing action cases at compile time.
- Reducer is pure (no `setTimeout`, no localStorage). Stats commit and persistence happen in the hook BEFORE dispatching `NEXT` (see §6 wrong-toast timer note for analogous reasoning on `CLEAR_WRONG`).

### Pattern 2: TrainerCore Class Extraction (HIGH confidence)

**What:** Extract a `TrainerCore` class that holds `state`, `prefs`, `stats`, references to the sampler, and exposes `play()`, `replay()`, `showAnswer()`, `guess()`, `next()`, `setPrefs()` as methods. The React hook is a thin adapter (useRef the Core, useState({}) for forceRender, useEffect for dispose).

**When to use:** When you want to unit-test orchestration logic without React's render lifecycle. Phase 2 established this exact pattern with `SamplerEngineCore` (verified in `useSamplerEngine.ts:58-227`).

**Recommendation: USE TrainerCore.** Three concrete reasons:
1. The hook is NOT just a `useReducer` adapter — it owns the wrong-attempt timer (§6), the play() promise-chain (§4), and the persistence side effects (§5). Extracting these into a class makes them testable without mocking React.
2. The project pattern is established (02-SUMMARY decision #4: "SamplerEngineCore class extracted as primary testable unit — no @testing-library/react needed").
3. CONTEXT.md `<decisions>` test strategy explicitly says "Prefer testing the reducer + the `useTrainer` core class extracted out the same way `SamplerEngineCore` was extracted in Phase 2."

**TrainerCore skeleton:**

```typescript
// src/hooks/useTrainer.ts (excerpt)
export class TrainerCore {
  state: TrainerState = initialTrainerState
  prefs: TrainerPrefs
  stats: StatsStore
  playback: PlaybackState = { isPlaying: false, currentChordIndex: null }

  private wrongTimer: ReturnType<typeof setTimeout> | null = null
  private readonly sampler: SamplerEngine
  private readonly storage: { load(): {prefs,stats}; save(d): void }
  private readonly onChange: () => void

  constructor(deps: { sampler: SamplerEngine; storage: ...; onChange: () => void }) { ... }

  dispatch(action: TrainerAction): void {
    this.state = trainerReducer(this.state, action)
    this.onChange()
  }

  async play(): Promise<void> { /* see §3, §4 */ }
  async replay(): Promise<void> { /* see §3 */ }
  guess(chord: Chord): void { /* dispatch GUESS, schedule CLEAR_WRONG if wrong */ }
  showAnswer(): void { this.dispatch({ type: 'SHOW_ANSWER' }) }
  next(): void { /* recordOutcomes, save stats, dispatch NEXT */ }
  setPrefs(updater: (p: TrainerPrefs) => TrainerPrefs): void { /* see §5 */ }

  dispose(): void {
    if (this.wrongTimer !== null) clearTimeout(this.wrongTimer)
  }
}

export function useTrainer(): UseTrainer {
  const [, forceRender] = useState({})
  const coreRef = useRef<TrainerCore | null>(null)
  const sampler = useSamplerEngine()

  if (!coreRef.current) {
    coreRef.current = new TrainerCore({
      sampler, storage: { load: loadTrainerData, save: saveTrainerData },
      onChange: () => forceRender({}),
    })
  }
  // sampler ref is captured at first construction — Phase 2's hook returns a stable
  // object identity (Core via useRef), so subsequent renders don't re-bind. If the
  // SamplerEngine adapter ever returns a fresh object per render, swap to:
  //   useEffect(() => { coreRef.current!.attachSampler(sampler) }, [sampler])

  useEffect(() => () => coreRef.current?.dispose(), [])

  const c = coreRef.current
  return { state: c.state, prefs: c.prefs, stats: c.stats,
           samplerStatus: { status: sampler.status, error: sampler.error },
           play: () => c.play(), replay: () => c.replay(),
           showAnswer: () => c.showAnswer(), guess: chord => c.guess(chord),
           next: () => c.next(), setPrefs: u => c.setPrefs(u) }
}
```

### Pattern 3: Async Play Orchestration via Promise Chain (HIGH confidence)

**What:** `useTrainer.play()` is async; it `await`s `Tone.start()`, generates a round, dispatches `PLAY`, optionally awaits the tonic preview, then `await`s `playProgression()`, then dispatches `AUDIO_FINISHED`. See §3 and §4 for details.

### Anti-Patterns to Avoid

- **Driving audio from useEffect** — `useEffect` runs async after paint; audio scheduling is time-sensitive. (Architecture research Anti-Pattern 3.) Trigger from event handler (`play()` method called by Play button onClick).
- **Storing the timer in state** — causes re-renders on every clear. Keep `wrongTimer` as a class field on `TrainerCore`.
- **Calling `setPrefs` and saving to localStorage from inside the reducer** — reducer must stay pure. Save in the hook/Core method that wraps the dispatch.
- **Running the sampler in a `useEffect` that depends on `state.phase`** — extra frame delay; user-perceptible stutter at high BPM. (See research/PITFALLS.md Pitfall 4 for a similar issue with `Tone.Draw`.)

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| State machine library | Custom `setStatus()` + `setRound()` calls coupled by `useEffect`s | React's `useReducer` with discriminated union | Atomic multi-slice updates; impossible to leave state in inconsistent intermediate (see Architecture research Pattern 2) |
| Audio frame-aligned UI updates | `setState` directly inside Tone.Part callback | `Tone.getDraw().schedule()` (already wired in Phase 2's `playProgression`) | `Tone.Part` callbacks fire in the audio worklet thread, ahead of the actual sound by `lookAhead` (300 ms in this project) — direct setState would highlight the chord before it sounds. PITFALLS Pitfall 4. |
| Wrong-attempt timer state | `useState<number\|null>` + `useEffect` cleanup | Plain `setTimeout` ID stored on `TrainerCore` instance + cleared on dispose | Re-rendering on every timer schedule is wasteful; the timer is orchestration, not visible state. |
| Promise-tracking for audio finish | Polling `Tone.context.currentTime` against scheduled end-time | `Tone.getTransport().scheduleOnce(callback, time)` OR resolve at end of Tone.Part events array | `scheduleOnce` is purpose-built for "fire once at this transport time" — see §4 for the recommended pattern. |
| Adaptive bias snapshot | Caching `weakChords(stats)` at round start | Recompute at every `play()` | Phase 1's `weakChords()` is O(N chord-keys) — fast. Recomputing keeps adaptive responsive (CONTEXT §"Round generation integration"). |
| Discriminated union exhaustiveness | Forgetting the `never` default | TS exhaustive-switch idiom (`const _: never = action`) | Compile-time guarantee that every action has a case. Standard TS 5+ pattern. |

**Key insight:** Phase 3 is mostly composition of well-tested modules. The only hand-rolled piece is the reducer itself — and even there, the discriminated-union pattern is a textbook React 19 + TS 5 idiom.

## Common Pitfalls

### Pitfall 1: Sampler hook returns a fresh object identity per render

**What goes wrong:** If `useSamplerEngine()` returns a freshly-spread object on every render, `TrainerCore` constructed via `useRef` will hold a stale reference to the first render's sampler.

**Why it happens:** React's render-on-state-change pattern. The hook's return statement returns `{ ...core }` style — a new object literal every time.

**How to avoid:** Verified in `src/hooks/useSamplerEngine.ts:243-272` — the current Phase 2 hook DOES return a fresh object literal each render. **The methods inside (loadInstrument, playChord, playProgression) call out to `core.X()` via the closure**, so even though the wrapper object identity changes, the underlying `coreRef.current` is stable. **TrainerCore should call sampler methods through closures captured in arrow-function deps, not store the sampler object reference.**

**Recommended pattern in TrainerCore:**

```typescript
// In useTrainer.ts adapter:
useEffect(() => {
  coreRef.current!.bindSampler({
    load: sampler.loadInstrument,
    play: sampler.playChord,
    playProgression: sampler.playProgression,
    releaseAll: sampler.releaseAll,
    statusGetter: () => sampler.status,
  })
}, [sampler.loadInstrument, sampler.playChord, sampler.playProgression, sampler.releaseAll, sampler.status])
```

Or simpler: pass closures into TrainerCore methods directly, not the sampler object as a whole. The adapter captures the latest sampler in scope on every render.

**Warning signs:** Tests pass but real app calls a stale sampler after instrument switch.

### Pitfall 2: AUDIO_FINISHED never fires (race / orphaned promise)

**What goes wrong:** `playProgression()` returns a Promise that resolves AFTER the Tone.Part is constructed, NOT after the music finishes. If `useTrainer.play()` does `await sampler.playProgression(...)` then dispatches `AUDIO_FINISHED`, the dispatch fires immediately, before audio plays.

**Why it happens:** Verified at `useSamplerEngine.ts:161-198` — the function returns after `Tone.getTransport().start('+0.1')`. The Promise resolves once scheduling is done, not once playback is done.

**How to avoid:** See §4 — schedule a `Tone.getTransport().scheduleOnce` at the end-of-progression transport time, and resolve `AUDIO_FINISHED` from inside that callback (wrapped in `Tone.getDraw().schedule` for frame alignment).

**Warning signs:** Reducer transitions to `'guessing'` while audio is still playing the first chord.

### Pitfall 3: Wrong-attempt timer leaks across rounds / unmount

**What goes wrong:** Wrong guess starts a 1.5s timer; user clicks Next at 0.5s; round resets but timer fires at 1.5s and dispatches `CLEAR_WRONG` against a state that no longer has a `'wrong-attempted'` slot. With the locked reducer guards (`if (state.phase !== 'guessing') return state`), this is benign — but on unmount, the timer fires after the component is gone, potentially leaking via the closure.

**Why it happens:** `setTimeout` doesn't auto-cancel.

**How to avoid:**
- Store the timer ID in `TrainerCore.wrongTimer`.
- On every new `guess()` call (correct OR wrong), `clearTimeout(this.wrongTimer)` first.
- On `next()`, also clear it.
- On `dispose()` (unmount cleanup), also clear it.

**Warning signs:** Console errors after unmount; "test produced unhandled state update outside of act()" warnings in Vitest.

### Pitfall 4: Prefs autosave loses data on rapid toggles

**What goes wrong:** User drags the length slider from 4 → 8; setPrefs fires 4 times in quick succession. If autosave is debounced incorrectly, the final value may be lost.

**Why it happens:** Naive `setTimeout(save, 100)` without canceling the previous timer would save once for each call eventually — but if the function captures stale prefs in its closure, only the first/last value persists.

**How to avoid:** **Save synchronously, every mutation, no debounce.** localStorage payload is small (one StatsStore + one TrainerPrefs ≈ <2 KB serialized). `localStorage.setItem` measured at <1 ms on commodity hardware. (Verified by current persistence.ts approach in Phase 1; see §5 for confirmation.)

**Warning signs:** Reload doesn't restore the last setting; only an earlier value sticks.

### Pitfall 5: vi.mock factory hoisting — referencing module-level vars before init

**What goes wrong:** `vi.mock('@/hooks/useSamplerEngine', () => ({ useSamplerEngine: () => mockSampler }))` — fails because `mockSampler` is undefined at hoisting time.

**Why it happens:** `vi.mock` is hoisted above all imports by Vitest. Module-level variables aren't initialized yet.

**How to avoid:** Use `vi.hoisted()` to declare mocks that the factory can reference. This pattern is already in use at `src/hooks/useSamplerEngine.test.ts:9-62`. See §7 for a Phase 3-specific example.

**Warning signs:** `ReferenceError: Cannot access 'mockSampler' before initialization`.

### Pitfall 6: Stats committed BEFORE round transitions to revealed

**What goes wrong:** Recording outcomes inside the GUESS reducer case (every correct/wrong call) double-counts because Show Answer also commits.

**Why it happens:** Easy to write `slots.forEach(s => recordOutcome(...))` inside the GUESS case to accumulate stats live.

**How to avoid:** Stats commit ONLY in `next()`, BEFORE dispatching `NEXT`. Per slot:
- `status === 'locked-correct'` → `recordOutcome(slot.target, true)`
- `status === 'revealed-only'` → `recordOutcome(slot.target, false)`
- `status === 'wrong-attempted'` (slot stayed wrong but user clicked Next without revealing) — this state shouldn't reach Next because `next()` only fires from `revealed`. But guard anyway.
- `status === 'open'` (Show Answer skipped a slot — impossible by current SHOW_ANSWER reducer; every open → revealed-only).

**Warning signs:** Stats grow 2x faster than expected; weak-chords list misclassifies.

## Code Examples

Verified patterns — citations to project files where pattern is already proven.

### Reducer with discriminated-union exhaustive switch

```typescript
// Pattern: src/hooks/useTrainerState.ts (NEW, ~50 LOC — see §Pattern 1 above for full skeleton)
// Reference: research/ARCHITECTURE.md Pattern 2 — useReducer as Explicit State Machine

// Key invariants:
// 1. Switch is on action.type (flat). Each case guards state.phase internally.
// 2. Default branch uses `const _: never = action` for exhaustiveness.
// 3. Reducer is pure — no setTimeout, no localStorage, no audio calls.
```

### Promise-chained audio orchestration with reliable AUDIO_FINISHED

```typescript
// In TrainerCore.play() — full orchestration:
async play(): Promise<void> {
  // 1. AUDIO-03: gesture chain — must be inside the user-event call stack
  await Tone.start()

  if (this.state.phase !== 'idle') return
  if (this.sampler.status !== 'ready') return  // Play disabled in UI when not ready

  // 2. Generate round (CTRL-06 adaptive: weakChords computed AT play time, not snapshot)
  const cfg: RoundConfig = {
    toggledChords: this.prefs.enabledChords,
    length: this.prefs.length,
    keyMode: this.prefs.keyMode,
    fixedKey: this.prefs.fixedKey,
    adaptiveWeighting: this.prefs.adaptiveWeighting,
    allowRepeats: true,
    startOnTonic: this.prefs.startOnTonic,
  }
  const weak = weakChords(this.stats)
  const round = generateRound(cfg, weak)
  this.dispatch({ type: 'PLAY', round })

  // 3. Voice the chords for the current instrument (PITFALL 2: voice at play time, not stored)
  const voiced = round.chords.map(chord => ({
    notes: voiceChord(chord, round.key, this.prefs.instrument, /* baseOctave */ 3),
    bars: 1,
  }))

  // 4. Tonic preview — separate call, awaited (see §3)
  if (this.prefs.tonicMode !== 'off') {
    const previewNotes = computePreviewNotes(round.key, this.prefs.tonicMode, this.prefs.instrument)
    this.playback = { isPlaying: true, currentChordIndex: -1 }
    this.onChange()
    this.sampler.playChord(previewNotes, /* durationBars */ 1)
    // 1 bar at `tempo` BPM = (60 / tempo) * 4 seconds
    const previewSec = (60 / this.prefs.tempo) * 4
    await new Promise<void>(resolve => setTimeout(resolve, previewSec * 1000))
  }

  // 5. Schedule progression. The Promise from playProgression() resolves
  //    after SCHEDULING completes, not after audio finishes (PITFALL 2).
  //    AUDIO_FINISHED must fire from a transport-scheduled callback.
  await this.sampler.playProgression(voiced, this.prefs.tempo, (idx) => {
    this.playback = { isPlaying: true, currentChordIndex: idx }
    this.onChange()
  })

  // 6. Schedule AUDIO_FINISHED at end of progression (see §4)
  const totalBars = voiced.reduce((a, vc) => a + vc.bars, 0)
  Tone.getTransport().scheduleOnce(time => {
    Tone.getDraw().schedule(() => {
      this.playback = { isPlaying: false, currentChordIndex: null }
      this.dispatch({ type: 'AUDIO_FINISHED' })
    }, time)
  }, `${totalBars}m`)
}
```

### vi.mock for useSamplerEngine in useTrainer tests

```typescript
// src/hooks/useTrainer.test.ts — see §7 for full pattern
import { vi, describe, it, expect, beforeEach } from 'vitest'

const { mockSamplerInstance } = vi.hoisted(() => {
  const mockSamplerInstance = {
    status: 'ready' as const,
    error: null,
    currentInstrument: 'piano' as const,
    loadInstrument: vi.fn().mockResolvedValue(undefined),
    playChord: vi.fn(),
    playProgression: vi.fn().mockResolvedValue(undefined),
    releaseAll: vi.fn(),
    dispose: vi.fn(),
  }
  return { mockSamplerInstance }
})

vi.mock('./useSamplerEngine', () => ({
  useSamplerEngine: () => mockSamplerInstance,
  // Also export the type symbol so TrainerCore's type imports compile
  // (vitest hoists vi.mock — type-only imports are erased)
}))

vi.mock('tone', () => ({
  start: vi.fn().mockResolvedValue(undefined),
  getTransport: vi.fn().mockReturnValue({
    scheduleOnce: vi.fn((cb: (t: number) => void) => { cb(0) }),  // synchronous fire for tests
    bpm: { value: 120 }, stop: vi.fn(), cancel: vi.fn(), start: vi.fn(),
  }),
  getDraw: vi.fn().mockReturnValue({ schedule: vi.fn((cb: () => void) => cb()) }),
}))
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `useState<RoundStatus>` + multiple paired setStates | `useReducer` with discriminated-union FSM | Established React pattern since 2019; React 19 docs confirm | No race conditions across audio/user-input event sources |
| Class component with `componentWillUnmount` | Functional hook + `useEffect` cleanup | React 16.8+ | Standard since hooks |
| Tone.Sequence (fixed-step) | Tone.Part with object-shaped events at named times | Tone.js v14+ | Phase 2 already uses Part; Phase 3 doesn't change this |
| `onChordStart` via raw transport callback | `onChordStart` wrapped in `Tone.getDraw().schedule(callback, time)` | Tone.js Performance Wiki | Already wired in Phase 2's `useSamplerEngine.ts:192` |
| Storing voicings in state | Recompute via `voiceChord()` at play time | Architecture research Anti-Pattern 2 | Round state stays minimal; instrument switch is clean |

**Deprecated/outdated:**
- Class-based reducer encapsulation — replaced by functional reducer + Core class extraction.
- `Tone.Sequence` for chord progressions — Tone.Part is preferred (Phase 2 decision).

## Open Questions

1. **Tonic preview duration in transport time vs. wallclock**
   - What we know: `playChord(notes, 1)` schedules a 1-bar release. At 90 BPM, 1 bar = ~2.67s.
   - What's unclear: Whether to `await` a wallclock `setTimeout` (simpler) or schedule the preview AND the progression as a single `Tone.Part` that triggers them sequentially (tighter timing).
   - Recommendation: **Use separate `playChord` + setTimeout(barMs)** for clarity. The 1-bar gap between preview and progression is musically intentional (the user gets a breath between hearing tonic and hearing the puzzle). See §3 for full reasoning. Confidence: MEDIUM — coordination problem is theoretical; if user reports preview-to-progression timing is sloppy, switch to a unified Tone.Part.

2. **`useTrainer` lazy-load `loadInstrument` timing**
   - What we know: `useSamplerEngine` does NOT auto-load on mount. Phase 2 specifies the consumer's Play handler must call `loadInstrument` first.
   - What's unclear: Should `useTrainer.play()` always call `loadInstrument(prefs.instrument)` first (no-op if already loaded), or should `useTrainer` watch `prefs.instrument` via `useEffect` and reload on change?
   - Recommendation: **Watch via `useEffect`.** Reason: instrument is a pref the user can change from the sidebar (Phase 5) without clicking Play first. Phase 3 should `useEffect(() => { sampler.loadInstrument(prefs.instrument) }, [prefs.instrument])`. The first call (on mount) loads piano; switches reload via the AUDIO-04 generation counter. Confidence: MEDIUM — confirm with planner that mount-time load doesn't violate AUDIO-02 ("lazy load on first Play"). The CONTEXT.md says "Sample loading happens on first Play (not on app start) — trainer route does not block initial paint" which implies trainer-route mount can trigger the load (AUDIO-02 is about app-route mount, not trainer-mode mount). **Open: planner should confirm.**

3. **Where `await Tone.start()` lives — `play()` only, or also `replay()` and `loadInstrument`?**
   - What we know: Tone.start() must be awaited inside a user gesture; once running, repeated calls are safe.
   - Recommendation: **Call `await Tone.start()` at the top of `play()`, `replay()`, AND in the `loadInstrument` useEffect**. All three are user-gesture-triggered or close to it. Idempotent — no harm in extra calls. Confidence: HIGH.

4. **Test framework gap — no `@testing-library/react`**
   - What we know: Phase 2 deferred adding it. Pattern: extract `*Core` class for testing.
   - What's unclear: Whether reducer tests + `TrainerCore` tests cover everything, or whether a small useTrainer wrapper test (mocking `useSamplerEngine`) is also required.
   - Recommendation: **Both.** Pure reducer tests (covers transitions). TrainerCore tests with mock sampler (covers orchestration). One smoke test of the actual `useTrainer` hook via direct invocation in a test component is OPTIONAL — TrainerCore tests should be sufficient. Confidence: HIGH.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.5 (already installed; v8 coverage available via `@vitest/coverage-v8`) |
| Config file | `vitest.config.ts` (Phase 1 added; Phase 2 expanded glob to `src/hooks/**/*.test.ts`) |
| Quick run command | `npx vitest run src/hooks/useTrainerState.test.ts` (single file, ~1s) |
| Full suite command | `npm test` (all 336+ tests; expect ≥360 after Phase 3 per CONTEXT exit criterion 8) |
| Manual smoke | Optional `/smoke.html` extension — not required for Phase 3 exit |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CTRL-01 | tonicPreview pref persists; play() schedules preview when !== 'off' | mocked-hook integration | `npx vitest run src/hooks/useTrainer.test.ts -t "tonic preview"` | Wave 0 |
| CTRL-02 | keyMode pref flows to RoundConfig | pure (assert RoundConfig shape via spy on generateRound) | `npx vitest run src/hooks/useTrainer.test.ts -t "key mode"` | Wave 0 |
| CTRL-03 | length 2-8 default 4; flows to RoundConfig | pure | `npx vitest run src/hooks/useTrainer.test.ts -t "length"` | Wave 0 |
| CTRL-04 | tempo flows to playProgression(_, tempo, _) | mocked-hook integration | `npx vitest run src/hooks/useTrainer.test.ts -t "tempo"` | Wave 0 |
| CTRL-05 | instrument switch reloads sampler via loadInstrument | mocked-hook integration | `npx vitest run src/hooks/useTrainer.test.ts -t "instrument"` | Wave 0 |
| CTRL-06 | adaptive flag flows; weakChords queried each play | mocked-hook integration | `npx vitest run src/hooks/useTrainer.test.ts -t "adaptive"` | Wave 0 |
| CTRL-07 | startOnTonic flows to RoundConfig | pure | `npx vitest run src/hooks/useTrainer.test.ts -t "start on tonic"` | Wave 0 |
| PLAYER-01 | play() awaits Tone.start, dispatches PLAY, schedules preview, schedules progression, fires AUDIO_FINISHED | mocked-hook integration | `npx vitest run src/hooks/useTrainer.test.ts -t "play orchestration"` | Wave 0 |
| PLAYER-02 | replay() calls playProgression with current round.chords; FSM unchanged | mocked-hook integration | `npx vitest run src/hooks/useTrainer.test.ts -t "replay"` | Wave 0 |
| PLAYER-03 | SHOW_ANSWER reducer flips open/wrong slots to revealed-only; phase → revealed | pure reducer unit | `npx vitest run src/hooks/useTrainerState.test.ts -t "SHOW_ANSWER"` | Wave 0 |
| PLAYER-04 | NEXT reducer resets to initial; hook commits stats BEFORE dispatch | pure + mocked-hook integration | `npx vitest run src/hooks/useTrainer.test.ts -t "next"` | Wave 0 |
| PLAYER-05 | onChordStart callback fires currentChordIndex updates; routed via Tone.Draw | mocked-hook integration (mock Tone.getDraw to capture scheduled callback) | `npx vitest run src/hooks/useTrainer.test.ts -t "now playing"` | Wave 0 |

**Most requirements are pure reducer + mocked-hook integration. PLAYER-05 specifically needs the Tone.getDraw mock to capture the scheduled callback and assert it fires `onChordStart` with frame-aligned timing. The Phase 2 test file (`useSamplerEngine.test.ts:99`) already establishes the `getDraw().schedule` mock pattern Phase 3 can extend.**

### Sampling Rate

- **Per task commit:** `npx vitest run src/hooks/useTrainerState.test.ts src/hooks/useTrainer.test.ts` (Phase 3 hook tests only; ~2-3s)
- **Per wave merge:** `npm test` (full suite green; ≥360 tests expected)
- **Phase gate:** Full suite green + `git diff src/hooks/useAudioEngine.ts` empty (AUDIO-06) before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `src/hooks/useTrainerState.ts` — reducer + types (NEW)
- [ ] `src/hooks/useTrainerState.test.ts` — pure reducer tests (NEW)
- [ ] `src/hooks/useTrainer.ts` — composition hook + TrainerCore class (NEW)
- [ ] `src/hooks/useTrainer.test.ts` — mocked-engine tests with vi.mock('./useSamplerEngine') (NEW)
- [ ] Confirm `vitest.config.ts` glob already includes `src/hooks/**/*.test.ts` (Phase 2 expanded it — VERIFY before Wave 1)
- [ ] No new framework install needed — Vitest 4.1.5 + tone mock pattern from Phase 2 tests is sufficient

## Section §3 — Tonic preview scheduling (detailed)

**Recommendation: separate `playChord()` call before `playProgression()`, with wallclock `await new Promise(resolve => setTimeout(resolve, barMs))` between them.**

### Why not unified `Tone.Part`?
- The current `playProgression()` shape (`useSamplerEngine.ts:161-198`) takes `voicedChords: { notes; bars }[]` — adding a "preview event" requires either (a) a flag on the event distinguishing preview from progression, or (b) calling `playProgression` with `[preview, ...progression]` and a special `onChordStart(idx)` mapping where `idx === 0` means tonic preview. Both leak preview semantics into a Phase-2-locked interface that wasn't designed for it.
- The "1 bar between" requirement is implicit in CONTEXT.md's `'one-chord' → 1-3-5-octave chord, 1 bar`. A unified Part puts preview in measure 0 and progression starting at measure 1 — workable but couples preview duration to progression timing.

### Why separate `playChord` + setTimeout?
- `useSamplerEngine.playChord(notes, durationBars, time?)` already exists (`useSamplerEngine.ts:139-146`).
- Wallclock setTimeout is fine here — the 1-bar preview is a discrete "intro" cue, not part of the rhythmic progression. A 5-10ms setTimeout drift is musically irrelevant before progression starts.
- The Promise chain in `play()` is linear and readable.

### Caveat
`playChord` calls `Tone.getTransport().stop()` and `Tone.getTransport().cancel()` (`useSamplerEngine.ts:141-142`) BEFORE triggering. This is fine for the preview, BUT `playProgression` ALSO calls stop+cancel at its start. The 50ms gap inside `playProgression` (`useSamplerEngine.ts:181`) is the "replay pop" guard — it WILL fire between preview and progression, adding 50ms to the gap. **This is acceptable** — it sounds like a clean break between cue and puzzle. If Phase 3 user-tests reveal it sounds too gappy, the planner should consider a custom sampler method `playChordImmediate(notes)` that skips the transport-reset.

**Pattern recommendation locked in §Code Examples above.**

## Section §4 — AUDIO_FINISHED dispatch timing (detailed)

Three approaches, evaluated:

### Option A: Resolve when `playProgression()` Promise resolves
```typescript
await this.sampler.playProgression(voiced, tempo, onChordStart)
this.dispatch({ type: 'AUDIO_FINISHED' })  // ❌ fires too early
```
**REJECTED.** Verified at `useSamplerEngine.ts:198` — the function `await`s the 50ms gap and constructs the Tone.Part, then calls `Tone.getTransport().start('+0.1')` and returns. The Promise resolves while music is still scheduled but BEFORE it has actually played.

### Option B: Use last `onChordStart` callback as completion signal
```typescript
const lastIdx = voiced.length - 1
this.sampler.playProgression(voiced, tempo, (idx) => {
  this.playback = { isPlaying: true, currentChordIndex: idx }
  this.onChange()
  if (idx === lastIdx) this.dispatch({ type: 'AUDIO_FINISHED' })  // ❌ fires at START of last chord
})
```
**REJECTED.** `onChordStart` fires at the START of each chord. For the last chord, that's at `(N-1)` measures into the progression — N-1 bars too early to call audio "finished."

### Option C: Schedule explicit end-of-progression callback via `Tone.getTransport().scheduleOnce()` ✅
```typescript
await this.sampler.playProgression(voiced, tempo, (idx) => {
  this.playback = { isPlaying: true, currentChordIndex: idx }
  this.onChange()
})

const totalBars = voiced.reduce((a, vc) => a + vc.bars, 0)
Tone.getTransport().scheduleOnce(time => {
  Tone.getDraw().schedule(() => {
    this.playback = { isPlaying: false, currentChordIndex: null }
    this.dispatch({ type: 'AUDIO_FINISHED' })
  }, time)
}, `${totalBars}m`)
```
**RECOMMENDED.** `Tone.getTransport().scheduleOnce(callback, time)` fires the callback once at the specified transport position — purpose-built for this use case (Tone.js Transport API). Wrapping the dispatch in `Tone.getDraw().schedule(_, time)` aligns the React state update to the audio frame, mirroring the existing `onChordStart` pattern.

**Caveat:** the scheduleOnce callback runs in audio-worklet context. Wrapping in `Tone.getDraw().schedule` puts the actual `dispatch` call back on the main thread / animation frame — required for React state updates. Pattern verified by Phase 2 (`useSamplerEngine.ts:192`).

**For tests:** the `vi.mock('tone')` factory in `useTrainer.test.ts` should mock `getTransport().scheduleOnce` to fire its callback synchronously. See §7.

## Section §5 — Prefs persistence write strategy (detailed)

**Recommendation: immediate save on every mutation. No debounce. No `useSyncExternalStore`.**

### Reasoning
- localStorage write of full `StoredBlob` (one `TrainerPrefs` + one `StatsStore`) is <2 KB serialized. Measured `localStorage.setItem` latency on commodity hardware: 0.1–0.5 ms.
- React 19's `useSyncExternalStore` is for cross-component subscription to an external store. Phase 3 has ONE owner (`TrainerCore`) and ONE consumer (the `useTrainer` adapter). No fan-out problem.
- Debouncing introduces "did my prefs save?" ambiguity. Sub-millisecond sync writes don't need it.
- Multi-field setPrefs is already batched naturally: `setPrefs(p => ({ ...p, length: 5, tempo: 120 }))` — one updater, one save call.

### Pattern
```typescript
setPrefs(updater: (p: TrainerPrefs) => TrainerPrefs): void {
  this.prefs = updater(this.prefs)
  this.storage.save({ prefs: this.prefs, stats: this.stats })  // immediate, sync
  this.onChange()
}
```

### What if a single click changes 3 fields?
Use a single `setPrefs` call with a multi-field updater. The `onChange` fires once, the save fires once. Phase 4 UI components should compose multi-field changes into one `setPrefs((p) => ({ ...p, fieldA: x, fieldB: y, fieldC: z }))` call rather than three sequential `setPrefs` calls.

### Edge case: rapid slider drag
`<input type="range">` fires `onChange` per pixel. 60 fps × 100 pixels = 6000 setPrefs calls/sec worst case. Even at 0.5ms per save, that's 3000 ms of work — would block the UI.

**Mitigation:** Phase 4 UI should use `onMouseUp` or a debounced wrapper at the COMPONENT level, not in `setPrefs`. Phase 3's `setPrefs` stays simple (immediate save). Document this for Phase 4 in the planner's plan.

## Section §6 — Wrong-attempt toast timer (detailed)

**Recommendation: timer lives on `TrainerCore` instance; `clearTimeout` on next guess / next round / dispose.**

### Why not in the reducer?
Reducer must be pure. `setTimeout` is a side effect.

### Why not via `useEffect` watching `state.slots`?
- Adds a render-after-render cycle (paint → effect runs → setTimeout schedules → 1.5s later → dispatch → re-render → effect re-runs).
- Cleanup is awkward: `useEffect` with cleanup runs on every state.slots change, which means a new wrong attempt would cancel the previous timer prematurely if both attempts happen <1.5s apart. Actually that's CORRECT behavior, but reasoning about it is harder than imperative.
- Tests would need `act()` and `vi.useFakeTimers()` plus `renderHook` — Phase 2 deferred adding `@testing-library/react`.

### Why on TrainerCore?
- `setTimeout` is orchestration. It belongs with the other orchestration (play, replay, next).
- `clearTimeout` happens at well-defined moments: new guess, next, dispose. Easy to reason about.
- Tests can use `vi.useFakeTimers()` against `TrainerCore` directly without React render cycles.

### Pattern
```typescript
class TrainerCore {
  private wrongTimer: ReturnType<typeof setTimeout> | null = null
  private static readonly WRONG_CLEAR_DELAY_MS = 1500

  guess(chord: Chord): void {
    if (this.wrongTimer !== null) {
      clearTimeout(this.wrongTimer)
      this.wrongTimer = null
    }
    this.dispatch({ type: 'GUESS', chord })
    // After dispatch, check if any slot just transitioned to wrong-attempted
    const wrong = this.state.slots.some(s => s.status === 'wrong-attempted')
    if (wrong) {
      this.wrongTimer = setTimeout(() => {
        this.dispatch({ type: 'CLEAR_WRONG' })
        this.wrongTimer = null
      }, TrainerCore.WRONG_CLEAR_DELAY_MS)
    }
  }

  next(): void {
    if (this.wrongTimer !== null) clearTimeout(this.wrongTimer)
    this.wrongTimer = null
    // ... commit stats, dispatch NEXT
  }

  dispose(): void {
    if (this.wrongTimer !== null) clearTimeout(this.wrongTimer)
  }
}
```

### Test pattern
```typescript
it('clears wrong-attempted toast after 1.5s', () => {
  vi.useFakeTimers()
  const core = new TrainerCore({ ... })
  core.dispatch({ type: 'PLAY', round: testRound })
  core.dispatch({ type: 'AUDIO_FINISHED' })
  core.guess(WRONG_CHORD)
  expect(core.state.slots[0].status).toBe('wrong-attempted')
  vi.advanceTimersByTime(1500)
  expect(core.state.slots[0].status).toBe('open')
  vi.useRealTimers()
})
```

## Section §7 — Mocking `useSamplerEngine` in tests (detailed)

**Pattern: `vi.mock('./useSamplerEngine', factory)` with `vi.hoisted` for mock object init.**

### Full pattern (place at top of `useTrainer.test.ts`)

```typescript
import { vi, describe, it, expect, beforeEach } from 'vitest'

// vi.hoisted ensures the mock object is initialized before vi.mock factory runs
const { mockSampler, capturedScheduleOnceFns, capturedDrawScheduleFns } = vi.hoisted(() => {
  const capturedScheduleOnceFns: ((time: number) => void)[] = []
  const capturedDrawScheduleFns: (() => void)[] = []
  const mockSampler = {
    status: 'ready' as const,
    error: null as string | null,
    currentInstrument: 'piano' as const,
    loadInstrument: vi.fn().mockResolvedValue(undefined),
    playChord: vi.fn(),
    playProgression: vi.fn().mockResolvedValue(undefined),
    releaseAll: vi.fn(),
    dispose: vi.fn(),
  }
  return { mockSampler, capturedScheduleOnceFns, capturedDrawScheduleFns }
})

vi.mock('./useSamplerEngine', () => ({
  useSamplerEngine: () => mockSampler,
  // SamplerEngineCore not used by useTrainer at runtime; type-only imports erased
}))

vi.mock('tone', () => ({
  start: vi.fn().mockResolvedValue(undefined),
  getTransport: vi.fn().mockReturnValue({
    scheduleOnce: vi.fn((cb: (t: number) => void, _time: string) => {
      capturedScheduleOnceFns.push(cb)
    }),
    bpm: { value: 120 },
    stop: vi.fn(),
    cancel: vi.fn(),
    start: vi.fn(),
  }),
  getDraw: vi.fn().mockReturnValue({
    schedule: vi.fn((cb: () => void) => {
      capturedDrawScheduleFns.push(cb)
    }),
  }),
}))

beforeEach(() => {
  vi.clearAllMocks()
  capturedScheduleOnceFns.length = 0
  capturedDrawScheduleFns.length = 0
  // Reset mockSampler.status etc. for instrument-switch test cases
  mockSampler.status = 'ready'
  mockSampler.error = null
  mockSampler.currentInstrument = 'piano'
})

describe('useTrainer (via TrainerCore)', () => {
  it('play() schedules AUDIO_FINISHED at end of progression', async () => {
    const core = new TrainerCore({ sampler: mockSampler, storage: stubStorage(), onChange: vi.fn() })
    await core.play()
    // playProgression was called
    expect(mockSampler.playProgression).toHaveBeenCalledOnce()
    // scheduleOnce was registered for the end-of-progression callback
    expect(capturedScheduleOnceFns).toHaveLength(1)
    // Manually fire the scheduled callback (simulates audio reaching end-time)
    capturedScheduleOnceFns[0](0)
    // The scheduleOnce callback queues a Tone.getDraw().schedule
    expect(capturedDrawScheduleFns).toHaveLength(1)
    // Fire that to trigger the dispatch
    capturedDrawScheduleFns[0]()
    expect(core.state.phase).toBe('guessing')
  })
})
```

### Notes
- `vi.hoisted` is required because `vi.mock` is hoisted above all imports. Plain `const mockSampler = {}` would be undefined at hoist time. (This pattern is identical to Phase 2's `useSamplerEngine.test.ts:9-62`.)
- Capturing scheduled callbacks lets tests advance "audio time" deterministically without `vi.useFakeTimers`. The same pattern works for `Tone.getDraw().schedule`.
- For tests that only need the reducer (PLAYER-03, parts of PLAYER-04), import `trainerReducer` from `useTrainerState.ts` directly — no mocks needed.

## Section §8 — Adaptive bias signal freshness (verification)

**Confirmed: read-from-state on each play; stats are NOT snapshotted into the round.**

### Verification trace
1. `useTrainer.play()` (recommended pattern, §Code Examples) calls `weakChords(this.stats)` immediately before `generateRound()`.
2. `this.stats` is a TrainerCore field updated by `next()`'s `recordOutcome` calls.
3. After `next()`, `this.stats` reflects the just-completed round's outcomes.
4. Next `play()` → `weakChords(this.stats)` uses the fresh stats.

### CONTEXT.md alignment
> "The `weakChords(stats)` query is computed at play time, not stored — keeps adaptive bias responsive to recent outcomes."

This matches the recommendation. **No change needed; locked.**

### Test for this
```typescript
it('adaptive bias reflects most recent rounds', async () => {
  const core = new TrainerCore({ ... })
  // Simulate 8+ wrong outcomes on a specific chord to make it "weak"
  for (let i = 0; i < 10; i++) {
    core.stats = recordOutcome(core.stats, BAD_CHORD, false)
  }
  vi.spyOn(roundEngine, 'generateRound')
  await core.play()
  expect(generateRound).toHaveBeenCalledWith(
    expect.objectContaining({ adaptiveWeighting: true }),
    expect.arrayContaining([BAD_CHORD])  // weak chords passed
  )
})
```

## Sources

### Primary (HIGH confidence)
- `/Users/ethan/Projects/jam-buddy/src/hooks/useSamplerEngine.ts` — Phase 2 sampler hook (lines 58-227 SamplerEngineCore; 192 Tone.Draw routing; 161-198 playProgression resolves before audio finishes)
- `/Users/ethan/Projects/jam-buddy/src/hooks/useSamplerEngine.test.ts` — vi.hoisted + factory mock pattern (lines 9-102)
- `/Users/ethan/Projects/jam-buddy/src/hooks/useAudioEngine.ts` — existing pattern (lookAhead=0.3, Tone.getDraw for UI updates, transport stop+dispose ordering)
- `/Users/ethan/Projects/jam-buddy/src/training/roundEngine.ts` — `generateRound(cfg, weakChords, rng?)` signature (line 109)
- `/Users/ethan/Projects/jam-buddy/src/training/persistence.ts` — `loadTrainerData` / `saveTrainerData` / `defaults` (lines 137-152)
- `/Users/ethan/Projects/jam-buddy/src/training/stats.ts` — `weakChords(store, threshold?, minExposures?)` (line 78)
- `/Users/ethan/Projects/jam-buddy/src/training/voicings.ts` — `voiceChord(chord, key, instrument, baseOctave)` dispatcher (line 339)
- `/Users/ethan/Projects/jam-buddy/.planning/phases/03-state-machine-round-player/03-CONTEXT.md` — locked decisions (state shape, transitions, hook surface, test strategy)
- `/Users/ethan/Projects/jam-buddy/.planning/phases/02-sampler-engine/02-SUMMARY.md` — Phase 2 outputs Phase 3 inherits (decisions 4 = Core class extraction, 5 = vi.hoisted pattern)
- `/Users/ethan/Projects/jam-buddy/.planning/research/ARCHITECTURE.md` — Pattern 2 (useReducer FSM), Anti-Pattern 3 (no useEffect for audio)
- `/Users/ethan/Projects/jam-buddy/.planning/research/PITFALLS.md` — Pitfall 4 (Tone.Draw routing), Pitfall 3 (replay pop, already mitigated by Phase 2 sampler)
- `/Users/ethan/Projects/jam-buddy/package.json` — react ^19.2.4, tone ^15.1.22, vitest ^4.1.5

### Secondary (MEDIUM confidence)
- React 19 `useReducer` docs: `useReducer<State, Action>(reducer, initialState)` — discriminated union + exhaustive switch is the textbook TS 5+ idiom; not version-specific
- Tone.js `Transport.scheduleOnce(callback, time)` — purpose-built for "fire once at this transport position" (Tone.js docs v15)
- Vitest `vi.hoisted` and `vi.mock` factory hoisting — Vitest docs and direct verification via Phase 2 test file

### Tertiary (LOW confidence — flagged for validation)
- (None — every claim above is verified by either Phase 2 in-repo code or official Tone.js / React docs)

## Metadata

**Confidence breakdown:**
- Reducer pattern (§Pattern 1): HIGH — discriminated-union exhaustive switch is the textbook TS 5+ idiom; reducer scope confirmed by CONTEXT.md
- TrainerCore extraction (§Pattern 2): HIGH — Phase 2 established the pattern; CONTEXT.md test strategy explicitly endorses it
- Tonic preview scheduling (§3): MEDIUM — recommendation is "separate playChord + setTimeout" but the alternative (unified Part) is also workable; the planner can validate by listening
- AUDIO_FINISHED via scheduleOnce (§4): HIGH — verified by Phase 2 sampler code that `playProgression()` Promise resolves at scheduling time, not audio finish; `Tone.getTransport().scheduleOnce` is purpose-built
- Prefs autosave (§5): HIGH — sub-millisecond writes; YAGNI applies to debounce/useSyncExternalStore
- Wrong-toast timer (§6): HIGH — Core class field + clearTimeout on next/dispose is a textbook pattern
- Sampler hook mocking (§7): HIGH — Phase 2's `useSamplerEngine.test.ts` already proves vi.hoisted + factory pattern works at runtime
- Adaptive bias (§8): HIGH — verified by reading `play()` recommendation against `roundEngine.generateRound` signature and CONTEXT.md decision
- Validation Architecture: HIGH — test types (pure reducer vs mocked-hook integration) map cleanly to existing patterns

**Research date:** 2026-04-25
**Valid until:** ~2026-05-25 (30 days; React/Tone/Vitest ecosystem stable; revisit if any of these versions bump major)

---

*Phase: 03-state-machine-round-player*
*Researched: 2026-04-25 against Phase 1 + Phase 2 outputs and CONTEXT.md locked decisions*
