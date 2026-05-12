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

## Phase 6.1 patch — playback control bugs

Follow-up patch (3 atomic commits) addressing two interaction bugs surfaced
during playtest of the phase 6 build:

1. **Cancel-on-click.** Clicking Replay or Next while audio was still firing
   used to stack a second voicing on top of the in-flight Transport. Now both
   actions immediately stop the Transport, cancel scheduled events, release
   sampler voices, and clear local playback state before scheduling anything
   new. Implemented as a private `TrainerCore.stopPlayback()` helper called at
   the top of both `replay()` and `next()`.

2. **Replay resets guesses.** Hitting Replay used to be audio-only — the FSM
   was untouched, so a half-guessed round stayed half-guessed. Now Replay
   dispatches a new `REPLAY_RESET` action that clears every slot's `userGuess`
   to `null`, snaps `currentSlot` back to 0, and transitions phase from
   playing/guessing/revealed back to `playing`. `round` and `sessionStats` are
   preserved (the round is the same — only the user's attempt is reset).
   `REPLAY_RESET` is a no-op from idle.

3. **`next()` stats commit gating.** Mid-round bail (`Next` clicked during
   playing/guessing) used to commit half-filled slots into the per-chord
   `StatsStore`. Now `next()` only calls `recordOutcome` when
   `state.phase === 'revealed'` — the only phase where every slot is honestly
   filled. The FSM still resets to idle either way; the user can always start
   a new round.

4. **DRY refactor.** The audio-scheduling sequence (voice each chord → optional
   tonic preview → `playProgression` → schedule `AUDIO_FINISHED` via
   `scheduleOnce` + `Tone.getDraw().schedule`) was lifted out of `play()` into
   a private `playRound()` helper. Both `play()` and `replay()` now end with
   `await this.playRound()`.

5. **UI: Next visible in playing/guessing too.** RoundPlayer used to render
   Next only in `revealed`. Now it renders in every non-idle phase so the user
   can abort an in-flight round at any time. Replay stays the same in every
   phase except the visual treatment (big yellow during guessing, small in
   playing/revealed). Neither button is ever `disabled` during playing — the
   intent is that they cancel.

### Files changed (6.1)
- `src/hooks/useTrainerState.ts` + test — added `REPLAY_RESET` action +
  reducer case + 5 reducer tests.
- `src/hooks/useTrainer.ts` + test — added `stopPlayback()` + `playRound()`
  helpers; rewrote `replay()` and `next()`; +7 tests covering cancel-on-click
  assertions, REPLAY_RESET wiring, and stats-gating per phase.
- `src/components/trainer/RoundPlayer.tsx` + test — Next now renders in
  playing/guessing/revealed; +2 tests asserting both buttons are not-disabled
  during 'playing'.
- *(no changes)* `src/hooks/useSamplerEngine.ts` — locked-files invariant
  intact (byte-identical).
- *(no changes)* `src/utils/nashville.ts`, `src/hooks/useAudioEngine.ts`,
  `src/components/ChordPlayer.tsx`, `src/components/Metronome.tsx`,
  `src/components/ScaleExplorer.tsx` — locked-files invariant intact.

### Verification (6.1)
- `npm test` → **563 passed** (was 549 pre-6.1; +14 new tests).
- `npm run build` → exits **0**.
- `node scripts/trainer-smoke.mjs` → both Chromium and WebKit pass with **0
  console errors**, all stages green.
- `npm run test:e2e` → all 14 steps green on Chromium.
- Cancel-on-click smoke (ad-hoc Playwright run): rapid double Replay click +
  Next mid-playback during playing phase produced **0 console errors** and no
  stacked-voicing audible artifacts.

### 6.1 commits
1. `feat(06-1)` — REPLAY_RESET FSM action + reducer tests (`16813af`)
2. `fix(06-1)` — cancel-on-click in replay/next + reset slots on replay (`45e081b`)
3. `feat(06-1)` — show Next during playing/guessing for mid-round bail (`f60f687`)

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

## Phase 6.2 patch — UX bundle + Vercel scaffolding

Five small/medium user-requested changes, bundled into 5 atomic commits:

### 6.2-1 — Spacebar advances the trainer
Pressing Space now invokes the right action for the current phase:

- `idle` (and canPlay) → `play()`
- `revealed` → `next()`
- `playing` / `guessing` → no-op (avoids surprising the user mid-flow)

Wired through the existing `useKeyboardShortcuts` hook in `ChordTrainer.tsx`,
so input/textarea/contenteditable focus suppression comes for free. 5 new
component tests covering all four phases + the canPlay gate.

### 6.2-2 — Default opening mode = Chord Trainer
`App.tsx`'s initial `useState<Mode>` flipped from `'chord-player'` to
`'chord-trainer'`. The previous default-mode regression test was updated;
the click-routes-to-chord-player regression now seeds via Metronome to keep
the assertion meaningful.

### 6.2-3 — Rebrand Jam Buddy → Music Buddy
User-visible strings only:

- `Sidebar.tsx` brand label
- `index.html`, `smoke.html`, `trainer-smoke.html` `<title>`s
- `smoke-entry.tsx` `<h1>`
- `package.json` `name` (`jam-buddy-temp` → `music-buddy`) +
  `package-lock.json` echo
- `scripts/smoke-test.mjs` header comment

Internal identifiers preserved (changing them would orphan persisted user
data): `'jam-buddy.trainer'` STORAGE_KEY, `'jam-buddy-patterns'` and
`'jam-buddy-current-id'` (Chord Player keys), and the `console.warn 'jam-buddy:'`
prefixes in `persistence.ts`.

### 6.2-4 — Octave base-octave setting + 88-key fit + persistence v2
The trainer now exposes a "Base octave" control (range 2–6, default 4) that
controls where the chord root sits. The hardcoded `BASE_OCTAVE = 3` in
`useTrainer.ts` is gone; every `voiceChord(...)` call reads from
`prefs.baseOctave`.

**Persistence (v1 → v2):**
- `TrainerPrefs.baseOctave: number` added; `CURRENT_VERSION = 2`;
  `DEFAULT_BASE_OCTAVE = 4` exported.
- `migrateV1toV2(v1Prefs)` stamps `baseOctave: 4` (the user's intent for
  "middle octave" — NOT the old hardcoded `3`).
- `parse()` no longer treats v1 as a version mismatch; v1 blobs upgrade
  silently (no warn, no defaults reset). v2 reads as-is. Unknown versions
  still return null.

**Voicings:**
- New `fitToKeyboard(notes)` coerces output into the 88-key range
  [A0..C8] (MIDI 21..108) by transposing the entire voicing down by
  12 semitones until `max ≤ 108`. Throws on empty input and on results that
  fall below A0 (chord span > 88 semitones). Strictly-ascending invariant
  preserved.
- `voiceChord()` now wraps both piano and guitar voicings with
  `fitToKeyboard`. No-op for guitar (E2..A4 already well below C8) and for
  in-range piano output.
- `PIANO_RANGE` constant exported (mirrors `GUITAR_RANGE`).

**UI:**
- `RoundControls` adds a Base octave stepper (− / value / +), buttons
  disable at the bounds (2 and 6), value persists immediately via the
  existing `onChange` updater.
- `PostCheckChordStrip` accepts an optional `baseOctave` prop (defaults
  to 3 to preserve the existing test's "C3" / "G3" assertions); the live
  trainer passes `prefs.baseOctave` so the bass-pitch annotation matches
  actual playback.

**Tests (+24):**
- `persistence.test.ts`: v1→v2 migration, parse() v1 path, loadTrainerDataWith
  no-warn for v1, unknown-version still null.
- `voicings.test.ts`: 8 fitToKeyboard cases (in-range, exactly-at-max,
  transpose-once, transpose-multiple, intervallic preservation, ascending
  invariant, throws on empty + below-A0); 3 voiceChord-wraps cases.
- `useTrainer.test.ts`: assertions reference `core.prefs.baseOctave` instead
  of the literal 3; new test confirms a custom `baseOctave: 5` flows through.
- `RoundControls.test.tsx`: 6 stepper tests (renders, +, −, max-disabled,
  min-disabled, max-no-onChange).

### 6.2-5 — Vercel deploy scaffolding
Repo is now in "Just Works after `vercel login`" state:

- `vercel.json`: `framework: vite`, `buildCommand: npm run build`,
  `outputDirectory: dist`.
- `.vercelignore`: excludes `.planning/`, `.superpowers/`,
  `.playwright-trace/`, `.playwright-mcp/`, `coverage/`, `docs/`, `tests/`,
  `scripts/`, root reference PNGs.
- `package.json`: `npm run deploy` → `vercel --prod`.
- `README.md`: rewritten from the Vite template boilerplate into a project
  README with a Deployment section covering first-time setup
  (`vercel login` + `vercel link`), production deploys (`npm run deploy`),
  and the branch-based preview workflow (push any non-main branch →
  Vercel auto-creates `music-buddy-git-<branch>-<owner>.vercel.app`).

No `vercel` CLI commands run from the agent — auth is the user's manual step.

### Files changed (6.2)

**Modified:**
- `src/App.tsx` + `src/App.test.tsx`
- `src/components/ChordTrainer.tsx` + `src/components/ChordTrainer.test.tsx`
- `src/components/Sidebar.tsx`
- `src/components/trainer/PostCheckChordStrip.tsx`
- `src/components/trainer/RoundControls.tsx` +
  `src/components/trainer/RoundControls.test.tsx`
- `src/hooks/useTrainer.ts` + `src/hooks/useTrainer.test.ts`
- `src/training/persistence.ts` + `src/training/persistence.test.ts`
- `src/training/voicings.ts` + `src/training/voicings.test.ts`
- `src/smoke-entry.tsx`
- `index.html`, `smoke.html`, `trainer-smoke.html`
- `package.json`, `package-lock.json`
- `scripts/smoke-test.mjs`
- `README.md` (full rewrite)

**Created:**
- `vercel.json`
- `.vercelignore`

**Locked-files invariant intact (zero diff across all 5 commits):**
- `src/utils/nashville.ts`
- `src/hooks/useAudioEngine.ts`
- `src/hooks/useSamplerEngine.ts`
- `src/components/ChordPlayer.tsx`
- `src/components/Metronome.tsx`
- `src/components/ScaleExplorer.tsx`

### Verification (6.2)
- `npm test` → **592 passed** (was 563 pre-6.2; +29 new tests).
- `npm run build` → exits **0**, `dist/` produced with `index.html`,
  `smoke.html`, `trainer-smoke.html`, and `assets/`.
- `node scripts/trainer-smoke.mjs` → both Chromium and WebKit pass with
  **0 console errors**, all stages green
  (`navigated → mounted → preset-applied → … → idle-returned → screenshot`).

### 6.2 commits
1. `feat(06-2): spacebar advances trainer (idle→play, revealed→next)` (`ebf50e5`)
2. `feat(06-2): default opening mode = Chord Trainer` (`7a6d36a`)
3. `feat(06-2): rebrand Jam Buddy → Music Buddy` (`c0b65b3`)
4. `feat(06-2): octave base-octave setting + 88-key fit + persistence v2 migration` (`81acf73`)
5. `chore(06-2): vercel deploy scaffolding (preview URLs per branch)` (`7e09095`)

### Deployment quickstart
```bash
npx vercel login
npx vercel link    # interactive, picks/creates project name
npm run deploy     # production
```
Branch-based previews are automatic once GitHub is connected via the
Vercel dashboard.

## Phase 6.3 patch — Chord Player audio unification (Sampler swap)

User-facing change: clicking Play in Chord Player now produces real
piano (Salamander) or guitar (tonejs guitar acoustic OGG / WebKit MP3
fallback) samples — the same instruments the Chord Trainer plays. Synth
triangle waves are gone from this surface.

Delivered in 5 atomic commits.

### 6.3-1 — Rewrite useAudioEngine.ts: PolySynth → Tone.Sampler

Full rewrite of `src/hooks/useAudioEngine.ts` to mirror
`useSamplerEngine.ts`. The public hook shape extends but stays
backwards-compatible at the call site:

- `start(params)` gained a required `instrument: Instrument` field.
- New: `loadInstrument(instrument)` for eager preload.
- New: `status`, `error`, `currentInstrument` getters (parity with the
  trainer engine — read-through to the underlying `AudioEngineCore` so
  consumers always see live values).
- `setVolume(v)` now drives `sampler.volume.value` via `Tone.gainToDb`.
- `setTempo(bpm)` unchanged.
- `stop()` releases sampler voices in addition to halting transport.

Architecture: `AudioEngineCore` class owns all orchestration so unit
tests run without React; the React hook is a thin wrapper over a `useRef`
core instance. Section flattening — turning the
sections/repeats/barCounts model into `Tone.Part` events — was lifted into
a pure `buildPartEventsFromSections(sections)` helper for direct testing.

Pitfalls honored (mirrors trainer engine):

- **Pitfall 2 — mid-load instrument switch.** Generation counter aborts
  stale onloads; the stale Promise never resolves (callers must not await
  it after starting a new load).
- **Pitfall 3 — replay pop.** `releaseAll()` + 50 ms gap only on
  re-entry while already playing (first start has no gap).
- **Pitfall 4 — UI sync.** `onChordChange` routes through
  `Tone.getDraw().schedule(...)` so React state updates land in the
  animation frame closest to audio time.
- **AUDIO-03 — iOS gesture chain.** `await Tone.start()` runs inside
  the React adapter's `start()`, satisfying the AudioContext
  user-gesture resume requirement.

`getChordNotes` and `parseProgression` are imported from
`src/utils/nashville.ts` unchanged — the locked-files invariant holds.

### 6.3-2 — `instrument` field on PatternState with migration

`PatternState` gains a required `instrument: Instrument` field
(`'piano' | 'guitar'`). Pre-6.3 saved-pattern blobs in localStorage lack
the field; a new pure `migratePattern(raw): SavedPattern` helper in
`usePatterns.ts` defaults to `'piano'` on load and coerces unknown
instrument values (`'kazoo'`, etc.) to `'piano'` too — no silent crash,
no upgrade flag, just one-shot read-time normalization. ChordPlayer
wires the new state through auto-save / restore / new-pattern /
load-pattern paths.

Versioning approach: kept simple. The Chord Trainer's persistence layer
runs an explicit version number; Chord Player's `usePatterns` was
unversioned, so adding one solely for this delta would have been
overkill. Read-time defaulting is sufficient because the field is purely
additive.

### 6.3-3 — UI: Piano/Guitar toggle in the controls panel

Added a Piano/Guitar segmented toggle to ChordPlayer's controls panel
(sits above Chord Type, matches the trainer's RoundControls instrument
toggle styling). Toggling instrument eagerly invokes `loadInstrument()`
so the next Play has zero load lag — the trainer does the same.

### 6.3-4 — Loading + error UX on the floating transport

- Play button is disabled while `audio.status === 'loading'` (with a
  "Loading {instrument}…" hint underneath the button).
- `audio.error` (engine error message) renders verbatim below the Play
  button when `status === 'error'`.
- Spacebar shortcut funnels through `handlePlay`, which early-returns
  during loading.
- `handlePlay` wraps `start()` in try/catch so a mid-play sample-load
  failure rolls `isPlaying` back to `false` — the user can re-arm with
  the other instrument once they see the error.

### 6.3-5 — This SUMMARY rollup (commit only — no code).

### Files changed (6.3)

**Modified:**
- `src/hooks/useAudioEngine.ts` (full rewrite — Sampler-based)
- `src/types/index.ts` (added `Instrument` type, `instrument` field on `PatternState`)
- `src/hooks/usePatterns.ts` (new `migratePattern` helper, read-time migration in `readPatterns`)
- `src/components/ChordPlayer.tsx` (instrument state, toggle UI, loading/error UX, eager preload)

**Created:**
- `src/hooks/useAudioEngine.test.ts` (+31 tests — module load, lazy init, status FSM, generation counter, start() wiring, replay-pop mitigation, stop/setVolume/setTempo/dispose; covers `buildPartEventsFromSections` directly)
- `src/hooks/usePatterns.test.ts` (+8 tests — `migratePattern` legacy default, instrument preservation, unknown-value coercion, missing-state error, etc.)
- `src/components/ChordPlayer.test.tsx` (+14 tests — toggle render/click, eager preload, instrument-passes-to-start, persistence round-trip, legacy-blob restore-as-piano, loading/error UX, start()-rejection rollback)

**Locked-files invariant intact (zero diff across all 5 commits):**
- `src/utils/nashville.ts`
- `src/hooks/useSamplerEngine.ts`
- `src/hooks/useTrainer.ts`
- `src/hooks/useTrainerState.ts`
- `src/training/*` (all pure-domain modules)
- `src/components/Metronome.tsx`
- `src/components/ScaleExplorer.tsx`

### Deferred follow-ups (NOT implemented here — intentionally)

- **Metronome (`useMetronome.ts`)** still uses 8 synthesized percussion
  sounds (click / woodblock / kickdrum / bassdrum / clap / hihat /
  cowbell / rimshot) built on `Tone.Synth`, `Tone.MembraneSynth`,
  `Tone.NoiseSynth`, and `Tone.MetalSynth`. The trainer's sample library
  doesn't include percussion, so "use the same samples" doesn't directly
  apply. Migrating would require sourcing a free, redistributable
  percussion sample pack (drums + click) and is a separate task.
- **ScaleExplorer** is a stub component with no audio — nothing to
  migrate yet.

### Verification (6.3)

- `npm test` → **645 passed** (was 592 pre-6.3; +53 new tests).
- `npm run build` → exits **0**, `dist/` produced.
- `node scripts/trainer-smoke.mjs` → both Chromium and WebKit pass with
  **0 console errors**, all stages green
  (`navigated → mounted → preset-applied → … → idle-returned → screenshot`).
- `npm run test:e2e` → all 14 steps green on Chromium against the
  production app at `http://localhost:5173/`.
- **Real-browser Playwright smoke of Chord Player** (Chromium, headless):
  piano loads → Play enabled, toggling guitar shows loading hint +
  disables Play, guitar loads → Play enabled, both instruments play
  with **0 console errors**. WebKit fallback path verified by the
  trainer-smoke webkit run (same `pickInstrumentManifest` + MP3 manifest).

### 6.3 commits

1. `refactor(06-3): useAudioEngine swap PolySynth → Sampler with instrument param` (`f088541`)
2. `feat(06-3): add instrument field to PatternState with migration` (`8019953`)
3. `feat(06-3): ChordPlayer instrument toggle (piano default, guitar option)` (`0a8ddad`)
4. `fix(06-3): ChordPlayer disables Play while sampler loads + surfaces errors` (`211e8fa`)
5. (this commit) — 6.3 SUMMARY rollup

---

## 6.4 — Chord Trainer UX polish bundle

Six user-requested UX changes, bundled into one polish pass. End-state:
`npm test` 684 green, `npm run build` exit 0, `node scripts/trainer-smoke.mjs`
green on Chromium + WebKit, `npm run test:e2e` green on Chromium.

### 6.4-1 — Consolidate "Start on tonic" semantics

The trainer carried two related controls that the user kept conflating: a
`startOnTonic: boolean` flag (force first chord = I/i) and a three-way
`tonicMode: 'off' | 'root' | 'chord'` (play tonic before progression). The
user's mental model is the second one only.

- Dropped `startOnTonic` from `TrainerPrefs`, `RoundConfig`, and
  `generateRound`'s first-chord branch
- Bumped persistence schema v2 → v3 with `migrateV2toV3` (drops the field
  without re-emitting on save). v1 → v2 → v3 chain handles all legacy blobs
- Renamed the segmented control "Tonic preview" → **"Start on tonic"** with
  options **Off** / **Root note** / **1-3-5-1**
- Removed the old "Start on tonic (force first chord = I/i)" checkbox from
  RoundControls
- Updated TC-ROUND-02/07 to reflect the removed branch (first chord is now
  always weighted-random)

Commit: `0c5c991 refactor(06-4): drop startOnTonic; tonic preview becomes "Start on tonic" toggle`

### 6.4-2 — Prominent now-playing slot highlight + tonic preview indicator

The previous `ring-2 ring-indigo-500 shadow-lg scale-105` highlight on
FeedbackPanel cells was too subtle to spot mid-progression. Made it
unmistakable:

- **Amber-400 ring-4** with ring-offset, amber shadow-xl, scale-110,
  `animate-pulse`, `z-10 relative` — visible against zinc, emerald, and
  red cell backgrounds alike
- Optional **"♪ Tonic"** hint above the slot row that fades in while the
  optional 1-3-5-1 / root preview fires (`currentChordIndex === -1`),
  using `aria-hidden` so screen readers don't announce a hidden phantom

Commit: `d5ec703 feat(06-4): prominent slot highlight + tonic preview indicator`

### 6.4-3 / 6.4-4 / 6.4-6 — Roman-numeral keyboard rewrite, Enter advances, R re-wired

Replaced the old `1..9` keyboard scheme (which silently broke on US/macOS
because `Shift+1` yields `e.key === '!'`, not `'1'`) with a Roman-numeral
mapping bound on `e.code`:

| Key            | Action                                              |
| -------------- | --------------------------------------------------- |
| `1..7`         | I, ii, iii, IV, V, vi, vii° (major-diatonic)        |
| `Shift+1..7`   | i, II, III, iv, v, VI, VII (inverse quality)        |
| `b → 2/3/6/7`  | bII, bIII, bVI, bVII (1500 ms prefix window)        |
| `r` / `R`      | onReplay (re-wired through new hook, still works)   |
| `n` / `N`      | onNext (revealed)                                   |
| `Enter`        | onNext (revealed) — Item 4 new                      |

- New pure helper `resolveDegreeToChord(degree, toggled)` returns the
  preferred toggled chord per degree: root-position triad → any triad →
  any matching chord, else `null` (silent no-op so the user is never
  surprised by an unexpected submission)
- New `II` degree symbol added to chordVocab (union, semitones table,
  allowed qualities, DEGREE_ORDER) — Shift+2 needed a target. Length of
  `DEGREE_ORDER` went from 24 → 25; new test sentinel asserts the position
- New purpose-built `useAnswerKeyboard` hook owns the 'b' state machine
  (timer + armed flag) and binds on `e.code` so Shift+digit resolves
  regardless of keyboard layout. Form-element guard matches the existing
  `useKeyboardShortcuts` convention
- `AnswerGrid` renders a small **"♭ armed — press 2 / 3 / 6 / 7"** indicator
  above the grid while the buffer is hot, plus per-button digit hint
  subscripts driven by the resolver (only on the resolver-preferred
  button — no duplicates)
- ChordTrainer adds Enter → next() at the composition root because
  AnswerGrid is unmounted by the time phase = revealed
- Tritone substitutions, secondary dominants, and explicit 7th/9th/sus
  modifier keys are explicitly out of scope per user spec

Commit: `60f406b refactor(06-4): Roman-numeral keyboard mapping with Shift / b-prefix; Enter advances`

### 6.4-5 — Tempo moved to main trainer view

Tempo was buried in the SettingsDrawer's RoundControls but it's the
second-most-touched control after Play. Pulled it out:

- New `TempoControl` leaf component (compact inline 40..160 BPM slider)
- ChordTrainer renders `<TempoControl>` between the SessionStatsBar and
  the prompt/play area; wires it through `setPrefs(p => ({ ...p, tempo }))`
- Tempo section removed from RoundControls. Tests assert exactly one
  tempo slider exists across the whole UI, on the main view, with zero
  in the drawer
- `TrainerPrefs.tempo` persistence unchanged — pure UI relocation

Commit: `4feb3e3 feat(06-4): Tempo moved from settings drawer to main trainer view`

### 6.4-7 — This SUMMARY rollup (commit only — no code)

### Files changed (6.4)

**Modified:**
- `src/training/chordVocab.ts` (new `II` degree, `resolveDegreeToChord`)
- `src/training/persistence.ts` (v2 → v3 migration; drop `startOnTonic` field)
- `src/training/roundEngine.ts` (drop `startOnTonic` from RoundConfig + first-chord branch)
- `src/hooks/useTrainer.ts` (no longer passes `startOnTonic` to RoundConfig)
- `src/components/trainer/RoundControls.tsx` (rename tonic-mode label; drop tempo + startOnTonic-checkbox sections)
- `src/components/trainer/FeedbackPanel.tsx` (prominent highlight + tonic indicator)
- `src/components/trainer/AnswerGrid.tsx` (full keyboard rewrite + ♭-armed indicator + new key hints)
- `src/components/ChordTrainer.tsx` (Enter in revealed; TempoControl on main view)

**Created:**
- `src/hooks/useAnswerKeyboard.ts` (+ `.test.ts`)
- `src/components/trainer/TempoControl.tsx` (+ `.test.tsx`)

**Locked-files invariant intact (zero diff across all 6.4 commits):**
- `src/utils/nashville.ts`
- `src/hooks/useMetronome.ts`
- `src/components/Metronome.tsx`
- `src/components/ScaleExplorer.tsx`
- `src/hooks/useAudioEngine.ts`
- `src/components/ChordPlayer.tsx`

### Verification (6.4)

- `npm test` → **684 passed** (was 645 at end of 6.3; +39 new tests)
- `npm run build` → exits **0**, `dist/` produced
- `node scripts/trainer-smoke.mjs` → **both Chromium and WebKit pass** with
  **0 console errors**, all stages green
  (`navigated → mounted → preset-applied → drawer-closed → play-clicked →
  sampler-ready → guessing-phase → revealed-phase → idle-returned →
  screenshot`)
- `npm run test:e2e` → all **14 steps green** on Chromium against the
  production app at `http://localhost:5173/`
- **Real-browser Playwright keyboard drive-through** (Chromium, headless):
  - TempoControl visible on main view (not in drawer) ✓
  - Pressing `Digit1` submits "I" into slot 0 ✓
  - Pressing `b` then `Digit7` submits "bVII" into slot 1 ✓
  - Pressing `Enter` in revealed phase advances to idle ✓
  - Zero console errors

### 6.4 commits

1. `refactor(06-4): drop startOnTonic; tonic preview becomes "Start on tonic" toggle` (`0c5c991`)
2. `feat(06-4): prominent slot highlight + tonic preview indicator` (`d5ec703`)
3. `refactor(06-4): Roman-numeral keyboard mapping with Shift / b-prefix; Enter advances` (`60f406b`)
4. `feat(06-4): Tempo moved from settings drawer to main trainer view` (`4feb3e3`)
5. (this commit) — 6.4 SUMMARY rollup
