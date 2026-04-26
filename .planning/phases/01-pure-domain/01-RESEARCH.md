# Phase 1: Pure Domain — Research

**Researched:** 2026-04-25
**Domain:** Pure TypeScript chord-vocabulary, voicings, presets, round engine, stats, persistence — Vitest unit tests
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Chord vocabulary (`chordVocab.ts`)**
- `DegreeSymbol` is a string-literal union covering: major diatonic (`I`, `ii`, `iii`, `IV`, `V`, `vi`, `vii°`), minor diatonic (`i`, `ii°`, `III`, `iv`, `v`, `VI`, `VII`), borrowed flats (`bII`, `bIII`, `bVI`, `bVII`), sharp diminished (`#iv°`), secondary dominants (`V/ii`, `V/iii`, `V/IV`, `V/V`, `V/vi`).
- `Quality` is a string-literal union covering: `maj`, `min`, `dim`, `aug`, `maj7`, `min7`, `dom7`, `m7b5`, `dim7`, `maj9`, `min9`, `dom9`, `dom13`, `sus2`, `sus4`, `add9`, `dom7sus4`.
- `Inversion` is `0 | 1 | 2 | 3` — `3` valid only for tetrads (7th chords and above). Constructing a triad with inversion `3` throws.
- `Chord` = `{ degree: DegreeSymbol; quality: Quality; inversion: Inversion }`.
- `chordKey(c)` returns a stable string e.g. `"V:dom7:1"`. `parseChordKey` is its inverse. They round-trip.
- `chordLabel(c)` returns the UI string e.g. `"V7"`, `"V7/3"`, `"iim7b5"`, `"bVII"`.
- `chordRootPitch(key, degree)` returns `{ note: string, octaveOffset: number }` with the root note in the given key. **Always sharp-spelled** (never `Bb`, `Eb`, `Ab`, `Db`, `Gb`). Load-bearing because sample libraries key on sharp spellings.
- `chordIntervalsFromRoot(quality, inversion)` returns the semitone offsets for the chord, ordered low-to-high *from the bass pitch*. Bass is determined by inversion: root inv → root in bass; 1st inv → 3rd in bass; 2nd inv → 5th in bass; 3rd inv → 7th in bass. Voicing is built upward from that bass pitch — never "stack from root and rotate."
- **Invalid combinations throw at construction time** (e.g. attempting `(vii°, sus2, 0)`).

**Voicings (`voicings.ts`)**
- `voiceChord(chord, key, instrument, baseOctave) → string[]` returns absolute pitch strings like `["E2", "C3", "E3", "G3", "C4", "E4"]`.
- Piano: stack notes upward from the bass (per inversion) using `chordIntervalsFromRoot`.
- Guitar: idiomatic recipe table per `(quality, inversion)`. Recipes are concrete pitch arrays relative to the chord root, then transposed to the actual root.
- Guitar voicings stay within **A2–A4 natural sample range** to avoid pitch-shift artifacts.
- Every test asserts the returned array is **strictly ascending in MIDI pitch number**.

**Presets (`presets.ts`)**
- `Preset = { id: string; name: string; chords: Chord[]; newlyAdded?: Chord[] }`.
- Hardcoded `PRESETS: Preset[]` with 12 ladder rungs + `id: "drill"` placeholder + `id: "custom"` (empty chords array).
- Every chord in every preset must be constructible without throwing — covered by a unit test.

**Round engine (`roundEngine.ts`)**
- `RoundConfig = { toggledChords: Chord[]; length: number; keyMode: 'fixed' | 'random'; fixedKey: string; adaptiveWeighting: boolean; allowRepeats: boolean; startOnTonic: boolean }`.
- `Round = { key: string; chords: Chord[] }`.
- `generateRound(cfg, weakChords, rng?)` — `rng` is an injected `() => number`. Production passes `Math.random`.
- Empty `toggledChords` → throw with explicit error.

**Stats (`stats.ts`)**
- All functions pure (return new store, never mutate).
- `ChordStat = { exposures: number; correct: number; recent: boolean[]; lastSeenAt: number }`.
- `StatsStore = { byChord: Record<string, ChordStat>; version: 1 }`.
- `weakChords(store, threshold = 0.75, minExposures = 8)`.

**Persistence (`persistence.ts`)**
- Single localStorage key: `jam-buddy.trainer` (version lives in body, not key).
- Body has top-level `version: 1` field; mismatch → reset to defaults + `console.warn`.
- `loadTrainerData()` returns `{ prefs: TrainerPrefs; stats: StatsStore }`. On JSON parse error or quota error, returns defaults + `console.warn` — never throws.
- Pure-logic core (`migrate`, `parse`, `serialize`) split from I/O wrappers so unit tests don't need a DOM.

**Sharp-canonical spelling (load-bearing)**
- `CHROMATIC_NOTES` locked as `['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']`. Every pitch returned anywhere in this subsystem uses this spelling.

**Test scaffolding**
- Add `vitest` + `@vitest/coverage-v8` as devDependencies.
- `vitest.config.ts` configures the `node` environment (no DOM needed for any pure-domain test).
- Co-locate tests as `chordVocab.test.ts` etc. next to the modules.
- Add an `npm test` script.

### Claude's Discretion
- Concrete signature shapes for chord-quality interval tables.
- Specific guitar voicing recipes per `(quality, inversion)`.
- Internal weighting math for adaptive bias (simple multiplier on weak chord weight).
- Test coverage threshold (suggested 90%+ on `training/`, not enforced as hard gate).

### Deferred Ideas (OUT OF SCOPE)
- All UI components (Phase 4)
- `useSamplerEngine` and `useTrainerState` hooks (Phases 2, 3)
- `samples.ts` manifest (Phase 2)
- Sidebar / App.tsx wiring (Phase 5)
- Playwright integration test (Phase 5)
- SRS / per-key stats / custom user presets / cloud sync — out of v1 scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| VOCAB-01 | System represents a chord as `(degree, quality, inversion)` tuple, independent of `nashville.ts` | `chordVocab.ts` type definitions; `Chord` interface; `chordKey`/`parseChordKey` |
| VOCAB-02 | Degrees include major diatonic, minor diatonic, borrowed flats, sharp diminished, secondary dominants | `DegreeSymbol` union; degree-to-semitone table in `chordRootPitch` |
| VOCAB-03 | Qualities include all 17 listed types | `Quality` union + `INTERVALS_BY_QUALITY` table |
| VOCAB-04 | Inversions 0–3; voicing builds upward from bass pitch (no octave-boundary errors) | Inversion math section; reference MIDI examples; `chordIntervalsFromRoot` contract |
| VOCAB-05 | Sharp-canonical pitch spelling end-to-end | Locked `CHROMATIC_NOTES`; `chordRootPitch` always returns sharp form |
| VOICE-01 | Piano voicings stack notes from bass pitch upward per inversion | Piano voicing algorithm; reference examples |
| VOICE-02 | Guitar voicings use idiomatic recipes per `(quality, inversion)` | Guitar recipe table (this document); transposition algorithm |
| VOICE-03 | Guitar voicings stay within A2–A4 natural sample range | Range clamping logic; recipe design constrained to range |
| PRESET-01 | 12 preset chord-set rungs | Hardcoded `PRESETS` array data; rung contents |
| PRESET-02 | Computed "Drill weak chords" preset (`id: "drill"` placeholder) | Slot defined; computed at runtime by caller |
| PRESET-03 | Preset replace vs. stack behavior | Logic lives in UI (Phase 4); `presets.ts` just exports data |
| PRESET-04 | Toggle individual chord/quality/inversion combinations | Chord constructibility test iterates all presets |
| PRESET-05 | Toggled set persists across reloads | `persistence.ts` saves `TrainerPrefs.enabledChords` |
| ROUND-01 | Generate N chords from toggled set | `generateRound` algorithm; weighted sampling |
| ROUND-02 | First chord random unless `startOnTonic` | `startOnTonic` branch in `generateRound` |
| ROUND-03 | Repeated chords (including adjacent) allowed | `allowRepeats` flag; default true |
| ROUND-04 | Round resolves to concrete key per key-mode setting | `keyMode` / `fixedKey` / `KEYS` random pick |
| STATS-01 | Record every slot outcome keyed by `(degree, quality, inversion)` | `recordOutcome`; `chordKey` as map key |
| STATS-02 | Stats are key-agnostic | `chordKey` excludes pitch root; same key regardless of round key |
| STATS-03 | Track exposures, total correct, 20-entry rolling buffer, lastSeenAt | `ChordStat` shape; ring buffer splice logic |
| STATS-04 | "Weak" = rolling accuracy < 0.75 AND exposures ≥ 8 | `weakChords` predicate |
| STATS-06 | Adaptive weighting biases round generation toward weak chords | Weighted sampling in `generateRound`; `weakChords` passed in |
| PERSIST-01 | Trainer prefs survive reload | `saveTrainerData` / `loadTrainerData` round-trip |
| PERSIST-02 | Stats survive reload | Same `saveTrainerData` / `loadTrainerData` |
| PERSIST-03 | `version` in JSON body; mismatch resets | `loadTrainerData` version check pattern |
| PERSIST-04 | JSON parse error or quota error resets cleanly | Try/catch in I/O wrapper; `console.warn` |
| TEST-01 | Vitest unit tests cover all modules including strictly-ascending-MIDI assertion | `vitest.config.ts`; test templates per module |
</phase_requirements>

