# Architecture Research

**Domain:** Chord-trainer subsystem added to an existing React + Tone.js music practice app
**Researched:** 2026-04-25
**Confidence:** HIGH (spec is detailed and well-reasoned; Tone.js behavior confirmed via official docs; patterns verified against existing code)

---

## Standard Architecture

### System Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│  App.tsx  (mode router — Mode union extended with 'chord-trainer')   │
├──────────────────────────────────────────────────────────────────────┤
│  Existing modes (UNTOUCHED)      │  New mode                         │
│  ┌────────────┐ ┌────────────┐   │  ┌──────────────────────────────┐ │
│  │ChordPlayer │ │ Metronome  │   │  │      ChordTrainer.tsx        │ │
│  └────────────┘ └────────────┘   │  │  (top-level layout + hook    │ │
│  ┌────────────┐                  │  │   composition)               │ │
│  │ScaleExplorer                  │  └──────────┬───────────────────┘ │
│  └────────────┘                  │             │                     │
├──────────────────────────────────┴─────────────┼─────────────────────┤
│  Trainer UI Components (src/components/trainer/)                     │
│  ┌───────────────┐ ┌──────────────┐ ┌────────────────┐              │
│  │ ChordSetPanel │ │ RoundControls│ │  RoundPlayer   │              │
│  └───────────────┘ └──────────────┘ └────────────────┘              │
│  ┌───────────────┐ ┌──────────────┐ ┌────────────────┐              │
│  │  AnswerGrid   │ │FeedbackPanel │ │   StatsView    │              │
│  └───────────────┘ └──────────────┘ └────────────────┘              │
├──────────────────────────────────────────────────────────────────────┤
│  Trainer Hooks (src/hooks/)                                          │
│  ┌────────────────────────────┐  ┌──────────────────────────────┐   │
│  │   useTrainerState.ts       │  │    useSamplerEngine.ts       │   │
│  │   (useReducer FSM)         │  │    (Tone.Sampler wrapper)    │   │
│  └────────────────────────────┘  └──────────────────────────────┘   │
│                                                                      │
│  Existing hook (UNTOUCHED)                                           │
│  ┌────────────────────────────┐                                      │
│  │   useAudioEngine.ts        │                                      │
│  │   (Tone.PolySynth wrapper) │                                      │
│  └────────────────────────────┘                                      │
├──────────────────────────────────────────────────────────────────────┤
│  Pure Training Domain (src/training/)                                │
│  ┌────────────┐ ┌──────────┐ ┌─────────┐ ┌───────────┐ ┌─────────┐ │
│  │chordVocab  │ │voicings  │ │presets  │ │roundEngine│ │  stats  │ │
│  └────────────┘ └──────────┘ └─────────┘ └───────────┘ └─────────┘ │
│  ┌────────────┐ ┌──────────┐                                         │
│  │persistence │ │ samples  │                                         │
│  └────────────┘ └──────────┘                                         │
├──────────────────────────────────────────────────────────────────────┤
│  Shared (UNTOUCHED)                                                  │
│  ┌───────────────────────┐  ┌────────────────────────────────────┐  │
│  │  src/utils/nashville  │  │  src/types/index.ts  (Mode union)  │  │
│  └───────────────────────┘  └────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Component Boundaries

| Component | Responsibility | Receives | Emits / Calls |
|-----------|---------------|----------|---------------|
| `App.tsx` | Mode routing | `Mode` state | `renderMode()` switch — add `chord-trainer` case |
| `types/index.ts` | Mode union | — | Extended with `'chord-trainer'` (only change to existing files) |
| `Sidebar.tsx` | Navigation | `activeMode`, `onModeChange` | Add `chord-trainer` entry to `NAV_ITEMS` array (minimal, surgical) |
| `ChordTrainer.tsx` | Top-level layout, hook composition | — | Owns `useTrainerState`, `useSamplerEngine`; passes props to panels |
| `ChordSetPanel` | Preset rung list + per-chord toggles | `toggledSet`, `onToggle`, `presets`, `stats` | `onToggle(chord)`, `onPresetApply(preset, mode)` |
| `RoundControls` | Session config (instrument, BPM, tonic preview, etc.) | `config`, `onChange` | `onChange(patch)` |
| `RoundPlayer` | Play / Replay / Show Answer / Next buttons | `roundState`, `samplerStatus` | Dispatches FSM actions to `useTrainerState` |
| `AnswerGrid` | Chord-button grid, guess input | `toggledSet`, `roundState.guesses`, `currentSlot` | Dispatches `GUESS` action |
| `FeedbackPanel` | Per-slot status rows; timed highlight replay | `round`, `guesses`, `slotStates`, `samplerStatus` | Calls `useSamplerEngine.playProgression()` |
| `StatsView` | Accuracy heatmap + weak-chord list | `stats` | Read-only render |

