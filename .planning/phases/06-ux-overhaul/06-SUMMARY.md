# Phase 6: UX Overhaul — Summary

Polish iteration on the Chord Trainer following user playtesting feedback. Not a
formal GSD phase — no CONTEXT/RESEARCH/VALIDATION ceremony, just direct delivery
across 4 reviewable commits.

## What changed

### Round flow — auto-advance every guess
The trainer no longer flashes red and waits for a retry. Every chord-button tap
fills the active slot (right or wrong) and advances; round ends when all slots
are filled. The `wrong-attempted` slot status, the `CLEAR_WRONG` action, the
`SHOW_ANSWER` action, and the 1500 ms wrong-flash timer all went away.

### New slot rendering
`FeedbackPanel` now derives every cell's visual purely from
`(slot.userGuess, round.chords[i])`:

- **Correct slot** → emerald border, single chord label.
- **Wrong slot** → red border, two stacked labels (top: user's guess,
  strike-through; bottom: actual chord). Both labels are clickable in the
  revealed phase and trigger `playSingleChord` for A/B comparison.
- **Active slot** (currentSlot during guessing) → indigo pulse.
- **Empty placeholder** → zinc border, em-dash.

### Settings drawer
A new `SettingsDrawer` slides in from the right edge, triggered by a gear icon
in the trainer header. The drawer holds `ChordSetPanel`, `RoundControls`, and
`StatsView` — none of which appear in the main view anymore. Drawer closes on
ESC or backdrop click.

### ChordSetPanel matrix overhaul
Each `(degree, quality)` cell now contains four inversion sub-toggles laid out
as a horizontal `R 1 2 3` strip. Each chip toggles a single
`(degree, quality, inversion)` chord on/off. Chips for inversions
> `MAX_INVERSION[quality]` render disabled (greyed). This makes the
single-chord-inversion-recognition rounds easy: enable `I (R)`, `I (1)`,
`I (2)` and the round will only train inversion recognition.

### Session stats bar
`SessionStatsBar` renders three big numbers (correct / total / accuracy %) at
the top of the main view. Counters scope to the current `TrainerCore` mount —
they accumulate across rounds (because `NEXT` preserves `sessionStats`) and
reset only on page reload (because the core is constructed once per mount).
Per-chord lifetime stats (the existing `StatsStore` and `recordOutcome` path)
are unchanged.

### Comparison panel + post-check chord strip
After a round completes:

- `ComparisonPanel` shows `✓ Nailed it!` (emerald border) or `✗ Not quite`
  (red border), the actual progression as `IV → I → I → I` with `(Root)` /
  `(1st inv)` annotations under each chord, and a hint to click the slots
  above to A/B preview chords (only shown when not all correct).
- `PostCheckChordStrip` renders a card per toggled chord with the chord label
  + bass pitch (e.g. `C3`, `G3`); clicking previews that chord in isolation
  via `playSingleChord`.

### Show Answer is gone
Removed the `showAnswer` action, the `showAnswerUsed` flag, the `'a'` keyboard
shortcut, the Show Answer button, the `revealed-only` slot status, and the
`UseTrainer.showAnswer` method.

## TrainerCore changes

- **Removed:** `showAnswer()`, `wrongTimer`, the `WRONG_CLEAR_DELAY_MS` const,
  the wrong-flash dispatch in `guess()`.
- **Added:** `playSingleChord(chord, key?)` — plays a single chord in isolation.
  Defaults to `state.round?.key`, then `prefs.fixedKey`. Used by FeedbackPanel
  slot clicks and PostCheckChordStrip cards.
- **Changed:** `guess()` just dispatches `GUESS` (no timer). `next()` records
  outcomes by deriving correctness from `slot.userGuess` rather than checking
  the (now-removed) `slot.status` enum.

## Files

### New
- `src/components/trainer/SessionStatsBar.tsx` + test
- `src/components/trainer/ComparisonPanel.tsx` + test
- `src/components/trainer/PostCheckChordStrip.tsx` + test
- `src/components/trainer/SettingsDrawer.tsx` + test

### Rewritten
- `src/hooks/useTrainerState.ts` + test (FSM)
- `src/hooks/useTrainer.ts` + test (TrainerCore)
- `src/components/trainer/FeedbackPanel.tsx` + test (slot rendering)
- `src/components/trainer/RoundPlayer.tsx` + test (yellow Replay during guessing)
- `src/components/trainer/AnswerGrid.tsx` + test (guessing-only, no Show Answer)
- `src/components/trainer/ChordSetPanel.tsx` + test (4-chip inversion strip)
- `src/components/ChordTrainer.tsx` + test (drawer, new layout)
- `scripts/trainer-smoke.mjs` (auto-advance flow, drawer interactions)
- `tests/integration/trainer.spec.mjs` (auto-advance flow, drawer interactions)

### Untouched (no regression risk)
- `src/utils/nashville.ts`
- `src/hooks/useAudioEngine.ts`
- `src/hooks/useSamplerEngine.ts`
- `src/components/ChordPlayer.tsx`
- `src/components/Metronome.tsx`
- `src/components/ScaleExplorer.tsx`
- `src/components/Sidebar.tsx`
- `src/training/*` (all pure-domain modules unchanged)

## Verification

- `npm test` → **549 passed** (was 524 before phase 6; +25 new tests).
- `npm run build` → exits **0**; `dist/` produced.
- `node scripts/trainer-smoke.mjs` → both Chromium and WebKit pass with
  **0 console errors**, all stages green.
- `npm run test:e2e` → all 14 steps green on Chromium against the production
  app at `http://localhost:5173/`.
- Visual confirmation via Playwright screenshot at `.playwright-trace/chromium-end.png`
  (idle phase) and `/tmp/jam-revealed.png` (revealed phase) — match the
  spec'd layout: top bar with gear, session stats, prompt, slot row with
  green/red borders, comparison panel, chord strip with bass pitches.

## Commits

1. `refactor(06)` — FSM + TrainerCore overhaul (`c4c57cb`)
2. `feat(06)` — SessionStatsBar / ComparisonPanel / PostCheckChordStrip + new RoundPlayer (`00c22e2`)
3. `feat(06)` — SettingsDrawer + inversion-strip ChordSetPanel + restructured trainer (`c487835`)
4. (this commit) — smoke + integration test updates + summary

## Judgment calls

- **Drawer width:** `w-full` on mobile, `sm:w-[480px]` from `sm:` breakpoint.
- **Drawer animation:** 200 ms slide. Backdrop fades; panel translates.
- **Yellow Replay** uses `bg-yellow-500` (matches existing palette tone).
- **Comparison panel hint** ("Click your answer above to hear what it would
  sound like") is shown only when at least one slot is wrong. When all slots
  are correct, the hint would be misleading.
- **`sessionStats` reset behavior:** the core is constructed inside `useRef`,
  so it survives across renders. Page reload (or hot-module-reload in dev)
  remounts everything and resets. We do NOT add an explicit reset path.
- **Slot click in `revealed` phase for correct slots** also plays the chord —
  consistent with the wrong-slot A/B behavior, even though there's no
  comparison value (helps the user replay any chord).
- **PostCheckChordStrip bass pitch** computed via `voiceChord(...)[0]` —
  guarded by try/catch so a single bad chord can't blow up the strip.
- **Inversion `(Root)` / `(1st inv)` etc.** rendered via a small lookup map
  in `ComparisonPanel.tsx`. Kept the component-local since it's UI text.
