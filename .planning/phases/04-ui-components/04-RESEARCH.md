# Phase 4: UI Components — Research

**Researched:** 2026-04-26
**Domain:** React 19 + Tailwind 4 component implementation; @testing-library/react + jsdom test infrastructure on Vitest 4; Playwright-driven UI smoke harness
**Confidence:** HIGH (Vitest 4 `projects` config verified against official docs; @testing-library/react 16.1+ React 19 support verified against release notes; Tailwind 4 dark patterns verified against existing project files; navigator-based Safari detection acknowledged as fragile but acceptable for this single-purpose use)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Component contract — no global state**
- Every sub-component receives data via props and reports actions via callbacks
- The ONLY component that calls `useTrainer()` is `ChordTrainer.tsx` (the root)
- Every sub-component is independently testable with `@testing-library/react`

**Component inventory (locked):**
- `src/components/ChordTrainer.tsx` — top-level layout; calls `useTrainer()`; composes the six sub-panels
- `src/components/trainer/ChordSetPanel.tsx` — preset rungs + per-chord toggle grid (rows = degrees, cols = qualities, inversion sub-toggles)
- `src/components/trainer/RoundControls.tsx` — 7 controls: tonic preview / key mode + fixedKey / length slider / tempo / instrument / adaptive flag / start-on-tonic
- `src/components/trainer/RoundPlayer.tsx` — Play / Replay / Show Answer / Next; sampler-status display
- `src/components/trainer/AnswerGrid.tsx` — chord-button grid mirroring toggled set; tap-to-guess; ephemeral wrong feedback; keyboard shortcuts
- `src/components/trainer/FeedbackPanel.tsx` — per-slot status; now-playing highlight; show-answer reveal
- `src/components/trainer/StatsView.tsx` — accuracy view + weak-chord list
- A standalone smoke entry that mounts `<ChordTrainer />`

**ChordSetPanel:**
- Rows: every `DegreeSymbol` from `chordVocab.ts`, in stable order
- Columns: every `Quality` valid for that degree (per `DEGREE_ALLOWED_QUALITIES`)
- Each cell renders a "compound toggle" — flips chord on/off at root inversion by default; an inversion sub-toggle (small chips below) lets the user enable each valid inversion
- Above grid: row of preset buttons (12 ladder rungs + Drill Weak Chords + Custom). Click = replace toggled set; modifier-click (shift) = stack/add. Tooltip carries the modifier-click hint.
- "X chords selected" counter; ≤ 1 disables Play upstream
- Drill button disabled when `weakChords(stats).length === 0`

**RoundControls (7 controls, all simple labeled controls):**
- Tonic preview: segmented control (Off / Root / 1-3-5-octave)
- Key mode: segmented control (Fixed C / Random per round); when Fixed, show key-picker dropdown
- Length: range slider 2..8 step 1
- Tempo: range slider, 40..160 BPM
- Instrument: segmented control (Piano / Guitar). On Safari, render small note next to Guitar: "Currently audio is OGG-only and Safari can't decode; piano works fine"
- Adaptive weighting: plain checkbox
- Start on tonic: plain checkbox

**RoundPlayer:**
- Play (primary) — disabled when sampler `loading`/`error` or toggled set < 2 chords
- Replay — visible after first Play
- Show Answer — visible during `guessing`; hidden in `idle`/`playing`
- Next — visible in `revealed`
- Sampler status text + verbatim error message when error

**AnswerGrid:**
- One button per chord in toggled set, sorted by degree → quality → inversion
- Each button label = `chordLabel(chord)` from chordVocab
- Buttons ≥ 44×44 CSS px (mobile-friendly though desktop-first)
- **Keyboard shortcuts (REQ ANSWER-07):** 1..9 → first 9 visible buttons; shift-modifier addresses 10..18, etc. Replay = `R`. Show Answer = `A`. Next = `N` (only when revealed).
- Wrong-attempt: tapped wrong button briefly flashes red (CSS animation, ≤ 1.5s)
- Locked-correct slot lives in FeedbackPanel; AnswerGrid does not need to track ordering

**FeedbackPanel:**
- One cell per round slot (left-to-right, in progression order)
- States: open (empty placeholder), wrong-attempted (transient red), locked-correct (green chord label), revealed-only (gray chord label)
- "Now playing" pulse when `playback.currentChordIndex === i`
- After Show Answer or all-correct, the cell row plays correct progression names highlighting in time

**StatsView:**
- Compact accuracy heatmap: one cell per `(degree, quality, inversion)` exposed at least once. Color: red (< 50%) → yellow (50–75%) → green (≥ 75%). Min 8 exposures → desaturate
- Weak-chords list below: bullets from `weakChords(stats)`. Empty: "No weak chords yet — keep practicing."
- "Reset stats" button at bottom (confirms via native `confirm()`)

**Styling:**
- Tailwind 4 (existing). Dark `bg-zinc-900` aesthetic matching `Sidebar.tsx`. Indigo accent for primary actions matching `ChordPlayer.tsx`.
- No new design system, no new CSS framework
- Color choices: green (correct/accurate), red (wrong/low accuracy), gray (revealed/low exposure), indigo (primary/current)

**Test strategy:**
- Per-component unit tests via RTL: render with mocked props, simulate clicks/keyboard, assert callbacks
- Manual smoke (Playwright): full flow through the standalone smoke entry; piano on Chromium = audible
- Vitest config: per-file environment override so component tests run in jsdom while existing pure tests stay in node

**Phase exit criteria (locked):**
1. All seven components exist under `src/components/` with unit tests
2. Standalone smoke entry mounts `<ChordTrainer />` and full round flow exercisable in Chromium without console errors
3. Keyboard shortcuts work (1–9, R, A, N)
4. WebKit smoke captures guitar-audio limitation but proves piano + UI flow
5. `git diff src/hooks/useAudioEngine.ts` empty; `git diff src/hooks/useTrainer.ts` empty; `git diff src/hooks/useSamplerEngine.ts` empty
6. `npm test` green (≥ 460 tests including new component tests)
7. Existing chord-player, metronome, scale-explorer modes untouched

### Claude's Discretion

