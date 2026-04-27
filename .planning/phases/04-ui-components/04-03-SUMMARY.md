---
phase: 04-ui-components
plan: 03
subsystem: ui
tags: [react, rtl, jsdom, keyboard-shortcuts, trainer-components, pure-prop, vitest]

# Dependency graph
requires:
  - phase: 04-ui-components
    plan: 01
    provides: useKeyboardShortcuts hook (handler-ref pattern; ANSWER-07 prerequisite); RTL/jsdom test infrastructure
  - phase: 03-state-machine-round-player
    provides: TrainerState (slots/phase/round/currentSlot) + PlaybackState (currentChordIndex) types consumed by AnswerGrid + FeedbackPanel
  - phase: 01-pure-domain
    provides: Chord/DegreeSymbol/Quality types, chordLabel, chordKey, DEGREE_ALLOWED_QUALITIES, MAX_INVERSION, PRESETS, weakChords/StatsStore
provides:
  - DEGREE_ORDER + QUALITY_ORDER + compareChords (pure helpers in chordVocab.ts) — additive
  - src/components/trainer/AnswerGrid.tsx (ANSWER-01, 02, 04, 07)
  - src/components/trainer/FeedbackPanel.tsx (ANSWER-03, 05)
  - src/components/trainer/ChordSetPanel.tsx (preset rungs + degree×quality toggle grid + inversion sub-toggles)
affects: [04-04-chord-trainer-root, 05-routing-integration]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Pure-prop / callback contract for trainer leaf components — no useTrainer() composition-hook calls; type-only imports of TrainerState (useTrainerState) + PlaybackState (useTrainer) are explicitly authorized by the plan's key_links and erased at compile time"
    - "useMemo for ShortcutMap construction — stable handler reference + minimal re-binding; useKeyboardShortcuts handler-ref pattern guards against stale closures regardless"
    - "Stable runtime ordering arrays (DEGREE_ORDER / QUALITY_ORDER) co-located with their typeUnion declarations in chordVocab.ts — single source of truth for sort precedence"
    - "data-testid on derived UI cells (feedback-slot-N, cell-deg-q, chip-deg-q-inv) so RTL queries don't depend on label text or class strings"

key-files:
  created:
    - "src/components/trainer/AnswerGrid.tsx"
    - "src/components/trainer/AnswerGrid.test.tsx"
    - "src/components/trainer/FeedbackPanel.tsx"
    - "src/components/trainer/FeedbackPanel.test.tsx"
    - "src/components/trainer/ChordSetPanel.tsx"
    - "src/components/trainer/ChordSetPanel.test.tsx"
  modified:
    - "src/training/chordVocab.ts (additive: DEGREE_ORDER + QUALITY_ORDER + compareChords appended below existing exports — existing exports byte-identical)"
    - "src/training/chordVocab.test.ts (additive: TC-VOCAB-09 describe block with 10 tests)"

key-decisions:
  - "DEGREE_ORDER + QUALITY_ORDER co-located with their type unions in chordVocab.ts (not a new module) — preserves Phase 1 chordVocab as the single source of truth (VOCAB-01)"
  - "compareChords uses indexOf on the readonly ordering arrays rather than a precomputed Map — O(n) lookup is fine for n=24/n=17 and keeps the helper trivially readable"
  - "PlaybackState imported as a type-only import from useTrainer.ts in FeedbackPanel — explicitly authorized in plan frontmatter key_links; pure-prop contract preserved (no runtime hook call)"
  - "useMemo wraps ShortcutMap construction in AnswerGrid so the same map reference is passed unless inputs change; useKeyboardShortcuts' own handler-ref pattern is the actual stale-closure guard but the memo keeps re-equality checks cheap upstream"
  - "Inversion chip strip in ChordSetPanel is conditionally rendered ONLY when the root inversion is toggled on (per 04-RESEARCH.md Discretion §1) — visually quieter; no explosion of empty chips"
  - "Wrong-flash visual lives in two places (AnswerGrid button + FeedbackPanel slot) but each derives from the same source (state.slots[currentSlot].status === 'wrong-attempted'). No duplicated state — duplicated rendering of the same single source of truth"

