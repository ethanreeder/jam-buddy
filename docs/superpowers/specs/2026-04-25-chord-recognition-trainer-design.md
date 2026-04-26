# Chord Recognition Trainer — Design Spec

**Date:** 2026-04-25
**Project:** jam-buddy
**Status:** Approved for planning (handing off to GSD)

## 1. Goal

Add a fourth mode, **Chord Trainer**, to jam-buddy. It is a self-paced ear-training tool that gradually increases the user's ability to instantly recognize chords. Each round plays an optional tonic preview, then a randomly generated chord progression drawn from a user-controlled chord set; the user guesses the chords back in order via on-screen buttons. The app tracks per-chord performance and surfaces the user's weakest chords as an adaptive drill. Audio uses real instrument samples (piano default, guitar selectable).

## 2. Non-goals

- No accounts, sync, or multi-device. localStorage only.
- No melody / interval / scale recognition — chords only.
- No realistic strummed-guitar samples (idiomatic single-note voicings instead).
- No SRS-grade scheduling (rolling-window accuracy is sufficient at v1).
- No changes to the existing chord-player, metronome, or scale-explorer modes.

## 3. User flow

1. User selects **Chord Trainer** from the sidebar.
2. Configures a session via the controls panel:
   - Chord set: tap a preset rung (Pop Foundations, Pop Core, …, Modal Color, Drill Weak Chords, Custom) and/or toggle individual chord/quality/inversion combinations.
   - Instrument: piano (default) or guitar.
   - Tonic preview: off / root note only / 1-3-5-octave chord.
   - Key mode: fixed (default C major) or random per round.
   - Progression length: slider, default 4, range 2–8.
   - Tempo: configurable (default 90 BPM).
   - Adaptive weighting (default off): bias the next round's chord selection toward chords with low rolling accuracy.
   - Start-on-tonic toggle (default off): force the first chord of the progression to be I/i.
3. Clicks **Play**.
   - If tonic preview is enabled, the tonic plays first (root note or 1-3-5-octave chord, one bar).
   - The progression then plays at the configured tempo, one chord per bar.
4. Guesses each chord in order by tapping a chord-button grid that mirrors the toggled-on chord set.
   - Correct guess → that slot locks as confirmed (regardless of prior wrong attempts on the same slot).
   - Incorrect guess → ephemeral "that's not right" feedback; slot stays empty; user can keep trying.
   - **Replay** is unlimited and never penalizes.
   - **Show Answer** reveals the chords for any *still-unguessed* slots. Slots already locked-correct before Show Answer remain counted as correct. Show Answer does not block further replay.
5. Clicks **Next** to advance. Stats are recorded; a fresh round generates from current config.
6. Session is open-ended. A persistent **Stats** view shows per-chord rolling accuracy and a "weak chords" list.

## 4. Architecture

### 4.1 File layout

```
src/
├── components/
│   ├── ChordTrainer.tsx              ← new mode root
│   └── trainer/
│       ├── ChordSetPanel.tsx
│       ├── RoundControls.tsx
│       ├── RoundPlayer.tsx
│       ├── AnswerGrid.tsx
│       ├── FeedbackPanel.tsx
│       └── StatsView.tsx
├── training/
│   ├── chordVocab.ts
│   ├── voicings.ts
│   ├── presets.ts
│   ├── roundEngine.ts
│   ├── stats.ts
│   ├── persistence.ts
│   └── samples.ts
├── hooks/
│   ├── useSamplerEngine.ts
│   └── useTrainerState.ts
├── utils/nashville.ts                ← UNCHANGED
└── types/index.ts                    ← Mode union extended with 'chord-trainer'
```

`nashville.ts` and `useAudioEngine.ts` are not modified. The training subsystem is self-contained.

### 4.2 Why a new vocabulary module instead of extending nashville.ts

`nashville.ts` welds quality to degree (degree 5 is always major or dominant 7), supports only major key, has no inversion concept, no flats/sharps on Roman numerals, no secondary-dominant slash notation, no `Chord` value type for stats keying, and no voicing layer. The trainer needs all of those. `chordVocab.ts` is independent; the two share only `CHROMATIC_NOTES`/`KEYS`.

### 4.3 Module responsibilities

