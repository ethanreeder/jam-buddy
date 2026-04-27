---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: in_progress
stopped_at: Completed 05-integration plan 01 (Mode wiring + DP-4 doc fix; 513/513 tests; locked-files invariant intact)
last_updated: "2026-04-27T17:04:06.684Z"
last_activity: 2026-04-27 — Plan 05-01 complete; ChordTrainer wired into Sidebar+App.tsx, VOICE-03 reconciled (DP-4 closed). Next: Plan 05-02 (Playwright integration test + DP-1 + DP-2).
progress:
  total_phases: 5
  completed_phases: 4
  total_plans: 20
  completed_plans: 19
  percent: 95
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-04-25)

**Core value:** The user can build instantaneous chord-recognition skill through unlimited self-paced reps, with a chord vocabulary that scales from triads to sus/9/13/m7b5/dim7 and supports inversions — using real instrument samples (piano default, guitar selectable).
**Current focus:** Phase 5 — Integration. Plan 05-01 COMPLETE (ChordTrainer wired into production app via Sidebar nav + App.tsx switch; VOICE-03 wording reconciled). Next: Plan 05-02 (Playwright integration test + DP-1 headless race fix + DP-2 Safari MP3 fallback).

## Current Position

Phase: 5 of 5 (Integration — IN PROGRESS; 1/3 plans complete: 05-01 done)
Plan: 1 of 3 in Phase 5 done — Mode wiring (Sidebar entry + App.tsx switch case + VOICE-03 doc fix)
Status: Plan 05-01 complete — ChordTrainer reachable from production sidebar; 4-mode regression coverage in place (Sidebar.test.tsx + App.test.tsx); 513/513 tests pass (504 baseline + 9 new). Locked-files invariant verified intact across nashville.ts, ChordPlayer.tsx, Metronome.tsx, ScaleExplorer.tsx, useAudioEngine.ts. DP-4 closed (VOICE-03 wording → E2-A4). Open Phase 5 work: 05-02 (Playwright + DP-1 + DP-2), 05-03 (DP-3 build cleanup).
Last activity: 2026-04-27 — Plan 05-01 complete; ChordTrainer wired into Sidebar+App.tsx, VOICE-03 reconciled (DP-4 closed). Next: Plan 05-02 (Playwright integration test + DP-1 + DP-2).