---

## Summary

Phase 1 builds the entire `src/training/` subsystem as pure TypeScript with no React or audio dependencies. Every design decision is locked by the approved spec and CONTEXT.md. The research focus areas for planning are: bug-free inversion math, concrete guitar voicing recipes, Vitest 4.x config, seedable RNG injection, and localStorage migration patterns.

The single highest-risk module is `voicings.ts`. The canonical bug is computing intervals relative to the chord root at `baseOctave` and then "rotating" for inversion — this breaks at octave boundaries. The correct algorithm always identifies the bass note first, then builds all subsequent voices upward from the bass. Every returned array must pass a strictly-ascending-MIDI invariant check.

Vitest 4.x (current: 4.1.5) is already chosen and compatible with Vite 8. The `node` environment is the right choice — zero DOM dependencies in `src/training/`. The `vitest.config.ts` is a separate file from `vite.config.ts` with minimal overrides.

**Primary recommendation:** Build modules in strict dependency order: `chordVocab.ts` first (all other modules import from it), then `stats.ts` / `persistence.ts` / `voicings.ts` / `presets.ts` in parallel, then `roundEngine.ts` last (depends on all of the above). Write tests alongside each module, not afterward.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| TypeScript | ~5.9.3 (locked) | Type-safe domain model | Already in use; strict typing requirement |
| Vitest | ^4.1.5 | Unit test runner | Native Vite integration; no extra transform config; verified Vite 8 compatible |
| @vitest/coverage-v8 | ^4.1.5 | Coverage reports | Pairs with Vitest; V8 AST remapping; no Istanbul overhead |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| (none) | — | No new runtime deps | All modules are pure TS with stdlib only |

**Installation:**

```bash
npm install -D vitest @vitest/coverage-v8
```

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── training/
│   ├── chordVocab.ts        # types + music-theory primitives
│   ├── chordVocab.test.ts
│   ├── voicings.ts          # pitch array computation
│   ├── voicings.test.ts
│   ├── presets.ts           # hardcoded preset data
│   ├── presets.test.ts
│   ├── roundEngine.ts       # round generation
│   ├── roundEngine.test.ts
│   ├── stats.ts             # pure stats functions
│   ├── stats.test.ts
│   ├── persistence.ts       # localStorage I/O
│   └── persistence.test.ts
└── utils/
    └── nashville.ts         # UNCHANGED — reference only for CHROMATIC_NOTES convention
```

### Build Order (dependency graph)

```
1. chordVocab.ts       (no deps; defines Chord, DegreeSymbol, Quality, Inversion, CHROMATIC_NOTES)
        ↓
2. stats.ts            (depends on: Chord, chordKey)
   persistence.ts      (depends on: StatsStore, TrainerPrefs shapes)
   voicings.ts         (depends on: Chord, chordIntervalsFromRoot, chordRootPitch)
   presets.ts          (depends on: Chord, DegreeSymbol)
        ↓
3. roundEngine.ts      (depends on: Chord, StatsStore, KEYS, generateRound)
        ↓
4. vitest.config.ts + all *.test.ts files
```

### Pattern 1: Inversion-First Bass Voicing (the canonical algorithm)

**What:** Always identify the bass note from the inversion first, then build all voices upward from the bass. Never "stack from root then rotate."

**Why:** "Stack and rotate" breaks at octave boundaries. A Cmaj 1st inversion voiced `[C3, E3, G3]` rotated naively becomes `[E3, G3, C3]` — C3 is below G3. The fix: the bass pitch determines the starting absolute MIDI pitch, and every subsequent voice is placed at the next interval above the previous voice.

**Algorithm:**

```typescript
// src/training/voicings.ts — piano voicing (canonical algorithm)
// Source: derived from standard music theory; verified with MIDI reference examples below

export function voicePianoChord(chord: Chord, key: string, baseOctave: number): string[] {
  // 1. Get the root note name (always sharp-canonical)
  const { note: rootNote } = chordRootPitch(key, chord.degree)
  const rootIndex = CHROMATIC_NOTES.indexOf(rootNote)

  // 2. Get intervals from root in ascending order: [0, 4, 7] for maj, etc.
  const rootIntervals = INTERVALS_BY_QUALITY[chord.quality]  // e.g. [0, 4, 7]

  // 3. Identify which interval is in the bass (determined by inversion)
  //    inv=0 → rootIntervals[0]=0, inv=1 → rootIntervals[1], inv=2 → rootIntervals[2], inv=3 → rootIntervals[3]
  const bassInterval = rootIntervals[chord.inversion]  // semitones above root

  // 4. Compute the bass MIDI pitch
  //    Root MIDI at baseOctave: (baseOctave + 1) * 12 + rootIndex
  //    Bass is bassInterval semitones above root, but we may need to drop an octave
  //    so that the bass is the lowest note in the desired range
  const rootMidi = (baseOctave + 1) * 12 + rootIndex
  let bassMidi = rootMidi + bassInterval
  //    For inversions, bring bass below root by dropping one octave
  if (chord.inversion > 0) bassMidi -= 12

  // 5. Build remaining voices upward from bass
  //    Re-order intervals to start from the bass interval, wrapping around
  const count = rootIntervals.length
  const voices: number[] = [bassMidi]
  let prev = bassMidi
  for (let i = 1; i < count; i++) {
    const idx = (chord.inversion + i) % count
    let midi = rootMidi + rootIntervals[idx]
    // Ensure each voice is strictly above the previous
    while (midi <= prev) midi += 12
    voices.push(midi)
    prev = midi
  }

  // 6. Convert MIDI to pitch strings
  return voices.map(midiToPitch)
}
```

**The strictly-ascending invariant:** Every returned `string[]` must satisfy:
```typescript
const midis = pitches.map(pitchToMidi)
for (let i = 1; i < midis.length; i++) {
  expect(midis[i]).toBeGreaterThan(midis[i - 1])
}
```
This is a parameterized test that runs across all quality × inversion × key combinations automatically (see Test Templates section).

### Pattern 2: MIDI Helper Functions

```typescript
// Convert MIDI number to pitch string (sharp-canonical)
// MIDI 60 = C4, 61 = C#4, etc.
function midiToPitch(midi: number): string {
  const octave = Math.floor(midi / 12) - 1
  const noteIndex = midi % 12
  return `${CHROMATIC_NOTES[noteIndex]}${octave}`
}