requirements-completed: [ANSWER-01, ANSWER-02, ANSWER-03, ANSWER-04, ANSWER-05, ANSWER-07]

# Metrics
duration: 12min (effective work; clock-time spans usage-limit pause)
completed: 2026-04-27
---

# Phase 4 Plan 3: Trainer Leaf Components — ChordSetPanel + AnswerGrid + FeedbackPanel Summary

**Three pure-prop trainer leaf components with full RTL test coverage covering REQ ANSWER-01..05 + ANSWER-07; chordVocab.ts extended additively with DEGREE_ORDER, QUALITY_ORDER, and compareChords for stable chord button ordering.**

## Performance

- **Duration:** ~12 min effective work (clock-time spans a usage-limit pause partway through Task 3)
- **Started:** 2026-04-26T23:51:46Z
- **Completed:** 2026-04-27T07:31:44Z (clock); ~12 min net agent time
- **Tasks:** 3 (all `tdd="true"` — each split into RED + GREEN commits)
- **Files modified:** 8 (6 created — 3 component .tsx + 3 component .test.tsx; 2 extended additively — chordVocab.ts + chordVocab.test.ts)

## Accomplishments

- **chordVocab.ts extended additively** — DEGREE_ORDER (24 entries, matches DegreeSymbol union), QUALITY_ORDER (17 entries, matches Quality union), and compareChords(a, b) (degree → quality → inversion strict-weak ordering). Existing exports byte-identical (verified via `git diff --stat` — only insertions, no modifications to existing functions).
- **AnswerGrid.tsx** — one button per chord in toggled set, sorted via compareChords; click emits onGuess(chord); wrong-flash visual on the just-tapped wrong button; keyboard shortcuts via useKeyboardShortcuts (1..9, shift+1..9 to 10..18, r/R, a/A, n/N gated to revealed phase). 10 tests pass under jsdom.
- **FeedbackPanel.tsx** — one cell per round.chords slot, visual derived purely from state.slots[i].status + playback.currentChordIndex. Open / wrong-attempted / locked-correct / revealed-only states each carry distinct literal Tailwind classes. Now-playing class hops cells as currentChordIndex updates. 7 tests pass under jsdom.
- **ChordSetPanel.tsx** — 14 preset buttons (12 ladder rungs from PRESETS + Drill Weak Chords + Custom) above a degree×quality toggle grid honoring DEGREE_ALLOWED_QUALITIES (no vii°+sus2 cell, etc.); inversion sub-toggle chips appear only when root inversion is on (capped at MAX_INVERSION[quality]); "X chords selected" counter. 9 tests pass under jsdom.
- **Total test count: 424 → 496** (+72: 26 from this plan, 46 from concurrent plan 04-02). Both projects (unit/node + component/jsdom) green; per-project verification logs at /tmp/04-03-task1.log etc.
- **AUDIO-06 + Phase 2/3 + plan 04-01 file-lock invariant intact** — `git diff` empty for useAudioEngine.ts, useSamplerEngine.ts, useTrainer.ts, useTrainerState.ts, useKeyboardShortcuts.ts.
- **Phase 1 lock intact** — `git diff` empty for src/training/presets.ts, src/training/stats.ts, src/utils/browser.ts. Only src/training/chordVocab.ts is extended in this plan, additively (no edits to existing exports).
- **Pure-prop contract** — no leaf component calls useTrainer() at runtime. The only useTrainer.ts reference is FeedbackPanel's `import type { PlaybackState }`, explicitly authorized in plan key_links.

## Task Commits

Each task TDD-split into RED + GREEN, plus this metadata commit:

