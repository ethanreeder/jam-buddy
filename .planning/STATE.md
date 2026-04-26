---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: planning
stopped_at: Completed 03-state-machine-round-player plan 02 (TrainerCore + useTrainer composition hook; CTRL-01..07, PLAYER-01/02/04/05 covered; 413/413 tests passing)
last_updated: "2026-04-26T23:11:46.642Z"
last_activity: 2026-04-26 — Plan 03-02 complete; 42-case TrainerCore test suite green; 413/413 full suite passing; AUDIO-06 invariant holds
progress:
  total_phases: 5
  completed_phases: 3
  total_plans: 12
  completed_plans: 13
  percent: 60
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-04-25)

**Core value:** The user can build instantaneous chord-recognition skill through unlimited self-paced reps, with a chord vocabulary that scales from triads to sus/9/13/m7b5/dim7 and supports inversions — using real instrument samples (piano default, guitar selectable).
**Current focus:** Phase 3 — State Machine + Round Player (Phase 2 complete)

## Current Position

Phase: 3 of 5 (State Machine + Round Player — all plans complete; ready for /gsd:verify-work)
Plan: 2 of 2 in Phase 3 (Plan 03-02 complete — TrainerCore + useTrainer composition hook)
Status: Phase 3 implementation complete — all 11 covered requirements green; ready for verification gate then Phase 4 planning
Last activity: 2026-04-26 — Plan 03-02 complete; 42-case TrainerCore test suite green; 413/413 full suite passing; AUDIO-06 invariant holds

Progress: [██████░░░░] 60%

## Performance Metrics

**Velocity:**
- Total plans completed: 0
- Average duration: —
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**
- Last 5 plans: —
- Trend: —

*Updated after each plan completion*
| Phase 01-pure-domain P01 | 8 | 5 tasks | 14 files |
| Phase 01-pure-domain P02 | 3 | 2 tasks | 2 files |
| Phase 01-pure-domain P05 | 139 | 2 tasks | 2 files |
| Phase 01-pure-domain P04 | 4 | 2 tasks | 2 files |
| Phase 01-pure-domain P06 | 8 | 2 tasks | 2 files |
| Phase 01-pure-domain P03 | 25 | 2 tasks | 2 files |
| Phase 01-pure-domain P07 | 8 | 3 tasks | 2 files |
| Phase 02-sampler-engine P01 | 7 | 2 tasks | 6 files |
| Phase 02-sampler-engine P02 | 8 | 3 tasks | 2 files |
| Phase 02-sampler-engine P03 | 25 | 1 task (auto, smoke session) + phase rollup | 10 files |
| Phase 03-state-machine-round-player P01 | 3 min | 2 tasks | 2 files |
| Phase 03-state-machine-round-player P02 | 11 min | 3 tasks | 2 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- **Phase 1 entry:** Lock `CHROMATIC_NOTES` to sharp-canonical spelling (`A#` not `Bb`) as the first implementation decision — propagates through every subsequent module
- **Phase 1 entry:** Use stable localStorage key `jam-buddy.trainer` with `version: number` **inside** the JSON body (not embedded in the key) — enables future migration detection
- **Phase 2 entry:** Verify University of Iowa guitar sample license before writing any sampler code; CDN-vs-self-host decision must be locked
- **Phase 2 constraint:** `await Tone.start()` must live in the Play button `onClick` handler, NOT in `loadInstrument()` — iOS Safari gesture chain requirement
- **Phase 2 constraint:** Use generation counter for instrument-switch abort; dispose old sampler before constructing new one
- **Phase 3 constraint:** `sampler.releaseAll()` + `Tone.getTransport().stop()` + `Tone.getTransport().cancel()` + 50 ms pause before every `playProgression()` call
- [Phase 01-pure-domain]: vitest.config.ts separate from vite.config.ts: React plugin targets browser; node env avoids decode-audio-data/window-undefined surprises
- [Phase 01-pure-domain]: CHROMATIC_NOTES intentionally duplicated in chordVocab.ts (not imported from nashville.ts) — chordVocab is trainer subsystem source of truth (VOCAB-01)
- [Phase 01-pure-domain]: STORAGE_KEY has no version in key name — version lives inside JSON body to enable migration detection
- [Phase 01-pure-domain]: chordLabel secondary-dominant convention: V/V + dom7 → 'V/V7' (suffix after full degree symbol, not 'V7/V')
- [Phase 01-pure-domain]: DEGREE_ALLOWED_QUALITIES whitelist rejects vii°+sus2, I+m7b5, etc. — plan 01-04 presets must stay within allowed quality groups per degree
- [Phase 01-pure-domain]: add9 max inversion is 2 (not 3) — bass-9th voicing is musically incoherent
- [Phase 01-pure-domain]: stats ring buffer uses slice(-(N-1))+append — no aliasing of input arrays; pure by construction
- [Phase 01-pure-domain]: Rung 4 (Full Major Diatonic) adds I/maj/1 (tonic 1st inversion) as new chord to satisfy ladder property — all plain triads were present in Rung 3
- [Phase 01-pure-domain]: TC-PRESET-05 ladder check compares each rung against its immediately preceding rung only, not the full accumulated set — rungs are progressive not strictly cumulative
- [Phase 01-pure-domain]: STORAGE_KEY = 'jam-buddy.trainer' (no version in key); version:1 inside JSON body; parse() throws on corrupt JSON — wrapper catches; Pick<Storage> injection for node-env tests
- [Phase 01-pure-domain]: Piano bass placement uses upper-boundary rule (drop if rawBass >= (baseOctave+2)*12) — plan's formula was incorrect for 1st inversions
- [Phase 01-pure-domain]: GUITAR_RANGE.min locked to MIDI 40 (E2) matching OGG manifest; REQUIREMENTS.md VOICE-03 A2 wording to reconcile in Phase 2
- [Phase 01-pure-domain]: mulberry32 inlined in roundEngine.ts (no npm dependency); Math.random only as default param; adaptive weighting verified at 59.9% over 1000 seeds
- [Phase 02-sampler-engine]: Piano CDN has 30 samples (not 31 as described in plan text) — verified by HEAD-fetching all URLs
- [Phase 02-sampler-engine]: Guitar CDN has 37 samples (not 36 as described in plan text) — D2/D3/D4/D5 all present on jsDelivr
- [Phase 02-sampler-engine]: SamplerEngineCore class exported as primary testable unit — no @testing-library/react needed for unit tests
- [Phase 02-sampler-engine]: vi.hoisted() + function keyword required for new Tone.Sampler/Part Vitest mocks (arrow functions not constructable)
- [Phase 02-sampler-engine]: Smoke harness lives at /smoke.html via Vite multi-page input (rollupOptions.input); src/smoke-entry.tsx mounts a separate React tree so App.tsx is untouched — preserved as a regression artifact for later phases
- [Phase 02-sampler-engine]: Bundle bytes recorded — piano 1.92 MB, guitar 6.25 MB, combined 8.17 MB (TEST-03 PASS at combined level)
- [Phase 02-sampler-engine]: AUDIO-06 invariant confirmed across all 3 plans — useAudioEngine.ts byte-identical
- [Phase 02-sampler-engine]: WebKit/Safari does not support OGG (Vorbis) — current guitar pack fails to decode; deferred to Phase 3+ as MP3-pack swap (sample-format choice, not engine bug)
- [Phase 02-sampler-engine]: 50 ms gap kept as default; 5 rapid replays produced 0 JS errors on Chromium + WebKit; audible-pop ear-test deferred to real iOS hardware
- [Phase 03-state-machine-round-player]: trainerReducer is a pure module — no React/Tone/IO; useReducer call lives in Plan 03-02's hook. Reducer's NEXT case returns initialTrainerState by reference; hook MUST commit stats BEFORE dispatching NEXT
- [Phase 03-state-machine-round-player]: SHOW_ANSWER preserves locked-correct slots by reference (.map returns same s in else branch) — testable via .toBe identity assertion; protects user's already-earned correct guesses when they request reveal
- [Phase 03-state-machine-round-player]: TrainerCore class + thin useTrainer adapter mirrors SamplerEngineCore pattern from Phase 2 — orchestration unit-testable without @testing-library/react; mocked-engine tests fast-forward Tone.Transport time by capturing scheduleOnce + getDraw.schedule callbacks
- [Phase 03-state-machine-round-player]: AUDIO_FINISHED dispatched via Tone.getTransport().scheduleOnce(`${totalBars}m`) wrapped in Tone.getDraw().schedule — Pitfall 2 fix (playProgression Promise resolves at scheduling time, not audio finish)
- [Phase 03-state-machine-round-player]: Lazy-then-eager loadInstrument resolves CONTEXT open question — first play() loads if status==='idle' (preserves AUDIO-02); subsequent prefs.instrument changes load eagerly via React adapter useEffect once an instrument has loaded
- [Phase 03-state-machine-round-player]: 1500ms wrong-attempt CLEAR_WRONG delay locked as TrainerCore.WRONG_CLEAR_DELAY_MS; timer cleared on next guess(), next(), and dispose() (Pitfall 3 leak guard)
- [Phase 03-state-machine-round-player]: computePreviewNotes synthesizes octave-up root for piano triad (3-voice voicing) so 'chord' tonic preview is always 4 notes regardless of instrument — discovered as Rule-1 deviation during GREEN B

