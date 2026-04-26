---
phase: 4
slug: ui-components
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-26
---

# Phase 4 — Validation Strategy

> Component unit tests via @testing-library/react in a new jsdom project; existing pure tests remain in node project. Smoke harness `trainer-smoke.html` for end-to-end manual + Phase 5 Playwright. WebKit smoke captures guitar limitation; piano + UI flow proven.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.5 (existing) |
| **Config** | `vitest.config.ts` migrated to `projects[]` shape — `node` project for pure logic, `jsdom` project for components |
| **New devDeps** | `@testing-library/react@^16.1`, `@testing-library/jest-dom@^6.4`, `@testing-library/user-event@^14.5`, `jsdom@^25` |
| **Setup file** | `src/test-setup.ts` — registers jest-dom matchers |
| **Quick run** | `npm test -- --project component` |
| **Full suite** | `npm test` (both projects) |
| **Coverage** | `npm run test:coverage` |
| **Smoke harness** | `npm run dev` → `http://localhost:5173/trainer-smoke.html` |
| **Estimated runtime** | ~4–8 s (jsdom adds overhead per file) |

---

## Sampling Rate

- **Per task commit:** `npm test -- --project component`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green; `npm run build` succeeds; `trainer-smoke.html` runs in Chromium without console errors; one WebKit smoke run recorded

---

## Per-Task Verification Map

| Req ID | Behavior | Test Type | Automated Command | File Exists | Status |
|--------|----------|-----------|-------------------|-------------|--------|
| ANSWER-01 | AnswerGrid renders one button per toggled chord with chordLabel text | unit RTL | `npm test -- AnswerGrid` | ❌ W0 | ⬜ |
| ANSWER-02 | Tap submits guess for current slot | unit RTL+user-event | `npm test -- AnswerGrid -t "submits"` | ❌ W0 | ⬜ |
| ANSWER-03 | Correct guess shown as locked-correct in FeedbackPanel | unit RTL | `npm test -- FeedbackPanel -t "locked"` | ❌ W0 | ⬜ |
| ANSWER-04 | Wrong guess: red flash on button, slot stays open, round continues | unit RTL+jest-dom | `npm test -- AnswerGrid -t "wrong"` | ❌ W0 | ⬜ |
| ANSWER-05 | FeedbackPanel highlights chord names in time via playback.currentChordIndex | unit RTL | `npm test -- FeedbackPanel -t "now-playing"` | ❌ W0 | ⬜ |
| ANSWER-06 | Replay visible+clickable in guessing AND revealed phases | unit RTL | `npm test -- RoundPlayer -t "replay"` | ❌ W0 | ⬜ |
| ANSWER-07 | Keyboard: 1..9 → first 9 buttons, R replay, A show-answer, N next | unit RTL+window.dispatchEvent | `npm test -- useKeyboardShortcuts AnswerGrid -t "keyboard"` | ❌ W0 | ⬜ |
| STATS-05 | StatsView heatmap + weak list + Reset (with confirm mock) | unit RTL | `npm test -- StatsView` | ❌ W0 | ⬜ |
| (implicit) | RoundControls — 7 controls emit correct setPrefs payloads | unit RTL+user-event | `npm test -- RoundControls` | ❌ W0 | ⬜ |
| (implicit) | ChordSetPanel — preset replace, modifier-click stack, per-chord toggle | unit RTL+user-event | `npm test -- ChordSetPanel` | ❌ W0 | ⬜ |
| (implicit) | ChordTrainer — composes children, wires useTrainer (mocked) | unit RTL | `npm test -- ChordTrainer` | ❌ W0 | ⬜ |
| (smoke) | Full flow in Chromium, no console errors | manual smoke | dev server + browser | N/A | ⬜ |
| (smoke) | WebKit: piano works, UI works, guitar audio limitation noted | manual smoke | dev server + WebKit/Safari | N/A | ⬜ |
| AUDIO-06 invariant | useAudioEngine.ts + useSamplerEngine.ts + useTrainer.ts byte-identical | regression | git diff (per task) | ✅ | ⬜ |

---

## Wave 0 Requirements

- [ ] devDeps installed: `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`
- [ ] `vitest.config.ts` migrated to `projects[]` shape (node + jsdom projects)
- [ ] `src/test-setup.ts` registers jest-dom matchers
- [ ] tsconfig adds `"types": ["vitest/globals", "@testing-library/jest-dom"]`
- [ ] `vite.config.ts` adds `trainerSmoke` to rollupOptions.input
- [ ] `trainer-smoke.html` + `src/trainer-smoke-entry.tsx`
- [ ] `src/utils/browser.ts` — tiny `isSafari()` helper
- [ ] `src/hooks/useKeyboardShortcuts.ts` (~30 LOC)
- [ ] All 7 component test stubs (Wave 0 RED state for tests, scaffolds compile)

---

## Manual-Only Verifications

| Behavior | Why Manual | Instructions |
|----------|-----------|---------------|
| Full round flow audible + visual on Chromium | Real audio + animation timing | Drive `trainer-smoke.html` via Playwright/Chromium: select preset, click Play, wait for AUDIO_FINISHED, tap correct buttons, observe locked-correct, click Next |
| WebKit (Safari engine) — piano works, UI works, guitar gracefully shows limitation | Browser-specific decode | Drive same harness via Playwright/WebKit; assert piano audio plays; assert guitar inline note appears |
| Keyboard shortcuts on real keyboard | Browser keyup behavior | Type 1..9, R, A, N — observe corresponding actions |

---

## Validation Sign-Off

- [ ] All 8 explicit + 3 implicit + 1 cross-cutting + AUDIO-06 invariant items have automated or manual entries
- [ ] Wave 0 covers all MISSING references
- [ ] No watch flags
- [ ] Feedback latency < 8 s
- [ ] AUDIO-06 byte-identical guard in every plan

**Approval:** pending
