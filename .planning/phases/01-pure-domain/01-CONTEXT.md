# Phase 1: Pure Domain — Context

**Gathered:** 2026-04-25
**Status:** Ready for planning
**Source:** Derived from `docs/superpowers/specs/2026-04-25-chord-recognition-trainer-design.md` (approved by user) and `.planning/research/SUMMARY.md` refinements

<domain>
## Phase Boundary

Build the entire `src/training/` subsystem as pure TypeScript with zero React or audio dependencies. Every module is unit-testable with Vitest. By end of phase: `vitest run` passes; sharp-canonical pitch spelling and version-in-body localStorage are locked; the `Chord` value type is the stable contract every later phase depends on.

**In-scope modules:**
- `src/training/chordVocab.ts`
- `src/training/voicings.ts`
- `src/training/presets.ts`
- `src/training/roundEngine.ts`
- `src/training/stats.ts`
- `src/training/persistence.ts`
- Vitest config + skeleton tests for each module
- npm devDependency additions: `vitest`, `@vitest/coverage-v8`

**Out of phase (later):**
- Any React component
- Any Tone.js / audio code (deferred to Phase 2 sampler engine)
- `samples.ts` (manifest is part of Phase 2)
- `useSamplerEngine`, `useTrainerState` (Phases 2 and 3)

</domain>

<decisions>
## Implementation Decisions (locked from spec + research)

### Chord vocabulary (`chordVocab.ts`)

- **DegreeSymbol** is a string-literal union covering: major diatonic (`I`, `ii`, `iii`, `IV`, `V`, `vi`, `vii°`), minor diatonic (`i`, `ii°`, `III`, `iv`, `v`, `VI`, `VII`), borrowed flats (`bII`, `bIII`, `bVI`, `bVII`), sharp diminished (`#iv°`), secondary dominants (`V/ii`, `V/iii`, `V/IV`, `V/V`, `V/vi`).
- **Quality** is a string-literal union covering: `maj`, `min`, `dim`, `aug`, `maj7`, `min7`, `dom7`, `m7b5`, `dim7`, `maj9`, `min9`, `dom9`, `dom13`, `sus2`, `sus4`, `add9`, `dom7sus4`.
- **Inversion** is `0 | 1 | 2 | 3` — `3` valid only for tetrads (7th chords and above). Constructing a triad with inversion `3` throws.
- **Chord** = `{ degree: DegreeSymbol; quality: Quality; inversion: Inversion }`.
- **chordKey(c)** returns a stable string e.g. `"V:dom7:1"`. **parseChordKey** is its inverse. They round-trip.
- **chordLabel(c)** returns the UI string e.g. `"V7"`, `"V7/3"`, `"iim7b5"`, `"bVII"`.
- **chordRootPitch(key, degree)** returns `{ note: string, octaveOffset: number }` with the root note in the given key. **Always sharp-spelled** (never `Bb`, `Eb`, `Ab`, `Db`, `Gb`). This is load-bearing because sample libraries key on sharp spellings.
- **chordIntervalsFromRoot(quality, inversion)** returns the semitone offsets for the chord, ordered low-to-high *from the bass pitch*. The bass is determined by inversion: root inv → root in bass; 1st inv → 3rd in bass; 2nd inv → 5th in bass; 3rd inv → 7th in bass. Voicing is built upward from that bass pitch — never "stack from root and rotate."
- **Invalid combinations throw at construction time** (e.g. attempting `(vii°, sus2, 0)`). The set of valid `(quality, inversion)` combos per `quality` is enumerated.

### Voicings (`voicings.ts`)

- `voiceChord(chord, key, instrument, baseOctave) → string[]` returns absolute pitch strings like `["E2", "C3", "E3", "G3", "C4", "E4"]`.
- Piano: stack notes upward from the bass (per inversion) using `chordIntervalsFromRoot`.
- Guitar: idiomatic recipe table per `(quality, inversion)`. Recipes are concrete pitch arrays *relative to the chord root*, then transposed to the actual root.
- Guitar voicings stay within **A2–A4 natural sample range** to avoid pitch-shift artifacts. If a transposition would push the highest voice above A4, drop the top octave or substitute the closest in-range recipe.
- Every test asserts the returned array is **strictly ascending in MIDI pitch number** — this catches inversion octave-boundary bugs.

### Presets (`presets.ts`)

- `Preset = { id: string; name: string; chords: Chord[]; newlyAdded?: Chord[] }` — `newlyAdded` is optional metadata for UI highlighting per rung.
- Hardcoded `PRESETS: Preset[]` with the 12 ladder rungs from spec §3 + an `id: "drill"` placeholder (computed at runtime by the UI from stats — Phase 1 just exposes the slot) + an `id: "custom"` (empty `chords` array — UI sandbox).
- Every chord in every preset must be constructible without throwing — covered by a unit test that iterates all presets.

### Round engine (`roundEngine.ts`)

