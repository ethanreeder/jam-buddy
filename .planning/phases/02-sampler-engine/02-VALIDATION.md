---
phase: 2
slug: sampler-engine
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-26
---

# Phase 2 — Validation Strategy

> Phase 2 mixes pure-logic unit tests (sample manifest, generation-counter abort, status state machine) with mocked-Tone integration tests (Tone.Sampler interaction) and manual smoke (real audio on Chrome + iOS Safari + DevTools network bytes). Audio output and AudioContext gestures cannot be asserted in node — they go to manual smoke.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.5 |
| **Config file** | `vitest.config.ts` (exists; Wave 0 expands `include` to add `src/hooks/**/*.test.ts`) |
| **Quick run command** | `npm test` |
| **Full suite command** | `npm run test:coverage` |
| **Estimated runtime** | ~2–5 seconds (unchanged — hook tests use mocked `tone`) |
| **Manual smoke** | Playwright-driven Chrome + Safari/iOS smoke session, results recorded in 02-SUMMARY.md |

---

## Sampling Rate

- **After every task commit:** `npm test`
- **After every plan wave:** `npm run test:coverage`
- **Before `/gsd:verify-work`:** Full suite green + all four pitfall manual smoke entries recorded
- **Max feedback latency:** 5 seconds (automated); manual smoke is one-time per phase

---

## Per-Task Verification Map

| Req ID | Behavior | Test Type | Automated Command | File Exists | Status |
|--------|----------|-----------|-------------------|-------------|--------|
| AUDIO-01 | `SAMPLE_MANIFESTS` has both instruments with valid baseUrl + non-empty urls | unit | `npm test -- samples` | ❌ W0 | ⬜ pending |
| AUDIO-01 | All `urls` keys are sharp-canonical pitches; values well-formed relative paths | unit | `npm test -- samples` | ❌ W0 | ⬜ pending |
| AUDIO-02 | `useSamplerEngine` initializes idle; sampler not constructed until `loadInstrument` is called from a user gesture | unit (mocked) | `npm test -- useSamplerEngine` | ❌ W0 | ⬜ pending |
| AUDIO-02 | Sample fetches happen on first `loadInstrument`, not at app start | manual smoke | DevTools Network panel — no sample requests on initial page load | N/A | ⬜ pending |
| AUDIO-03 | `Tone.start()` called before any `triggerAttackRelease` in play path | unit (mocked, asserts call order) | `npm test -- useSamplerEngine` | ❌ W0 | ⬜ pending |
| AUDIO-03 | iOS Safari: first Play click produces audible audio | manual smoke | Open in iOS Safari → Play → audible chord; verify `Tone.context.state === 'running'` in console | N/A | ⬜ pending |
| AUDIO-04 | Mid-load instrument switch: stale sampler disposed; only final instrument commits | unit (mocked, generation counter) | `npm test -- useSamplerEngine` | ❌ W0 | ⬜ pending |
| AUDIO-04 | Mid-load smoke: switch piano → guitar before piano finishes loading; guitar plays | manual smoke | Throttled network DevTools → start piano load → switch to guitar → only guitar audible | N/A | ⬜ pending |
| AUDIO-05 | `releaseAll()` called before first attack on every replay path | unit (mocked, asserts call order) | `npm test -- useSamplerEngine` | ❌ W0 | ⬜ pending |
| AUDIO-05 | Rapid replay produces no pop or doubled volume | manual smoke | Click Replay 5x rapidly — listen for clicks/doubling | N/A | ⬜ pending |
| AUDIO-06 | `useAudioEngine` (chord-player) still works unchanged | regression unit | `npm test` (existing 309 tests stay green) | ✅ existing | ⬜ pending |
| AUDIO-06 | Chord-player mode still produces audio after Phase 2 changes | manual smoke | Switch to chord-player → click Play → audio plays | N/A | ⬜ pending |
| AUDIO-07 | Status transitions: idle → loading → ready/error | unit (mocked) | `npm test -- useSamplerEngine` | ❌ W0 | ⬜ pending |
| AUDIO-07 | `error` field carries the underlying Error.message verbatim | unit (mocked) | `npm test -- useSamplerEngine` | ❌ W0 | ⬜ pending |
| TEST-03 | Piano samples ≤ 8 MB; guitar ≤ 6 MB; combined ≤ 10 MB | manual smoke (DevTools Network) | Record bytes per instrument after first Play; attach screenshot or paste numbers to 02-SUMMARY.md | N/A | ⬜ pending |
| (Tone.Draw guard) | `onChordStart` callback fires via `Tone.getDraw().schedule`, not raw transport | unit (mocked) | `npm test -- useSamplerEngine` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/training/samples.ts` + `samples.test.ts` — manifest module + tests
- [ ] `src/hooks/useSamplerEngine.ts` + `useSamplerEngine.test.ts` — hook scaffold + mocked-Tone test stubs
- [ ] `vitest.config.ts` — add `'src/hooks/**/*.test.ts'` to `include` glob
- [ ] Decision: install `@testing-library/react` if `renderHook` is needed (research notes this is open — may not be needed if we test the hook factory directly with module-level mocks)
- [ ] Enumerate all 36 guitar OGG filenames from jsDelivr at `cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-ogg@1.1.0/` — populate `SAMPLE_MANIFESTS.guitar.urls`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Audible chord (piano) | AUDIO-01..02, AUDIO-07 (success path) | Audio output not assertable in node | Open in Chrome → switch to chord-trainer mode → toggle a few chords on → click Play. Listen. Note "audible: yes/no" in 02-SUMMARY. |
| Audible chord (guitar) | AUDIO-01..02, AUDIO-07 (success path) | Audio output not assertable | Same as above with guitar instrument selected. |
| iOS Safari first-gesture | AUDIO-03 | iOS AudioContext suspension is OS-specific, not reproducible in node | Same flow on iPhone/iPad Safari. Verify audible after first click. Open DevTools console, check `Tone.context.state === 'running'`. |
| Replay pop test | AUDIO-05 | Audible artifact, not assertable | Play a round, then click Replay 5x rapidly. Listen for click/pop or doubled volume. Tune the silence interval (default 50 ms) if artifacts heard. |
| Mid-load instrument switch | AUDIO-04 | Race condition needs realistic network timing | Chrome DevTools → Network → "Slow 3G" throttle → start loading piano → before it finishes, switch to guitar → only guitar audio should sound. |
| Existing chord-player regression | AUDIO-06 | Cross-mode audio behavior | Switch to chord-player mode after Phase 2 changes → play any pattern → existing audio still works. |
| Sample bundle bytes | TEST-03 | Network panel inspection only | DevTools Network → record bytes for each instrument's samples after first Play → confirm piano ≤ 8 MB, guitar ≤ 6 MB. Paste numbers/screenshot into 02-SUMMARY. |

---

## Validation Sign-Off

- [ ] All requirement IDs have automated verify or explicit manual-smoke entry
- [ ] Sampling continuity: every code-touching task ends with `npm test`; manual smoke runs after Wave 2 (implementation) before phase verifier
- [ ] Wave 0 covers all MISSING references (manifest module, hook scaffold, vitest config glob, guitar URL list)
- [ ] No watch flags in CI commands
- [ ] Feedback latency < 5 s for `npm test`
- [ ] `nyquist_compliant: true` will be set when plans are reviewed and the Per-Task Verification Map is filled with real task IDs

**Approval:** pending