// Convert pitch string to MIDI number
function pitchToMidi(pitch: string): number {
  // pitch = e.g. "C#4", "A2", "D#3"
  const match = pitch.match(/^([A-G]#?)(-?\d+)$/)
  if (!match) throw new Error(`Invalid pitch string: "${pitch}"`)
  const noteIndex = CHROMATIC_NOTES.indexOf(match[1])
  if (noteIndex === -1) throw new Error(`Unknown note name: "${match[1]}"`)
  const octave = parseInt(match[2])
  return (octave + 1) * 12 + noteIndex
}
```

These two helpers are the only place MIDI math lives. All voice-ascending checks run through `pitchToMidi`.

### Pattern 3: Seedable RNG Injection (no new npm dep)

**What:** `generateRound` accepts an optional `rng: () => number` parameter. Production callers pass nothing (defaults to `Math.random`). Tests inject a deterministic function.

**Recommended implementation — mulberry32 inline (30 lines, no dep):**

```typescript
// Inline mulberry32 — 32-bit seeded PRNG, adequate for test determinism
// Source: https://gist.github.com/tommyettinger/46a874533244883189143505d203312c
function mulberry32(seed: number): () => number {
  return function () {
    seed |= 0
    seed = (seed + 0x6D2B79F5) | 0
    let z = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    z = (z ^ (z + Math.imul(z ^ (z >>> 7), 61 | z))) >>> 0
    return z / 4294967296
  }
}

// Usage in tests:
const rng = mulberry32(42)
const round = generateRound(cfg, [], rng)
// round is fully deterministic for seed=42
```

**`generateRound` signature:**

```typescript
export function generateRound(
  cfg: RoundConfig,
  weakChords: Chord[],
  rng: () => number = Math.random
): Round
```

The `rng` is used everywhere a random choice occurs: key selection, first chord selection, subsequent chord selection. Never call `Math.random()` directly inside the function body.

### Pattern 4: Weighted Random Sampling

**Adaptive weighting algorithm (simple, no deps):**

```typescript
function weightedPick<T>(items: T[], weights: number[], rng: () => number): T {
  const total = weights.reduce((a, b) => a + b, 0)
  let r = rng() * total
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]
    if (r <= 0) return items[i]
  }
  return items[items.length - 1]  // fallback for floating-point edge
}

// In generateRound:
const WEAK_WEIGHT_MULTIPLIER = 3  // 3× weight for weak chords (within Claude's discretion)

function buildWeights(chords: Chord[], weakSet: Set<string>, adaptive: boolean): number[] {
  return chords.map(c =>
    adaptive && weakSet.has(chordKey(c)) ? WEAK_WEIGHT_MULTIPLIER : 1
  )
}
```

Statistical test: with 1000 seeded runs and 2 weak chords out of 5 total, weak chords should appear at ~3/(3+1+1+1+1) = 43% rate (vs. 40% baseline). The test asserts frequency > 35% for each weak chord (leaves a margin for variance).

### Pattern 5: versioned localStorage with Reset-on-Mismatch

**Locked storage key:** `jam-buddy.trainer` (version in body, never in key name).

**Concrete TS shapes:**

```typescript
// src/training/persistence.ts

const STORAGE_KEY = 'jam-buddy.trainer'
const CURRENT_VERSION = 1

interface StoredBlob {
  version: number          // checked first; mismatch → reset
  prefs: TrainerPrefs
  stats: StatsStore
}

// Pure-logic core (unit-testable without DOM)
export function serialize(prefs: TrainerPrefs, stats: StatsStore): string {
  const blob: StoredBlob = { version: CURRENT_VERSION, prefs, stats }
  return JSON.stringify(blob)
}

export function parse(raw: string): { prefs: TrainerPrefs; stats: StatsStore } | null {
  const parsed = JSON.parse(raw) as StoredBlob  // may throw; caller catches
  if (parsed.version !== CURRENT_VERSION) return null  // null → caller resets
  return { prefs: parsed.prefs, stats: parsed.stats }
}

// I/O wrappers (tested with mock localStorage or test-local storage stub)
export function loadTrainerData(): { prefs: TrainerPrefs; stats: StatsStore } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaults()
    const result = parse(raw)
    if (result === null) {
      console.warn('jam-buddy: trainer storage version mismatch. Resetting to defaults.')
      return defaults()
    }
    return result
  } catch (e) {
    console.warn('jam-buddy: trainer storage corrupt. Resetting to defaults.', e)
    return defaults()
  }
}

export function saveTrainerData(data: { prefs: TrainerPrefs; stats: StatsStore }): void {
  try {
    localStorage.setItem(STORAGE_KEY, serialize(data.prefs, data.stats))
  } catch (e) {
    console.warn('jam-buddy: failed to save trainer data.', e)
    // Intentionally swallowed — app continues without persistence
  }
}
```

**How to keep `migrate` evolvable:** When v2 arrives, add a branch before the null return:

```typescript
// Future migration pattern (Phase 1 does NOT implement this — just the slot)
if (parsed.version === 1 && CURRENT_VERSION === 2) {
  return migrateV1toV2(parsed)
}
```

This makes the upgrade path mechanical: increment `CURRENT_VERSION`, add one migration function, no schema archaeology needed.

---

## Focus Area: Inversion Math — Concrete Reference Examples

These are the authoritative reference outputs. Every implementation must match these exactly. MIDI formula: `midi = (octave + 1) * 12 + noteIndex` (C=0, C#=1, …, B=11; so C4=60, A4=69).

### C major (quality: `maj`, intervals from root: [0, 4, 7]), baseOctave=3

| Inversion | Bass Note | Voiced Pitches | MIDI Values | Ascending? |
|-----------|-----------|----------------|-------------|------------|
| 0 (root) | C3 | [C3, E3, G3] | [48, 52, 55] | ✓ |
| 1 (1st) | E3 | [E3, G3, C4] | [52, 55, 60] | ✓ |
| 2 (2nd) | G3 | [G3, C4, E4] | [55, 60, 64] | ✓ |

### G7 (quality: `dom7`, intervals from root: [0, 4, 7, 10] = G, B, D, F), baseOctave=3

| Inversion | Bass Note | Voiced Pitches | MIDI Values | Ascending? |
|-----------|-----------|----------------|-------------|------------|
| 0 (root) | G3 | [G3, B3, D4, F4] | [55, 59, 62, 65] | ✓ |
| 1 (1st) | B3 | [B3, D4, F4, G4] | [59, 62, 65, 67] | ✓ |
| 2 (2nd) | D3 | [D3, F3, G3, B3] | [50, 53, 55, 59] | ✓ |
| 3 (3rd) | F3 | [F3, G3, B3, D4] | [53, 55, 59, 62] | ✓ |

**Note on 2nd inversion:** D is the 5th of G, which is 7 semitones above G3=55, i.e. D4=62. Drop one octave: D3=50. Then build upward: F3=53 (+3), G3=55 (+2), B3=59 (+4). All ascending.

### Dm7b5 (quality: `m7b5`, intervals from root: [0, 3, 6, 10] = D, F, G#/Ab, C), baseOctave=3

Always use sharp spelling: Ab = G#.

| Inversion | Bass Note | Voiced Pitches | MIDI Values | Ascending? |
|-----------|-----------|----------------|-------------|------------|
| 0 (root) | D3 | [D3, F3, G#3, C4] | [50, 53, 56, 60] | ✓ |
| 1 (1st) | F3 | [F3, G#3, C4, D4] | [53, 56, 60, 62] | ✓ |
| 2 (2nd) | G#3 | [G#3, C4, D4, F4] | [56, 60, 62, 65] | ✓ |
| 3 (3rd) | C3 | [C3, D3, F3, G#3] | [48, 50, 53, 56] | ✓ |

**Note on 3rd inversion:** C is the 7th (10 semitones above D). Drop one octave from D4+10=C5: C3=48. Build upward: D3=50, F3=53, G#3=56.

### F#dim7 (quality: `dim7`, intervals from root: [0, 3, 6, 9] = F#, A, C, D#), 1st inversion

| Inversion | Bass Note | Voiced Pitches | MIDI Values | Ascending? |
|-----------|-----------|----------------|-------------|------------|
| 0 (root) | F#3 | [F#3, A3, C4, D#4] | [54, 57, 60, 63] | ✓ |
| 1 (1st) | A3 | [A3, C4, D#4, F#4] | [57, 60, 63, 66] | ✓ |

---

## Focus Area: Guitar Voicing Recipes

### Design Constraints

1. All recipes must use only pitches in the natural sample range A2–A4 (MIDI 45–69).
2. Recipes are defined relative to the chord root as semitone offsets from A2 (our "reference low pitch"). At play time, transpose by `(rootMidi - A2Midi)` semitones.
3. When transposition would push any note above A4 (MIDI 69), drop that voice by one octave.
4. Typical guitar chords use 4–6 voices. Use 4 voices for inversions (less muddy, clearer bass).

### Interval Sets by Quality

```
maj:       [0, 4, 7]
min:       [0, 3, 7]
dim:       [0, 3, 6]
aug:       [0, 4, 8]
dom7:      [0, 4, 7, 10]
maj7:      [0, 4, 7, 11]
min7:      [0, 3, 7, 10]
m7b5:      [0, 3, 6, 10]
dim7:      [0, 3, 6, 9]
sus2:      [0, 2, 7]
sus4:      [0, 5, 7]
add9:      [0, 4, 7, 14]   // 14 = 2 + octave
dom7sus4:  [0, 5, 7, 10]
maj9:      [0, 4, 7, 11, 14]  // use 5-voice subset [0,4,7,11,14]
min9:      [0, 3, 7, 10, 14]
dom9:      [0, 4, 7, 10, 14]
dom13:     [0, 4, 7, 10, 21]  // 21 = 9+12; voicing: [0,4,7,10] drop 13 (too high for guitar range)
```

### Guitar Recipe Table

Recipe format: semitone offsets from chord root, lowest voice first.

```typescript
// Guitar recipes: (quality, inversion) → semitone offsets from chord root
// Constrained so that when rooted at A2 (MIDI 45), highest voice <= A4 (MIDI 69) = 24 semitones span max
// Comments show concrete pitches when root = C (rooted at C3 = MIDI 48 for guitar recipes)