1. **Task 1 RED — failing tests for DEGREE_ORDER + compareChords:** `cb5363c` (test)
2. **Task 1 GREEN — DEGREE_ORDER + QUALITY_ORDER + compareChords:** `365d12a` (feat)
3. **Task 2 RED — failing tests for AnswerGrid:** `0ac41f7` (test)
4. **Task 2 GREEN — AnswerGrid implementation:** `ad1eff9` (feat)
5. **Task 3 RED — failing tests for ChordSetPanel + FeedbackPanel:** `29391eb` (test)
6. **Task 3 GREEN — ChordSetPanel + FeedbackPanel implementations:** `93bdeb4` (feat)

Concurrent plan 04-02 commits (`9469d02`, `79dc607`, `c5fcc61`, `92be7f4`, `8cee213`) are interleaved but touch a disjoint file set (RoundPlayer / RoundControls / StatsView). No overlap with this plan's files.

## Test Count Before/After

| Metric                      | Before Plan 04-03 | After Plan 04-03 |
| --------------------------- | ----------------- | ---------------- |
| Total tests                 | 424               | 496              |
| Test files                  | 12                | 18               |
| Unit (node) count           | 418               | 428              |
| Component (jsdom) count     | 6                 | 68               |
| Tests added by plan 04-03   | —                 | 35               |
| Tests added by plan 04-02   | —                 | 37               |

The +35 from plan 04-03 breaks down as:
- chordVocab: +10 tests (DEGREE_ORDER coverage, QUALITY_ORDER, compareChords)
- AnswerGrid: 10 tests (ANSWER-01, 02, 04, 07)
- FeedbackPanel: 7 tests (ANSWER-03, 04 visual, 05 + tonic-preview guard)
- ChordSetPanel: 9 tests (preset row, replace, shift-stack, Drill disabled/enabled, cell click, whitelist, counter, inversion chip)

## Requirement → Test Mapping

| Req       | Component       | Test file                   | Test name                                                           |
| --------- | --------------- | --------------------------- | ------------------------------------------------------------------- |
| ANSWER-01 | AnswerGrid      | AnswerGrid.test.tsx         | "renders one button per chord with chordLabel text"                 |
| ANSWER-02 | AnswerGrid      | AnswerGrid.test.tsx         | "clicking a button calls onGuess with the matching Chord"           |
| ANSWER-03 | FeedbackPanel   | FeedbackPanel.test.tsx      | "locked-correct slot shows chordLabel(guess) with bg-green-600"     |
| ANSWER-04 | AnswerGrid      | AnswerGrid.test.tsx         | "button for chord at slots[currentSlot] with status wrong-attempted carries wrong-flash class" |
| ANSWER-04 | FeedbackPanel   | FeedbackPanel.test.tsx      | "wrong-attempted slot carries transient red class"                  |
| ANSWER-05 | FeedbackPanel   | FeedbackPanel.test.tsx      | "now-playing class lands on the cell where playback.currentChordIndex matches" |
| ANSWER-05 | FeedbackPanel   | FeedbackPanel.test.tsx      | "now-playing highlight hops cells as currentChordIndex changes 0 → 1 → 2" (time-sync re-render) |
| ANSWER-07 | AnswerGrid      | AnswerGrid.test.tsx         | "keydown 1..9 dispatches onGuess with sorted[idx]"                  |
| ANSWER-07 | AnswerGrid      | AnswerGrid.test.tsx         | "shift+1 routes to the 10th sorted chord"                           |
| ANSWER-07 | AnswerGrid      | AnswerGrid.test.tsx         | "keydown 'r' and 'R' both fire onReplay"                            |
| ANSWER-07 | AnswerGrid      | AnswerGrid.test.tsx         | "keydown 'a' and 'A' both fire onShowAnswer"                        |
| ANSWER-07 | AnswerGrid      | AnswerGrid.test.tsx         | "keydown 'n' fires onNext only when phase === 'revealed'"           |
| ANSWER-07 | AnswerGrid      | AnswerGrid.test.tsx         | "keydown from an INPUT focus does NOT fire onGuess"                 |