Progress: [█████████░] 95%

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
| Phase 04-ui-components P01 | 6 min | 4 tasks | 12 files |
| Phase 04-ui-components P02 | ~9 min | 3 tasks (each split RED+GREEN) | 6 files |
| Phase 04-ui-components P04 | 3min | 2 tasks | 3 files |
| Phase 04-ui-components P05 | 25min | 3 tasks | 4 files |
| Phase 05-integration P01 | 3 min | 3 tasks | 7 files |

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
- [Phase 04-ui-components]: Vitest 4 projects[] config (unit/node + component/jsdom) with extension-based glob split (.test.ts vs .test.tsx) — coverage stays at root because per-project coverage isn't supported in Vitest 4
- [Phase 04-ui-components]: useKeyboardShortcuts uses handler-ref pattern (useRef + assign on every render) to prevent stale-closure bugs; INPUT/TEXTAREA/SELECT/contenteditable suppression matches ChordPlayer.tsx convention
- [Phase 04-ui-components]: Trainer-smoke harness scaffolded with placeholder mount in plan 04-01; ChordTrainer wiring deferred to plan 04-04 per phase plan — keeps 04-01 a strict infra plan
- [Phase 04-ui-components]: Pre-existing peer-dep (vite 8 vs @tailwindcss/vite ^7) and pre-existing tsc-b errors logged in deferred-items.md; locked-files invariant prevented inline fixes for the _exhaustive: never sentinel in useTrainerState.ts
- [Phase 04-ui-components]: Leaf components are stateless pure-prop with no useTrainer composition-hook imports (Pitfall 9 — locked component contract). Edits flow through onChange(updater) callback shape that maps directly to UseTrainer.setPrefs. Verified by grep across RoundPlayer/RoundControls/StatsView
- [Phase 04-ui-components]: StatsView heatmap drops inversion via `${degree}:${quality}` groupKey (aggregate-over-inversions per 04-RESEARCH.md Open Q recommendation); weak-list keeps full Chord with inversion since weakChords() returns Chord[] from Phase 1 unchanged
- [Phase 04-ui-components]: accuracyColor exported helper uses literal Tailwind class strings only (Pitfall 5 protection); 4 thresholds tested at boundaries (exposures<8, accuracy<0.5, accuracy<0.75, accuracy>=0.75) including exact-50% and exact-75% transitions
- [Phase 04-ui-components]: vi.spyOn(window, 'confirm').mockReturnValueOnce(true|false) with both branches asserted in same test suite for confirm-gated reset paths (mandatory must-have for STATS-05)
- [Phase 04-ui-components]: vi.mock('../../utils/browser') hoisted before imports + per-test vi.mocked(isSafari).mockReturnValue toggling for Safari-conditional UI rendering branches; both true/false branches asserted in RoundControls.test.tsx
- [Phase 04-ui-components]: ChordTrainer is the ONLY component-layer caller of useTrainer (locked component contract / Pitfall 9 verified by grep); 6 sub-panels remain pure-prop / callback
- [Phase 04-ui-components]: onResetStats writes empty stats via persistence + window.location.reload — does NOT extend the Phase 3 useTrainer surface (lock holds); honors CONTEXT.md YAGNI-on-undo
- [Phase 04-ui-components]: File-private toggleChord/unionChords helpers in ChordTrainer.tsx encode PRESET-03 replace vs shift-stack-with-dedupe-union semantics — single-call-site, KISS, not exported
- [Phase 04-ui-components]: Trainer-smoke driver absorbs the headless stale-wrapper race via two-click-with-Sampler:ready-wait — real desktop hardware does not hit the race (loadInstrument takes longer than React commit cycle) but headless Playwright consistently triggers it
- [Phase 05-integration]: Plan 05-01 — Mode integration is purely additive: Mode union appends 'chord-trainer', Sidebar NAV_ITEMS appends one entry, App.tsx adds 1 import + 1 switch case. Locked-files invariant intact across nashville.ts/ChordPlayer.tsx/Metronome.tsx/ScaleExplorer.tsx/useAudioEngine.ts.
- [Phase 05-integration]: Plan 05-01 — vitest.config.ts component-project include extended with 'src/*.test.tsx' so root-level App.test.tsx is discovered (Rule 3 deviation). Existing test discovery semantics unchanged.
- [Phase 05-integration]: Plan 05-01 — App.tsx route test pattern: vi.mock all 4 mode children at module top with identifiable headings; asserts routing without booting Tone.js / sample manifests (mirrors Phase 4 ChordTrainer.test.tsx pattern).

### Pending Todos

- **Phase 3 verification next** — run `/gsd:verify-work` to gate Phase 3 (all 12 requirements covered: PLAYER-03 from Plan 03-01; CTRL-01..07 + PLAYER-01/02/04/05 from Plan 03-02)
- **Phase 4 planning** — UI components: route entry, Sidebar prefs panel, Round Player view (Now-Playing highlight, slot grid, button bindings to play/replay/showAnswer/guess/next); imports `useTrainer()` from Plan 03-02
- **Real iOS Safari hardware verification (deferred from 02-03 checkpoint)** — user action item: open `http://<LAN-IP>:5173/smoke.html` on real iPhone/iPad after `npm run dev -- --host`, walk through Load Piano → Play Chord → 5 rapid replays → Load Guitar → Play Chord, confirm audible-yes for each + `Tone.context.state === "running"` after first tap. Report `tune-pop:<ms>` if pops are heard.
- **Guitar sample-pack format swap for Safari support** — switch tonejs-instrument-guitar-acoustic-ogg to an MP3 equivalent OR self-host MP3-converted samples; preferably before Phase 5 ships
- **VOICE-03 wording reconciliation in REQUIREMENTS.md** — text says A2-A4 but locked range is E2-A4; defer to Phase 5 polish

### Blockers/Concerns

- (Resolved) ~~Pre-Phase-2 University of Iowa license check~~ — handled via jsdelivr-hosted MIT/CC-BY pack; license note recorded in samples.ts
- **Safari guitar audio is not functional** with current OGG sample pack — engine is correct, format choice needs to change in Phase 3+ (see Pending Todos)
- TrainerCore stale-wrapper race in src/hooks/useTrainer.ts — play() reads frozen wrapper.status snapshot after await; deferred to Phase 5 polish (suggested fix: stable getter on wrapper or pass SamplerEngineCore directly)

## Session Continuity

Last session: 2026-04-27T17:04:06.682Z
Stopped at: Completed 05-integration plan 01 (Mode wiring + DP-4 doc fix; 513/513 tests; locked-files invariant intact)
Resume file: None