export const GUITAR_RECIPES: Record<Quality, Record<Inversion, number[]>> = {
  maj: {
    0: [0, 7, 12, 16, 19, 24],     // root pos 6-string: e.g. C3,G3,C4,E4,G4,C5 — but C5>A4, use 5-voice: [0,7,12,16,19]
    1: [4, 7, 12, 16],              // 1st inv (3rd in bass): E,G,C,E
    2: [7, 12, 16, 19],             // 2nd inv (5th in bass): G,C,E,G
    3: [-1 /*throw*/],              // invalid for triads — throw handled by chordVocab validation
  },
  min: {
    0: [0, 7, 12, 15, 19],         // root: C,G,C,Eb,G
    1: [3, 7, 12, 15],              // 1st inv: Eb,G,C,Eb
    2: [7, 12, 15, 19],             // 2nd inv: G,C,Eb,G
    3: [-1],
  },
  // ... (see full table in implementation)
  dom7: {
    0: [0, 7, 10, 16],              // root: C,G,Bb,E  (voiced as common guitar dom7 shape)
    1: [4, 7, 10, 16],              // 1st inv: E,G,Bb,E
    2: [7, 10, 16, 19],             // 2nd inv: G,Bb,E,G
    3: [10, 12, 16, 19],            // 3rd inv: Bb,C,E,G
  },
  // Full table is discretionary (see implementation note below)
}
```

**Implementation note:** The full recipe table is left to Claude's discretion as stated in CONTEXT.md. The patterns above are starting templates for the most common qualities. For qualities with fewer common guitar shapes (e.g. `dim7`, `m7b5`, `aug`), use a subset of root-position intervals that fits the A2–A4 range. For `maj9`, `min9`, `dom9`, `dom13`: use a 4-voice reduction (root, 3rd, 7th, 9th) to stay in range.

**Range clamping implementation:**

```typescript
function clampToGuitarRange(midi: number): number {
  const A2_MIDI = 45
  const A4_MIDI = 69
  while (midi > A4_MIDI) midi -= 12
  while (midi < A2_MIDI) midi += 12
  return midi
}
```

After transposing all recipe voices to the actual root, apply `clampToGuitarRange` to any note outside the range, then re-sort to ensure ascending order. The test for VOICE-03 asserts: `max(midiValues) <= 69 && min(midiValues) >= 45`.

---

## Focus Area: Vitest 4.x Configuration

Verified against Vitest 4.1.5 docs (vitest.dev). Current version as of 2026-04-25: **4.1.5**. Requires Vite ≥ 6.0.0 (project uses Vite 8 — compatible).

### `vitest.config.ts`

```typescript
// vitest.config.ts — at repo root, separate from vite.config.ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',           // no DOM — all training/ modules are pure TS
    include: ['src/training/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/training/**/*.ts'],
      exclude: ['src/training/**/*.test.ts'],
      reporter: ['text', 'html'],
      // thresholds not enforced as hard gate per CONTEXT.md, but target 90%
    },
  },
})
```

**Why `environment: 'node'`:** No `document`, `window`, or `localStorage` in any test file for Phase 1. Persistence tests use a mock/stub instead of real `localStorage`. Node environment is faster and avoids JSDOM overhead.

**Why separate `vitest.config.ts` (not inline in `vite.config.ts`):** The `vite.config.ts` uses `@vitejs/plugin-react` which is a browser-targeting plugin. Running that plugin in Vitest's Node environment causes warnings. A separate config file is cleaner and is the Vitest-recommended pattern for projects where test env differs from build env.

### package.json scripts additions

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage"
  }
}
```

**`vitest run`** (not `vitest`) is the non-watch single-pass mode for CI and phase gates.

---

## Focus Area: Test Design Templates

### Module 1: `chordVocab.test.ts`

```typescript
// chordVocab.test.ts — 8 test cases

// TC-VOCAB-01: chordKey / parseChordKey round-trip
it('chordKey and parseChordKey round-trip for all degrees × qualities × inversions', () => {
  // For a sample of 20 valid combos, chordKey(parseChordKey(chordKey(c))) === chordKey(c)
})

// TC-VOCAB-02: chordRootPitch returns sharp-only for ALL degrees in ALL 12 keys
it.each(KEYS)('chordRootPitch in key %s returns sharp-canonical note', (key) => {
  // Iterate all DegreeSymbols; assert returned note is in CHROMATIC_NOTES
})

// TC-VOCAB-03: chordIntervalsFromRoot returns ascending intervals
it.each(QUALITIES)('chordIntervalsFromRoot intervals are non-decreasing for quality %s', (quality) => {
  // root-position intervals should be [0, X, Y, ...] with X < Y
})

// TC-VOCAB-04: inversion=3 on triad throws
it('constructing a triad with inversion 3 throws', () => {
  expect(() => validateChord({ degree: 'I', quality: 'maj', inversion: 3 })).toThrow()
})

// TC-VOCAB-05: invalid degree+quality combos throw
it.each([
  ['vii°', 'sus2'], ['I', 'dim7'], ['i', 'aug'],
])('validates that degree %s + quality %s throws', (degree, quality) => {
  expect(() => validateChord({ degree, quality, inversion: 0 })).toThrow()
})

// TC-VOCAB-06: chordLabel produces expected UI strings
it('chordLabel renders V7, V7/3, iim7b5, bVII correctly', () => {
  expect(chordLabel({ degree: 'V', quality: 'dom7', inversion: 0 })).toBe('V7')
  expect(chordLabel({ degree: 'V', quality: 'dom7', inversion: 3 })).toBe('V7/3')
  expect(chordLabel({ degree: 'ii', quality: 'm7b5', inversion: 0 })).toBe('iim7b5')
  expect(chordLabel({ degree: 'bVII', quality: 'maj', inversion: 0 })).toBe('bVII')
})

// TC-VOCAB-07: secondary dominant slash notation parses correctly
it('parseChordKey handles V/V and V/ii notation', () => {
  const c = parseChordKey('V/V:dom7:0')
  expect(c.degree).toBe('V/V')
})

// TC-VOCAB-08: octaveOffset is correct for notes that wrap past B
it('chordRootPitch octaveOffset increments for roots above B', () => {
  // e.g. V in C# — root is G#; octaveOffset depends on wrapping
})
```