- **chordVocab.ts** — single source of truth for the `Chord` type. Defines `DegreeSymbol`, `Quality`, `Inversion`. Provides `chordKey`/`parseChordKey` (stable serialization), `chordLabel` (UI rendering), `chordRootPitch` (root note in a key), `chordIntervalsFromRoot` (interval set for a quality+inversion). Throws on impossible combinations (e.g. `vii°` + `sus2`).
- **voicings.ts** — `voiceChord(chord, key, instrument, baseOctave) → string[]`. Piano voicings stack from the bass note (root, third, or fifth depending on inversion). Guitar voicings use idiomatic recipes per (quality, inversion) — e.g. C major root → `E2-C3-E3-G3-C4-E4`. Same single-note sample library; mapping is what changes.
- **presets.ts** — the 12 ladder rungs as data. Plus `★ Drill weak chords` (computed at runtime from stats) and `⚙ Custom`. Each preset is `{ id, name, chords: Chord[] }`. Preset application has two modes: replace (default) and stack (modifier-click). Newly-introduced chords per rung are marked for UI highlighting.
- **roundEngine.ts** — `generateRound(cfg, weakChords) → Round`. Picks N chords from the toggled set with: random first chord (unless `startOnTonic`), repeats allowed (including adjacent), optional adaptive weighting that biases (does not dominate) selection toward `weakChords`. Resolves the round's key from `cfg.keyMode`.
- **stats.ts** — pure functions over a `StatsStore`. Tracks per-`Chord` exposures, total correct, a 20-entry ring buffer of recent outcomes, and `lastSeenAt`. `weakChords(store, threshold = 0.75, minExposures = 8)` returns chords whose recent-window accuracy is below threshold *and* have at least `minExposures` plays — protecting brand-new chords from being flagged as "weak".
- **persistence.ts** — versioned localStorage I/O for `StatsStore` and `TrainerPrefs`. Single key `jam-buddy.trainer.v1`. Resets on parse failure or version mismatch with a console warning.
- **samples.ts** — manifest mapping `Instrument → { sampleUrls, baseUrl }`. Piano: Salamander Grand Piano (CC-licensed, sparse note grid). Guitar: a free, redistributable single-note library to be selected during planning (candidate: VS Chamber Guitars or a similarly-licensed sfizz set). Both load via `Tone.Sampler`.
- **useSamplerEngine.ts** — React hook owning a `Tone.Sampler` per instrument. Exposes `loadInstrument(instrument)`, `playChord(notes, durationBars)`, `playProgression(chords, tempo, onChordStart)`, plus a `{ status, error }` state. Coexists with the existing `useAudioEngine`; they share `Tone.getTransport()` but never run simultaneously (only one mode is active).
- **useTrainerState.ts** — `useReducer` over the round-state machine: `idle | playing | guessing | revealed`.

### 4.4 Component responsibilities

- **ChordTrainer.tsx** — top-level layout, owns hooks, renders panels.
- **ChordSetPanel** — preset rung list, per-chord toggle grid (rows = degrees, columns = qualities, with inversion sub-toggles per cell).
- **RoundControls** — instrument, tonic preview, key mode + fixed key, length slider, tempo, adaptive toggle, start-on-tonic toggle.
- **RoundPlayer** — Play, Replay, Show Answer, Next buttons. Disables Play when toggled set is empty or sampler is loading/errored.
- **AnswerGrid** — one button per toggled chord. Tapping appends to the user's guess sequence; current slot is highlighted; correctly-guessed slots lock.
- **FeedbackPanel** — per-chord status row. After submit/Show Answer, plays the correct progression with each chord name highlighted in time. Continues to allow replay.
- **StatsView** — accuracy heatmap and weak-chords list.

## 5. Data flow

```
ChordSetPanel toggles                  ──► TrainerPrefs (localStorage)

User clicks Play
  RoundControls.cfg + stats.weakChords ──► roundEngine.generateRound()
  ► (if tonic enabled) play tonic preview via useSamplerEngine.playChord()
  ► for each round chord:
      voicings.voiceChord(chord, key, instrument) ──► useSamplerEngine.playProgression()

User taps AnswerGrid
  reducer compares to round.chords[currentSlot]
  correct ► lock slot, advance currentSlot
  wrong   ► transient feedback, slot stays empty

User clicks Replay      ──► useSamplerEngine.playProgression() (same voicings)
User clicks Show Answer ──► reveal chord names for unguessed slots only; locked slots stay locked
User clicks Next        ──► for each slot:
                              slot was locked-correct (with or without prior wrong guesses) ► stats.recordOutcome(c, true)
                              slot was never guessed correctly (revealed by Show Answer)    ► stats.recordOutcome(c, false)
                            persistence.saveStats(); generateRound() again
```