---

## Recommended Project Structure

```
src/
├── components/
│   ├── ChordPlayer.tsx         # UNCHANGED
│   ├── Metronome.tsx           # UNCHANGED
│   ├── ScaleExplorer.tsx       # UNCHANGED
│   ├── Sidebar.tsx             # SURGICAL: add chord-trainer to NAV_ITEMS
│   ├── ChordTrainer.tsx        # NEW — trainer root, owns hooks
│   └── trainer/                # NEW — trainer sub-components
│       ├── ChordSetPanel.tsx
│       ├── RoundControls.tsx
│       ├── RoundPlayer.tsx
│       ├── AnswerGrid.tsx
│       ├── FeedbackPanel.tsx
│       └── StatsView.tsx
├── hooks/
│   ├── useAudioEngine.ts       # UNCHANGED
│   ├── useMetronome.ts         # UNCHANGED
│   ├── usePatterns.ts          # UNCHANGED
│   ├── useSamplerEngine.ts     # NEW
│   └── useTrainerState.ts      # NEW
├── training/                   # NEW — pure domain logic, no React deps
│   ├── chordVocab.ts
│   ├── voicings.ts
│   ├── presets.ts
│   ├── roundEngine.ts
│   ├── stats.ts
│   ├── persistence.ts
│   └── samples.ts
├── types/
│   └── index.ts                # SURGICAL: add 'chord-trainer' to Mode union
└── utils/
    └── nashville.ts            # UNCHANGED
```

### Structure Rationale

- **`src/training/`** — zero React imports. All functions are pure or IO-at-the-edges (only `persistence.ts` touches localStorage). This makes the entire domain trivially unit-testable with Vitest without any React test utilities.
- **`src/components/trainer/`** — co-located sub-components under a directory rather than a flat list. Avoids polluting `components/` root with six new files while keeping them discoverable.
- **`src/hooks/`** — `useSamplerEngine` and `useTrainerState` sit alongside the existing hooks. No new hooks directory is needed. Both have no import from `src/training/` except via `ChordTrainer.tsx`; the hook-to-domain boundary is explicit.
- **Surgical touches to existing files** — only `types/index.ts` (union extension) and `Sidebar.tsx` (NAV_ITEMS entry) are touched. `App.tsx` gets one case added to the switch. Three files total, all additive-only.

---

## Architectural Patterns

### Pattern 1: Layered Dependency Graph

**What:** The subsystem is organized in three dependency tiers: pure domain (`src/training/`) → hooks → UI components. Each tier only imports downward.

**When to use:** Any feature that needs to be testable in isolation. Pure domain functions have no React dependency, so they can be imported directly in Vitest without JSDOM.

**Trade-offs:** Requires discipline — no "reach up" imports. A component cannot import directly from `roundEngine.ts` if the hook owns that call; the hook mediates it. Slightly more ceremony for small functions, but worth it given the testing requirement.

```typescript
// Good: domain is pure, hook mediates
// src/training/roundEngine.ts
export function generateRound(cfg: RoundConfig, weakChords: Chord[]): Round { ... }

// src/hooks/useTrainerState.ts
import { generateRound } from '../training/roundEngine'
// Hook calls domain fn and puts result into reducer state
```

### Pattern 2: useReducer as Explicit State Machine

**What:** `useTrainerState` wraps a `useReducer` whose state carries a discriminated-union `status` field. Actions are typed as a discriminated union. Invalid transitions are no-ops.