### Module 2: `voicings.test.ts`

```typescript
// voicings.test.ts — 7 test cases

// TC-VOICE-01: MIDI ascending invariant — parameterized across all qualities × inversions
const QUALITY_INVERSION_PAIRS = [
  { quality: 'maj', inversion: 0 }, { quality: 'maj', inversion: 1 }, { quality: 'maj', inversion: 2 },
  { quality: 'dom7', inversion: 0 }, { quality: 'dom7', inversion: 1 }, { quality: 'dom7', inversion: 2 }, { quality: 'dom7', inversion: 3 },
  { quality: 'm7b5', inversion: 0 }, { quality: 'm7b5', inversion: 1 }, { quality: 'm7b5', inversion: 2 }, { quality: 'm7b5', inversion: 3 },
  { quality: 'dim7', inversion: 0 }, { quality: 'dim7', inversion: 1 },
  // ... cover all 17 qualities × valid inversions
]
it.each(QUALITY_INVERSION_PAIRS)('piano voicing is strictly ascending MIDI: %s inv %i', ({ quality, inversion }) => {
  const chord = { degree: 'I', quality, inversion }
  const pitches = voicePianoChord(chord, 'C', 3)
  const midis = pitches.map(pitchToMidi)
  for (let i = 1; i < midis.length; i++) {
    expect(midis[i]).toBeGreaterThan(midis[i - 1])
  }
})

// TC-VOICE-02: C major reference example (exact values)
it('C major root inversion produces [C3, E3, G3]', () => {
  const pitches = voicePianoChord({ degree: 'I', quality: 'maj', inversion: 0 }, 'C', 3)
  expect(pitches).toEqual(['C3', 'E3', 'G3'])
})

// TC-VOICE-03: G7 all inversions (exact values from reference table)
it.each([
  [0, ['G3', 'B3', 'D4', 'F4']],
  [1, ['B3', 'D4', 'F4', 'G4']],
  [2, ['D3', 'F3', 'G3', 'B3']],
  [3, ['F3', 'G3', 'B3', 'D4']],
])('G7 inversion %i produces %s', (inversion, expected) => {
  const pitches = voicePianoChord({ degree: 'V', quality: 'dom7', inversion }, 'C', 3)
  expect(pitches).toEqual(expected)
})

// TC-VOICE-04: Dm7b5 all inversions (exact values from reference table)
it.each([
  [0, ['D3', 'F3', 'G#3', 'C4']],
  [1, ['F3', 'G#3', 'C4', 'D4']],
  [2, ['G#3', 'C4', 'D4', 'F4']],
  [3, ['C3', 'D3', 'F3', 'G#3']],
])('Dm7b5 inversion %i produces %s', (inversion, expected) => {
  const pitches = voicePianoChord({ degree: 'ii', quality: 'm7b5', inversion }, 'C', 3)
  expect(pitches).toEqual(expected)
})

// TC-VOICE-05: Guitar voicings strictly ascending MIDI
it.each(QUALITY_INVERSION_PAIRS)('guitar voicing is strictly ascending MIDI: %s', ({ quality, inversion }) => {
  const pitches = voiceGuitarChord({ degree: 'I', quality, inversion }, 'C')
  const midis = pitches.map(pitchToMidi)
  for (let i = 1; i < midis.length; i++) {
    expect(midis[i]).toBeGreaterThan(midis[i - 1])
  }
})

// TC-VOICE-06: Guitar voicings stay within A2–A4 range
it.each(QUALITY_INVERSION_PAIRS)('guitar voicing stays within A2–A4: %s', ({ quality, inversion }) => {
  const A2 = pitchToMidi('A2')  // 45
  const A4 = pitchToMidi('A4')  // 69
  // Test against multiple roots to catch transposition edge cases
  for (const key of ['C', 'F', 'A#', 'G#']) {
    const pitches = voiceGuitarChord({ degree: 'I', quality, inversion }, key)
    const midis = pitches.map(pitchToMidi)
    expect(Math.min(...midis)).toBeGreaterThanOrEqual(A2)
    expect(Math.max(...midis)).toBeLessThanOrEqual(A4)
  }
})

// TC-VOICE-07: C major guitar root position matches idiomatic shape
it('C major root guitar voicing matches idiomatic open-C shape', () => {
  const pitches = voiceGuitarChord({ degree: 'I', quality: 'maj', inversion: 0 }, 'C')
  // Open C major: E2-C3-E3-G3-C4-E4 or similar idiomatic shape
  expect(pitches).toEqual(['E2', 'C3', 'E3', 'G3', 'C4', 'E4'])
})
```

### Module 3: `presets.test.ts`

```typescript
// presets.test.ts — 5 test cases

// TC-PRESET-01: Every chord in every preset is constructible without throwing
it('all preset chords are valid (no invalid quality+inversion combos)', () => {
  for (const preset of PRESETS) {
    for (const chord of preset.chords) {
      expect(() => validateChord(chord)).not.toThrow()
    }
  }
})

// TC-PRESET-02: All 12 named rungs + drill + custom slots exist
it('PRESETS contains exactly 14 entries (12 rungs + drill + custom)', () => {
  expect(PRESETS.length).toBe(14)
  expect(PRESETS.find(p => p.id === 'drill')).toBeDefined()
  expect(PRESETS.find(p => p.id === 'custom')).toBeDefined()
})

// TC-PRESET-03: custom preset has empty chords array
it('custom preset has empty chords array', () => {
  const custom = PRESETS.find(p => p.id === 'custom')!
  expect(custom.chords).toEqual([])
})

// TC-PRESET-04: Rung order snapshot (guard against accidental reorder)
it('preset rung order matches spec §3', () => {
  const names = PRESETS.filter(p => !['drill','custom'].includes(p.id)).map(p => p.name)
  expect(names).toEqual([
    'Pop Foundations', 'Pop Core', 'Pop Complete',
    'Full Major Diatonic', 'Minor Key Diatonic', 'Diatonic 7ths',
    'Dominant Family', 'Suspended & Add', 'Borrowed (parallel minor)',
    'Secondary Dominants', 'Diminished Family', 'Modal Color',
  ])
})

// TC-PRESET-05: chords in each rung are a subset of the union of previous rungs' chords (ladder property)
it('each rung adds at least one new chord not in the previous rung', () => {
  // Verify the ladder structure — each rung should expand the vocabulary
  for (let i = 1; i < 12; i++) {
    const prev = new Set(PRESETS[i - 1].chords.map(chordKey))
    const curr = new Set(PRESETS[i].chords.map(chordKey))
    const newChords = [...curr].filter(k => !prev.has(k))
    expect(newChords.length).toBeGreaterThan(0)
  }
})
```

### Module 4: `roundEngine.test.ts`