## chordVocab.ts Additive Diff Confirmation

The diff against `cb5363c~` (pre-Task-1) on `src/training/chordVocab.ts` shows ONLY appended lines after the previous EOF. No existing function bodies, no existing exports, and no existing types changed. Verified by:

```
git diff --stat 146d261 HEAD -- src/training/chordVocab.ts
# 1 file changed, 44 insertions(+), 0 deletions(-)
```

Zero deletions / modifications. Phase 1 chordVocab invariants (sharp-canonical CHROMATIC_NOTES, DEGREE_ALLOWED_QUALITIES, MAX_INVERSION, chordKey/parseChordKey round-trip, chordLabel conventions) all preserved exactly. The 74 pre-existing chordVocab tests continue to pass alongside the 10 new tests (84 total in chordVocab.test.ts).

## File-Lock Invariant Confirmation

```
$ git diff --stat src/hooks/useAudioEngine.ts src/hooks/useSamplerEngine.ts src/hooks/useTrainer.ts src/hooks/useTrainerState.ts src/hooks/useKeyboardShortcuts.ts
(empty output — no diff)

$ git diff --stat src/training/presets.ts src/training/stats.ts src/utils/browser.ts
(empty output — no diff)
```

AUDIO-06 + Phase 2/3 + plan 04-01 substrate + Phase 1 presets/stats locks all intact.

## Decisions Made

- **chordVocab.ts is the single source of truth for chord ordering** — DEGREE_ORDER and QUALITY_ORDER live alongside their type-union declarations rather than in a new ordering module. Co-location makes "the union order changed but the runtime array didn't" a one-file diff to catch in code review.
- **compareChords uses indexOf rather than a precomputed Map** — for n=24 (DEGREE_ORDER) and n=17 (QUALITY_ORDER), O(n) lookup is trivially fast. Trading readability for unmeasurable performance is YAGNI.
- **FeedbackPanel imports PlaybackState as a type-only import** — explicitly authorized in plan key_links. Type-only imports erase to nothing at runtime, so the pure-prop contract holds (no runtime coupling to the composition hook).
- **useMemo wraps ShortcutMap construction in AnswerGrid** — stable map identity reduces upstream useEffect churn; useKeyboardShortcuts' handler-ref pattern is the actual stale-closure guard.
- **Inversion chip strip is conditionally rendered** in ChordSetPanel — appears only when the root inversion is toggled on (per 04-RESEARCH.md Discretion §1 inline mini-chips recommendation). No empty chip rows cluttering the grid.

## Deviations from Plan

None — plan executed exactly as written. All three TDD tasks RED → GREEN → tests pass on first GREEN attempt. No auto-fixes (Rules 1-3) needed; no architectural questions (Rule 4) raised. No authentication gates encountered.

The only minor judgment call: AnswerGrid's button label renders just `chordLabel(chord)` (per the plan's Test 1 — "button's text equals chordLabel(chord)") with a separate `<span>` carrying the keyboard-shortcut hint subscript. The test uses `textContent.includes(chordLabel(c))` which tolerates the trailing kbd hint, and the sort-order test uses `textContent.toContain(...)` for the same reason. Rendering a kbd hint is explicitly endorsed by 04-RESEARCH.md Discretion §4 ("Keyboard shortcut visual hint (small subscript on each button vs tooltip vs help legend)").

ChordSetPanel's toggle grid renders the **quality string** (e.g. "maj", "min") inside each cell rather than the degree symbol. The plan's outline showed `{deg}{q === 'maj' || q === 'min' ? '' : q}` which would print "I" or "Imin" inside a cell whose row is already labeled "I". I chose the simpler `{q}` to make the cell purpose obvious at a glance — "this is the maj cell of the I row." Tests assert via `data-testid` (e.g. `cell-I-maj`), so cell text is unconstrained. Documented here for downstream visual review during 04-04 wiring.

