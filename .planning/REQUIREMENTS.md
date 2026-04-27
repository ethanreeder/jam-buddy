# Requirements: Jam Buddy — Chord Recognition Trainer

**Defined:** 2026-04-25
**Core Value:** The user can build instantaneous chord-recognition skill through unlimited self-paced reps, with a chord vocabulary that scales from triads to sus/9/13/m7b5/dim7 and supports inversions — using real instrument samples (piano default, guitar selectable).

## v1 Requirements

### Mode Integration

- [x] **MODE-01**: User can select "Chord Trainer" from the sidebar to enter the new mode
- [x] **MODE-02**: Existing chord-player, metronome, and scale-explorer modes remain reachable and functional unchanged

### Chord Vocabulary

- [x] **VOCAB-01**: System represents a chord as a `(degree, quality, inversion)` tuple, independent of `nashville.ts`
- [x] **VOCAB-02**: Degrees include major diatonic (I, ii, iii, IV, V, vi, vii°), minor diatonic (i, ii°, III, iv, v, VI, VII), borrowed flats (bII, bIII, bVI, bVII), sharp diminished (#iv°), and secondary dominants (V/ii, V/iii, V/IV, V/V, V/vi)
- [x] **VOCAB-03**: Qualities include maj, min, dim, aug, maj7, min7, dom7, m7b5, dim7, maj9, min9, dom9, dom13, sus2, sus4, add9, dom7sus4
- [x] **VOCAB-04**: Inversions cover root (0), 1st, 2nd, and 3rd (3rd valid only on tetrads); voicing builds upward from the bass pitch (no octave-boundary errors)
- [x] **VOCAB-05**: System uses sharp-canonical pitch spelling (`A#`, `D#` etc.) end-to-end so sample lookups never miss in flat-named keys

### Voicings

- [x] **VOICE-01**: Piano voicings stack notes from the bass pitch upward according to the inversion
- [x] **VOICE-02**: Guitar voicings use idiomatic recipes per `(quality, inversion)` (e.g. open C major → E2-C3-E3-G3-C4-E4)
- [x] **VOICE-03**: Guitar voicings stay within the available sample range (E2–A4 natural, with overage to D5 acceptable per the actual `tonejs-instrument-guitar-acoustic-{ogg,mp3}` 37-note manifest) so pitch-shifting artifacts never ship

### Presets & Chord-Set Selection

- [x] **PRESET-01**: User can apply any of 12 preset chord-set rungs (Pop Foundations, Pop Core, Pop Complete, Full Major Diatonic, Minor Key Diatonic, Diatonic 7ths, Dominant Family, Suspended & Add, Borrowed (parallel minor), Secondary Dominants, Diminished Family, Modal Color)
- [x] **PRESET-02**: User can apply the computed "Drill weak chords" preset (auto-built from current stats)
- [x] **PRESET-03**: Clicking a preset replaces the current toggled set by default; modifier-click stacks/adds to the current set
- [x] **PRESET-04**: User can toggle any individual chord/quality/inversion combination on or off via the chord-set panel
- [x] **PRESET-05**: Toggled set persists across reloads

### Round Controls

- [x] **CTRL-01**: User can switch tonic preview between off / root-note-only / 1-3-5-octave chord
- [x] **CTRL-02**: User can switch key mode between fixed-C and random-per-round
- [x] **CTRL-03**: User can set progression length via a slider (range 2–8, default 4)
- [x] **CTRL-04**: User can set tempo
- [x] **CTRL-05**: User can switch instrument between piano (default) and guitar
- [x] **CTRL-06**: User can toggle adaptive weighting (off by default) — when on, round generation biases (does not dominate) toward weak chords
- [x] **CTRL-07**: User can toggle "start on tonic" (off by default) — when on, the first chord of every round is forced to I/i

### Round Engine

- [x] **ROUND-01**: Each round generates N chords drawn from the toggled set (N = configured length)
- [x] **ROUND-02**: First chord is random unless start-on-tonic is enabled
- [x] **ROUND-03**: Repeated chords (including adjacent) are allowed
- [x] **ROUND-04**: Round resolves to a concrete key per the key-mode setting

### Sampler Engine

- [x] **AUDIO-01**: Audio uses real instrument samples via `Tone.Sampler` — Salamander Grand Piano (piano) and `tonejs-instrument-guitar-acoustic-ogg` (guitar)
- [x] **AUDIO-02**: Sample loading happens on first Play (not on app start) — trainer route does not block initial paint
- [x] **AUDIO-03**: Sampler engine awaits `Tone.start()` inside the play handler so iOS Safari unlocks the AudioContext on user gesture
- [x] **AUDIO-04**: Mid-load instrument switches abort the stale load (generation counter) so the wrong sampler never wins
- [x] **AUDIO-05**: Replay calls `releaseAll()` and waits a short silence before retriggering, so sustained piano tails do not pop or double
- [x] **AUDIO-06**: Existing `useAudioEngine` (PolySynth) continues to work unchanged for the chord-player; both engines share the Transport but never run simultaneously
- [x] **AUDIO-07**: Sampler exposes `{ status, error }` state; UI disables Play while loading or errored and surfaces the error verbatim

### Round Player UX

- [x] **PLAYER-01**: User clicks Play to start a round — tonic preview (if enabled) plays one bar, then the progression plays at configured tempo with one chord per bar
- [x] **PLAYER-02**: User can click Replay any number of times during the round, with no penalty
- [x] **PLAYER-03**: User can click Show Answer to reveal chord names for still-unguessed slots; locked-correct slots remain locked
- [x] **PLAYER-04**: User clicks Next to advance to the next round (manual progression — round never advances automatically)
- [x] **PLAYER-05**: A "now playing" highlight tracks which chord is currently sounding (driven via `Tone.getDraw().schedule`, not raw transport callbacks)

### Answer & Feedback

- [x] **ANSWER-01**: AnswerGrid renders one button per chord in the toggled set, labeled with the chord's display name (e.g. "V7", "iim7b5", "bVII")
- [x] **ANSWER-02**: Tapping a chord button submits a guess for the current slot in order
- [x] **ANSWER-03**: A correct guess locks the slot as confirmed (regardless of prior wrong attempts on the same slot)
- [x] **ANSWER-04**: A wrong guess shows ephemeral "that's not right" feedback; the slot stays empty; the round does not end
- [x] **ANSWER-05**: After all slots are correct OR Show Answer is used, the FeedbackPanel plays the correct progression with each chord name highlighted in time
- [x] **ANSWER-06**: Replay remains available after submission/Show Answer
- [x] **ANSWER-07**: Keyboard shortcuts let the user submit guesses without mousing — number/letter bindings to the visible answer-grid buttons, and a hotkey for Replay

### Stats & Adaptive

- [x] **STATS-01**: System records every slot outcome (correct / not-corrected) at Next time, keyed by `(degree, quality, inversion)`
- [x] **STATS-02**: Stats are key-agnostic (a "V7" is a "V7" regardless of round key)
- [x] **STATS-03**: Stats track total exposures, total correct, and a 20-entry rolling buffer of recent outcomes per chord
- [x] **STATS-04**: A chord is classified "weak" only if rolling-window accuracy is below 75% AND the chord has at least 8 exposures
- [x] **STATS-05**: User can view a stats panel with per-chord accuracy and a weak-chords list
- [x] **STATS-06**: Adaptive weighting (when toggled on) biases round generation toward chords flagged weak

### Persistence

- [x] **PERSIST-01**: Trainer prefs (toggled set, instrument, tonic mode, key mode, fixed key, length, tempo, adaptive flag, start-on-tonic flag) survive page reload via localStorage
- [x] **PERSIST-02**: Stats survive page reload via localStorage
- [x] **PERSIST-03**: Stored data carries a `version` field inside the JSON body (storage key is stable as `jam-buddy.trainer`); a version mismatch resets to empty with a console warning, no migrations at v1
- [x] **PERSIST-04**: A JSON-parse error or quota error resets to empty with a console warning rather than crashing the app

### Quality & Validation

- [x] **TEST-01**: Vitest unit tests cover chordVocab, voicings, presets, roundEngine, stats, and persistence — including a strictly-ascending-MIDI assertion in every voicing test
- [x] **TEST-02**: Playwright integration test exercises the full round flow: select a preset, play a fixed-seeded round, tap correct buttons, assert feedback panel, reload, assert persistence
- [x] **TEST-03**: Sample bundle stays within budget (≤ 10 MB total fetched lazily; piano ≤ 8 MB, guitar ≤ 6 MB) — measured 1.92 MB / 6.25 MB / 8.17 MB combined

## v2 Requirements

### Polish

- **POLISH-01**: SRS-style scheduling (ease factors, due dates) replacing rolling-window accuracy
- **POLISH-02**: Per-key stat tracking (toggleable; key-agnostic remains default)
- **POLISH-03**: Custom user-saved named presets that persist
- **POLISH-04**: Two-step degree → quality/inversion answer mechanic (fallback when toggled set crosses ~7 chords)

### Platform

- **PLAT-01**: Account / cloud sync of stats and prefs
- **PLAT-02**: Pre-rendered strummed-guitar chord samples for higher realism

## Out of Scope

| Feature | Reason |
|---------|--------|
| Account / cloud sync at v1 | Single-device localStorage chosen for simplicity; user explicit |
| SRS scheduling at v1 | Rolling-window accuracy is sufficient training signal at this scale |
| Per-key stat tracking | Key-agnostic aggregation trains relative pitch better; per-key adds storage and UI weight |
| Pre-rendered strummed-chord samples | Heavy bundle; idiomatic single-note voicings sound chordal at a fraction of the size |
| Modifications to existing modes | Chord trainer is strictly additive; existing modes are off-limits |
| Melody / interval / scale ear-training | This milestone is chord recognition only |
| Gamified XP / streaks / paywalls | Anti-features common in competitor apps; deliberately avoided |
| Daily exercise caps | Removes user agency; deliberately avoided |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| MODE-01 | Phase 5 | Complete |
| MODE-02 | Phase 5 | Complete |
| VOCAB-01 | Phase 1 | Complete |
| VOCAB-02 | Phase 1 | Complete |
| VOCAB-03 | Phase 1 | Complete |
| VOCAB-04 | Phase 1 | Complete |
| VOCAB-05 | Phase 1 | Complete |
| VOICE-01 | Phase 1 | Complete |
| VOICE-02 | Phase 1 | Complete |
| VOICE-03 | Phase 1 | Complete |
| PRESET-01 | Phase 1 | Complete |
| PRESET-02 | Phase 1 | Complete |
| PRESET-03 | Phase 1 | Complete |
| PRESET-04 | Phase 1 | Complete |
| PRESET-05 | Phase 1 | Complete |
| CTRL-01 | Phase 3 | Complete |
| CTRL-02 | Phase 3 | Complete |
| CTRL-03 | Phase 3 | Complete |
| CTRL-04 | Phase 3 | Complete |
| CTRL-05 | Phase 3 | Complete |
| CTRL-06 | Phase 3 | Complete |
| CTRL-07 | Phase 3 | Complete |
| ROUND-01 | Phase 1 | Complete |
| ROUND-02 | Phase 1 | Complete |
| ROUND-03 | Phase 1 | Complete |
| ROUND-04 | Phase 1 | Complete |
| AUDIO-01 | Phase 2 | Complete |
| AUDIO-02 | Phase 2 | Complete |
| AUDIO-03 | Phase 2 | Complete |
| AUDIO-04 | Phase 2 | Complete |
| AUDIO-05 | Phase 2 | Complete |
| AUDIO-06 | Phase 2 | Complete |
| AUDIO-07 | Phase 2 | Complete |
| PLAYER-01 | Phase 3 | Complete |
| PLAYER-02 | Phase 3 | Complete |
| PLAYER-03 | Phase 3 | Complete |
| PLAYER-04 | Phase 3 | Complete |
| PLAYER-05 | Phase 3 | Complete |
| ANSWER-01 | Phase 4 | Complete |
| ANSWER-02 | Phase 4 | Complete |
| ANSWER-03 | Phase 4 | Complete |
| ANSWER-04 | Phase 4 | Complete |
| ANSWER-05 | Phase 4 | Complete |
| ANSWER-06 | Phase 4 | Complete |
| ANSWER-07 | Phase 4 | Complete |
| STATS-01 | Phase 1 | Complete |
| STATS-02 | Phase 1 | Complete |
| STATS-03 | Phase 1 | Complete |
| STATS-04 | Phase 1 | Complete |
| STATS-05 | Phase 4 | Complete |
| STATS-06 | Phase 1 | Complete |
| PERSIST-01 | Phase 1 | Complete |
| PERSIST-02 | Phase 1 | Complete |
| PERSIST-03 | Phase 1 | Complete |
| PERSIST-04 | Phase 1 | Complete |
| TEST-01 | Phase 1 | Complete |
| TEST-02 | Phase 5 | Complete |
| TEST-03 | Phase 2 | Complete |

**Coverage:**
- v1 requirements: 58 total (note: initial count in spec was 51; final enumerated list is 58)
- Mapped to phases: 58 ✓
- Unmapped: 0 ✓

---
*Requirements defined: 2026-04-25*
*Last updated: 2026-04-25 after roadmap creation — traceability complete*