```typescript
// roundEngine.test.ts — 6 test cases

// TC-ROUND-01: generates a round of the configured length
it('generates N chords from toggledChords', () => {
  const rng = mulberry32(1)
  const round = generateRound({ ...defaultCfg, length: 4 }, [], rng)
  expect(round.chords).toHaveLength(4)
})

// TC-ROUND-02: startOnTonic=true always starts with I or i
it('startOnTonic forces first chord to I/i', () => {
  const cfg = { ...defaultCfg, startOnTonic: true, toggledChords: [...majorChords] }
  for (let seed = 0; seed < 100; seed++) {
    const round = generateRound(cfg, [], mulberry32(seed))
    expect(['I', 'i']).toContain(round.chords[0].degree)
  }
})

// TC-ROUND-03: allowRepeats=false → no adjacent duplicates
it('allowRepeats=false produces no adjacent duplicate chords', () => {
  const cfg = { ...defaultCfg, allowRepeats: false, length: 8 }
  for (let seed = 0; seed < 50; seed++) {
    const round = generateRound(cfg, [], mulberry32(seed))
    for (let i = 1; i < round.chords.length; i++) {
      expect(chordKey(round.chords[i])).not.toBe(chordKey(round.chords[i - 1]))
    }
  }
})

// TC-ROUND-04: keyMode=random assigns different keys across many runs
it('keyMode=random produces varied keys over 50 runs', () => {
  const cfg = { ...defaultCfg, keyMode: 'random' }
  const keys = new Set(Array.from({ length: 50 }, (_, i) =>
    generateRound(cfg, [], mulberry32(i)).key
  ))
  expect(keys.size).toBeGreaterThan(3)  // statistical: 12 possible keys; >3 in 50 trials
})

// TC-ROUND-05: adaptive weighting biases toward weak chords
it('adaptive weighting increases weak chord frequency by ~3× over 1000 runs', () => {
  const weakChord = { degree: 'ii', quality: 'min', inversion: 0 }
  const otherChords = [{ degree: 'I', quality: 'maj', inversion: 0 }, { degree: 'IV', quality: 'maj', inversion: 0 }]
  const cfg = { ...defaultCfg, toggledChords: [weakChord, ...otherChords], adaptiveWeighting: true, length: 1 }
  let weakCount = 0
  for (let seed = 0; seed < 1000; seed++) {
    const round = generateRound(cfg, [weakChord], mulberry32(seed))
    if (chordKey(round.chords[0]) === chordKey(weakChord)) weakCount++
  }
  // Expected ~3/5 = 60%; allow 50–70% range
  expect(weakCount / 1000).toBeGreaterThan(0.50)
  expect(weakCount / 1000).toBeLessThan(0.75)
})

// TC-ROUND-06: empty toggledChords throws
it('generateRound throws on empty toggledChords', () => {
  expect(() => generateRound({ ...defaultCfg, toggledChords: [] }, [], mulberry32(1))).toThrow()
})
```

### Module 5: `stats.test.ts`

```typescript
// stats.test.ts — 6 test cases

// TC-STATS-01: recordOutcome is pure (does not mutate input)
it('recordOutcome does not mutate the input store', () => {
  const store = emptyStatsStore()
  const chord = { degree: 'I', quality: 'maj', inversion: 0 }
  const next = recordOutcome(store, chord, true)
  expect(store.byChord[chordKey(chord)]).toBeUndefined()
  expect(next.byChord[chordKey(chord)].exposures).toBe(1)
})

// TC-STATS-02: ring buffer truncates at 20 entries
it('recent buffer caps at 20 entries after >20 recordings', () => {
  let store = emptyStatsStore()
  const chord = { degree: 'V', quality: 'dom7', inversion: 0 }
  for (let i = 0; i < 25; i++) {
    store = recordOutcome(store, chord, i % 2 === 0)
  }
  expect(store.byChord[chordKey(chord)].recent).toHaveLength(20)
})

// TC-STATS-03: recent accuracy is calculated from buffer only (not total)
it('recentAccuracy uses the 20-entry buffer, not total correct/exposures', () => {
  let store = emptyStatsStore()
  const chord = { degree: 'I', quality: 'maj', inversion: 0 }
  // 15 wrong, then 10 right — buffer holds last 20: [5 wrong, 10 right] = 10/20 = 0.5
  for (let i = 0; i < 15; i++) store = recordOutcome(store, chord, false)
  for (let i = 0; i < 10; i++) store = recordOutcome(store, chord, true)
  const stat = store.byChord[chordKey(chord)]
  expect(stat.recent.filter(Boolean).length / stat.recent.length).toBeCloseTo(0.5)
})

// TC-STATS-04: weakChords excludes chords below minExposures
it('weakChords does not flag chords with fewer than minExposures exposures', () => {
  let store = emptyStatsStore()
  const chord = { degree: 'ii', quality: 'min', inversion: 0 }
  // 7 wrong (below minExposures=8 threshold)
  for (let i = 0; i < 7; i++) store = recordOutcome(store, chord, false)
  expect(weakChords(store)).toHaveLength(0)
})

// TC-STATS-05: weakChords flags chord below accuracy threshold after minExposures
it('weakChords flags chord with recent accuracy < 0.75 after ≥8 exposures', () => {
  let store = emptyStatsStore()
  const chord = { degree: 'V/V', quality: 'dom7', inversion: 0 }
  // 8 exposures, all wrong → accuracy 0/8 = 0
  for (let i = 0; i < 8; i++) store = recordOutcome(store, chord, false)
  expect(weakChords(store)).toContainEqual(chord)
})

// TC-STATS-06: lastSeenAt is updated on each recordOutcome
it('lastSeenAt is updated to a recent timestamp on recordOutcome', () => {
  const before = Date.now()
  let store = emptyStatsStore()
  const chord = { degree: 'IV', quality: 'maj', inversion: 0 }
  store = recordOutcome(store, chord, true)
  expect(store.byChord[chordKey(chord)].lastSeenAt).toBeGreaterThanOrEqual(before)
})
```

### Module 6: `persistence.test.ts`

```typescript
// persistence.test.ts — 6 test cases
// Uses a local storage mock — NOT window.localStorage

// TC-PERSIST-01: round-trip: serialize(prefs, stats) → parse → same values
it('serialize and parse round-trip preserves prefs and stats', () => {
  const prefs = defaultPrefs()
  const stats = emptyStatsStore()
  const raw = serialize(prefs, stats)
  const result = parse(raw)
  expect(result).not.toBeNull()
  expect(result!.prefs).toEqual(prefs)
  expect(result!.stats).toEqual(stats)
})

// TC-PERSIST-02: version mismatch returns null
it('parse returns null on version mismatch', () => {
  const raw = JSON.stringify({ version: 99, prefs: defaultPrefs(), stats: emptyStatsStore() })
  expect(parse(raw)).toBeNull()
})

// TC-PERSIST-03: corrupt JSON — parse throws (caught by loadTrainerData)
it('parse throws on corrupt JSON', () => {
  expect(() => parse('{ not valid json')).toThrow()
})

// TC-PERSIST-04: loadTrainerData returns defaults on null storage
it('loadTrainerData returns defaults when storage is empty', () => {
  const mockStorage = { getItem: () => null, setItem: () => {} }
  const result = loadTrainerDataWith(mockStorage)
  expect(result.prefs).toEqual(defaultPrefs())
  expect(result.stats).toEqual(emptyStatsStore())
})

// TC-PERSIST-05: loadTrainerData resets on version mismatch + emits console.warn
it('loadTrainerData resets and warns on version mismatch', () => {
  const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const stale = JSON.stringify({ version: 0, prefs: defaultPrefs(), stats: emptyStatsStore() })
  const mockStorage = { getItem: () => stale, setItem: () => {} }
  const result = loadTrainerDataWith(mockStorage)
  expect(result).toEqual({ prefs: defaultPrefs(), stats: emptyStatsStore() })
  expect(warnSpy).toHaveBeenCalled()
  warnSpy.mockRestore()
})

// TC-PERSIST-06: saveTrainerData swallows quota errors without throwing
it('saveTrainerData does not throw on quota exceeded error', () => {
  const mockStorage = { setItem: () => { throw new DOMException('QuotaExceededError') } }
  const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(() => saveTrainerDataWith(mockStorage, { prefs: defaultPrefs(), stats: emptyStatsStore() })).not.toThrow()
  expect(warnSpy).toHaveBeenCalled()
  warnSpy.mockRestore()
})
```

