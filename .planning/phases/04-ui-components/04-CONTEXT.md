# Phase 4: UI Components — Context

**Gathered:** 2026-04-26
**Status:** Ready for planning
**Source:** Spec §4 (component layout), §3 (user flow), Phase 3 `useTrainer` surface

<domain>
## Phase Boundary

Build all React components that make Phase 3's `useTrainer` runtime usable in a browser. By end of phase: a fully-functional Chord Trainer view exists at a route Phase 5 will wire into the sidebar. Each component is single-purpose, takes data via props, and emits user actions via callbacks (no component owns global state — all state flows through `useTrainer`).

**In scope:**
- `src/components/ChordTrainer.tsx` — top-level layout; calls `useTrainer()`; composes the six sub-panels
- `src/components/trainer/ChordSetPanel.tsx` — preset rungs + per-chord toggle grid (rows = degrees, cols = qualities, inversion sub-toggles)
- `src/components/trainer/RoundControls.tsx` — 7 controls: tonic preview / key mode + fixedKey / length slider / tempo / instrument / adaptive flag / start-on-tonic
- `src/components/trainer/RoundPlayer.tsx` — Play / Replay / Show Answer / Next buttons; sampler-status display
- `src/components/trainer/AnswerGrid.tsx` — chord-button grid mirroring toggled set; tap-to-guess; ephemeral wrong feedback; keyboard shortcuts
- `src/components/trainer/FeedbackPanel.tsx` — per-slot status; now-playing highlight; show-answer reveal
- `src/components/trainer/StatsView.tsx` — accuracy view + weak-chord list
- A standalone smoke entry that mounts `<ChordTrainer />` (extends Phase 2's `smoke.html` or adds a sibling) so we can drive the real UI via Playwright before Phase 5 sidebar wiring lands

**Out of phase (deferred):**
- Sidebar nav entry, App.tsx routing — Phase 5
- Playwright end-to-end integration — Phase 5
- Mobile/responsive polish beyond "works on desktop Chrome at 1280×800" — post-v1
- WebKit guitar audio (OGG → MP3) — separate concern; piano works on Safari already

</domain>

<decisions>
## Implementation Decisions (locked)

### Component contract — no global state

Every sub-component receives data via props and reports actions via callbacks. The only component that calls `useTrainer()` is `ChordTrainer.tsx` (the root). This makes every sub-component independently testable with `@testing-library/react` (which we will add in Wave 0 of this phase).

### ChordSetPanel

- Rows: every `DegreeSymbol` from `chordVocab.ts`, in stable order
- Columns: every `Quality` valid for that degree (per `DEGREE_ALLOWED_QUALITIES` whitelist locked in Phase 1)
- Each cell renders a "compound toggle" that flips the chord on/off at root inversion by default; an inversion sub-toggle (small chips below the main toggle) lets the user enable each valid inversion
- Above the grid: a row of preset buttons (12 ladder rungs + Drill Weak Chords + Custom). Click = replace toggled set; modifier-click (shift) = stack/add. Modifier-click marker is a tooltip on the button.
- A small "X chords selected" counter shows the size of the toggled set; ≤ 1 disables Play upstream
- Drill button is disabled when `weakChords(stats).length === 0`

### RoundControls

Each of the seven controls is a simple labeled control:
- **Tonic preview:** segmented control (Off / Root / 1-3-5-octave)
- **Key mode:** segmented control (Fixed C / Random per round); when Fixed, show a key-picker dropdown
- **Length:** range slider 2..8 step 1
- **Tempo:** range slider, sensible BPM range (e.g. 40..160)
- **Instrument:** segmented control (Piano / Guitar). On Safari, render a small note next to Guitar: "Currently audio is OGG-only and Safari can't decode; piano works fine" — sourced from a `userAgent` check (acceptable single-purpose use of `navigator.userAgent`).
- **Adaptive weighting:** plain checkbox
- **Start on tonic:** plain checkbox

### RoundPlayer

- Play (primary) — disabled when sampler status `loading` or `error`, or toggled set < 2 chords
- Replay — visible after first Play
- Show Answer — visible during `guessing`; hidden in `idle`/`playing`
- Next — visible in `revealed`
- Sampler status text + error message verbatim when error

### AnswerGrid

- One button per chord in toggled set, sorted by degree → quality → inversion
- Each button label = `chordLabel(chord)` from chordVocab
- Buttons are big enough to tap on mobile (≥ 44×44 CSS px), but the layout is desktop-first
- **Keyboard shortcuts (REQ ANSWER-07):** assign 1..9 to the first 9 visible buttons; if more than 9, the user can hold shift to address 10..18, etc. Replay = `R` key. Show Answer = `A`. Next = `N` (only when revealed).
- Wrong-attempt feedback: the just-tapped wrong button briefly flashes red (CSS animation, ≤ 1.5s); ephemeral
- Locked-correct slot: the corresponding chord position in `FeedbackPanel` shows the chord locked in green
- The current target slot is hinted somehow — TBD, but the simplest solution is the FeedbackPanel making the active slot prominent (no ambiguity in chord ordering needed in AnswerGrid itself)

### FeedbackPanel

- Renders one cell per round slot (left-to-right, in progression order)
- States: open (empty placeholder), wrong-attempted (transient red), locked-correct (green chord label), revealed-only (gray chord label)
- "Now playing" highlight: when `playback.currentChordIndex === i`, that cell shows a subtle pulse animation
- After Show Answer or all-correct, the cell row plays the correct progression names highlighting in time with audio (driven by the same `currentChordIndex` Phase 3 publishes)

### StatsView

- Compact accuracy heatmap: a grid of cells, one per `(degree, quality, inversion)` that has been exposed at least once. Each cell color-codes accuracy: red (< 50%) → yellow (50–75%) → green (≥ 75%). Min 8 exposures → desaturate to indicate "still warming up".
- Weak-chords list below: bullet list of chords from `weakChords(stats)`. Empty state: "No weak chords yet — keep practicing."
- A "Reset stats" button at the bottom (confirms via native `confirm()`, then clears StatsStore via persistence). YAGNI on undo.

### ChordTrainer (root)

```tsx
export function ChordTrainer() {
  const trainer = useTrainer()

  return (
    <div className="trainer-root">
      <Sidebar/* existing */ />
      <main>
        <section className="top">
          <ChordSetPanel
            toggled={trainer.prefs.toggledChords}
            stats={trainer.stats}
            onToggleChord={c => trainer.setPrefs(p => ({ ...p, toggledChords: toggle(p.toggledChords, c) }))}
            onApplyPreset={(preset, stack) => trainer.setPrefs(p => ({ ...p, toggledChords: stack ? union(p.toggledChords, preset.chords) : preset.chords }))}
          />
          <RoundControls value={trainer.prefs} onChange={trainer.setPrefs} sampler={trainer.samplerStatus} />
        </section>
        <section className="middle">
          <RoundPlayer state={trainer.state} sampler={trainer.samplerStatus}
                       canPlay={trainer.prefs.toggledChords.length >= 2}
                       onPlay={trainer.play} onReplay={trainer.replay}
                       onShowAnswer={trainer.showAnswer} onNext={trainer.next} />
          <FeedbackPanel state={trainer.state} playback={trainer.playback} />
        </section>
        <section className="bottom">
          <AnswerGrid toggled={trainer.prefs.toggledChords} state={trainer.state}
                      onGuess={trainer.guess} onReplay={trainer.replay}
                      onShowAnswer={trainer.showAnswer} onNext={trainer.next} />
        </section>
        <StatsView stats={trainer.stats} onReset={() => trainer.setStats(emptyStats)} />
      </main>
    </div>
  )
}
```

### Styling

- Tailwind 4 (existing). Match the dark `bg-zinc-900` aesthetic of the existing `Sidebar.tsx`. Indigo accent for primary actions matches existing chord-player.
- No new design system. No new CSS framework.
- Color choices: green (locked-correct, accurate stats), red (wrong-attempt, low accuracy), gray (revealed-only, low exposure), indigo (primary actions, current).

### Test strategy

- **Per-component unit tests (RTL):** render with mocked props, assert UI state, simulate clicks/keyboard, assert callbacks. Add `@testing-library/react` + `@testing-library/jest-dom` + `jsdom` env for these (Wave 0).
- **Manual smoke (Playwright):** end-to-end through the trainer (mount the standalone smoke entry, click through a full round). Audio path uses the real sampler (piano on Chromium = audible).
- **Vitest config:** add a per-file environment override so component tests run in jsdom while existing pure tests stay in node.

### Claude's Discretion

- Inversion sub-toggle UX — could be a popover, expandable cell, or inline mini-chips. Pick what's cleanest.
- Stats heatmap exact dimensions — adapt to data; 1 row per quality, 1 column per degree is one option.
- Whether the "X chords selected" counter is a separate component or inlined.
- Keyboard shortcut visual hint (small subscript on each button vs tooltip vs help legend).

</decisions>

<specifics>
## Specific References

- **Phase 3 hook:** `src/hooks/useTrainer.ts` exposes the full `UseTrainer` surface this UI consumes
- **Phase 1 data:** `src/training/presets.ts` (rungs), `src/training/chordVocab.ts` (chordLabel, DEGREE_ALLOWED_QUALITIES)
- **Existing components for style reference (DO NOT modify):** `src/components/Sidebar.tsx`, `src/components/ChordPlayer.tsx`
- **WebKit guitar caveat:** documented in `02-SUMMARY.md`; UI shows a passive note on Guitar option for Safari users; piano always works
- **Smoke harness:** Phase 2's `smoke.html` mounts `useSamplerEngine` directly; Phase 4 adds a similar entry that mounts `<ChordTrainer />` for real-browser smoke

## Phase exit criteria

1. All seven components exist under `src/components/` with unit tests
2. The standalone smoke entry mounts `<ChordTrainer />` and the full round flow is exercisable in Chromium without console errors
3. Keyboard shortcuts work (1–9 buttons, R replay, A show-answer, N next)
4. WebKit smoke run captures the guitar-audio limitation but proves piano + UI flow
5. `git diff src/hooks/useAudioEngine.ts` empty; `git diff src/hooks/useTrainer.ts` empty; `git diff src/hooks/useSamplerEngine.ts` empty
6. `npm test` green (≥ 460 tests including new component tests)
7. Existing chord-player, metronome, scale-explorer modes untouched

</specifics>

<deferred>
## Deferred to later phases

- Sidebar entry, App.tsx routing — Phase 5
- Playwright end-to-end test — Phase 5
- Real iOS hardware verification — user follow-up
- WebKit guitar audio fix (OGG → MP3 swap) — Phase 5 polish slot
- Mobile responsive layout polish — post-v1

</deferred>

---

*Phase: 04-ui-components*
*Context gathered: 2026-04-26*