## 6. State machine

```
idle ──Play──► playing ──audio finishes──► guessing
guessing ──all slots correct OR Show Answer──► revealed
guessing ──Replay──► (replays audio, stays in guessing)
revealed ──Replay──► (replays audio, stays in revealed)
revealed ──Next──► idle (with stats persisted, new round queued)
```

## 7. Error handling

- **Sample load failure** — `useSamplerEngine` surfaces `{ status: 'error', error }`. RoundPlayer disables Play and shows the error verbatim. No silent fallback to synth.
- **AudioContext suspended** — first Play awaits `Tone.start()`; if no user gesture has occurred yet, surface "click Play to start audio".
- **Empty toggled chord set** — Play disabled, tooltip "Toggle at least 2 chords on."
- **Impossible (degree, quality) combos** — `chordVocab` throws at construction; the toggle UI only offers valid quality/inversion options per degree, so this is unreachable in normal use. The throw is a guard against bad preset data.
- **localStorage parse error / quota** — `loadStats` and `loadPrefs` catch JSON errors, reset to empty, log a console warning. Repeated failures surface as a banner.
- **Schema version mismatch** — `version: 1` on stored objects; mismatch ⇒ reset with warning. No migration logic at v1.

## 8. Testing

Vitest is added as a dev dependency. Existing modules are not under test today; this spec adds tests for the training subsystem only.

### 8.1 Unit tests

- `chordVocab` — `chordKey`/`parseChordKey` round-trip; `chordRootPitch` covers every `DegreeSymbol` in every key; `chordIntervalsFromRoot` covers every `(Quality, Inversion)`; throws on invalid combinations.
- `voicings` — spot-check both instruments: C maj root, V7 first inversion, iim7b5 in F, bVII in major, V/V in C. Asserts exact pitch arrays.
- `presets` — every chord in every preset is constructible (no invalid combos). Snapshot of the rung order and chord membership.
- `roundEngine` — over many seeded rounds: first-chord distribution is uniform when `startOnTonic` is false; adaptive weighting biases distribution toward `weakChords` (statistical assertion); `startOnTonic = true` always picks I/i first; repeats appear when allowed.
- `stats` — `recordOutcome` is pure; rolling-window math is correct after >20 exposures; `weakChords` excludes chords below `minExposures`.
- `persistence` — version mismatch resets; corrupt JSON resets; round-trip of `TrainerPrefs` and `StatsStore`.

### 8.2 Integration / UI

Playwright test that:
1. Loads the dev server.
2. Navigates to Chord Trainer.
3. Selects "Pop Foundations".
4. With a fixed seed and fixed key, plays one round, taps correct buttons, asserts FeedbackPanel marks all slots correct.
5. Plays a second round, taps wrong buttons, clicks Show Answer, asserts revealed state.
6. Reloads the page, asserts stats persist.

Audio is not asserted directly; transport-started state is the proxy.

### 8.3 Manual smoke (executed by Claude in the Playwright browser before sign-off)

- Load each preset; verify chord set toggles update.
- Play 3 rounds on each instrument.
- Verify Show Answer reveals remaining chords without breaking Replay.
- Reload mid-session; verify stats and prefs survive.

## 9. Open items deferred to planning

- Final guitar sample library selection (license + size + coverage).
- Exact Salamander note-grid subset to bundle vs. lazy-load.
- Visual design polish for the chord-toggle matrix (12 rungs × ~8 qualities × 4 inversions can get dense).
- Whether to add a hot-key for Replay.

## 10. Out of scope (revisit post-v1)

- SRS-style scheduling (ease factors, due dates).
- Multi-key tracking (current model is key-agnostic).
- Account / cloud sync.
- Custom user-created presets that persist.
- Melody / interval / scale ear-training modes.
- Pre-rendered strummed-chord audio.