- `RoundConfig` = `{ toggledChords: Chord[]; length: number; keyMode: 'fixed' | 'random'; fixedKey: string; adaptiveWeighting: boolean; allowRepeats: boolean; startOnTonic: boolean }`.
- `Round` = `{ key: string; chords: Chord[] }`.
- `generateRound(cfg, weakChords, rng?)` — `rng` is an injected `() => number` for seedability in tests. Production passes `Math.random`.
- First chord: random from `toggledChords`, unless `startOnTonic === true` then forced to `I` (major key) or `i` (minor key) — present in `toggledChords` precondition.
- Repeats: when `allowRepeats === true` (default), adjacent repeats permitted. When `false`, the next chord is sampled from `toggledChords \ {previous}`.
- Adaptive weighting: when on, weak chords (passed in by caller) get a multiplied selection weight (suggested 2x–3x). When off, uniform.
- Key resolution: `keyMode === 'fixed'` → `fixedKey`; `keyMode === 'random'` → uniform pick from `KEYS`.
- Empty `toggledChords` → throw with explicit error.

### Stats (`stats.ts`)

- All functions pure (return new store, never mutate).
- `ChordStat = { exposures: number; correct: number; recent: boolean[]; lastSeenAt: number }`.
- `StatsStore = { byChord: Record<string, ChordStat>; version: 1 }`.
- `recordOutcome(store, chord, correct)` — keys by `chordKey(chord)`. Increments exposures and (if correct) correct. Pushes outcome to `recent` ring buffer; truncates from the front when `recent.length > 20`. Updates `lastSeenAt` to `Date.now()`.
- `weakChords(store, threshold = 0.75, minExposures = 8)` — returns `Chord[]` for which `recent` accuracy < threshold AND total `exposures >= minExposures`.
- Stats are **key-agnostic** (the same `chordKey` regardless of round key).

### Persistence (`persistence.ts`)

- Single localStorage key: `jam-buddy.trainer` (stable — version lives in body, not key).
- Body has top-level `version: 1` field; mismatch → reset to defaults + `console.warn`.
- Two persisted shapes:
  - `TrainerPrefs` — toggled chord set, instrument, tonic mode, key mode, fixed key, length, tempo, adaptive flag, start-on-tonic flag.
  - `StatsStore`.
- `loadTrainerData()` returns `{ prefs: TrainerPrefs; stats: StatsStore }`. On JSON parse error or quota error, returns defaults + `console.warn` — never throws.
- `saveTrainerData(data)` writes the merged object. On quota error, `console.warn` and continue (don't throw).
- All localStorage I/O isolated here; no other module touches `window.localStorage` directly.
- Pure-logic core (`migrate`, `parse`, `serialize`) split from the I/O wrappers so unit tests don't need a DOM.

### Sharp-canonical spelling (load-bearing decision)

`CHROMATIC_NOTES` (in `chordVocab.ts`) is locked as `['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']`. Every pitch returned anywhere in this subsystem uses this spelling. The existing `src/utils/nashville.ts` already uses sharp-canonical — same convention. This is locked because the Salamander piano sample manifest and the `tonejs-instrument-guitar-acoustic-ogg` manifest both key on sharp spellings.

### Test scaffolding

- Add `vitest` + `@vitest/coverage-v8` as devDependencies.
- `vitest.config.ts` configures the `node` environment (no DOM needed for any pure-domain test).
- Co-locate tests as `chordVocab.test.ts` etc. next to the modules.
- Add an `npm test` script alongside the existing `npm run dev/build/lint`.

### Claude's Discretion

- Concrete signature shapes for chord-quality interval tables — design as you go.
- Specific guitar voicing recipes per `(quality, inversion)` — base on common open- and barre-chord shapes; document each recipe with a one-line comment.
- Internal weighting math for adaptive bias (just keep it simple — multiplier on weak chord weight).
- Test coverage threshold (suggested: 90%+ on training/, but not enforced as a hard gate).

</decisions>

<specifics>
## Specific References

- **Spec (full design):** `docs/superpowers/specs/2026-04-25-chord-recognition-trainer-design.md` — sections 4 (architecture), 5 (data flow), 6 (state machine — for type-shape reference), 7 (error handling), 8 (testing) all relevant to Phase 1.
- **Research:** `.planning/research/SUMMARY.md` — locks sharp-canonical, version-in-body localStorage, MIDI-ascending invariant.
- **Architecture research:** `.planning/research/ARCHITECTURE.md` — confirms module split, build order (chordVocab → presets/stats/persistence/voicings → roundEngine).
- **Pitfalls research:** `.planning/research/PITFALLS.md` — pitfall #5 (inversion octave-boundary), #6 (enharmonic mismatch), #9 (spec §7 gaps including version-in-body).
- **Existing reference (do not modify):** `src/utils/nashville.ts` — for `CHROMATIC_NOTES` constant convention only; chord logic is independently reimplemented in `chordVocab.ts`.

## Pre-Phase-2 verification (this phase outputs the lock)

By end of Phase 1, the team must have verified the University of Iowa guitar-sample license at `theremin.music.uiowa.edu` (the research agent got a 401). If it can't be verified, the fallback is to host a small subset under `/public/samples/guitar/`. This lock is an exit criterion for Phase 1.

</specifics>

<deferred>
## Deferred to later phases

- All UI components (Phase 4)
- `useSamplerEngine` and `useTrainerState` hooks (Phases 2, 3)
- `samples.ts` manifest (Phase 2)
- Sidebar / App.tsx wiring (Phase 5)
- Playwright integration test (Phase 5)
- SRS / per-key stats / custom user presets / cloud sync — out of v1 scope (REQUIREMENTS.md "Out of Scope" + v2)

</deferred>

---

*Phase: 01-pure-domain*
*Context gathered: 2026-04-25 from approved design spec + research synthesis*