**When to use:** Any feature with 4+ coordinated states and multiple async sources (audio events, user input) that must be sequenced. Avoids the "two setState calls for one logical action" bug class.

**Trade-offs:** More upfront typing than `useState`. Worth it here because audio completion, user guesses, and show-answer all need to update multiple state slices atomically.

```typescript
type RoundStatus = 'idle' | 'playing' | 'guessing' | 'revealed'

interface TrainerState {
  status: RoundStatus
  round: Round | null
  guesses: (Chord | null)[]   // one slot per round chord
  slotStates: SlotState[]     // 'empty' | 'correct' | 'revealed'
  config: TrainerConfig
  stats: StatsStore
}

type TrainerAction =
  | { type: 'PLAY'; round: Round }
  | { type: 'AUDIO_DONE' }
  | { type: 'GUESS'; chord: Chord }
  | { type: 'SHOW_ANSWER' }
  | { type: 'NEXT' }
  | { type: 'REPLAY' }  // no-op to state; side effect in component

function trainerReducer(state: TrainerState, action: TrainerAction): TrainerState {
  switch (state.status) {
    case 'idle':
      if (action.type === 'PLAY') return { ...state, status: 'playing', round: action.round, guesses: [], slotStates: [] }
      return state
    case 'playing':
      if (action.type === 'AUDIO_DONE') return { ...state, status: 'guessing' }
      return state
    // ...
  }
}
```

### Pattern 3: Hook-Owned Audio Lifecycle (Ref-Stable, Lazy-Init)

**What:** `useSamplerEngine` stores the `Tone.Sampler` in a `useRef`, initializes it lazily on first `loadInstrument()` call, and disposes on unmount. This matches the existing `useAudioEngine` pattern exactly.

**When to use:** Any Tone.js instrument that should persist across renders but not across unmount. Avoids the "double AudioNode creation in StrictMode" problem.

**Trade-offs:** Ref means no re-render on status change — expose `{ status, error }` as `useState` alongside the ref for that purpose.

```typescript
export function useSamplerEngine() {
  const samplerRef = useRef<Tone.Sampler | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')

  const loadInstrument = useCallback(async (instrument: Instrument) => {
    samplerRef.current?.dispose()  // dispose previous before creating new
    setStatus('loading')
    const urls = SAMPLE_MANIFEST[instrument].urls
    samplerRef.current = new Tone.Sampler(urls, {
      baseUrl: SAMPLE_MANIFEST[instrument].baseUrl,
      onload: () => setStatus('ready'),
    }).toDestination()
  }, [])

  useEffect(() => {
    return () => { samplerRef.current?.dispose() }  // cleanup on unmount
  }, [])

  return { status, loadInstrument, playChord, playProgression }
}
```

### Pattern 4: Versioned localStorage with Reset-on-Mismatch

**What:** Store objects carry a top-level `version: number`. On load, check version before parsing. On mismatch or parse error, reset to defaults and log a console warning. No migration functions at v1 — the data volume is small enough that losing stats on a schema bump is acceptable.

**When to use:** Any localStorage store that will evolve. Even a "no migration" policy needs the version field to detect when to reset cleanly vs. when to accept stale data silently.

**Trade-offs:** "Reset on mismatch" means stats are lost on version bump. Acceptable at v1 per the spec. If stat continuity becomes important later, a migration function can be slotted in before the reset branch.

```typescript
const TRAINER_STORAGE_KEY = 'jam-buddy.trainer.v1'
const CURRENT_VERSION = 1

interface StoredTrainerData {
  version: number
  prefs: TrainerPrefs
  stats: StatsStore
}

export function loadTrainerData(): { prefs: TrainerPrefs; stats: StatsStore } {
  try {
    const raw = localStorage.getItem(TRAINER_STORAGE_KEY)
    if (!raw) return defaults()
    const parsed = JSON.parse(raw) as StoredTrainerData
    if (parsed.version !== CURRENT_VERSION) {
      console.warn(`jam-buddy: trainer storage version mismatch (got ${parsed.version}, expected ${CURRENT_VERSION}). Resetting.`)
      return defaults()
    }
    return { prefs: parsed.prefs, stats: parsed.stats }
  } catch (e) {
    console.warn('jam-buddy: trainer storage corrupt. Resetting.', e)
    return defaults()
  }
}
```

