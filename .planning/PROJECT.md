# Jam Buddy — Chord Recognition Trainer

## What This Is

Jam Buddy is an existing personal music-practice web app (Vite + React + TypeScript + Tailwind + Tone.js) with three modes: chord-player (working), metronome (stub), scale-explorer (stub). This GSD project adds a fourth mode — **Chord Trainer** — a self-paced ear-training tool that gradually increases the user's ability to instantly recognize chords. Each round optionally previews the tonic, then plays a generated chord progression drawn from a user-controlled chord set; the user guesses the chords back in order, and the app tracks per-chord performance.

## Core Value

The user can build instantaneous chord-recognition skill through unlimited self-paced reps, with a chord vocabulary that scales from triads to sus/9/13/m7b5/dim7 and supports inversions — using real instrument samples (piano default, guitar selectable).

## Requirements

### Validated

<!-- Existing jam-buddy capabilities — pre-dates this project. Locked. -->

- ✓ Chord-player mode with Nashville Number System progressions — existing
- ✓ Tone.js PolySynth audio engine for the chord-player — existing
- ✓ Sidebar mode navigation (chord-player / metronome / scale-explorer) — existing
- ✓ Pattern save/load with localStorage — existing

### Active

<!-- Current scope: Chord Trainer milestone -->

- [ ] **TRAINER-MODE**: Add a fourth `chord-trainer` mode reachable from the sidebar
- [ ] **CHORD-VOCAB**: Independent chord vocabulary supporting `(degreeSymbol, quality, inversion)` — major + minor diatonic, borrowed flats, secondary dominants, sharp diminished — with qualities maj/min/dim/aug, maj7/min7/dom7/m7b5/dim7, 9/13, sus2/sus4/add9/dom7sus4
- [ ] **VOICINGS**: Piano + guitar voicing layer; piano stacks from the bass note per inversion, guitar uses idiomatic recipes per `(quality, inversion)`
- [ ] **PRESETS**: 12 ladder rungs (Pop Foundations → Modal Color) selectable as one-click chord sets, plus computed "Drill weak chords" and a Custom sandbox; replace-on-click default with stack-on-modifier-click
- [ ] **CHORD-SET-PANEL**: Per-chord toggle UI with quality and inversion sub-toggles; reflects and persists the toggled set
- [ ] **ROUND-CONTROLS**: Tonic preview (off / root / 1-3-5-octave), key mode (fixed-C or random per round), progression-length slider (2–8, default 4), tempo, instrument (piano default, guitar), adaptive-weighting toggle (off default), start-on-tonic toggle (off default)
- [ ] **ROUND-ENGINE**: Generate rounds with random first chord (unless start-on-tonic), repeats allowed, optional adaptive bias toward weak chords
- [ ] **SAMPLER-ENGINE**: `Tone.Sampler`-based hook loading Salamander Grand Piano + a redistributable single-note guitar set; coexists with the existing PolySynth-based engine
- [ ] **ROUND-PLAYER**: Play / Replay / Show Answer / Next; play tonic preview when enabled, then progression at configured tempo
- [ ] **ANSWER-GRID**: Chord-button grid mirroring the toggled set; tap in order; correct guesses lock as confirmed; wrong guesses show ephemeral feedback without ending the round
- [ ] **FEEDBACK-PANEL**: Per-chord status; after submit/Show Answer, plays the correct progression with chord names highlighted in time; replay always available
- [ ] **STATS-TRACKING**: Rolling-window accuracy per `(degree, quality, inversion)` with a 20-entry buffer; weak-chord query gated by minimum exposures
- [ ] **STATS-VIEW**: Accuracy heatmap and weak-chords list visible from the trainer
- [ ] **PERSISTENCE**: Versioned localStorage for trainer prefs and stats; reset on parse error or version mismatch
- [ ] **TESTING**: Vitest unit tests for vocab/voicings/presets/round-engine/stats/persistence; one Playwright integration test for the full round flow

### Out of Scope

- **Account / cloud sync** — single-device localStorage only at v1; no multi-device tracking
- **SRS-style scheduling (ease factors, due dates)** — rolling-window accuracy is sufficient for v1
- **Per-key stat tracking** — model is intentionally key-agnostic (a "V7" is a "V7" regardless of key) for relative-pitch training
- **Pre-rendered strummed-guitar chord samples** — too heavy; idiomatic single-note voicings produce recognizable chord audio at a fraction of the size
- **Custom user-saved presets that persist by name** — the toggled set persists, but named user presets are post-v1
- **Melody / interval / scale ear-training modes** — chord recognition only
- **Modifications to existing modes (chord-player, metronome, scale-explorer)** — strictly additive subsystem

