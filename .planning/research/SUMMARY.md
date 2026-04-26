# Project Research Summary

**Project:** Jam Buddy — Chord Recognition Trainer
**Domain:** Browser-based ear-training subsystem on an existing React + Tone.js app
**Researched:** 2026-04-25
**Confidence:** HIGH

## Executive Summary

The Chord Recognition Trainer is a well-scoped additive feature with a fully-designed spec. Research confirms the spec's architectural decisions without significant controversy: the layered dependency structure (pure domain → hooks → UI), the `useReducer` FSM for round state, and the `Tone.Sampler`-based audio engine are all the right choices for this codebase. The meaningful refinements from research are implementation-level decisions the spec deliberately left open — most importantly, enharmonic spelling convention, the localStorage key/version structure, `Tone.Draw` for visual sync, and an instrument-switch abort guard. None require spec changes; they are phase-level implementation constraints that must be locked before coding begins.

The highest-risk phases are the sampler engine and the voicings layer. The sampler engine has four independent failure modes — AudioContext suspension on iOS, the `loaded` promise race on instrument switch, replay double-trigger clicks, and the `Tone.Draw` visual-sync path — all of which are well-understood and have documented fixes. The voicings layer has a subtle but test-catchable octave-boundary bug for inverted chords. Both risks are concentrated in early phases and can be fully verified by the unit test suite the spec mandates.

The competitive feature analysis confirms the spec is already more fully featured than any surveyed competitor; no scope additions are recommended for v1. The one low-complexity improvement worth tagging for immediate post-v1 is keyboard shortcuts for the answer grid — it is the only table-stakes-adjacent gap found in the survey, and the spec already notes it as an open item.

## Key Findings

### Recommended Stack

The stack is locked; no new runtime dependencies are needed. Testing additions are Vitest 4.x (unit tests, pure-node environment for domain logic) and `@playwright/test` standalone (integration E2E). Sample delivery uses CDN-hosted assets via `Tone.Sampler`'s `baseUrl` — zero bytes added to the app bundle. Self-hosting to `/public/samples/` (~10 MB total cap) is the fallback if CDN availability is a concern.

**Core technologies:**
- **React 19 + TypeScript ~5.9 + Vite 8 + Tailwind 4:** Already in use — no changes.
- **Tone.js ^15.1.22 / `Tone.Sampler`:** Already in use; `Tone.Sampler` is natively polyphonic — do NOT wrap in `Tone.PolySynth`. `triggerAttackRelease` accepts `Frequency[]` for chords.
- **Piano samples — Salamander Grand Piano (31-note sparse grid, tonejs.github.io CDN):** CC BY 3.0 / public domain as of 2022; ~8–10 MB on demand; self-host fallback: 31 MP3s to `/public/samples/piano/`.
- **Guitar samples — `tonejs-instrument-guitar-acoustic-ogg` v1.1.0 (jsDelivr CDN):** MIT code + CC BY 3.0 samples (University of Iowa); 36 OGG files, ~5–6 MB. Note: U of Iowa website returned 401 during research — verify `theremin.music.uiowa.edu` directly before public deployment.
- **Vitest ^4.1.5:** Compatible with Vite 8 (requires Vite >= 6.0). Run in `node` environment for all pure-domain tests. `@vitest/coverage-v8` for coverage.
- **`@playwright/test` ^1.52:** Standalone (NOT `@vitest/browser-playwright`). Separate `playwright.config.ts`; no conflicts with Vitest.

**Install:**
```bash
npm install -D vitest @vitest/coverage-v8 @playwright/test
npx playwright install chromium
```

### Expected Features

All 12 table-stakes features are covered by the spec. The spec's chord vocabulary is the deepest of any surveyed competitor (borrowed chords, secondary dominants, inversions as first-class drillable items). Anti-features (daily limits, forced progression, gamified XP, SRS scheduling) are correctly excluded.

**Must have (all covered by spec — no gaps):**
- Tonic context preview before each round (off / root / 1-3-5 chord)
- Unlimited replay, never penalized
- Correct answer feedback with timed chord-name highlighting on replay
- Per-chord rolling accuracy tracking keyed on `(degree, quality, inversion)`
- Selectable chord vocabulary with quality and inversion sub-toggles
- Configurable tempo, progression length, instrument
- Persistent settings and stats via versioned localStorage
- 12-rung preset ladder + computed "Drill weak chords" preset