---

## Data Flow

### Round Lifecycle

```
User configures session
  ChordSetPanel → toggledSet (TrainerPrefs.enabledChords)
  RoundControls → config (BPM, keyMode, length, instrument, etc.)
  Both → persistence.savePrefs() on change

User clicks Play
  RoundPlayer dispatches PLAY action
  │
  ├─ useTrainerState reads config + stats.weakChords()
  ├─ roundEngine.generateRound(config, weakChords) → Round
  │   (Round = { key, chords: Chord[], voicings: string[][] })
  ├─ voicings.voiceChord(chord, key, instrument) per chord → string[][]
  │
  ├─ useSamplerEngine.playProgression(voicings, tempo, onChordStart)
  │   (if tonic preview enabled: playChord(tonic) first)
  │   Each onChordStart callback fires → no state change needed (audio-only)
  │
  └─ Audio completes → dispatch AUDIO_DONE → status: 'guessing'

User taps AnswerGrid chord button
  dispatch GUESS { chord }
  reducer: compare chord to round.chords[currentSlot]
    correct → slotStates[slot] = 'correct', advance currentSlot
              if all slots correct → status: 'revealed'
    wrong   → no slot change; ephemeral feedback via local component state
              (wrong-flash lives in AnswerGrid, NOT in reducer)

User clicks Show Answer
  dispatch SHOW_ANSWER
  reducer: all 'empty' slots → 'revealed'; status: 'revealed'
  (previously 'correct' slots untouched)

User clicks Replay (any status)
  useSamplerEngine.playProgression(round.voicings, tempo, onChordStart)
  No state transition — replay is a side effect only

User clicks Next (status: 'revealed')
  dispatch NEXT
  reducer:
    for each slot: 'correct' → stats.recordOutcome(chord, true)
                   'revealed' → stats.recordOutcome(chord, false)
    persistence.saveStats(stats)
    generateRound() → new Round
    status: 'idle' (or 'playing' if auto-play wanted — keep at 'idle' for now)
```

### State Ownership

```
TrainerPrefs (enabled chords, config)
  Owner: ChordTrainer.tsx (via useTrainerState)
  Persisted: persistence.savePrefs() on every change

StatsStore
  Owner: ChordTrainer.tsx (via useTrainerState)
  Persisted: persistence.saveStats() on NEXT dispatch only
  (Not saved mid-round — avoids partial credit on abandon)

RoundState (status, round, guesses, slotStates)
  Owner: useTrainerState reducer
  NOT persisted — round state is ephemeral

SamplerStatus (idle/loading/ready/error)
  Owner: useSamplerEngine (local useState)
  Read by: RoundPlayer (disables Play when loading/error)
           ChordTrainer root (passes down as prop)
```

---

## Audio-Engine Coexistence: Specific Concerns

This is the highest-risk integration surface. The two engines share a single global `Tone.getTransport()` and a single `AudioContext`.

### Concern 1: Simultaneous playback

`useAudioEngine` (PolySynth) is active only when `mode === 'chord-player'`. `useSamplerEngine` is active only when `mode === 'chord-trainer'`. Because `App.tsx` renders exactly one mode at a time and modes are not persistent components (they unmount on switch), simultaneous playback is structurally impossible.

**Action:** No coordination mechanism needed. The rendering architecture provides the isolation.

### Concern 2: Transport state on mode switch

`useAudioEngine.stop()` calls `Tone.getTransport().stop()`. This is fine — Transport stop clears playback position. If the user switches mid-playback, `useAudioEngine` will unmount and its cleanup (if added) should call `stop()`. Currently, `useAudioEngine` has no `useEffect` cleanup — this is a latent bug in the existing code that becomes observable if a user switches mid-play. The trainer should not inherit this pattern.