## Context

- **Existing stack:** React 19, TypeScript ~5.9, Vite 8, Tailwind 4, Tone.js 15, no test framework currently set up.
- **Existing audio path:** `src/hooks/useAudioEngine.ts` uses `Tone.PolySynth` (synthesized triangle waves). Chord trainer adds a parallel `useSamplerEngine.ts` using `Tone.Sampler` with real samples; the two coexist.
- **Existing chord logic:** `src/utils/nashville.ts` welds quality to degree (e.g. degree 5 is always `maj` triad or `dom7`), supports only major key, has no inversion concept, no flat/sharp Roman numerals, no slash-chord notation, and no `Chord` value type. The trainer's chord model is independent and lives in `src/training/chordVocab.ts`. `nashville.ts` is not modified.
- **Brownfield decision:** User chose to build the trainer as a self-contained feature set; no codebase map produced.
- **Repo state:** Repo has zero commits as of 2026-04-25. The first GSD commit will also be the project's first commit; existing untracked source code is the user's call whether to include in that initial commit.
- **Design source of truth:** `docs/superpowers/specs/2026-04-25-chord-recognition-trainer-design.md` — all sections of this PROJECT.md derive from it.

## Constraints

- **Tech stack**: React 19 + TS + Vite + Tailwind + Tone.js — Match existing project stack; no new frameworks.
- **Audio**: Free, redistributable samples only (CC license or public domain) — Salamander Grand Piano is the candidate for piano; guitar library to be selected during phase 1 research.
- **Persistence**: localStorage only — No backend, no accounts; user explicitly chose single-device for v1.
- **Performance**: Sample preload must not block first paint — trainer route loads samples on first Play, not on app start.
- **Compatibility**: Existing chord-player, metronome, scale-explorer modes remain untouched and functional.
- **Code style**: User's global rules apply — DRY/KISS/YAGNI, strict typing, explicit errors, no silent fallbacks, single-purpose functions.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| New `src/training/` subsystem instead of extending `nashville.ts` | nashville welds quality to degree, lacks inversions, can't represent borrowed/secondary chords; extending it would corrupt its single purpose | — Pending |
| `Tone.Sampler` instead of new audio framework | Tone.js already in stack; Sampler handles real samples natively and shares the same Transport | — Pending |
| Chord-button grid (option A) for answer input | User prefers fastest input; two-step degree→quality is a future option if vocabulary grows unwieldy | — Pending |
| Cross-key stat aggregation | Trains relative-pitch listening; per-key tracking is overkill for v1 | — Pending |
| Adaptive weighting off by default, user-toggleable | User wants predictable rounds by default; bias is opt-in | — Pending |
| 12-rung preset ladder | Maps to ear-training pedagogy from pop foundations through modal color | — Pending |
| No SRS/ease factors at v1 | Rolling-window accuracy with min-exposure floor is sufficient training signal | — Pending |
| Build as standalone feature subsystem | User instruction: "just build it as a separate whole featureset and we can combine if relevant" | ✓ Good — Phase 1 shipped as `src/training/` with zero touch to existing modes |
| Sample delivery: CDN for both instruments | `tonejs-instrument-guitar-acoustic-ogg@1.1.0` (npm, MIT/CC-by 3.0) via jsDelivr CDN; Salamander Grand Piano via tonejs.github.io CDN (CC-by 3.0 / public domain). The npm package's license is the source of truth — U-of-Iowa origin verification is not required. Files served lazily on first Play. | ✓ Good — locks Phase 1 exit criterion |
| Guitar sample range: MIDI 40–69 (E2–A4) | Matches actual `tonejs-instrument-guitar-acoustic-ogg` manifest; the spec's "A2–A4" wording was based on incomplete information | ✓ Good — locked in Phase 1 voicings |

## Phase Outcomes

| Phase | Status | Notes |
|-------|--------|-------|
| 1 — Pure Domain | ✓ Complete (2026-04-26) | 7 plans, 309 tests passing, 86.88% statement coverage. All locked decisions hold. |
| 2 — Sampler Engine | ◆ Next | |
| 3 — State Machine + Round Player | ○ Pending | |
| 4 — UI Components | ○ Pending | |
| 5 — Integration | ○ Pending | |

---
*Last updated: 2026-04-26 after Phase 1 completion + sample delivery decision*
