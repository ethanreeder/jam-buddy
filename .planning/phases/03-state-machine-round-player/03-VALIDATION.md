---
phase: 3
slug: state-machine-round-player
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-26
---

# Phase 3 — Validation Strategy

> Pure reducer state-machine logic + composition hook with mocked sampler. All requirements automatable via Vitest in node — no manual smoke required for phase gate.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.5 (existing) |
| **Config file** | `vitest.config.ts` — already covers `src/hooks/**/*.test.ts` (Phase 2) |
| **Quick run command** | `npx vitest run src/hooks/useTrainer*.test.ts` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~2–3 s |
| **Manual smoke** | None required for phase gate; Phase 4 UI smoke happens later |

---

## Sampling Rate

- **After every task commit:** `npm test`
- **After every plan wave:** `npm test` + `git diff src/hooks/useAudioEngine.ts` empty
- **Phase gate:** Full suite green; ≥ 360 tests passing
- **Max feedback latency:** 5 seconds

---

## Per-Task Verification Map

| Req ID | Behavior | Test Type | Automated Command | File Exists | Status |
|--------|----------|-----------|-------------------|-------------|--------|
| CTRL-01 | tonicPreview pref persists & gates preview audio | mocked-hook | `npm test -- useTrainer -t "tonic preview"` | ❌ W0 | ⬜ pending |
| CTRL-02 | keyMode flows to RoundConfig | pure | `npm test -- useTrainer -t "key mode"` | ❌ W0 | ⬜ pending |
| CTRL-03 | length slider 2–8 default 4 | pure | `npm test -- useTrainer -t "length"` | ❌ W0 | ⬜ pending |
| CTRL-04 | tempo flows to playProgression | mocked-hook | `npm test -- useTrainer -t "tempo"` | ❌ W0 | ⬜ pending |
| CTRL-05 | instrument switch triggers loadInstrument | mocked-hook | `npm test -- useTrainer -t "instrument"` | ❌ W0 | ⬜ pending |
| CTRL-06 | adaptive flag flows; weakChords queried each play | mocked-hook | `npm test -- useTrainer -t "adaptive"` | ❌ W0 | ⬜ pending |
| CTRL-07 | startOnTonic flows to RoundConfig | pure | `npm test -- useTrainer -t "start on tonic"` | ❌ W0 | ⬜ pending |
| PLAYER-01 | play() awaits Tone.start, dispatches PLAY, schedules preview + progression, fires AUDIO_FINISHED | mocked-hook | `npm test -- useTrainer -t "play orchestration"` | ❌ W0 | ⬜ pending |
| PLAYER-02 | replay() calls playProgression; FSM unchanged | mocked-hook | `npm test -- useTrainer -t "replay"` | ❌ W0 | ⬜ pending |
| PLAYER-03 | SHOW_ANSWER flips remaining slots to revealed-only; phase → revealed | pure reducer | `npm test -- useTrainerState -t "SHOW_ANSWER"` | ❌ W0 | ⬜ pending |
| PLAYER-04 | NEXT commits stats then resets round | pure + mocked | `npm test -- useTrainer -t "next"` | ❌ W0 | ⬜ pending |
| PLAYER-05 | onChordStart updates currentChordIndex via Tone.Draw | mocked-hook | `npm test -- useTrainer -t "now playing"` | ❌ W0 | ⬜ pending |
| (FSM transitions, all phases) | All TrainerAction × Phase combinations | pure reducer | `npm test -- useTrainerState` | ❌ W0 | ⬜ pending |
| AUDIO-06 invariant | useAudioEngine.ts byte-identical | regression | `git diff src/hooks/useAudioEngine.ts` empty | ✅ existing | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/hooks/useTrainerState.ts` + `useTrainerState.test.ts` — reducer + types (NEW)
- [ ] `src/hooks/useTrainer.ts` + `useTrainer.test.ts` — composition hook + TrainerCore class (NEW)
- [ ] Verify `vitest.config.ts` glob already covers `src/hooks/**/*.test.ts` (Phase 2 already expanded — should be no-op)
- [ ] No new devDependencies required

---

## Manual-Only Verifications

None for Phase 3. Audio is exercised via mocked sampler; real-audio smoke happens in Phase 5.

---

## Validation Sign-Off

- [ ] All 12 phase requirement IDs have automated verify
- [ ] Sampling continuity: every task commit ends with `npm test`
- [ ] Wave 0 covers MISSING references (the four new files above)
- [ ] No watch flags
- [ ] Feedback latency < 5 s
- [ ] AUDIO-06 byte-identical guard in every plan

**Approval:** pending