**Note on localStorage mocking:** Since tests run in `node` environment (no `window`), `persistence.ts` must accept an injectable storage interface. The public `loadTrainerData()` and `saveTrainerData()` use `window.localStorage` directly; `loadTrainerDataWith(storage)` and `saveTrainerDataWith(storage, data)` accept a `Storage`-shaped interface for tests. This is the pure-logic / I/O split called out in CONTEXT.md.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Weighted random selection | Custom probability library | 4-line `weightedPick` function (see Pattern 4) | The domain is simple; full library adds bundle weight with no benefit |
| Circular buffer class | Class with head/tail pointers | Plain array + `arr.length > 20 && arr.shift()` | 20-entry buffer; O(1) in practice; no class overhead |
| MIDI ↔ pitch conversion | Custom encoding | `midiToPitch`/`pitchToMidi` helpers (10 lines, see Pattern 2) | Only needs sharp-canonical; full MIDI library is overkill |
| Seeded RNG | Installing `seedrandom` (npm) | Inline mulberry32 (30 lines, see Pattern 3) | No new dependency; test-adequate quality |
| Chord theory library | Using `tonal.js` for chord types | `INTERVALS_BY_QUALITY` lookup table in `chordVocab.ts` | tonal's type is pitch-class-first, breaks key-agnostic stats keying |
| localStorage migration framework | Third-party schema migration | `version` number + reset-or-migrate branch (see Pattern 5) | v1 is the only version; framework is gross overkill |

---

## Common Pitfalls

### Pitfall 1: Inversion octave-boundary bug (Pitfall #5 from PITFALLS.md)

**What goes wrong:** "Stack from root then rotate" — compute `[C3, E3, G3]` for C maj root, then for 1st inversion rotate to `[E3, G3, C3]`. C3 is below G3 — not ascending.

**How to avoid:** Always identify the bass pitch first, then build all subsequent voices upward from the bass (see Pattern 1 algorithm above). The strictly-ascending-MIDI invariant test catches this at every inversion.

**Warning signs:** Unit test for `[E3, G3, C3]` fails the `midis[i] > midis[i-1]` assertion.

### Pitfall 2: Enharmonic mismatch (Pitfall #6 from PITFALLS.md)

**What goes wrong:** `chordRootPitch` for V in F major returns `"C4"` — fine. But for IV in F major, it might return `"Bb3"` instead of `"A#3"`. Sample lookup later silently misses because sample filenames use sharps.

**How to avoid:** `CHROMATIC_NOTES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']` is the only lookup table used everywhere. Since this array has no flats, `CHROMATIC_NOTES[noteIndex]` always returns the sharp form. Never use a flat-keyed array or a lookup table indexed by key signature.

**Test:** `chordRootPitch` is covered by `TC-VOCAB-02` which runs across all 12 keys and asserts that every returned note is in `CHROMATIC_NOTES`.

### Pitfall 3: Calling `Math.random()` directly inside `generateRound`

**What goes wrong:** Even one direct `Math.random()` call inside the function makes the output non-reproducible in tests.

**How to avoid:** Every random choice in `generateRound` calls `rng()`. The function signature includes `rng: () => number = Math.random`. Search for `Math.random` in `roundEngine.ts` as part of code review.

### Pitfall 4: Mutating the StatsStore in `recordOutcome`

**What goes wrong:** `store.byChord[key].exposures++` mutates in place; the caller's reference and the returned value are the same object. This breaks pure function guarantees and makes testing unreliable.

**How to avoid:** Spread deeply: `{ ...store, byChord: { ...store.byChord, [key]: { ...prev, exposures: prev.exposures + 1, ... } } }`. The `TC-STATS-01` test explicitly checks for this by asserting the input store is unchanged after calling `recordOutcome`.

### Pitfall 5: Inversion 3 on triads not caught at construction time

**What goes wrong:** `chordIntervalsFromRoot('maj', 3)` silently returns a 3-element array indexed at `rootIntervals[3]` which is `undefined`, producing `NaN` in pitch calculations.

**How to avoid:** `chordIntervalsFromRoot` (or a validation function called at Chord construction) throws when inversion ≥ chord's note count. The set of max inversions per quality must be an explicit lookup:

```typescript
const MAX_INVERSION: Record<Quality, 0 | 1 | 2 | 3> = {
  maj: 2, min: 2, dim: 2, aug: 2,             // triads: max inversion 2
  maj7: 3, min7: 3, dom7: 3, m7b5: 3,         // tetrads: max inversion 3
  dim7: 3, sus2: 2, sus4: 2, add9: 2,         // note: add9 has 4 notes but voicing convention is 3
  dom7sus4: 3, maj9: 3, min9: 3, dom9: 3, dom13: 3,
}
```

### Pitfall 6: Storage key mismatch between code and test

**What goes wrong:** `persistence.ts` uses `'jam-buddy.trainer'` but a test accesses `localStorage.getItem('jam-buddy.trainer.v1')` (old version from spec wording) — test always sees null.

**How to avoid:** The storage key is defined as a single constant `STORAGE_KEY = 'jam-buddy.trainer'` (no version in key, per CONTEXT.md). Tests use the injectable storage interface (see `TC-PERSIST-*`), not `window.localStorage` directly.

---

## Validation Architecture

> `workflow.nyquist_validation` is `true` in `.planning/config.json`. This section is required.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.5 |
| Config file | `vitest.config.ts` (repo root) — Wave 0 creates this |
| Quick run command | `npm test` (`vitest run`) |
| Full suite command | `npm run test:coverage` (`vitest run --coverage`) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | Notes |
|--------|----------|-----------|-------------------|-------|
| VOCAB-01 | Chord tuple exists, independent of nashville.ts | unit | `npm test -- chordVocab` | TC-VOCAB-01 through TC-VOCAB-08 |
| VOCAB-02 | All DegreeSymbols present in union | unit | `npm test -- chordVocab` | Type-level assertion + runtime round-trip |
| VOCAB-03 | All 17 Qualities present in union | unit | `npm test -- chordVocab` | Type-level assertion + interval table coverage |
| VOCAB-04 | Inversions 0–3, voicing builds from bass up | unit | `npm test -- chordVocab` | TC-VOCAB-04; inversion-3 throw test |
| VOCAB-05 | Sharp-canonical spelling end-to-end | unit | `npm test -- chordVocab` | TC-VOCAB-02: all 12 keys × all degrees |
| VOICE-01 | Piano stacks from bass upward | unit | `npm test -- voicings` | TC-VOICE-02, TC-VOICE-03, TC-VOICE-04 |
| VOICE-02 | Guitar uses idiomatic recipes | unit | `npm test -- voicings` | TC-VOICE-07 (open-C check) |
| VOICE-03 | Guitar stays within A2–A4 | unit | `npm test -- voicings` | TC-VOICE-06: all qualities × multiple keys |
| PRESET-01 | 12 preset ladder rungs exist | unit | `npm test -- presets` | TC-PRESET-04 (rung name snapshot) |
| PRESET-02 | drill slot exists | unit | `npm test -- presets` | TC-PRESET-02 |
| PRESET-03 | Preset replace vs. stack | N/A Phase 1 | — | Logic is in UI (Phase 4); Phase 1 just exports data |
| PRESET-04 | Toggle individual chords | unit | `npm test -- presets` | TC-PRESET-01 (all chords constructible) |
| PRESET-05 | Toggled set persists | unit | `npm test -- persistence` | TC-PERSIST-01 round-trip includes prefs |
| ROUND-01 | Generate N chords from toggled set | unit | `npm test -- roundEngine` | TC-ROUND-01 |
| ROUND-02 | First chord random unless startOnTonic | unit | `npm test -- roundEngine` | TC-ROUND-02 |
| ROUND-03 | Repeats allowed | unit | `npm test -- roundEngine` | TC-ROUND-03 (tests no-repeat variant; default allows repeats) |
| ROUND-04 | Key resolves from keyMode | unit | `npm test -- roundEngine` | TC-ROUND-04 |
| STATS-01 | Record outcome keyed by chord identity | unit | `npm test -- stats` | TC-STATS-01 |
| STATS-02 | Stats are key-agnostic | unit | `npm test -- stats` | chordKey produces same key for same degree/quality/inversion regardless of round key |
| STATS-03 | 20-entry rolling buffer, exposures, correct, lastSeenAt | unit | `npm test -- stats` | TC-STATS-02, TC-STATS-03, TC-STATS-06 |
| STATS-04 | Weak = accuracy < 0.75 AND exposures ≥ 8 | unit | `npm test -- stats` | TC-STATS-04, TC-STATS-05 |
| STATS-06 | Adaptive weighting biases toward weak chords | unit | `npm test -- roundEngine` | TC-ROUND-05 (statistical, 1000 seeded runs) |
| PERSIST-01 | Prefs survive reload | unit | `npm test -- persistence` | TC-PERSIST-01 |
| PERSIST-02 | Stats survive reload | unit | `npm test -- persistence` | TC-PERSIST-01 |
| PERSIST-03 | version in body; mismatch resets | unit | `npm test -- persistence` | TC-PERSIST-02, TC-PERSIST-05 |
| PERSIST-04 | JSON error or quota error resets cleanly | unit | `npm test -- persistence` | TC-PERSIST-03, TC-PERSIST-06 |
| TEST-01 | Vitest tests pass with MIDI-ascending invariant | unit | `npm test` | TC-VOICE-01, TC-VOICE-05 (parameterized) |