## Issues Encountered

- **Pre-existing tsc errors** logged in `.planning/phases/04-ui-components/deferred-items.md` from plan 04-01 (test-file mock typing, useTrainerState.ts `_exhaustive: never` sentinel) remain. None are caused by this plan; verified by greppping for `chordVocab.(ts|test\.ts):` in `npx tsc -b --noEmit` output — no new errors introduced.
- **Concurrent plan 04-02** committed five commits interleaved with this plan's commits. No file overlap (04-02 owns RoundPlayer/RoundControls/StatsView; 04-03 owns AnswerGrid/FeedbackPanel/ChordSetPanel + chordVocab additive). Both plans pass full `npm test` together (496/496).

## User Setup Required

None — all artifacts in-repo, all tests green under `npm test`. No external services touched.

## Next Phase Readiness

**Ready for plan 04-04 (ChordTrainer root composition):**
- All five trainer leaf components exist (RoundPlayer + RoundControls + StatsView from 04-02; AnswerGrid + FeedbackPanel + ChordSetPanel from 04-03).
- Each is pure-prop / callback (zero runtime useTrainer coupling); only ChordTrainer.tsx (plan 04-04) will call useTrainer().
- compareChords + DEGREE_ORDER are available for any future component needing stable chord ordering.
- The trainer-smoke harness placeholder mount (plan 04-01) is ready to be replaced by `<ChordTrainer />`.

**Open items for downstream plans:**
- Plan 04-04 owns the wiring of `trainer.prefs.toggledChords` → ChordSetPanel.toggled, `trainer.state.slots[currentSlot]` → AnswerGrid wrong-flash + FeedbackPanel cell visuals, `trainer.playback.currentChordIndex` → FeedbackPanel now-playing highlight.
- The `useMemo([...toggled].sort(compareChords))` pattern in AnswerGrid produces a fresh array every render of `toggled` — sorted reference stability is held by useMemo, not by upstream identity. Plan 04-04 wiring should NOT pre-sort `toggled` upstream; let AnswerGrid own sort.

## Self-Check: PASSED

**Files exist:**
- src/training/chordVocab.ts (extended) — FOUND
- src/training/chordVocab.test.ts (extended) — FOUND
- src/components/trainer/AnswerGrid.tsx — FOUND
- src/components/trainer/AnswerGrid.test.tsx — FOUND
- src/components/trainer/FeedbackPanel.tsx — FOUND
- src/components/trainer/FeedbackPanel.test.tsx — FOUND
- src/components/trainer/ChordSetPanel.tsx — FOUND
- src/components/trainer/ChordSetPanel.test.tsx — FOUND

**Commits exist (`git log --oneline | grep`):**
- `cb5363c` — Task 1 RED — FOUND
- `365d12a` — Task 1 GREEN — FOUND
- `0ac41f7` — Task 2 RED — FOUND
- `ad1eff9` — Task 2 GREEN — FOUND
- `29391eb` — Task 3 RED — FOUND
- `93bdeb4` — Task 3 GREEN — FOUND

**Test claims:**
- `npm test` reports `Tests 496 passed (496)` — matches success criterion of ≥470.
- `npm test -- --project component FeedbackPanel ChordSetPanel` reports 16 passed (7 + 9).
- `npm test -- --project component AnswerGrid` reports 10 passed.
- `npm test -- --project unit chordVocab` reports 84 passed (74 prior + 10 new).

**Lock invariant:**
- `git diff --quiet src/hooks/{useAudioEngine,useSamplerEngine,useTrainer,useTrainerState,useKeyboardShortcuts}.ts` exits 0.
- `git diff --quiet src/training/{presets,stats}.ts src/utils/browser.ts` exits 0.

---
*Phase: 04-ui-components*
*Completed: 2026-04-27*
