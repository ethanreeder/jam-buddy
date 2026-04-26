---
phase: 1
slug: pure-domain
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-25
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Every requirement is validated by automated unit tests except the manual U-of-Iowa license check.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.5 |
| **Config file** | `vitest.config.ts` (repo root) — created in Wave 0 |
| **Quick run command** | `npm test` (`vitest run`) |
| **Full suite command** | `npm run test:coverage` (`vitest run --coverage`) |
| **Estimated runtime** | ~2–5 seconds (pure logic, node env) |

---

## Sampling Rate

- **After every task commit:** Run `npm test`
- **After every plan wave:** Run `npm run test:coverage`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 5 seconds

---

## Per-Task Verification Map

> Task IDs are placeholders until plans land. The orchestrator will rewrite them after `/gsd:plan-phase` produces PLAN.md files. The Requirement → Test mapping below is canonical.

| Req ID | Behavior | Test Type | Automated Command | File Exists | Status |
|--------|----------|-----------|-------------------|-------------|--------|
| VOCAB-01 | Chord tuple exists, independent of nashville.ts | unit | `npm test -- chordVocab` | ❌ W0 | ⬜ pending |
| VOCAB-02 | All DegreeSymbols in union, round-trip | unit | `npm test -- chordVocab` | ❌ W0 | ⬜ pending |
| VOCAB-03 | All 17 Qualities in union, interval table coverage | unit | `npm test -- chordVocab` | ❌ W0 | ⬜ pending |
| VOCAB-04 | Inversions 0–3, voicing builds from bass; inversion-3 throws on triads | unit | `npm test -- chordVocab` | ❌ W0 | ⬜ pending |
| VOCAB-05 | Sharp-canonical spelling in every key | unit | `npm test -- chordVocab` | ❌ W0 | ⬜ pending |
| VOICE-01 | Piano stacks from bass upward per inversion | unit | `npm test -- voicings` | ❌ W0 | ⬜ pending |
| VOICE-02 | Guitar uses idiomatic recipes per (quality, inversion) | unit | `npm test -- voicings` | ❌ W0 | ⬜ pending |
| VOICE-03 | Guitar voicings stay within sample range (E2–A4 per research finding) | unit | `npm test -- voicings` | ❌ W0 | ⬜ pending |
| PRESET-01 | 12 preset ladder rungs exist (snapshot test) | unit | `npm test -- presets` | ❌ W0 | ⬜ pending |
| PRESET-02 | "Drill weak chords" preset slot exists | unit | `npm test -- presets` | ❌ W0 | ⬜ pending |
| PRESET-03 | Preset replace vs. stack — *Phase 1 deferred (UI logic in Phase 4)* | N/A | data only | ❌ W0 | ⬜ pending |
| PRESET-04 | Every chord in every preset is constructible | unit | `npm test -- presets` | ❌ W0 | ⬜ pending |
| PRESET-05 | Toggled set persists across reloads | unit | `npm test -- persistence` | ❌ W0 | ⬜ pending |
| ROUND-01 | Round generates N chords from toggled set | unit | `npm test -- roundEngine` | ❌ W0 | ⬜ pending |
| ROUND-02 | First chord random unless startOnTonic forces I/i | unit | `npm test -- roundEngine` | ❌ W0 | ⬜ pending |
| ROUND-03 | Repeats allowed by default; suppressed when allowRepeats=false | unit | `npm test -- roundEngine` | ❌ W0 | ⬜ pending |
| ROUND-04 | Key resolves from keyMode (fixed vs random) | unit | `npm test -- roundEngine` | ❌ W0 | ⬜ pending |
| STATS-01 | recordOutcome keyed by chordKey | unit | `npm test -- stats` | ❌ W0 | ⬜ pending |
| STATS-02 | Stats are key-agnostic | unit | `npm test -- stats` | ❌ W0 | ⬜ pending |
| STATS-03 | 20-entry rolling buffer, exposures, correct, lastSeenAt | unit | `npm test -- stats` | ❌ W0 | ⬜ pending |
| STATS-04 | Weak = accuracy < 0.75 AND exposures ≥ 8 | unit | `npm test -- stats` | ❌ W0 | ⬜ pending |
| STATS-06 | Adaptive weighting biases toward weak chords (statistical test, 1000 seeded runs) | unit | `npm test -- roundEngine` | ❌ W0 | ⬜ pending |
| PERSIST-01 | Prefs survive reload (round-trip) | unit | `npm test -- persistence` | ❌ W0 | ⬜ pending |
| PERSIST-02 | Stats survive reload (round-trip) | unit | `npm test -- persistence` | ❌ W0 | ⬜ pending |
| PERSIST-03 | version in body; mismatch resets with warning | unit | `npm test -- persistence` | ❌ W0 | ⬜ pending |
| PERSIST-04 | JSON parse / quota error resets cleanly with warning | unit | `npm test -- persistence` | ❌ W0 | ⬜ pending |
| TEST-01 | Vitest tests pass with strictly-ascending-MIDI invariant in voicings tests | unit | `npm test` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

These files must exist (as scaffolds with failing tests) before implementation tasks begin:

- [ ] `vitest.config.ts` — root, `environment: 'node'`, `@vitest/coverage-v8` provider
- [ ] `package.json` scripts: `"test"`, `"test:watch"`, `"test:coverage"`
- [ ] `npm install -D vitest @vitest/coverage-v8` — installed and committed
- [ ] `src/training/chordVocab.ts` + `chordVocab.test.ts` — test skeleton compiles, asserts fail
- [ ] `src/training/voicings.ts` + `voicings.test.ts` — test skeleton compiles, asserts fail
- [ ] `src/training/presets.ts` + `presets.test.ts` — test skeleton compiles, asserts fail
- [ ] `src/training/roundEngine.ts` + `roundEngine.test.ts` — test skeleton compiles, asserts fail
- [ ] `src/training/stats.ts` + `stats.test.ts` — test skeleton compiles, asserts fail
- [ ] `src/training/persistence.ts` + `persistence.test.ts` — test skeleton compiles, asserts fail

Wave 0 completion criterion: `npm test` exits non-zero (because tests fail), but no compilation or import errors. This proves the harness works.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| University of Iowa guitar sample license | Phase exit criterion (CONTEXT.md §Specifics) | License pages can't be assertion-tested; require human review of policy text | Visit `theremin.music.uiowa.edu` directly, locate the music samples download/policy page, screenshot or copy the "without restrictions" / public-domain language. If the policy is unclear or absent, switch the Phase 2 sample plan to host a small subset under `/public/samples/guitar/` from `tonejs-instrument-guitar-acoustic-ogg` (which has a verified MIT/CC-by 3.0 npm license). |

---

## Validation Sign-Off

- [ ] All requirement IDs have an automated verify entry or Wave 0 dependency
- [ ] Sampling continuity: every task block ends with a `npm test` run; no 3 consecutive tasks without verify
- [ ] Wave 0 covers all MISSING references (config, scripts, scaffolds)
- [ ] No watch-mode flags in CI/automated commands (`vitest run`, never `vitest`)
- [ ] Feedback latency < 5 s for `npm test` on the pure-logic suite
- [ ] `nyquist_compliant: true` will be set in frontmatter once plans are reviewed and the Per-Task Verification Map is filled with real task IDs

**Approval:** pending