**Action:** `useSamplerEngine` MUST have a `useEffect` cleanup that calls `Tone.getTransport().stop()` and `samplerRef.current?.dispose()`. This sets the right example. The existing `useAudioEngine` should eventually get the same treatment, but that is out of scope per the project constraint (existing modes untouched).

### Concern 3: lookAhead value persisting across modes

`useAudioEngine` sets `Tone.getContext().lookAhead = 0.3` on every `start()` call. This is a global mutation on the shared AudioContext. If `useSamplerEngine` starts after `useAudioEngine` ran, it will inherit the 0.3s lookAhead unless it sets its own value.

**Action:** `useSamplerEngine` should explicitly set `Tone.getContext().lookAhead = 0.3` at the start of `playProgression()` for predictable behavior. Do not rely on inheriting the value.

### Concern 4: Sampler loading and AudioContext suspension

`Tone.Sampler` begins loading samples immediately on construction. Browsers suspend the `AudioContext` until a user gesture. The `loaded` promise on Sampler resolves even before the context is resumed — but `triggerAttack` will silently fail if `Tone.start()` has not been awaited.

**Action:** `useSamplerEngine.playProgression()` (and `playChord()`) must call `await Tone.start()` before scheduling any notes. This is a user-gesture gate; it only needs to happen once but is safe to call repeatedly.

### Concern 5: Transport.cancel() and timeline reset between rounds

When a new round starts while audio is still playing (e.g., user clicks Play again), the existing Transport timeline must be cleared before rescheduling. The safe pattern (verified against the Tone.js repo) is:

```typescript
Tone.getTransport().stop()
Tone.getTransport().cancel()   // clears all scheduled events
// Then reschedule fresh events
Tone.getTransport().start('+0.1')
```

Calling `cancel()` without `stop()` first can leave the Transport in an inconsistent state. The existing `useAudioEngine` already does stop-before-reschedule; `useSamplerEngine` should follow the same ordering.

---

## Music Theory Data Modeling

### Chord Type (canonical shape)

The spec calls for `(degree, quality, inversion)` as the chord identity. This is the right shape for this domain — it is key-agnostic and directly maps to stats keys.

**Recommended TS representation:**

```typescript
// src/training/chordVocab.ts

export type DegreeSymbol =
  | 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII'         // major diatonic
  | 'i' | 'ii' | 'iii' | 'iv' | 'v' | 'vi' | 'vii'         // minor diatonic
  | 'bII' | 'bIII' | 'bVI' | 'bVII'                         // borrowed / Neapolitan
  | 'V/II' | 'V/III' | 'V/IV' | 'V/V' | 'V/VI'             // secondary dominants
  | '#iv' | '#IV'                                            // Lydian / tritone sub

export type Quality =
  | 'maj' | 'min' | 'dim' | 'aug'
  | 'maj7' | 'min7' | 'dom7' | 'm7b5' | 'dim7'
  | 'sus2' | 'sus4' | 'add9' | 'dom7sus4'
  | '9' | '13'

export type Inversion = 0 | 1 | 2 | 3  // root, first, second, third

export interface Chord {
  readonly degree: DegreeSymbol
  readonly quality: Quality
  readonly inversion: Inversion
}

// Stable string key for use in stats maps and localStorage
export function chordKey(c: Chord): string {
  return `${c.degree}:${c.quality}:${c.inversion}`
}

export function parseChordKey(key: string): Chord {
  const [degree, quality, inversion] = key.split(':')
  // validate each field; throw on bad input
  return { degree: degree as DegreeSymbol, quality: quality as Quality, inversion: Number(inversion) as Inversion }
}
```

**Why not use tonal.js for the chord type?** Tonal.js models chords as `{ tonic, type }` (e.g. `"Cmaj7"`) — it is pitch-class-first and key-specific. The trainer's chord model is key-agnostic (a `V7` is a `V7` regardless of key). Tonal's types would force the trainer to carry a root pitch in every chord identity, making stats aggregation across keys impossible. The trainer's `(degree, quality, inversion)` tuple is the right shape. Tonal may be useful as a computation utility inside `voicings.ts` (for interval math), but it should not own the chord type.

### Stats Store Shape