**Should have (differentiators, all in spec):**
- Borrowed chords + secondary dominants (no competitor covers these at this depth)
- Per-inversion stats keys (most granular inversion tracking surveyed)
- Opt-in adaptive weighting off by default (more ergonomic than EarMaster's forced adaptation)
- Real instrument samples via `Tone.Sampler` (not PolySynth triangle waves)

**Defer (v1.x, not v1):**
- Keyboard shortcuts for answer grid — LOW complexity, good ergonomics; spec already notes as open for Replay
- Arpeggiation / "hear individual notes" mode
- Richer cadential context (full I–IV–I–V cadence option)

### Architecture Approach

The subsystem is strictly additive. Three existing files are touched additively only: `types/index.ts` (Mode union + `'chord-trainer'`), `Sidebar.tsx` (one NAV_ITEMS entry), `App.tsx` (one switch case). All other new code is new files in new directories.

The layered dependency graph is non-negotiable: `src/training/` (pure TS, zero React imports) → `src/hooks/` (React wrappers) → `src/components/trainer/` (UI). No "reach up" imports across tiers.

**Major components:**
1. `src/training/` (7 files) — pure domain: `chordVocab`, `voicings`, `presets`, `roundEngine`, `stats`, `persistence`, `samples`
2. `src/hooks/useSamplerEngine.ts` — Tone.Sampler lifecycle, instrument loading, playback with all four Tone.js pitfalls handled
3. `src/hooks/useTrainerState.ts` — `useReducer` FSM: `idle → playing → guessing → revealed`
4. `src/components/ChordTrainer.tsx` — root layout, owns both hooks
5. `src/components/trainer/` (6 files) — `ChordSetPanel`, `RoundControls`, `RoundPlayer`, `AnswerGrid`, `FeedbackPanel`, `StatsView`

### Spec Refinements from Research

Items where research recommends a concrete implementation choice the spec left open. Surface these as explicit constraints in the relevant phases.

| Item | Spec State | Research Recommendation |
|------|------------|------------------------|
| localStorage key vs. version location | Key is `jam-buddy.trainer.v1` | Use stable key `jam-buddy.trainer`; put `version: number` **inside** the JSON body. Key-embedded version prevents detecting "old key still present" on migration. |
| Enharmonic spelling in `chordVocab.ts` | Not specified | `CHROMATIC_NOTES` must be sharp-canonical (`C#` not `Db`). `chordRootPitch` must always return sharp-spelled strings. Tone.Sampler sample filenames use sharps; mismatched flat spellings can cause silent voices. |
| `onChordStart` callback in `useSamplerEngine` | Parameter listed in spec | Must wrap in `Tone.getDraw().schedule(callback, time)` — not a direct `setState`. Direct Transport callbacks run in the audio thread and produce mis-timed visual highlights. |
| Instrument-switch abort guard | Not specified | When `loadInstrument()` is called while a previous load is in flight, use a generation counter to abort the stale promise. Without this, fast piano→guitar→piano can resolve the old load after the new instrument is active. |
| `Tone.start()` placement | "First Play awaits `Tone.start()`" | Must live in the Play button's `onClick` handler (synchronous gesture chain), NOT inside `loadInstrument()`. Placing it in `loadInstrument` breaks the iOS Safari gesture requirement. |
| Transport cleanup on Replay | "Replay always available" | Before every `playProgression()`: `sampler.releaseAll()` + `Tone.getTransport().stop()` + `Tone.getTransport().cancel()` + 50 ms pause. Without this, rapid Replay produces doubled volume or click artifacts. |
| `Tone.getContext().lookAhead` | `useAudioEngine` sets 0.3 globally | `useSamplerEngine.playProgression()` must explicitly set `Tone.getContext().lookAhead = 0.3` — do not rely on inheriting the shared-context value from the other hook. |
| Sample MB budget | Flagged as open in spec §9 | Hard cap: piano ≤ 5 MB, guitar ≤ 3 MB, total ≤ 10 MB. CDN delivery is primary (zero bundle bytes); self-hosting is the fallback. |
| Strictly-ascending MIDI invariant | Covered via test plan | Every voicings unit test must assert `pitchArray[n] < pitchArray[n+1]` in MIDI number — not just spot-checking named notes. This is the inversion octave-boundary bug detector. |

### Critical Pitfalls

1. **AudioContext suspended on iOS Safari** — `Tone.start()` must live in the Play `onClick` handler (not `loadInstrument`). Verify with `Tone.context.state === "running"` after click. Phase: SAMPLER-ENGINE.

2. **Sampler `loaded` race on instrument switch** — dispose old sampler before constructing new one; use a generation counter to abort in-flight loads when a second switch arrives mid-load. Phase: SAMPLER-ENGINE.

3. **Replay double-trigger click** — `sampler.releaseAll()` + `Tone.getTransport().stop()` + 50 ms gap before every `playProgression()`. Piano sustain tails reach 2–5 seconds; rapid Replay without this sounds doubled. Phase: ROUND-PLAYER.

4. **`Tone.Draw` sync drift** — `onChordStart` callbacks must go through `Tone.getDraw().schedule()`, mirroring the pattern in the existing `useAudioEngine`. Phase: SAMPLER-ENGINE.

5. **Inversion octave-boundary voicing bug** — all upper voices in an inversion must stack upward from the bass pitch, not from `baseOctave`. Catch with strictly-ascending MIDI assertion in every voicings test. Phase: VOICINGS (Phase 1).

6. **Enharmonic mismatch** — `CHROMATIC_NOTES` sharp-canonical from the start. Flat spellings cause silent voices because Tone.Sampler sample filenames use sharps. Phase: CHORD-VOCAB (Phase 1, first decision).

## Implications for Roadmap

The dependency graph is strict: every module in `src/training/` is a prerequisite for hooks, which are prerequisites for UI. Build order is not a choice — it is dictated by imports.

### Phase 1: Pure Domain — Vocabulary, Voicings, Presets, Engine, Stats, Persistence

**Rationale:** Zero React imports in `src/training/`; every module is independently Vitest-testable in a `node` environment. Catching voicing bugs and enharmonic mismatches here costs nothing; catching them after the sampler is wired in costs a full debug session. This phase produces stable type definitions that all subsequent phases build on.

**Delivers:** All 7 `src/training/` modules with Vitest unit tests passing. Sharp-canonical enharmonic spelling locked. Stable `chordKey()` serialization. Version-in-body localStorage pattern established. Strictly-ascending MIDI pitch invariant verified in every voicings test.

**Must address from research:**
- Lock `CHROMATIC_NOTES` to sharp-canonical spelling as the first implementation decision.
- Use `jam-buddy.trainer` (stable key) with `version` inside the JSON body.
- Assert strictly-ascending MIDI pitch arrays in every voicings unit test.
- Vitest config: `environment: 'node'`; include `src/training/**/*.test.ts`.

**Pitfalls to prevent:** Enharmonic mismatch (P6), inversion octave-boundary bug (P5).
**Research flag:** Standard patterns — no research phase needed.

---

### Phase 2: Sampler Engine — `useSamplerEngine.ts` + Sample Loading

**Rationale:** Audio is the highest-risk surface. Isolating it in Phase 2 (with minimal UI — just enough to trigger load/play) means audio bugs are diagnosed without the noise of the full component tree. All four Tone.js pitfalls live here.

**Delivers:** `useSamplerEngine.ts` with all four pitfalls explicitly handled. Both piano and guitar loading successfully from CDN. `status: 'idle' | 'loading' | 'ready' | 'error'` exposed correctly. `playChord` and `playProgression` working with correct `Tone.Draw` sync.

**Must address from research:**
- `await Tone.start()` in the play handler, not in `loadInstrument()`.
- Generation counter for instrument-switch abort.
- `onChordStart` callbacks via `Tone.getDraw().schedule()`.
- Explicit `Tone.getContext().lookAhead = 0.3` in `playProgression()`.
- `useEffect` cleanup: `Tone.getTransport().stop()` + `samplerRef.current?.dispose()`.
- Sampler construction lazy (first `loadInstrument()` call, not on mount) to avoid iOS `decodeAudioData` deadlock.
- Guitar license: verify University of Iowa policy directly before public hosting.
- Sample MB cap: total ≤ 10 MB.

**Pitfalls to prevent:** AudioContext suspension (P1), loaded promise race (P2), Tone.Draw drift (P4), lazy-load deadlock (P9). Replay double-trigger partially addressed here; full fix in Phase 3.

**Research flag:** All specific patterns are documented in STACK.md and ARCHITECTURE.md. No additional research needed if those files are consulted during implementation. Verify on Safari/iOS before marking phase complete.

---

### Phase 3: State Machine + Round Player — `useTrainerState.ts` + `RoundPlayer.tsx`

**Rationale:** With domain (Phase 1) and audio engine (Phase 2) stable, the FSM wires them together. This is primarily assembly with the full Replay transport-cancel sequence.

**Delivers:** `useTrainerState.ts` (`useReducer` FSM: `idle → playing → guessing → revealed`). `RoundPlayer.tsx` (Play, Replay, Show Answer, Next). Full `releaseAll()` + transport-cancel Replay sequence.

**Must address from research:**
- Replay: `sampler.releaseAll()` + `Tone.getTransport().stop()` + `Tone.getTransport().cancel()` + 50 ms pause before rescheduling.
- Trigger `playProgression()` directly in the event handler (synchronous from gesture), then dispatch FSM action — never from `useEffect` watching status.
- Wrong-guess flash is local AnswerGrid state, NOT in the reducer.
- Stats saved only on NEXT dispatch (not mid-round).

**Pitfalls to prevent:** Replay double-trigger (P3), audio-from-useEffect antipattern.
**Research flag:** Standard patterns. No research needed.

---

### Phase 4: UI Components — ChordSetPanel, RoundControls, AnswerGrid, FeedbackPanel, StatsView

**Rationale:** Pure rendering against already-stable types and hooks. The chord-toggle matrix density (12 degrees × qualities × 4 inversions) is the one UX design challenge; decide the layout approach at the start of this phase.

**Delivers:** All 6 trainer sub-components; full session loop playable in the browser.

**Must address from research:**
- AnswerGrid must mirror the toggled set exactly; changes to ChordSetPanel must reflect in same render cycle.
- StatsView heatmap cells below `minExposures` should be visually greyed out (prevents misleading "100% on 1 play" display).
- Presets: replace-on-click default; stack on modifier key. Show "chord set replaced" confirmation to prevent accidental replacement.

**Research flag:** No research needed. The one open design decision (toggle matrix density) is a layout experiment, not a research question.

---

### Phase 5: Integration — `ChordTrainer.tsx` + App Wiring + Playwright Test

**Rationale:** Compose everything; make the three surgical changes to existing files; run the Playwright integration test.

**Delivers:** `ChordTrainer.tsx`. `types/index.ts`, `Sidebar.tsx`, `App.tsx` updated (additive only). Playwright 6-step integration test passing (spec §8.2).

**Must address from research:**
- Strictly additive touches to existing files — no behavior changes to existing modes.
- Playwright: standalone `playwright.config.ts` separate from `vitest.config.ts`; Chromium only for v1.

**Research flag:** Standard patterns. No research needed.

---

### Phase Ordering Rationale

- **Bottom-up is mandatory:** `chordVocab.ts` is imported by every subsequent module. Building it first with tests locked prevents regressions from propagating upward.
- **Audio isolated in Phase 2:** All four Tone.js pitfalls are in `useSamplerEngine`. Isolating them produces a verified audio primitive Phase 3 can trust.
- **FSM before UI (Phase 3 before Phase 4):** The reducer defines the shape of props all UI components receive. Building UI against a stable contract is faster than building both simultaneously.
- **Integration last (Phase 5):** The surgical App/Sidebar/types changes affect existing files. Doing them last, after all new code is tested, minimizes risk to existing modes.

### Research Flags

**Needs careful implementation attention (not research — known patterns, known risks):**
- **Phase 1 (CHORD-VOCAB):** Enharmonic spelling convention must be locked as the very first decision in Phase 1. It propagates through every subsequent module and cannot be refactored cheaply later.
- **Phase 2 (SAMPLER-ENGINE):** Four independent Tone.js pitfalls live here. Follow ARCHITECTURE.md §Audio-Engine Coexistence precisely. Verify on Safari/iOS before marking phase complete.

**Standard patterns (no research needed):**
- **Phase 3 (STATE-MACHINE):** `useReducer` FSM is well-documented. ARCHITECTURE.md has the complete reducer type shapes and state transitions.
- **Phase 4 (UI):** Pure React component work. Toggle matrix density is a layout decision, not a research question.
- **Phase 5 (INTEGRATION):** Three additive file edits + Playwright config. No unknowns.

**Pre-Phase-2 verification required:**
- Guitar sample license: visit `theremin.music.uiowa.edu` directly to confirm "without restrictions" policy applies to public hosting. STACK.md confidence is MEDIUM on this point (site returned 401 during research).
- CDN vs. self-hosting decision: lock before Phase 2 starts. Research recommends CDN (zero bundle bytes); self-hosting is the documented fallback with a 10 MB cap.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Tone.js 15 API verified against official docs. Vitest/Vite 8 compatibility confirmed. Guitar CDN URLs verified via jsDelivr. One MEDIUM item: U of Iowa license (site returned 401; needs direct verification before public hosting). |
| Features | MEDIUM-HIGH | Direct page fetch for TonedEar; other competitor data from WebSearch. All 12 table-stakes features confirmed covered by spec. Pedagogical claims corroborated across multiple sources. |
| Architecture | HIGH | Spec is detailed and explicit. Tone.js patterns verified via official docs + GitHub issues. Existing codebase inspected directly. |
| Pitfalls | HIGH | Tone.js-specific pitfalls verified via official issues tracker and docs. Audio timing patterns cross-referenced against existing `useAudioEngine.ts`. |

**Overall confidence:** HIGH

### Gaps to Address

- **Guitar sample license verification:** The U of Iowa website returned 401 during research. Before any public deployment, visit `theremin.music.uiowa.edu` directly. Low risk for local development; must be resolved before hosting.

- **Chord-toggle matrix visual density:** 12 degrees × ~8 qualities × 4 inversions = potentially hundreds of toggle cells. No competitor ships anything this granular. A layout approach (scrolling matrix? collapsed-by-default quality rows?) needs to be decided at the start of Phase 4.

- **CDN vs. self-hosting decision:** Research recommends CDN (zero bundle bytes, cache-warmed GitHub CDN). If CDN availability is a concern for a personal tool, the self-hosting fallback is documented. Lock this before Phase 2.

## Sources

### Primary (HIGH confidence)
- `https://tonejs.github.io/docs/15.1.22/classes/Sampler.html` — Sampler API (constructor, `triggerAttackRelease`, `onload`, `Tone.loaded()`)
- `https://github.com/Tonejs/audio/tree/master/salamander` — 31-note minor-third grid, MP3 format
- `https://cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-ogg/` — 36 OGG files, note range, per-file sizes confirmed
- `https://github.com/nbrosowsky/tonejs-instruments` — guitar source (U of Iowa), license (MIT code + CC BY 3.0 samples)
- `https://vitest.dev/guide/` — Vitest 4.1.5, Vite 8 compatibility confirmed
- Existing codebase: `src/hooks/useAudioEngine.ts`, `src/utils/nashville.ts`, `src/types/index.ts`, `src/components/Sidebar.tsx`
- Tone.js GitHub issues: #1178 (Safari suspended), #528 (buffer not loaded in React), #328 (Sampler click artifacts), #620 (memory leak), #1076 (stop-before-cancel requirement)

### Secondary (MEDIUM confidence)
- `https://tonedear.com/ear-training/chord-identification` — fetched directly; competitor feature set confirmed
- `https://archive.org/details/SalamanderGrandPianoV3` — Salamander CC BY 3.0 / public domain 2022
- `https://playwright.dev/docs/intro` — Playwright 1.52 install pattern
- Competitor survey (EarMaster, Chord Crush, Functional Ear Trainer, Tenuto, Teoria) — WebSearch
- `https://github.com/Tonejs/Tone.js/wiki/Using-Tone.js-with-React-React-Typescript-or-Vue` — official React integration

### Tertiary (LOW confidence)
- `theremin.music.uiowa.edu` — U of Iowa "without restrictions" policy — site returned 401; needs direct verification
- `https://sonofield.com/blog/best-ear-training-apps-2026` — editorial ear-training survey

---
*Research completed: 2026-04-25*
*Ready for roadmap: yes*