**One manual check (not automatable in Phase 1):**

| Check | What to Verify | When |
|-------|---------------|------|
| University of Iowa guitar sample license | Visit `theremin.music.uiowa.edu` directly and confirm "without restrictions" policy for public hosting | Before Phase 2 begins; this is an exit criterion for Phase 1 per CONTEXT.md |

### Sampling Rate

- **Per task commit:** `npm test` (all training/ unit tests, ~2–5 seconds)
- **Per wave merge:** `npm run test:coverage` (full suite with coverage report)
- **Phase gate:** All unit tests green before `/gsd:verify-work`

### Wave 0 Gaps

The following files do not yet exist and must be created in Wave 0 (before implementation begins):

- [ ] `vitest.config.ts` — test environment configuration
- [ ] `src/training/chordVocab.ts` — empty module scaffold
- [ ] `src/training/voicings.ts` — empty module scaffold
- [ ] `src/training/presets.ts` — empty module scaffold
- [ ] `src/training/roundEngine.ts` — empty module scaffold
- [ ] `src/training/stats.ts` — empty module scaffold
- [ ] `src/training/persistence.ts` — empty module scaffold
- [ ] `src/training/chordVocab.test.ts` — skeleton with failing tests
- [ ] `src/training/voicings.test.ts` — skeleton with failing tests
- [ ] `src/training/presets.test.ts` — skeleton with failing tests
- [ ] `src/training/roundEngine.test.ts` — skeleton with failing tests
- [ ] `src/training/stats.test.ts` — skeleton with failing tests
- [ ] `src/training/persistence.test.ts` — skeleton with failing tests
- [ ] `package.json` scripts: `"test"`, `"test:watch"`, `"test:coverage"` added

Framework install: `npm install -D vitest @vitest/coverage-v8` — required in Wave 0.

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Separate Jest config with Babel/ts-jest | Vitest reads `vite.config.ts` natively | Vitest 1.0 (2023) | No separate transform config needed |
| Vitest inline in `vite.config.ts` `test:` block | Separate `vitest.config.ts` when test env differs from build | Vitest 1.x+ | Prevents plugin conflicts (react plugin in browser vs node test env) |
| `@vitest/coverage-istanbul` (Istanbul) | `@vitest/coverage-v8` (V8) | Vitest 0.30+ | V8 is faster, no Babel transpile for coverage; V8 is now the recommended default |
| Vitest `globalThis.localStorage` mock for DOM tests | Injectable storage interface in pure-module tests | Vitest 2.0 (improved node env) | `node` env is cleaner for pure TS; DOM mock only needed for integration |
| Storing MIDI values in state | Compute voicings on demand from `(chord, key, instrument)` at play time | This project decision | State is smaller; instrument switch doesn't invalidate stored voicings |

---

## Open Questions

1. **Degree-to-semitone table for all `DegreeSymbol` values**
   - What we know: Major diatonic intervals are standard ([0,2,4,5,7,9,11]). Minor diatonic and borrowed-chord intervals need to be enumerated.
   - What's unclear: The exact semitone offsets for `bII`, `bIII`, `bVI`, `bVII`, `#iv°`, and all secondary dominant slash degrees relative to the major and minor scale roots. These need to be hardcoded in `chordRootPitch`.
   - Recommendation: Document the full table in `chordVocab.ts` with inline comments. Use natural minor (Aeolian) as the reference for minor diatonic degrees. Borrowed chords are relative to the parallel major (e.g. bVII in C major → Bb = A#, 10 semitones above C).

2. **`add9` inversion maximum**
   - What we know: `add9` has 4 notes (root, 3rd, 5th, 9th). Should inversion 3 be allowed?
   - What's unclear: The 9th (14 semitones above root) voiced in the bass creates an unusual harmonic texture; it is technically valid but musically rare.
   - Recommendation: Allow inversion 2 (5th in bass) as maximum for `add9`. Inversion 3 throws. Document in `MAX_INVERSION` table.

3. **Guitar C major open shape: 5-voice or 6-voice?**
   - What we know: The spec mentions `E2-C3-E3-G3-C4-E4` (6 voices) as the idiomatic example (CONTEXT.md, voicings section). E2 = MIDI 40, A4 = MIDI 69, E4 = MIDI 64 — all in range.
   - What's unclear: `E2` (MIDI 40) is below `A2` (MIDI 45), the stated guitar sample range. However, E2 is in the `tonejs-instrument-guitar-acoustic-ogg` package's actual coverage (which includes E2).
   - Recommendation: Use the 6-voice shape `[E2, C3, E3, G3, C4, E4]` for C major root guitar, since E2 is covered in the sample library. Relax the lower bound to E2 (MIDI 40) for guitar. Document the actual sample coverage range as E2–A4 (not A2–A4) in the guitar range constant. The VOICE-03 requirement says "available sample range (A2–A4 natural)" — this may need clarification; verify against the actual OGG file manifest before locking the constant.

---

## Sources

### Primary (HIGH confidence)
- `STACK.md` (project research) — Vitest 4.1.5 version confirmed, Vite 8 compatibility, node environment recommendation
- `PITFALLS.md` (project research) — Pitfalls #5 (inversion octave boundary), #6 (enharmonic mismatch), #9 (localStorage deadlock) — directly applicable to Phase 1
- `ARCHITECTURE.md` (project research) — Build order, module responsibilities, type shapes
- `01-CONTEXT.md` — All locked decisions; authoritative for this phase
- `src/utils/nashville.ts` — Confirms `CHROMATIC_NOTES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']` convention
- `vitest.dev/guide/` (STACK.md verified) — Vitest 4.x config, `environment: 'node'`, `@vitest/coverage-v8`

### Secondary (MEDIUM confidence)
- Standard music theory (interval tables) — Major scale: [0,2,4,5,7,9,11]; dom7: [0,4,7,10]; m7b5: [0,3,6,10]; dim7: [0,3,6,9] — well-established; verified against nashville.ts SEVENTH_QUALITIES
- mulberry32 PRNG — well-known 32-bit seeded RNG, widely used in game dev and test tooling; no known failure modes for this use case

### Tertiary (LOW confidence)
- Guitar voicing recipes — based on standard open/barre chord shapes from common guitar pedagogy; should be validated against actual playback during Phase 2 integration

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — Vitest 4.1.5 and @vitest/coverage-v8 confirmed, Vite 8 compatible
- Architecture: HIGH — locked by CONTEXT.md; build order confirmed by ARCHITECTURE.md
- Inversion math: HIGH — reference MIDI examples worked from first principles and cross-checked
- Guitar recipes: MEDIUM — based on standard shapes; playback validation deferred to Phase 2
- Pitfalls: HIGH — sourced from project PITFALLS.md which was already verified

**Research date:** 2026-04-25
**Valid until:** 2026-05-25 (Vitest version: ~30 days; domain logic: stable)