```typescript
// src/training/stats.ts

interface ChordStats {
  exposures: number
  correct: number
  recentOutcomes: boolean[]  // ring buffer, max 20 entries
  lastSeenAt: number         // Date.now() timestamp
}

export interface StatsStore {
  readonly version: 1
  readonly chords: Record<string, ChordStats>  // key = chordKey()
}

// Pure functions only — no mutation
export function recordOutcome(store: StatsStore, chord: Chord, correct: boolean): StatsStore { ... }
export function recentAccuracy(stats: ChordStats): number { ... }
export function weakChords(store: StatsStore, threshold?: number, minExposures?: number): Chord[] { ... }
```

The ring buffer for `recentOutcomes` (max 20 entries, oldest evicted first) is simpler to implement as a plain array with a max-length splice than as a circular buffer class — the spec's "20-entry buffer" is small enough that array operations are O(1) in practice.

---

## Build Order (What Unblocks What)

Dependencies run strictly bottom-up. The critical path through the subsystem is:

```
1. chordVocab.ts          — no deps; foundational type definitions
        ↓
2. stats.ts               — depends on Chord type
   persistence.ts         — depends on StatsStore + TrainerPrefs shapes
   samples.ts             — no deps; just data
        ↓
3. voicings.ts            — depends on Chord type + music math
   presets.ts             — depends on Chord type + DegreeSymbol
   roundEngine.ts         — depends on Chord, StatsStore
        ↓
4. useSamplerEngine.ts    — depends on samples.ts + Tone.Sampler
   useTrainerState.ts     — depends on roundEngine, stats, persistence, Chord types
        ↓
5. Trainer UI components  — depend on hooks + domain types
        ↓
6. ChordTrainer.tsx       — composes everything
        ↓
7. App.tsx / types / Sidebar  — minimal surgical additions last
```

