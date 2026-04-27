---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: completed
stopped_at: Phase 5 complete (Plan 05-03 + phase rollup); v1 milestone complete; all 3 REQ IDs PASS; all 4 DPs closed; locked-files invariant intact
last_updated: "2026-04-27T17:29:36.938Z"
last_activity: "2026-04-27 — Plan 05-03 complete; Phase 5 + v1 milestone complete. All 3 REQ IDs (MODE-01, MODE-02, TEST-02) PASS; all 4 DPs (DP-1..DP-4) closed; npm run build exits 0; npm run test:e2e PASS 14/14 on Chromium; smoke driver single-click pass on Chromium + WebKit; locked-files invariant intact."
progress:
  total_phases: 5
  completed_phases: 5
  total_plans: 20
  completed_plans: 20
  percent: 100
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-04-25)

**Core value:** The user can build instantaneous chord-recognition skill through unlimited self-paced reps, with a chord vocabulary that scales from triads to sus/9/13/m7b5/dim7 and supports inversions — using real instrument samples (piano default, guitar selectable).
**Current focus:** v1 MILESTONE COMPLETE. Phase 5 — Integration COMPLETE (all 3 plans done; all 3 REQ IDs PASS; all 4 deferred polish items closed; locked-files invariant intact). Ready for `/gsd:verify-work` (phase 5 gate) and `/gsd:retrospective` (milestone wrap-up).

## Current Position

Phase: 5 of 5 (Integration — COMPLETE; 3/3 plans done: 05-01 + 05-02 + 05-03)
Plan: 3 of 3 in Phase 5 done — TEST-02 Playwright integration test (14/14 PASS Chromium) + DP-3 build cleanup (tsc -b errors fixed; npm run build exits 0) + Phase 5 rollup SUMMARY
Status: Phase 5 complete. Plan 05-03 closed final phase exit criteria — `npm run build` exits 0 (DP-3: 6 surgical tsc-b fixes across useTrainerState.ts + 5 test files); `npm run test:e2e` exits 0 with PASS — all 14 steps green on Chromium (TEST-02: bare-playwright .mjs spec at tests/integration/trainer.spec.mjs drives the production app entry App.tsx → Sidebar → ChordTrainer; sidebar-scoped locators avoid strict-mode collision; Show Answer in step 8 instead of per-slot guesses since guess-correctness has full unit coverage); 524/524 tests still green (no test-count delta — DP-3 was surface-level edits only); final smoke driver run shows Chromium + WebKit single-click pass with webkitGuitarNoteVisible=true. Locked-files invariant intact across all 3 plans (5 files byte-identical: nashville.ts, ChordPlayer.tsx, Metronome.tsx, ScaleExplorer.tsx, useAudioEngine.ts); useTrainer.ts also byte-identical across phase. v1 milestone reached. Open follow-up: real iOS hardware audible-yes verification (user action item — automation cannot audibly confirm).
Last activity: 2026-04-27 — Plan 05-03 complete; Phase 5 + v1 milestone complete. All 3 REQ IDs (MODE-01, MODE-02, TEST-02) PASS; all 4 DPs (DP-1..DP-4) closed.

