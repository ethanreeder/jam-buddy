---
phase: 5
slug: integration
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-27
---

# Phase 5 — Validation Strategy

> Final integration phase. Mode wiring + Playwright integration test cover the REQ-IDs. Deferred polish (DP-1..DP-4) is verified by a mix of unit tests, smoke runs, and build success.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.5 (existing) + Playwright 1.59 (already installed, Phase 2) |
| **Vitest config** | unchanged (projects[] from Phase 4) |
| **Playwright config** | `playwright.config.ts` (NEW or extending existing if any) |
| **Quick run** | `npm test` (vitest both projects) |
| **Full suite** | `npm test && npm run test:e2e` (vitest + playwright) |
| **Build gate** | `npm run build` must exit 0 |
| **Estimated runtime** | vitest ~5–8 s; playwright ~10–20 s |

---

## Sampling Rate

- **Per task commit:** `npm test` + `npm run build`
- **After Playwright test lands:** `npm run test:e2e` (Chromium only at gate; WebKit bonus)
- **Phase gate:** all of: `npm test` green, `npm run test:e2e` green on Chromium, `npm run build` exit 0

---

## Per-Task Verification Map

| Item | Behavior | Test Type | Automated Command |
|------|----------|-----------|-------------------|
| MODE-01 | Sidebar shows Chord Trainer entry; click switches mode | unit RTL (Sidebar test) + Playwright | `npm test -- Sidebar` + e2e |
| MODE-02 | Existing chord-player/metronome/scale-explorer untouched | regression unit + Playwright | `npm test` + e2e regression step |
| TEST-02 | Playwright integration test exercises full flow + persistence | e2e | `npm run test:e2e` |
| DP-1 (race fix) | TrainerCore reads live SamplerEngineCore.status, not React snapshot | unit (race simulation test) | `npm test -- useTrainer -t "race"` |
| DP-2 (Safari MP3) | pickInstrumentManifest returns MP3 when isSafari, OGG otherwise | unit | `npm test -- samples -t "manifest"` |
| DP-2 audible | WebKit guitar plays after fallback | smoke (Playwright WebKit) | `node scripts/trainer-smoke.mjs` |
| DP-3 (build) | `npm run build` exit 0 | build | `npm run build` |
| DP-4 (REQ doc) | VOICE-03 wording matches locked range | manual diff review | `grep "VOICE-03" .planning/REQUIREMENTS.md` |

---

## Wave 0 Requirements

- [ ] `playwright.config.ts` (project root) if not present from Phase 2 install
- [ ] `tests/integration/` directory created
- [ ] `tests/integration/trainer.spec.ts` placeholder
- [ ] `package.json` script `"test:e2e": "playwright test"` added
- [ ] Verify `playwright` package installed (Phase 2 added it)

---

## Manual-Only Verifications

| Behavior | Why Manual | Instructions |
|----------|-----------|---------------|
| Real iOS Safari hardware | OS-specific behavior unreachable from headless | User runs the trainer on iPhone/iPad Safari and confirms audio plays |

---

## Validation Sign-Off

- [ ] All 3 REQ-IDs (MODE-01, MODE-02, TEST-02) verified
- [ ] All 4 deferred polish items (DP-1..DP-4) addressed or re-deferred with reason
- [ ] Build green
- [ ] Existing modes regression-tested
- [ ] Playwright integration test green on Chromium

**Approval:** pending