**Practical implication for phase planning:**
- Phase 1 should build and test layers 1–3 (pure domain, no React, no audio). This is the safest first milestone — it produces tested, stable types that everything else builds on.
- Phase 2 adds `useSamplerEngine` (layer 4a) + sample loading. This is the second-riskiest concern (audio) and should be isolated while UI is minimal.
- Phase 3 builds the UI components (layer 5) against the already-stable hooks and domain.
- The surgical App/Sidebar/types changes (layer 7) can happen as early as Phase 1 (they're trivial) but have no dependency on anything else.

---

## Deviations From and Confirmations of the Spec

| Spec Proposal | Assessment | Notes |
|---------------|------------|-------|
| `src/training/` module split | **Confirmed — correct** | Zero React deps; testable in isolation; matches YAGNI for the domain |
| `useSamplerEngine` + `useTrainerState` in `src/hooks/` | **Confirmed — correct** | Consistent with existing hook location pattern |
| `ChordTrainer.tsx` in `src/components/` root | **Confirmed — correct** | Parallel to `ChordPlayer.tsx`, `Metronome.tsx` |
| Trainer sub-components in `src/components/trainer/` | **Confirmed — correct** | Avoids polluting components root |
| `useTrainerState` as `useReducer` FSM | **Confirmed — correct** | Atomicity of multi-slice updates is essential; `useState` per field would introduce race conditions between audio callbacks and user input |
| `idle → playing → guessing → revealed` states | **Confirmed — correct** | Replay is a side effect (no state change), not a state. The spec correctly keeps it out of the FSM. |
| `persistence.ts` single key `jam-buddy.trainer.v1` | **One refinement:** keep the version in the stored object, not the key | Embedding version in the key name means you cannot detect "old key still present" on migration. The key should be `jam-buddy.trainer` (stable) and the version lives inside the JSON. On mismatch, delete the old key and write fresh defaults. |
| Stats saved only on NEXT | **Confirmed — correct** | Avoids partial-round credit if user closes tab mid-round |
| No explicit coordination between the two audio engines | **Confirmed — correct** | Mount/unmount isolation via App.tsx mode switch is sufficient |
| `lookAhead = 0.3` set in `useAudioEngine` | **Action required in `useSamplerEngine`:** explicitly set the same value | Do not rely on inheriting the global mutation from the other hook |
| No `useEffect` cleanup in `useAudioEngine` | **Known gap — do not replicate** | `useSamplerEngine` must have cleanup; note the gap in `useAudioEngine` as a future fix |

---

## Anti-Patterns

### Anti-Pattern 1: Extending nashville.ts

**What people do:** Add `DegreeSymbol`, inversions, borrowed chords, and `Chord` type directly to the existing utility.

**Why it's wrong:** `nashville.ts` has a single purpose (NNS degree → note array for the chord-player). Extending it couples the trainer's richer model to the player's simpler one. The existing `getChordNotes()` signature (`degree: number`) is incompatible with `DegreeSymbol`. The file would grow to serve two domains with different invariants.

**Do this instead:** `chordVocab.ts` is independent. The two files share `CHROMATIC_NOTES` and `KEYS` — if sharing is desired, extract those to a `src/utils/musicConstants.ts`. Otherwise, `chordVocab.ts` can re-declare them (they're two arrays of strings).

### Anti-Pattern 2: Storing voicings in the round state

**What people do:** Pre-compute `string[][]` voicings and store them in the reducer state so that Replay can reuse them without recomputing.

**Why it's wrong:** Voicings are a pure function of `(chord, key, instrument)`. Storing them in state ties the round to a specific instrument and makes instrument switching mid-session awkward. It also inflates the reducer state with data that can be cheaply recomputed.

**Do this instead:** `useSamplerEngine.playProgression()` calls `voicings.voiceChord()` at play time. The round state carries only `Chord[]`; voicings are computed on demand.

### Anti-Pattern 3: Driving audio from useEffect

**What people do:** Put `useSamplerEngine.playProgression()` in a `useEffect` that watches the FSM status field. `useEffect(() => { if (status === 'playing') { engine.play(...) } }, [status])`.

**Why it's wrong:** `useEffect` runs asynchronously after paint. Audio scheduling is time-sensitive. An extra frame delay between state transition and audio start is audible as a stutter, especially at high BPMs. React's `useEffect` is not designed for audio scheduling.

**Do this instead:** Trigger `engine.playProgression()` directly in the event handler (e.g., the Play button's `onClick`), then dispatch the `PLAY` action. The handler is synchronous from the user gesture — important for `Tone.start()` (which requires a user gesture to resume the AudioContext).

### Anti-Pattern 4: Using tonal.js Chord type as the stats key

**What people do:** Use `tonal.js`'s pitch-class chord string (e.g., `"Cmaj7"`) as the stats map key.

**Why it's wrong:** Stats would be per-root-pitch, not per-Roman-numeral degree. A V7 in C and a V7 in G would be different stats entries. The trainer's value proposition is key-agnostic relative-pitch training.

**Do this instead:** `chordKey(chord)` produces `"V:dom7:0"` — root-independent. Stats accumulate across all keys for the same Roman numeral + quality + inversion.

---

## Sources

- Tone.js Sampler API: https://tonejs.github.io/docs/15.1.22/classes/Sampler.html (HIGH confidence — official docs)
- Tone.js React integration wiki: https://github.com/Tonejs/Tone.js/wiki/Using-Tone.js-with-React-React-Typescript-or-Vue (MEDIUM confidence — official but sparse on cleanup patterns)
- Tone.js Transport timeline issue: https://github.com/Tonejs/Tone.js/issues/1076 (MEDIUM confidence — community issue, reveals stop-before-cancel requirement)
- tonal.js chord module: https://github.com/tonaljs/tonal/blob/main/packages/chord/README.md (HIGH confidence — official)
- useReducer as FSM: https://kyleshevlin.com/how-to-use-usereducer-as-a-finite-state-machine/ (MEDIUM confidence — community, well-established pattern)
- Existing codebase: `src/hooks/useAudioEngine.ts`, `src/utils/nashville.ts`, `src/components/Sidebar.tsx`, `src/types/index.ts` (HIGH confidence — direct inspection)

---
*Architecture research for: Chord Recognition Trainer subsystem (jam-buddy)*
*Researched: 2026-04-25*