Progress: [██████████] 100%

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
| Phase 05-integration P02 | 8 | 3 tasks | 10 files |
| Phase 05-integration P03 | 7min | 3 tasks | 10 files |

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
- [Phase 05-integration]: Plan 05-02 — DP-1 headless race fix uses wrapper-level property getters (Open Question option a); useTrainer.ts byte-identical, SamplerEngine interface unchanged
- [Phase 05-integration]: Plan 05-02 — DP-2 MP3 fallback via additive pickInstrumentManifest(instrument, ua) selector; tonejs-instrument-guitar-acoustic-mp3@1.1.2 (37 keys = OGG package); piano path-independent
- [Phase 05-integration]: Plan 05-02 — isSafari extended to accept optional UA arg so manifest selector can be unit-tested with hardcoded UA strings (no global stubbing); existing call sites unchanged
- [Phase 05-integration]: Plan 05-02 — Smoke driver detection switched from Show-Answer-visibility (false-positive during 12s audio window) to Replay-button-visibility (immediate signal that state.phase !== idle)
- [Phase 05-integration]: Plan 05-03 — DP-3 fixed via 6 surgical single-line edits; void _exhaustive sentinel preserves exhaustiveness check while satisfying noUnusedLocals; ReturnType<typeof Tone.getX> casts over named Tone.*Class types (more version-stable)
- [Phase 05-integration]: Plan 05-03 — Bare playwright .mjs spec (matches scripts/*-smoke.mjs) over @playwright/test; sidebar-scoped locators via getByRole('complementary') to avoid strict-mode collision with mode-internal controls; Show Answer in step 8 instead of per-slot guesses (full guess-correctness covered by unit tests)
- [Phase 05-integration]: Phase 5 complete; v1 milestone complete; all 3 REQ IDs (MODE-01, MODE-02, TEST-02) PASS; all 4 DPs (DP-1..DP-4) closed; locked-files invariant intact across all 3 plans (5 files byte-identical); useTrainer.ts byte-identical across phase

### Pending Todos

- **(v1 milestone reached — no in-flight implementation work remaining)**
- **Run `/gsd:verify-work`** for the Phase 5 gate (all 3 REQ IDs + 4 DPs verified in `.planning/phases/05-integration/05-SUMMARY.md`)
- **Run `/gsd:retrospective`** for the v1 milestone wrap-up
- **Real iOS Safari hardware verification (user action — automation cannot audibly confirm)** — open `http://<LAN-IP>:5173/` on real iPhone/iPad after `npm run dev -- --host`, navigate to "Chord Trainer" mode, apply preset, click Play, confirm audio is audible. With Plan 05-02's MP3 fallback, guitar audio is now expected to work on Safari; if it doesn't, the smoke evidence (WebKit `idle-returned` + `webkitGuitarNoteVisible: true`) suggests a real-device-only regression worth investigating.
- **v2 work** (tracked in REQUIREMENTS.md "v2 Requirements"): POLISH-01..04 (SRS scheduling, per-key stats, custom presets, two-step answer mechanic), PLAT-01..02 (cloud sync, pre-rendered strummed-guitar samples).

### Blockers/Concerns

- (Resolved) ~~Pre-Phase-2 University of Iowa license check~~ — handled via jsdelivr-hosted MIT/CC-BY pack; license note recorded in samples.ts
- (Resolved 2026-04-27) ~~Safari guitar audio is not functional with current OGG sample pack~~ — Plan 05-02 added GUITAR_MP3_MANIFEST + pickInstrumentManifest selector; useSamplerEngine.loadInstrument calls the selector. WebKit smoke run reaches `idle-returned` with the new positive-framing copy visible.
- (Resolved 2026-04-27) ~~TrainerCore stale-wrapper race in src/hooks/useTrainer.ts~~ — Plan 05-02 fixed at the wrapper layer (option (a) — `useSamplerEngine` returns `{ get status(), get error(), get currentInstrument() }`); useTrainer.ts byte-identical; smoke driver `requiredDoubleClick: false` on Chromium + WebKit.
- (Resolved 2026-04-27) ~~`npm run build` exits non-zero (DP-3)~~ — Plan 05-03 fixed all 6 documented tsc-b errors with surgical single-line edits across one production file (useTrainerState.ts) and five test files; vite build now succeeds.
- (Resolved 2026-04-27) ~~Playwright integration test missing (TEST-02)~~ — Plan 05-03 added `tests/integration/trainer.spec.mjs` (bare-playwright .mjs spec); `npm run test:e2e` PASS — all 14 steps green on Chromium; zero console errors throughout the flow.

## Session Continuity

Last session: 2026-04-27T17:29:20.081Z
Stopped at: Phase 5 complete (Plan 05-03 + phase rollup); v1 milestone complete; all 3 REQ IDs PASS; all 4 DPs closed; locked-files invariant intact
Resume file: None