1. Inversion sub-toggle UX — popover, expandable cell, or inline mini-chips. Pick what's cleanest. (See §4)
2. Stats heatmap exact dimensions — adapt to data; rows=quality × cols=degree is one option. (See §6)
3. Whether the "X chords selected" counter is a separate component or inlined. (Recommend inlined — YAGNI.)
4. Keyboard shortcut visual hint (small subscript on each button vs tooltip vs help legend). (Recommend small `<kbd>`-style subscript, matching `ChordPlayer.tsx`'s `Kbd` primitive.)

### Deferred Ideas (OUT OF SCOPE)

- Sidebar nav entry / App.tsx routing — Phase 5
- Playwright end-to-end integration test — Phase 5
- Real iOS hardware verification — user follow-up
- WebKit guitar audio fix (OGG → MP3) — Phase 5 polish slot
- Mobile responsive layout polish — post-v1

</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ANSWER-01 | AnswerGrid renders one button per toggled chord, labeled with `chordLabel(chord)` | §3 layout pattern; `chordLabel` already implemented; tested via RTL `getByText`/`getAllByRole('button')` |
| ANSWER-02 | Tapping a chord button submits a guess for the current slot | §1 RTL `userEvent.click` → assert `onGuess` callback called with chord; pure callback contract — no internal state |
| ANSWER-03 | A correct guess locks the slot (regardless of prior wrong attempts) | Already implemented in reducer (Phase 3 GUESS dispatch). UI displays `state.slots[i].status === 'locked-correct'` in FeedbackPanel |
| ANSWER-04 | A wrong guess shows ephemeral "that's not right" feedback; slot stays empty; round does not end | §3 CSS-driven flash animation keyed off slot status; Phase 3 already wires CLEAR_WRONG via `TrainerCore.WRONG_CLEAR_DELAY_MS = 1500ms` |
| ANSWER-05 | After all correct OR Show Answer, FeedbackPanel plays correct progression with each chord name highlighted in time | `state.phase === 'revealed'` + `playback.currentChordIndex` from Phase 3's PLAYER-05 wiring (re-runs via Replay). Test by mocking `useTrainer` and asserting which cell carries the "now playing" class |
| ANSWER-06 | Replay remains available after submission/Show Answer | RoundPlayer button visibility logic: `Replay` shown whenever `state.phase !== 'idle'` |
| ANSWER-07 | Keyboard shortcuts let user submit guesses without mousing — number/letter bindings + Replay hotkey | §3 — small custom `useKeyboardShortcuts` hook, ~30 LOC, mirrors `ChordPlayer.tsx` lines 397–411 keyboard pattern. No dependency. |
| STATS-05 | User can view a stats panel with per-chord accuracy and a weak-chords list | §6 — heatmap layout (rows=quality × cols=degree, recommendation aggregate-over-inversions); `weakChords(stats)` already implemented; reset button via `confirm()` |
</phase_requirements>

---

## Summary

Phase 4 is a UI implementation phase with three notable infra additions: (1) extend Vitest config to support a jsdom environment for component tests while keeping existing pure tests in node, (2) add `@testing-library/react` + `@testing-library/jest-dom` + `@testing-library/user-event` + `jsdom` as devDependencies, (3) add a sibling Vite multi-page entry (`trainer-smoke.html` + `src/trainer-smoke-entry.tsx`) that mounts `<ChordTrainer />` standalone for Playwright-driven smoke before Phase 5 sidebar wiring lands. The components themselves are mechanical: every sub-component is a pure function of props, reports user actions through callbacks, and the only component touching `useTrainer()` is the root `ChordTrainer.tsx` — which makes every sub-component trivially testable in isolation.

The most consequential infra finding: **Vitest 4 removed `environmentMatchGlobs`**. The CONTEXT.md phrase "per-file environment override" must be implemented via the Vitest 4 `projects` configuration (not the deprecated globs option). This is a one-time config change but the config syntax is meaningfully different from older guides.

The styling work is deliberately constrained: existing `Sidebar.tsx` and `ChordPlayer.tsx` are the design canon. Reuse `bg-zinc-900` / `bg-zinc-800` cards, `bg-indigo-600` primary accents, `text-zinc-400` secondary text, `border-zinc-700` dividers, and the small `Kbd`/`StepButton`/`NumberStepper` primitives from `ChordPlayer.tsx` (verbatim or extracted). No new design system, no new dependency.

**Primary recommendation:** Wave 0 = test infra (`projects`-based Vitest config + setupFile + devDeps), Wave 1 = leaf components (RoundPlayer, AnswerGrid, FeedbackPanel, StatsView — fully tested in isolation), Wave 2 = composite components (ChordSetPanel + RoundControls), Wave 3 = `ChordTrainer.tsx` root + `trainer-smoke.html` harness. Keep components pure-prop-callback; never reach into `useTrainer` from a sub-component.

---

## Standard Stack

### Core devDependencies (new)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@testing-library/react` | `^16.1.0` | Render React components in tests; query/interact with DOM | Official RTL package for React 18+; v16.1.0 (Dec 2024) added React 19 support |
| `@testing-library/jest-dom` | `^6.4.0` (or latest 6.x) | Custom matchers like `toBeInTheDocument`, `toHaveClass`, `toBeDisabled` | De facto standard; v6+ exposes `/vitest` entry point that registers matchers without Jest globals |
| `@testing-library/user-event` | `^14.5.0` (or latest 14.x) | Realistic user interaction simulation (clicks, typing, keyboard) | Modern v14 API requires `userEvent.setup()` per test and uses `await` — preferred over `fireEvent` for most cases |
| `jsdom` | `^25.0.0` (latest stable) | DOM implementation for tests that need `window`, `document`, etc. | Standard test DOM for Vitest; required because component tests render into a virtual DOM |

**Installation:**

```bash
npm install -D @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```

### Already in project (no changes)

| Library | Version | Role in Phase 4 |
|---------|---------|-----------------|
| `react` | `^19.2.4` | Component framework |
| `react-dom` | `^19.2.4` | DOM rendering |
| `tailwindcss` | `^4.2.1` | Styling — match existing `Sidebar.tsx` / `ChordPlayer.tsx` aesthetic |
| `@tailwindcss/vite` | `^4.2.1` | Tailwind 4 Vite plugin (already wired in `vite.config.ts`) |
| `vitest` | `^4.1.5` | Test runner — config needs `projects` block added |
| `@vitejs/plugin-react` | `^6.0.0` | React plugin for Vite (already wired) |
| `playwright` | `^1.59.1` | Smoke harness driver (added in Phase 2; Phase 5 will write the integration test) |

### Alternatives Considered

| Instead of | Could Use | Tradeoff | Decision |
|------------|-----------|----------|----------|
| `useKeyboardShortcuts` custom hook | `react-hotkeys-hook` (npm dep, ~5 KB) | Library handles modifier combos, scoping, multi-key sequences | **Reject — YAGNI.** The phase needs ~10 keys (1-9, R, A, N) with no scoping concerns. ~30 LOC custom hook matches `ChordPlayer.tsx`'s existing pattern (lines 397–411) and adds no dependency. |
| `vitest projects` config | Two separate `vitest.config.*.ts` files | More explicit separation; can run as separate npm scripts | **Reject.** A single config with `projects[]` is the canonical Vitest 4 pattern; allows `npm test` to run both projects. |
| `userEvent.click` everywhere | `fireEvent.click` (synchronous, simpler) | `fireEvent` is faster + sync; `userEvent` is more realistic | **Use `userEvent` for click + keyboard tests** (it dispatches the full event chain incl. focus/keydown). `fireEvent` is fine for non-interactive setup. |
| Inline `chordLabel(chord)` in tests | Re-export via test helper | Centralization vs duplication | **Inline.** Tests should call `chordLabel(chord)` directly from `chordVocab` — single source of truth. |

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── components/
│   ├── ChordTrainer.tsx               # NEW — root; ONLY component that calls useTrainer()
│   ├── trainer/                       # NEW — phase-4 sub-components
│   │   ├── ChordSetPanel.tsx
│   │   ├── ChordSetPanel.test.tsx
│   │   ├── RoundControls.tsx
│   │   ├── RoundControls.test.tsx
│   │   ├── RoundPlayer.tsx
│   │   ├── RoundPlayer.test.tsx
│   │   ├── AnswerGrid.tsx
│   │   ├── AnswerGrid.test.tsx
│   │   ├── FeedbackPanel.tsx
│   │   ├── FeedbackPanel.test.tsx
│   │   ├── StatsView.tsx
│   │   └── StatsView.test.tsx
│   ├── ChordTrainer.test.tsx          # NEW — composite render with mocked useTrainer
│   ├── Sidebar.tsx                    # EXISTING — DO NOT MODIFY
│   └── ChordPlayer.tsx                # EXISTING — DO NOT MODIFY
├── hooks/
│   ├── useKeyboardShortcuts.ts        # NEW — ~30 LOC custom hook (Phase 4)
│   ├── useKeyboardShortcuts.test.ts   # NEW — pure test, lives in 'node' project
│   └── ...                            # existing
├── utils/
│   └── browser.ts                     # NEW — `isSafari()` (single tiny function)
├── trainer-smoke-entry.tsx            # NEW — sibling to smoke-entry.tsx
└── ...

trainer-smoke.html                      # NEW — sibling to smoke.html (root level)
vitest.config.ts                        # MODIFY — projects block
vite.config.ts                          # MODIFY — add trainer-smoke entry to rollupOptions.input
package.json                            # MODIFY — devDeps
tsconfig.json (or app)                  # MODIFY — add types: ['vitest/globals', '@testing-library/jest-dom']
src/test-setup.ts                       # NEW — registers jest-dom matchers + RTL cleanup
```

### Pattern 1: Per-Component Pure-Prop / Callback Contract

**What:** Every Phase 4 sub-component receives state via props and emits user actions via callback props. Zero internal state beyond UI-only ephemera (e.g. expanded popover open/closed).

**When to use:** Always — locked by CONTEXT.md decision.

**Example:**

```typescript
// src/components/trainer/RoundPlayer.tsx
import type { TrainerState } from '../../hooks/useTrainerState'
import type { SamplerStatus } from '../../hooks/useSamplerEngine'

interface RoundPlayerProps {
  state: TrainerState
  sampler: { status: SamplerStatus; error: string | null }
  canPlay: boolean
  onPlay: () => void
  onReplay: () => void
  onShowAnswer: () => void
  onNext: () => void
}

export function RoundPlayer({
  state, sampler, canPlay, onPlay, onReplay, onShowAnswer, onNext,
}: RoundPlayerProps) {
  const playDisabled = !canPlay || sampler.status === 'loading' || sampler.status === 'error'
  const showReplay = state.phase !== 'idle'
  const showAnswer = state.phase === 'guessing'
  const showNext = state.phase === 'revealed'

  return (
    <div className="flex flex-col gap-3 bg-zinc-800 rounded-xl p-4">
      <div className="flex gap-2">
        <button
          onClick={onPlay}
          disabled={playDisabled}
          className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium disabled:bg-zinc-700 disabled:text-zinc-500 disabled:cursor-not-allowed"
        >
          Play
        </button>
        {showReplay && (
          <button onClick={onReplay} className="px-4 py-2 rounded-lg bg-zinc-700 hover:bg-zinc-600 text-zinc-200">
            Replay
          </button>
        )}
        {showAnswer && (
          <button onClick={onShowAnswer} className="px-4 py-2 rounded-lg bg-zinc-700 hover:bg-zinc-600 text-zinc-200">
            Show Answer
          </button>
        )}
        {showNext && (
          <button onClick={onNext} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white">
            Next
          </button>
        )}
      </div>
      <div className="text-xs text-zinc-500">
        Sampler: {sampler.status}
        {sampler.error && <span className="text-red-400 ml-2">{sampler.error}</span>}
      </div>
    </div>
  )
}
```

This makes the component testable without mocking `useTrainer` — caller passes plain values and spies.

### Pattern 2: Vitest 4 `projects` for Mixed Environments

**What:** Two test projects in a single `vitest.config.ts`. Pure tests stay in node; component tests use jsdom. `setupFiles` is configured per-project.

**When to use:** Always for this phase — required to add component tests without slowing existing pure tests.

**Example (canonical Vitest 4 config):**

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],          // required for JSX in component tests
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/training/**/*.ts', 'src/hooks/**/*.ts', 'src/components/**/*.tsx', 'src/utils/**/*.ts'],
      exclude: ['**/*.test.ts', '**/*.test.tsx'],
      reporter: ['text', 'html'],
    },
    projects: [
      {
        // Pure tests — keep node env (faster, no DOM overhead)
        test: {
          name: 'unit',
          environment: 'node',
          include: ['src/training/**/*.test.ts', 'src/hooks/**/*.test.ts'],
        },
      },
      {
        // Component tests — jsdom + jest-dom matchers
        test: {
          name: 'component',
          environment: 'jsdom',
          include: ['src/components/**/*.test.tsx'],
          setupFiles: ['./src/test-setup.ts'],
          globals: true,           // enables `afterEach` etc. without import
        },
      },
    ],
  },
})
```

**Note:** `coverage` and `reporters` MUST live at the root `test:` level — they are not supported per-project in Vitest 4.

### Pattern 3: Test Setup File

```typescript
// src/test-setup.ts
import '@testing-library/jest-dom/vitest'    // registers matchers (toBeInTheDocument, toHaveClass, toBeDisabled, ...)
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
})
```

The `/vitest` entry point on `@testing-library/jest-dom` v6+ auto-extends Vitest's `expect` with jest-dom matchers — no manual `expect.extend(...)` call needed.

### Pattern 4: tsconfig types entry

```jsonc
// tsconfig.app.json or tsconfig.json compilerOptions
{
  "types": ["vitest/globals", "@testing-library/jest-dom"]
}
```

This makes `expect(el).toBeInTheDocument()` and `vi.fn()` type-check without imports.

### Pattern 5: Component Test (RTL + user-event 14)

```typescript
// src/components/trainer/RoundPlayer.test.tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RoundPlayer } from './RoundPlayer'
import { initialTrainerState } from '../../hooks/useTrainerState'

describe('RoundPlayer', () => {
  const defaultProps = {
    state: initialTrainerState,
    sampler: { status: 'ready' as const, error: null },
    canPlay: true,
    onPlay: vi.fn(),
    onReplay: vi.fn(),
    onShowAnswer: vi.fn(),
    onNext: vi.fn(),
  }

  it('calls onPlay when the Play button is clicked', async () => {
    const user = userEvent.setup()
    const onPlay = vi.fn()
    render(<RoundPlayer {...defaultProps} onPlay={onPlay} />)

    await user.click(screen.getByRole('button', { name: /play/i }))
    expect(onPlay).toHaveBeenCalledTimes(1)
  })

  it('disables Play when canPlay is false', () => {
    render(<RoundPlayer {...defaultProps} canPlay={false} />)
    expect(screen.getByRole('button', { name: /play/i })).toBeDisabled()
  })

  it('disables Play when sampler is loading', () => {
    render(<RoundPlayer {...defaultProps} sampler={{ status: 'loading', error: null }} />)
    expect(screen.getByRole('button', { name: /play/i })).toBeDisabled()
  })

  it('shows Show Answer only during guessing phase', () => {
    const { rerender } = render(<RoundPlayer {...defaultProps} />)
    expect(screen.queryByRole('button', { name: /show answer/i })).not.toBeInTheDocument()

    rerender(<RoundPlayer {...defaultProps} state={{ ...initialTrainerState, phase: 'guessing' }} />)
    expect(screen.getByRole('button', { name: /show answer/i })).toBeInTheDocument()
  })

  it('surfaces sampler errors verbatim', () => {
    render(<RoundPlayer {...defaultProps} sampler={{ status: 'error', error: 'Failed to load' }} />)
    expect(screen.getByText(/Failed to load/)).toBeInTheDocument()
  })
})
```

### Pattern 6: Custom Keyboard Hook (~30 LOC)

```typescript
// src/hooks/useKeyboardShortcuts.ts
import { useEffect, useRef } from 'react'

export type ShortcutMap = Record<string, (e: KeyboardEvent) => void>

/**
 * Bind a map of key strings to handlers. Keys match `KeyboardEvent.key`
 * (case-sensitive — use 'a' for plain 'a', 'A' if you also want shift).
 *
 * Suppresses when the focused element is INPUT/TEXTAREA/SELECT or
 * `contenteditable`, matching ChordPlayer.tsx's convention.
 *
 * The handler ref pattern means callers don't need useCallback wrapping —
 * the hook always sees the latest closure without rebinding the listener.
 */
export function useKeyboardShortcuts(shortcuts: ShortcutMap): void {
  const ref = useRef(shortcuts)
  ref.current = shortcuts

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const target = e.target as HTMLElement | null
      if (target?.isContentEditable) return

      const handler = ref.current[e.key]
      if (handler) {
        e.preventDefault()
        handler(e)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
```

**Test (lives in `unit` project — node env, jsdom not needed since `window.dispatchEvent` works in node test only with explicit jsdom; better to put this test in `component` project OR use `renderHook`):**

Actually — re-reading: `useKeyboardShortcuts` adds a listener to `window`, which doesn't exist in node. Test it in the `component` project (jsdom) using `renderHook` from `@testing-library/react`:

```typescript
// src/hooks/useKeyboardShortcuts.test.tsx  (note .tsx — lives in component project)
import { describe, it, expect, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useKeyboardShortcuts } from './useKeyboardShortcuts'

describe('useKeyboardShortcuts', () => {
  it('calls handler bound to a key', () => {
    const handler = vi.fn()
    renderHook(() => useKeyboardShortcuts({ '1': handler }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }))
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('ignores keydown when focus is on an INPUT', () => {
    const handler = vi.fn()
    renderHook(() => useKeyboardShortcuts({ '1': handler }))
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }))
    expect(handler).not.toHaveBeenCalled()
  })

  it('removes listener on unmount', () => {
    const handler = vi.fn()
    const { unmount } = renderHook(() => useKeyboardShortcuts({ '1': handler }))
    unmount()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }))
    expect(handler).not.toHaveBeenCalled()
  })
})
```

The component-project glob in Pattern 2 must include `**/*.test.tsx` — already does.

**Adjust:** `src/hooks/**/*.test.ts` is the existing unit-project glob. To allow `useKeyboardShortcuts.test.tsx` to also live under `src/hooks`, broaden the component-project glob to `src/hooks/**/*.test.tsx` AND keep `src/components/**/*.test.tsx`. Trivially: `['src/components/**/*.test.tsx', 'src/hooks/**/*.test.tsx']`.

### Pattern 7: AnswerGrid Keyboard Binding (1..9 + shift to 10..18)

```typescript
// inside AnswerGrid.tsx
const sorted = useMemo(
  () => [...toggled].sort(byDegreeQualityInversion),
  [toggled]
)

const shortcuts = useMemo<ShortcutMap>(() => {
  const m: ShortcutMap = {}
  // 1..9 → first 9 entries (shift not held)
  for (let i = 0; i < 9 && i < sorted.length; i++) {
    m[String(i + 1)] = e => {
      if (e.shiftKey) return    // shift handled separately below
      onGuess(sorted[i])
    }
  }
  // shift+1..9 → entries 10..18
  for (let i = 9; i < 18 && i < sorted.length; i++) {
    m[String(i - 8)] = (e => {
      // overrides the previous mapping at the same key when shift is held;
      // the cleaner way is one handler per key checking e.shiftKey:
      // see consolidated form below
    })
  }
  // Consolidated form (cleaner):
  for (let key = 1; key <= 9; key++) {
    m[String(key)] = e => {
      const idx = e.shiftKey ? key - 1 + 9 : key - 1
      if (idx < sorted.length) onGuess(sorted[idx])
    }
  }
  m['r'] = () => onReplay()
  m['R'] = () => onReplay()
  m['a'] = () => onShowAnswer()
  m['A'] = () => onShowAnswer()
  if (state.phase === 'revealed') {
    m['n'] = () => onNext()
    m['N'] = () => onNext()
  }
  return m
}, [sorted, onGuess, onReplay, onShowAnswer, onNext, state.phase])

useKeyboardShortcuts(shortcuts)
```

The hook's handler-ref pattern means the `useMemo` is purely cosmetic for stability — even rebinding every render works.

### Anti-Patterns to Avoid

- **Reaching into `useTrainer()` from a sub-component.** Locked by CONTEXT.md; breaks the testability contract.
- **Storing slot/round state inside a sub-component.** All state lives in `useTrainer`; sub-components are pure-prop-driven.
- **Adding `react-hotkeys-hook` or any keyboard library.** YAGNI; the custom hook is ~30 LOC.
- **Using `fireEvent.click(button)` for keyboard tests.** Use `userEvent.keyboard('1')` or `window.dispatchEvent(new KeyboardEvent(...))` for window-level shortcuts.
- **Mutating Tailwind classes via JS string concatenation in unsafe ways.** Use template literals; Tailwind 4's JIT scans static class strings only.
- **Adding a new env file or theme file for "dark mode".** The app is dark-only — no light variant; `dark:` modifier not needed.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| DOM rendering for tests | A custom test renderer | `@testing-library/react` `render()` | Standard tool; integrates with Vitest cleanup; queries by role match accessibility tree |
| Custom DOM matchers (`isInDocument`, `hasClass`) | Manual `el.classList.contains(...)` checks | `@testing-library/jest-dom` matchers | Better error messages; idiomatic; auto-registered via `/vitest` import |
| User interaction simulation | Manual `dispatchEvent(new MouseEvent(...))` | `userEvent.setup()` + `await user.click(el)` | Realistic event chain (focus, mouse-down, mouse-up, click) — catches focus/disabled bugs |
| Cleanup between tests | `beforeEach(() => document.body.innerHTML = '')` | `cleanup()` in `afterEach` (auto via setup file) | Library-blessed; unmounts components properly; avoids test bleed |
| Per-file environment override | Multiple config files or comment pragmas | Vitest 4 `projects` config | `environmentMatchGlobs` removed in Vitest 4. Per-file pragmas (`// @vitest-environment jsdom`) work but scatter intent across hundreds of files |
| Sorting chord arrays | Comparator written ad-hoc per component | One shared `byDegreeQualityInversion` helper in `chordVocab.ts` (or a new `src/training/sort.ts`) | Phase 1 already locks degree order; centralize once |
| Heatmap color logic | Inline ternary chain in JSX | Tiny `accuracyColor(acc, exposures)` helper in StatsView.tsx | Testable in isolation; readable |
| Keyboard shortcut multi-key | A keyboard library | ~30-LOC `useKeyboardShortcuts` | YAGNI; matches existing `ChordPlayer.tsx` precedent |

**Key insight:** Phase 4 has very little surface area for "rebuilding existing solutions" because the heavy lifting (state machine, audio, persistence, chord vocab) is already done. The temptation is to reach for testing libraries the project doesn't yet have — Phase 2 deliberately deferred adding `@testing-library/react` because `SamplerEngineCore` was testable without React. Phase 3 followed suit with `TrainerCore`. Phase 4 is the right phase to add it, scoped narrowly to one new test environment.

---

## Common Pitfalls

### Pitfall 1: `environmentMatchGlobs` Removed in Vitest 4

**What goes wrong:** Following older guides (or AI training data), engineer adds `environmentMatchGlobs: [['**/*.tsx', 'jsdom']]` to `vitest.config.ts` test block. Vitest 4 logs a warning or silently ignores it, and component tests fail with `ReferenceError: document is not defined`.

**Why it happens:** `environmentMatchGlobs` was deprecated in Vitest 3 and **removed in Vitest 4** (project pinned to `vitest@^4.1.5`).

**How to avoid:** Use the `projects` array (Pattern 2 above). Each project has its own `environment` and `setupFiles`. Run all projects with `npm test` (single config).

**Warning signs:** ReferenceError on `document`/`window`/`HTMLElement` inside a `.test.tsx` file; Vitest CLI log line about deprecated/unknown option.

**Source:** [Vitest 4.0.0 release notes](https://github.com/vitest-dev/vitest/releases/tag/v4.0.0)

### Pitfall 2: jest-dom matchers don't register

**What goes wrong:** Test file uses `expect(el).toBeInTheDocument()`; TypeScript errors with "Property 'toBeInTheDocument' does not exist on type 'Assertion'" OR runtime fails with "Invalid Chai property".

**Why it happens:** Either (a) the setup file isn't loaded for the test project, or (b) tsconfig is missing `@testing-library/jest-dom` in `types`, or (c) the import path is wrong (`@testing-library/jest-dom` instead of `@testing-library/jest-dom/vitest` — the latter is required for v6+ Vitest integration).

**How to avoid:**
1. Confirm `setupFiles: ['./src/test-setup.ts']` is on the **component** project, not the unit project.
2. `src/test-setup.ts` must `import '@testing-library/jest-dom/vitest'` (NOT `import '@testing-library/jest-dom'`).
3. tsconfig `compilerOptions.types` includes `'@testing-library/jest-dom'`.

**Warning signs:** TS error mentioning `Assertion`; Chai-style error at runtime; matcher works in some files but not others.

### Pitfall 3: `userEvent.click()` hangs with `vi.useFakeTimers()`

**What goes wrong:** A test uses `vi.useFakeTimers()` (e.g. to advance the 1500ms wrong-attempt CLEAR_WRONG timer) and then `await user.click(button)` — the await never resolves.

**Why it happens:** `userEvent` v14 internally uses real timers via `setTimeout`. Fake timers swallow them.

**How to avoid:** When using fake timers, configure `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })` so userEvent advances them itself. Documented in vitest issue #3184.

**Warning signs:** Test times out only when fake timers are active; works fine without `vi.useFakeTimers()`.

**Source:** [vitest #3184](https://github.com/vitest-dev/vitest/issues/3184)

### Pitfall 4: RTL doesn't auto-cleanup → tests bleed

**What goes wrong:** Test A renders `<RoundPlayer />`; test B renders `<RoundPlayer />`; test B's `screen.getByRole('button', { name: /play/i })` throws "Found multiple elements" because A's mount is still in the DOM.

**Why it happens:** RTL's auto-cleanup detection is tied to `globals: true`. Without explicit `cleanup()` in `afterEach`, mounts accumulate.

**How to avoid:** The test-setup.ts file (Pattern 3 above) calls `cleanup()` in `afterEach`. Always.

**Warning signs:** Tests pass alone, fail when run together; "Found multiple elements" errors.

### Pitfall 5: Tailwind 4 CSS class invisibility

**What goes wrong:** A class works in dev but is missing in production build, OR a dynamic class like `bg-${color}-500` doesn't exist at all.

**Why it happens:** Tailwind 4's content scanner only sees static, complete class strings. Concatenated strings, template-literal interpolations of class fragments, and runtime-built class names are invisible.

**How to avoid:**
1. Always write classes as complete literals: `bg-red-500` not `bg-${color}-500`.
2. For variants, use a switch or lookup table that returns full class names:
   ```typescript
   function accuracyColor(acc: number): string {
     if (acc < 0.5) return 'bg-red-500'
     if (acc < 0.75) return 'bg-yellow-500'
     return 'bg-green-500'
   }
   ```
3. Test the production build (`npm run build && npm run preview`) before shipping.

**Warning signs:** Color classes that work locally but disappear after build; class works in one component but not another using the same string-building.

### Pitfall 6: Multi-page Vite build forgets new entry

**What goes wrong:** Adding `trainer-smoke.html` at the project root doesn't expose it in `npm run build`; only the entries listed in `vite.config.ts` `rollupOptions.input` are built.

**Why it happens:** Phase 2 set up multi-page input pattern (lines 11–18 of `vite.config.ts`). Adding a new HTML file requires also adding it to that input map.

**How to avoid:** Update `vite.config.ts`:
```typescript
build: {
  rollupOptions: {
    input: {
      main:        resolve(__dirname, 'index.html'),
      smoke:       resolve(__dirname, 'smoke.html'),
      trainerSmoke: resolve(__dirname, 'trainer-smoke.html'),  // NEW
    },
  },
},
```
Dev server (`npm run dev`) serves any HTML file at the root regardless of build input — but include it for parity.

**Warning signs:** Smoke harness works in `npm run dev` but 404s in `npm run preview` after build.

### Pitfall 7: Safari detection false-positives

**What goes wrong:** The Guitar warning note shows up on Chrome (because Chrome's UA also contains "Safari"), or on iPad Safari it doesn't (because iPad UA changed in iOS 13+).

**Why it happens:** Safari UA detection is inherently fragile (MDN explicitly recommends against UA sniffing). Chrome's UA contains both "Chrome" and "Safari".

**How to avoid:** Use a negative-lookahead regex specifically excluding Chromium-derived browsers:
```typescript
// src/utils/browser.ts
export function isSafari(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return /^((?!Chrome|Chromium|Edg|OPR|Brave).)*Safari/.test(ua)
}
```
This is the canonical "Safari but not Chromium" check (per MDN guidance). Acknowledge it as a hint, not a guarantee — the warning is informational, not blocking.

**Warning signs:** Notice appears on wrong browser; doesn't appear on iPad. Test manually on Safari + Chrome before shipping.

**Source:** [MDN: Navigator.userAgent](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/userAgent)

### Pitfall 8: Stale closure in keyboard shortcut handlers

**What goes wrong:** AnswerGrid's `useEffect`-based keyboard handler captures the initial `toggled` array; user changes the toggled set, but `1`-key still maps to the old first chord.

**Why it happens:** The classic React stale-closure problem. If the effect's dependency array is `[]`, the handler closes over the first render's props.

**How to avoid:** The handler-ref pattern in `useKeyboardShortcuts` (Pattern 6) — `ref.current = shortcuts` happens every render, but the effect only registers the listener once. Inside the listener, `ref.current` is always fresh.

**Warning signs:** Shortcut fires the wrong action after a state change; works after a hard refresh; tests pass in isolation but fail in integration.

### Pitfall 9: Phase 3 `useTrainer` must not be re-implemented

**What goes wrong:** A sub-component imports `useTrainer` to read state, breaking the prop contract.

**Why it happens:** Convenience temptation. Or testing one component in isolation feels harder when state is "far away".

**How to avoid:** ESLint rule (or code-review checklist): the only `import { useTrainer }` allowed is in `ChordTrainer.tsx`. Phase exit criterion explicitly checks `git diff src/hooks/useTrainer.ts` is empty.

**Warning signs:** `grep -r "useTrainer" src/components/trainer/` finds anything. Sub-component test files mock `useSamplerEngine` or `Tone`.

---

## Code Examples

Verified patterns to copy into Phase 4 plans:

### Vitest 4 `projects` config (full file)

```typescript
// vitest.config.ts (REPLACES current file)
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    coverage: {
      provider: 'v8',
      include: [
        'src/training/**/*.ts',
        'src/hooks/**/*.ts',
        'src/components/**/*.tsx',
        'src/utils/**/*.ts',
      ],
      exclude: ['**/*.test.ts', '**/*.test.tsx'],
      reporter: ['text', 'html'],
    },
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'node',
          include: ['src/training/**/*.test.ts', 'src/hooks/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'component',
          environment: 'jsdom',
          include: [
            'src/components/**/*.test.tsx',
            'src/hooks/**/*.test.tsx',
          ],
          setupFiles: ['./src/test-setup.ts'],
          globals: true,
        },
      },
    ],
  },
})
```

Source: [Vitest Test Projects guide](https://vitest.dev/guide/projects)

### Test setup file

```typescript
// src/test-setup.ts (NEW)
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
})
```

Source: [@testing-library/jest-dom README](https://github.com/testing-library/jest-dom)

### Smoke harness HTML

```html
<!-- trainer-smoke.html (NEW, project root, sibling to smoke.html) -->
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Jam Buddy — Trainer Smoke Harness</title>
  </head>
  <body>
    <div id="trainer-smoke-root"></div>
    <script type="module" src="/src/trainer-smoke-entry.tsx"></script>
  </body>
</html>
```

### Smoke harness entry

```typescript
// src/trainer-smoke-entry.tsx (NEW)
import React from 'react'
import { createRoot } from 'react-dom/client'
import { ChordTrainer } from './components/ChordTrainer'
import './index.css'   // import same Tailwind entry App.tsx uses

const root = document.getElementById('trainer-smoke-root')
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <ChordTrainer />
    </React.StrictMode>
  )
}
```

Pattern matches Phase 2's `smoke-entry.tsx` (line-for-line shape).

### Vite multi-page entry update

```typescript
// vite.config.ts — add the new entry
build: {
  rollupOptions: {
    input: {
      main:         resolve(__dirname, 'index.html'),
      smoke:        resolve(__dirname, 'smoke.html'),
      trainerSmoke: resolve(__dirname, 'trainer-smoke.html'),  // NEW
    },
  },
},
```

### Reusable Tailwind class palette (matched to existing `Sidebar.tsx` + `ChordPlayer.tsx`)

| Role | Class string | Source |
|------|--------------|--------|
| App background panel | `bg-zinc-900 border border-zinc-800` | `Sidebar.tsx` line 22 |
| Card surface | `bg-zinc-800 rounded-xl p-6` | `ChordPlayer.tsx` line 459 |
| Inner card | `bg-zinc-900 rounded-xl p-4 border border-zinc-700/50` | `ChordPlayer.tsx` line 89 |
| Primary button (active) | `bg-indigo-600 hover:bg-indigo-500 text-white` | `ChordPlayer.tsx` line 546 |
| Secondary button | `bg-zinc-900 text-zinc-400 hover:text-white` | `ChordPlayer.tsx` line 466 |
| Ghost step button | `w-7 h-7 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white` | `ChordPlayer.tsx` line 52 |
| Disabled button | `bg-zinc-700 text-zinc-500 cursor-not-allowed` | `ChordPlayer.tsx` line 543 |
| Section label | `text-sm font-medium text-zinc-300 uppercase tracking-wider` | `ChordPlayer.tsx` line 460 |
| Caption / hint | `text-[10px] text-zinc-500 uppercase tracking-wider` | `ChordPlayer.tsx` line 49 |
| Kbd hint | `bg-zinc-800 border border-zinc-600 rounded px-1.5 py-0.5 text-[10px] font-mono text-zinc-400` | `ChordPlayer.tsx` line 24 |
| Now-playing pulse / accent cell | `bg-indigo-600 scale-105 shadow-lg shadow-indigo-500/30` | `ChordPlayer.tsx` line 129 |
| Idle cell | `bg-zinc-800` | `ChordPlayer.tsx` line 131 |
| Correct (locked) | `bg-green-600 text-white` | NEW, matches existing palette |
| Wrong (transient flash) | `bg-red-600/40 animate-pulse` (or custom `flash-wrong` keyframe) | NEW |
| Revealed only | `bg-zinc-700 text-zinc-400` | NEW |

**Recommendation:** Extract `Kbd`, `StepButton`, and `NumberStepper` from `ChordPlayer.tsx` into `src/components/ui/` ONLY if reused by ≥2 components in this phase. Otherwise duplicate (per project DRY/KISS calibration — small primitives don't need premature extraction).

### Keyboard hook usage (verified shape)

See Pattern 6 + Pattern 7 above.

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `vitest.config.ts` with `environmentMatchGlobs` | `projects` array | Vitest 4.0 (Oct 2025) | **Pitfall 1** — must use new pattern |
| `vitest.config.ts` workspace files (`vitest.workspace.ts`) | `projects` inline in main config | Vitest 3.2 deprecated workspace; v4 removed it | Use single config |
| `import '@testing-library/jest-dom'` + manual `expect.extend` | `import '@testing-library/jest-dom/vitest'` (auto-registers) | jest-dom v6 (2024) | Cleaner setup file |
| `userEvent.click(...)` (sync, no setup) | `const user = userEvent.setup()` then `await user.click(...)` | user-event v14 | Realistic event chain; tests must be `async` |
| Tailwind `tailwind.config.js` for dark mode | CSS-first `@custom-variant` in CSS file | Tailwind 4 (early 2025) | Project already on Tailwind 4 — no light mode needed; dark-only design |
| RTL v15 with React 18 only | RTL v16.1+ supports React 19 | RTL 16.1.0 (Dec 5, 2024) | Project on React 19.2 — must install ≥ 16.1 |

**Deprecated/outdated:**
- `environmentMatchGlobs`, `poolMatchGlobs` — removed in Vitest 4
- Standalone `vitest.workspace.ts` — replaced by inline `projects`
- `@testing-library/jest-dom` without `/vitest` suffix — works but requires manual `expect.extend(matchers)` boilerplate
- `userEvent` v13 sync API — replaced by v14 async setup pattern

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.5 (already installed) + new devDeps `@testing-library/react@^16.1`, `@testing-library/jest-dom@^6.4`, `@testing-library/user-event@^14.5`, `jsdom@^25` |
| Config file | `vitest.config.ts` — REPLACE with `projects`-based config (see Pattern 2). Add `src/test-setup.ts`. |
| Quick run command | `npm test -- --project component` (component tests only, fast feedback during Phase 4) |
| Full suite command | `npm test` (both projects, ≥ 460 tests after phase) |
| Coverage command | `npm run test:coverage` |
| Smoke harness | `npm run dev`, then visit `http://localhost:5173/trainer-smoke.html` for manual + Playwright (Phase 5) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| ANSWER-01 | AnswerGrid renders one button per toggled chord with `chordLabel(chord)` text | unit (RTL) | `npm test -- src/components/trainer/AnswerGrid.test.tsx` | Wave 0 — `AnswerGrid.test.tsx` to be created |
| ANSWER-02 | Tapping a chord button submits a guess for the current slot | unit (RTL + user-event) | `npm test -- src/components/trainer/AnswerGrid.test.tsx -t "submits guess"` | Wave 0 |
| ANSWER-03 | Correct guess shown as locked (regardless of prior wrongs) | unit (RTL) — verifies `FeedbackPanel` renders `locked-correct` cell as green when slot status matches | `npm test -- src/components/trainer/FeedbackPanel.test.tsx -t "locked-correct"` | Wave 0 |
| ANSWER-04 | Wrong guess shows ephemeral red flash, slot stays empty, round does not end | unit (RTL + jest-dom matcher `toHaveClass`) — assert wrong button has flash class for ≤ 1.5s; FeedbackPanel slot remains `open` | `npm test -- src/components/trainer/AnswerGrid.test.tsx -t "wrong"` + FeedbackPanel test | Wave 0 |
| ANSWER-05 | After all correct OR Show Answer, FeedbackPanel highlights chord names in time | unit (RTL) — pass crafted `playback={{ currentChordIndex: 2 }}` and assert cell 2 has now-playing class. Time-synced highlight is real audio + Tone.Draw → Phase 3 already does this; UI just reads playback state. + smoke (Playwright in Phase 5) | `npm test -- src/components/trainer/FeedbackPanel.test.tsx -t "now-playing"` | Wave 0 |
| ANSWER-06 | Replay remains available after submission/Show Answer | unit (RTL) — `RoundPlayer.test.tsx`: render with `state.phase ∈ {'guessing', 'revealed'}` and assert Replay button visible + clickable | `npm test -- src/components/trainer/RoundPlayer.test.tsx -t "replay"` | Wave 0 |
| ANSWER-07 | Keyboard shortcuts: 1..9 → buttons, R/A/N → replay/show-answer/next | unit (RTL `renderHook` + window.dispatchEvent) on `useKeyboardShortcuts`; integration test on `AnswerGrid` simulating keydown | `npm test -- src/hooks/useKeyboardShortcuts.test.tsx` + `AnswerGrid.test.tsx -t "keyboard"` | Wave 0 |
| STATS-05 | StatsView renders heatmap + weak-chord list + Reset button | unit (RTL) — render with crafted `StatsStore`, assert grid cells colored per accuracy, weak list bullets present, reset triggers callback after `confirm` (mock `window.confirm`) | `npm test -- src/components/trainer/StatsView.test.tsx` | Wave 0 |
| (implicit) | RoundControls — 7 controls render and emit setPrefs callbacks | unit (RTL + user-event) | `npm test -- src/components/trainer/RoundControls.test.tsx` | Wave 0 |
| (implicit) | ChordSetPanel — preset buttons, toggle grid, modifier-click to stack | unit (RTL + user-event) | `npm test -- src/components/trainer/ChordSetPanel.test.tsx` | Wave 0 |
| (implicit) | ChordTrainer — composes children with mocked `useTrainer` | unit (RTL with `vi.mock('../hooks/useTrainer')`) | `npm test -- src/components/ChordTrainer.test.tsx` | Wave 0 |
| (cross-cutting) | Full UI flow exercisable in Chromium without console errors | smoke (manual + Phase 5 Playwright) | `npm run dev` → http://localhost:5173/trainer-smoke.html | Wave 0 — `trainer-smoke.html` + `src/trainer-smoke-entry.tsx` |
| (cross-cutting) | WebKit smoke captures guitar limitation but proves piano + UI flow | smoke (manual on Safari) | Same harness | Same |

### Sampling Rate

- **Per task commit:** `npm test -- --project component` (jsdom-only — fast; ~< 5 s expected)
- **Per wave merge:** `npm test` (full suite; both projects)
- **Phase gate:** `npm test` green + `npm run build` succeeds + `npm run preview` serves `trainer-smoke.html` without console errors

### Wave 0 Gaps

- [ ] `package.json` — install `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom` as devDeps
- [ ] `vitest.config.ts` — replace with `projects`-based config (Pattern 2)
- [ ] `src/test-setup.ts` — new file (Pattern 3)
- [ ] `tsconfig.app.json` (or `tsconfig.json`) — add `"types": ["vitest/globals", "@testing-library/jest-dom"]` to `compilerOptions`
- [ ] `vite.config.ts` — add `trainerSmoke` to `rollupOptions.input`
- [ ] `trainer-smoke.html` — new file at project root
- [ ] `src/trainer-smoke-entry.tsx` — new file mounting `<ChordTrainer />`
- [ ] `src/utils/browser.ts` — new tiny `isSafari()` helper
- [ ] `src/hooks/useKeyboardShortcuts.ts` — new ~30-LOC custom hook
- [ ] `src/hooks/useKeyboardShortcuts.test.tsx` — its test (lives in `component` project glob)

After Wave 0, Wave 1+ implements components and their tests.

---

## Inversion sub-toggle UX (Discretion §1) — recommendation

Three options were considered:

| Option | Pros | Cons |
|--------|------|------|
| (a) Inline mini-chips below each chord cell | Always visible; one click; no hidden state | Grid gets dense; rows with many qualities (V dom7/9/13/sus4) blow up vertically |
| (b) Expandable popover on click | Cells stay compact; popover gives breathing room for chips | Extra click; needs a click-outside-to-close + ESC handler; popover positioning is not free with Tailwind alone |
| (c) Right-side detail panel that opens when chord is selected | Lots of room; supports keyboard nav within panel | Splits attention; "selected" state is invisible elsewhere; conflicts with toggled-set mental model |

**Recommendation: (a) inline mini-chips, but conditionally rendered.** Render the chip strip only when the parent chord's root inversion is ON. When it's OFF, only show the main toggle. This keeps the closed grid compact while exposing the inversion sub-toggle exactly when it's actionable. Triads (max inv 2) get 2 chips; tetrads (max inv 3) get 3 chips. Visually: 12-pixel-tall row of `text-[10px]` chips, one per valid inversion, themed identically to the main toggle (indigo when on, zinc when off).

This avoids hidden state entirely and matches the project's "explicit over implicit" rule from `CLAUDE.md`.

---

## Stats heatmap layout (Discretion §2) — recommendation

Two layouts considered:

| Layout | Density | Pros | Cons |
|--------|---------|------|------|
| Aggregate inversions: rows = quality, cols = degree, one cell per `(degree, quality)` | 1× | Simpler; readable at a glance; matches user's mental model ("am I weak on V dom7?") | Hides per-inversion info |
| Per-inversion: rows = quality, cols = degree × inversion (or tooltip-on-hover) | 3–4× wider | More signal; shows whether root or 1st-inversion V dom7 is weak | Dense; many empty cells (most users only enable a few inversions) |

**Recommendation: aggregate-over-inversions for v1.** Aggregate `correct / exposures` across all inversions of a `(degree, quality)` for the heatmap. Show per-inversion detail in the weak-chords list below (each entry already includes the inversion label). This matches `weakChords()` output (which returns full `Chord` tuples with inversion).

Rationale:
- Simpler cognitive load matches "compact accuracy heatmap" in CONTEXT.md
- Exposed "weakness" is most actionable at the `(degree, quality)` level — users typically aren't toggling individual inversions once their toggled set stabilizes
- v2 can add per-inversion detail (POLISH-01 SRS scheduling already targets v2)

Color thresholds (per CONTEXT.md): red < 50%, yellow 50–75%, green ≥ 75%, desaturated when total exposures < 8.

```typescript
// in StatsView.tsx
function accuracyColor(correct: number, exposures: number): string {
  if (exposures < 8) return 'bg-zinc-700 text-zinc-500'    // desaturated, "warming up"
  const acc = correct / exposures
  if (acc < 0.5)  return 'bg-red-600 text-white'
  if (acc < 0.75) return 'bg-yellow-500 text-zinc-900'
  return 'bg-green-600 text-white'
}
```

Empty cell (chord never seen): `bg-zinc-800/40` text-zinc-600 with a `—`.

---

## Open Questions

1. **Should `useKeyboardShortcuts` live in `src/hooks/` or `src/utils/`?**
   - What we know: `src/hooks/` is the established home for stateful React hooks (`useAudioEngine`, `useMetronome`, `usePatterns`, `useSamplerEngine`, `useTrainer`).
   - What's unclear: Trivial.
   - Recommendation: **`src/hooks/`** — matches naming/precedent.

2. **Does the test for `useKeyboardShortcuts` go under `src/hooks/` (current convention) but be glob-matched into the `component` project?**
   - What we know: Existing `src/hooks/**/*.test.ts` is in the `unit` (node) project. New test will be `.tsx` (uses `renderHook` from RTL).
   - What's unclear: Whether globs should split by extension (`.test.ts` → unit, `.test.tsx` → component).
   - Recommendation: **Yes, split by extension.** It's clean, documents intent (`.tsx` = component-tier), and avoids relocating the file.

3. **Does the smoke harness re-import the same Tailwind CSS as the main app, or get its own minimal styles?**
   - What we know: Phase 2's `smoke-entry.tsx` uses inline `style={{...}}` — no Tailwind import. That's because Phase 2 only tests sampler behavior, not UI.
   - What's unclear: Whether `<ChordTrainer />` rendered without Tailwind would look usable enough for Playwright role-based queries (it would functionally work — RTL queries by role, not class — but visual inspection during dev would be ugly).
   - Recommendation: **Import the same Tailwind entry as `App.tsx`** (typically `./index.css` or wherever Tailwind 4 is wired). This makes the harness visually identical to the production mount; no extra styling work.

4. **Reset stats — `confirm()` blocks the test runner; how to test the cancel path?**
   - What we know: `window.confirm` is synchronous and blocking; jsdom mocks it as `() => true` by default.
   - What's unclear: How to assert behavior on cancel.
   - Recommendation: `vi.spyOn(window, 'confirm').mockReturnValueOnce(false)` for the cancel test; default true for the confirm test. Standard pattern.

5. **WebKit guitar warning placement — under the Guitar segmented-control button or as a separate row?**
   - What we know: CONTEXT decision says "small note next to Guitar".
   - What's unclear: Whether "next to" means inline (right side of the segmented control) or below it.
   - Recommendation: **Below the segmented control, not inline.** Inline crowds the segmented control and would only show on Safari (unbalanced layout). A subtle below-control hint shows only on Safari, doesn't shift layout when absent (rendered in a `<p className="text-xs text-amber-400/80 mt-1">…</p>` slot that's empty on non-Safari).

6. **Does `chordLabel(chord)` need a stable sort comparator centralized somewhere?**
   - What we know: AnswerGrid sorts by degree → quality → inversion. The order is "stable degree order" per CONTEXT.md.
   - What's unclear: Whether degree order is exported as an array (for index-based sort).
   - Recommendation: Inspect `chordVocab.ts` — the `DegreeSymbol` union type already has a stable order, but TypeScript doesn't expose it as a runtime array. Add a small `DEGREE_ORDER: readonly DegreeSymbol[]` array if not present (one-liner extension), and a `compareChords(a: Chord, b: Chord): number` helper that returns `degreeIndex(a) - degreeIndex(b)` then quality then inversion. Lives in `chordVocab.ts` or a new `chordSort.ts`. Single source of truth across phase.

---

## Sources

### Primary (HIGH confidence)
- [Vitest Test Projects guide](https://vitest.dev/guide/projects) — canonical `projects` config for v4
- [Vitest 4.0.0 release notes](https://github.com/vitest-dev/vitest/releases/tag/v4.0.0) — confirms removal of `environmentMatchGlobs`
- [Vitest config setupFiles](https://vitest.dev/config/#setupfiles) — confirms `setupFiles` works at project level
- [Vitest environment guide](https://vitest.dev/guide/environment.html) — control comments + projects approach
- [@testing-library/react releases](https://github.com/testing-library/react-testing-library/releases) — confirms v16.1.0 added React 19 support (Dec 5 2024)
- [@testing-library/jest-dom](https://github.com/testing-library/jest-dom) — confirms `/vitest` import path for v6+
- [Testing Library setup docs](https://testing-library.com/docs/react-testing-library/setup) — RTL + Vitest cleanup pattern
- [Testing Library fireEvent docs](https://testing-library.com/docs/dom-testing-library/api-events/) — fireEvent vs userEvent guidance
- Existing `src/components/Sidebar.tsx` and `src/components/ChordPlayer.tsx` — Tailwind class palette (read in this research session)
- Existing `src/hooks/useTrainer.ts`, `src/hooks/useTrainerState.ts` — UseTrainer surface, TrainerState shape (read this research session)
- Existing `vite.config.ts` — confirms multi-page input pattern in place from Phase 2
- Existing `vitest.config.ts` — current config to be replaced
- Existing `src/smoke-entry.tsx` + `smoke.html` — pattern for Phase 4's `trainer-smoke-entry.tsx`

### Secondary (MEDIUM confidence — verified across multiple sources)
- [MDN: Navigator.userAgent](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/userAgent) — Safari UA detection caveats; canonical regex
- [vitest #3184 (userEvent + fakeTimers)](https://github.com/vitest-dev/vitest/issues/3184) — `advanceTimers` workaround
- Tailwind 4 [Colors](https://tailwindcss.com/docs/colors) and [Dark mode](https://tailwindcss.com/docs/dark-mode) — confirmation that current CSS-first approach is what the project uses
- [nuxt/test-utils #1123](https://github.com/nuxt/test-utils/issues/1123) — independent confirmation `environmentMatchGlobs` deprecated in v3 / removed in v4

### Tertiary (LOW confidence — corroborating only)
- DEV community articles on Vitest+RTL setup (corroborate the canonical setup pattern; did not drive any decisions)

---

## Metadata

**Confidence breakdown:**
- Standard stack (RTL/jest-dom/jsdom/user-event versions): HIGH — verified against official release notes
- Vitest 4 `projects` config: HIGH — official docs walked through canonical example
- Tailwind class palette: HIGH — sourced verbatim from existing project files (read in this session)
- Component contracts: HIGH — locked by CONTEXT.md and grounded in already-shipped `useTrainer` surface
- Safari detection: MEDIUM — UA detection is inherently fragile but the use case (informational note) tolerates this; canonical negative-lookahead regex is widely cited
- Multi-page Vite build for new entry: HIGH — pattern already shipped in Phase 2; trivial extension
- Keyboard hook design: HIGH — direct adaptation of `ChordPlayer.tsx`'s existing pattern (lines 397–411)
- Heatmap aggregation choice: MEDIUM — design judgment; either layout is defensible

**Research date:** 2026-04-26
**Valid until:** 2026-05-26 (30 days — stable infra; React 19 + Vitest 4 are settled)