### Pending Todos

- **Phase 3 verification next** — run `/gsd:verify-work` to gate Phase 3 (all 12 requirements covered: PLAYER-03 from Plan 03-01; CTRL-01..07 + PLAYER-01/02/04/05 from Plan 03-02)
- **Phase 4 planning** — UI components: route entry, Sidebar prefs panel, Round Player view (Now-Playing highlight, slot grid, button bindings to play/replay/showAnswer/guess/next); imports `useTrainer()` from Plan 03-02
- **Real iOS Safari hardware verification (deferred from 02-03 checkpoint)** — user action item: open `http://<LAN-IP>:5173/smoke.html` on real iPhone/iPad after `npm run dev -- --host`, walk through Load Piano → Play Chord → 5 rapid replays → Load Guitar → Play Chord, confirm audible-yes for each + `Tone.context.state === "running"` after first tap. Report `tune-pop:<ms>` if pops are heard.
- **Guitar sample-pack format swap for Safari support** — switch tonejs-instrument-guitar-acoustic-ogg to an MP3 equivalent OR self-host MP3-converted samples; preferably before Phase 5 ships
- **VOICE-03 wording reconciliation in REQUIREMENTS.md** — text says A2-A4 but locked range is E2-A4; defer to Phase 5 polish

### Blockers/Concerns

- (Resolved) ~~Pre-Phase-2 University of Iowa license check~~ — handled via jsdelivr-hosted MIT/CC-BY pack; license note recorded in samples.ts
- **Safari guitar audio is not functional** with current OGG sample pack — engine is correct, format choice needs to change in Phase 3+ (see Pending Todos)

## Session Continuity

Last session: 2026-04-26T23:05:23.987Z
Stopped at: Completed 03-state-machine-round-player plan 02 (TrainerCore + useTrainer composition hook; CTRL-01..07, PLAYER-01/02/04/05 covered; 413/413 tests passing)
Resume file: None
