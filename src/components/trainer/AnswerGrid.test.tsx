// src/components/trainer/AnswerGrid.test.tsx — Plan 06-4 Items 3, 4, 6.
//
// Keyboard rewrite: 1..7 → I/ii/iii/IV/V/vi/vii°, Shift+1..7 inverse quality,
// 'b' prefix + 2/3/6/7 → flats, Enter (revealed) → next.

import { describe, it, expect, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AnswerGrid } from './AnswerGrid'
import { compareChords, chordLabel, type Chord } from '../../training/chordVocab'
import { initialTrainerState, type TrainerState } from '../../hooks/useTrainerState'
import type { Round } from '../../training/roundEngine'

function makeRound(chords: Chord[]): Round {
  return { key: 'C', chords }
}

function makeState(over: Partial<TrainerState> = {}): TrainerState {
  return { ...initialTrainerState, ...over }
}

function makeGuessingState(round: Round, currentSlot = 0): TrainerState {
  return {
    phase: 'guessing',
    round,
    currentSlot,
    slots: round.chords.map(() => ({ userGuess: null })),
    sessionStats: { correct: 0, total: 0 },
  }
}

/**
 * Helper for code-based key dispatch (Plan 06-4 Item 3 binds on `e.code`).
 *
 * `digit` 1..7 → `Digit1`..`Digit7`. The `key` defaults to the digit character
 * for plain keystrokes; pass `shiftKey: true` to simulate Shift+digit (the
 * browser would set `e.key` to '!' / '@' / '#' / '$' / '%' / '^' / '&' on a
 * US layout, but the hook resolves via `e.code` so the key value is moot).
 */
function dispatchDigit(digit: number, opts: { shiftKey?: boolean } = {}): void {
  const shifted = opts.shiftKey === true
  const key = shifted ? '!@#$%^&'.charAt(digit - 1) : String(digit)
  window.dispatchEvent(new KeyboardEvent('keydown', {
    key,
    code: `Digit${digit}`,
    shiftKey: shifted,
    bubbles: true,
    cancelable: true,
  }))
}

function dispatchKey(key: string, opts: KeyboardEventInit = {}): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts }))
}

// ─── Fixture chords ──────────────────────────────────────────────────────────

const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const i_MIN: Chord = { degree: 'i', quality: 'min', inversion: 0 }
const II_MAJ: Chord = { degree: 'II', quality: 'maj', inversion: 0 }
const ii_MIN: Chord = { degree: 'ii', quality: 'min', inversion: 0 }
const III_MAJ: Chord = { degree: 'III', quality: 'maj', inversion: 0 }
const iii_MIN: Chord = { degree: 'iii', quality: 'min', inversion: 0 }
const IV_MAJ: Chord = { degree: 'IV', quality: 'maj', inversion: 0 }
const iv_MIN: Chord = { degree: 'iv', quality: 'min', inversion: 0 }
const V_MAJ: Chord = { degree: 'V', quality: 'maj', inversion: 0 }
const V_DOM7: Chord = { degree: 'V', quality: 'dom7', inversion: 0 }
const v_MIN: Chord = { degree: 'v', quality: 'min', inversion: 0 }
const vi_MIN: Chord = { degree: 'vi', quality: 'min', inversion: 0 }
const VI_MAJ: Chord = { degree: 'VI', quality: 'maj', inversion: 0 }
const vii_DIM: Chord = { degree: 'vii°', quality: 'dim', inversion: 0 }
const VII_MAJ: Chord = { degree: 'VII', quality: 'maj', inversion: 0 }
const bII_MAJ: Chord = { degree: 'bII', quality: 'maj', inversion: 0 }
const bIII_MAJ: Chord = { degree: 'bIII', quality: 'maj', inversion: 0 }
const bVI_MAJ: Chord = { degree: 'bVI', quality: 'maj', inversion: 0 }
const bVII_MAJ: Chord = { degree: 'bVII', quality: 'maj', inversion: 0 }

const FULL_MAJOR_DIATONIC: Chord[] = [
  I_MAJ, ii_MIN, iii_MIN, IV_MAJ, V_MAJ, vi_MIN, vii_DIM,
]

const FULL_INVERSE: Chord[] = [
  i_MIN, II_MAJ, III_MAJ, iv_MIN, v_MIN, VI_MAJ, VII_MAJ,
]

const FULL_FLATS: Chord[] = [bII_MAJ, bIII_MAJ, bVI_MAJ, bVII_MAJ]

describe('AnswerGrid', () => {
  it('renders one button per chord with chordLabel text (during guessing)', () => {
    const toggled = [I_MAJ, V_DOM7, vi_MIN]
    render(
      <AnswerGrid
        toggled={toggled}
        state={makeGuessingState(makeRound(toggled))}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(3)
    for (const c of toggled) {
      const label = chordLabel(c)
      expect(buttons.some(b => b.textContent?.includes(label))).toBe(true)
    }
  })

  it('renders NOTHING outside the guessing phase (idle / playing / revealed)', () => {
    for (const phase of ['idle', 'playing', 'revealed'] as const) {
      const round = makeRound([I_MAJ, V_DOM7])
      const state =
        phase === 'idle'
          ? makeState()
          : ({
              phase,
              round,
              currentSlot: phase === 'revealed' ? 2 : 0,
              slots: round.chords.map(() => ({ userGuess: null })),
              sessionStats: { correct: 0, total: 0 },
            } satisfies TrainerState)
      const { container, unmount } = render(
        <AnswerGrid
          toggled={[I_MAJ, V_DOM7]}
          state={state}
          onGuess={vi.fn()}
          onReplay={vi.fn()}
          onNext={vi.fn()}
        />
      )
      // Component returns null in non-guessing phase
      expect(container.querySelectorAll('button').length).toBe(0)
      unmount()
    }
  })

  it('clicking a button calls onGuess with the matching Chord', async () => {
    const onGuess = vi.fn()
    const user = userEvent.setup()
    render(
      <AnswerGrid
        toggled={[I_MAJ, V_DOM7]}
        state={makeGuessingState(makeRound([I_MAJ, V_DOM7]))}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    const buttons = screen.getAllByRole('button')
    // 2 buttons + the "flat armed" hint span (not a button) → 2 buttons total
    expect(buttons).toHaveLength(2)
    await user.click(buttons[1])
    expect(onGuess).toHaveBeenCalledTimes(1)
    expect(onGuess).toHaveBeenCalledWith(V_DOM7)
  })

  it('renders chords sorted by compareChords', () => {
    const random: Chord[] = [V_DOM7, I_MAJ, vi_MIN]
    render(
      <AnswerGrid
        toggled={random}
        state={makeGuessingState(makeRound(random))}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    const expected = [...random].sort(compareChords).map(chordLabel)
    const buttons = screen.getAllByRole('button')
    for (let i = 0; i < expected.length; i++) {
      expect(buttons[i].textContent).toContain(expected[i])
    }
  })

  // ─── Plain digit mapping (Item 3) ────────────────────────────────────────

  it('keys 1..7 (plain) submit the major-diatonic degree when toggled on', () => {
    const onGuess = vi.fn()
    render(
      <AnswerGrid
        toggled={FULL_MAJOR_DIATONIC}
        state={makeGuessingState(makeRound(FULL_MAJOR_DIATONIC))}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchDigit(1)
    dispatchDigit(2)
    dispatchDigit(3)
    dispatchDigit(4)
    dispatchDigit(5)
    dispatchDigit(6)
    dispatchDigit(7)
    expect(onGuess.mock.calls.map(c => c[0])).toEqual([
      I_MAJ, ii_MIN, iii_MIN, IV_MAJ, V_MAJ, vi_MIN, vii_DIM,
    ])
  })

  it('Shift+1..7 submits the inverse-quality variant when toggled on', () => {
    const onGuess = vi.fn()
    render(
      <AnswerGrid
        toggled={FULL_INVERSE}
        state={makeGuessingState(makeRound(FULL_INVERSE))}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchDigit(1, { shiftKey: true })
    dispatchDigit(2, { shiftKey: true })
    dispatchDigit(3, { shiftKey: true })
    dispatchDigit(4, { shiftKey: true })
    dispatchDigit(5, { shiftKey: true })
    dispatchDigit(6, { shiftKey: true })
    dispatchDigit(7, { shiftKey: true })
    expect(onGuess.mock.calls.map(c => c[0])).toEqual([
      i_MIN, II_MAJ, III_MAJ, iv_MIN, v_MIN, VI_MAJ, VII_MAJ,
    ])
  })

  it("'b' then 2/3/6/7 within 1500 ms submits the flat degrees", () => {
    const onGuess = vi.fn()
    render(
      <AnswerGrid
        toggled={FULL_FLATS}
        state={makeGuessingState(makeRound(FULL_FLATS))}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchKey('b')
    dispatchDigit(2)
    expect(onGuess).toHaveBeenLastCalledWith(bII_MAJ)

    dispatchKey('b')
    dispatchDigit(3)
    expect(onGuess).toHaveBeenLastCalledWith(bIII_MAJ)

    dispatchKey('b')
    dispatchDigit(6)
    expect(onGuess).toHaveBeenLastCalledWith(bVI_MAJ)

    dispatchKey('b')
    dispatchDigit(7)
    expect(onGuess).toHaveBeenLastCalledWith(bVII_MAJ)
  })

  it("'b' then 1/4/5 resets the buffer (no flat degree exists for those digits)", () => {
    const onGuess = vi.fn()
    render(
      <AnswerGrid
        toggled={[...FULL_FLATS, I_MAJ, IV_MAJ, V_MAJ]}
        state={makeGuessingState(makeRound([I_MAJ]))}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchKey('b')
    dispatchDigit(1) // no flat-1 mapping → buffer clears, no submission
    expect(onGuess).not.toHaveBeenCalled()

    // Next plain digit fires as normal
    dispatchDigit(4)
    expect(onGuess).toHaveBeenCalledWith(IV_MAJ)
  })

  it("'b' followed by a non-digit (e.g. 'a') clears the buffer", () => {
    const onGuess = vi.fn()
    // Toggled set has bII (flat target) AND ii (plain target) — proves buffer
    // really cleared, since after 'b', 'a', 2 we should see ii_MIN, not bII.
    render(
      <AnswerGrid
        toggled={[...FULL_FLATS, ii_MIN]}
        state={makeGuessingState(makeRound([ii_MIN]))}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchKey('b')
    dispatchKey('a')      // unmapped key clears buffer
    dispatchDigit(2)       // plain 2 → ii, not bII
    expect(onGuess).toHaveBeenCalledTimes(1)
    expect(onGuess).toHaveBeenCalledWith(ii_MIN)
  })

  it("'b' window expires after 1500 ms — subsequent digit is plain", () => {
    vi.useFakeTimers()
    const onGuess = vi.fn()
    render(
      <AnswerGrid
        toggled={[...FULL_FLATS, ii_MIN]}
        state={makeGuessingState(makeRound([ii_MIN]))}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchKey('b')
    vi.advanceTimersByTime(1600)
    dispatchDigit(2)
    // ii (plain) should be submitted, NOT bII (window expired)
    expect(onGuess).toHaveBeenCalledTimes(1)
    expect(onGuess).toHaveBeenCalledWith(ii_MIN)
    vi.useRealTimers()
  })

  it('digit handler is gated to the guessing phase (idle phase ignores 1..7)', () => {
    const onGuess = vi.fn()
    render(
      <AnswerGrid
        toggled={FULL_MAJOR_DIATONIC}
        state={makeState()} // idle
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchDigit(1)
    expect(onGuess).not.toHaveBeenCalled()
  })

  it('digit key triggers a silent no-op when the resolved degree is not toggled on', () => {
    const onGuess = vi.fn()
    // Only I_MAJ is toggled — pressing 2 should resolve to 'ii' which has no
    // toggled chord; resolveDegreeToChord returns null → no onGuess.
    render(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={makeGuessingState(makeRound([I_MAJ]))}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchDigit(2)
    expect(onGuess).not.toHaveBeenCalled()

    // Sanity: digit 1 still fires when the resolver can find a match.
    dispatchDigit(1)
    expect(onGuess).toHaveBeenCalledWith(I_MAJ)
  })

  it('digit handler is suppressed when the keydown target is an INPUT', () => {
    const onGuess = vi.fn()
    const input = document.createElement('input')
    document.body.appendChild(input)
    render(
      <AnswerGrid
        toggled={FULL_MAJOR_DIATONIC}
        state={makeGuessingState(makeRound(FULL_MAJOR_DIATONIC))}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    input.dispatchEvent(new KeyboardEvent('keydown', {
      key: '1',
      code: 'Digit1',
      bubbles: true,
      cancelable: true,
    }))
    expect(onGuess).not.toHaveBeenCalled()
    input.remove()
  })

  it("'r' / 'R' fires onReplay in guessing phase", () => {
    const onReplay = vi.fn()
    render(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={makeGuessingState(makeRound([I_MAJ]))}
        onGuess={vi.fn()}
        onReplay={onReplay}
        onNext={vi.fn()}
      />
    )
    dispatchKey('r')
    dispatchKey('R')
    expect(onReplay).toHaveBeenCalledTimes(2)
  })

  it("'a' / 'A' shortcut is GONE (phase 06 removal — no Show Answer)", () => {
    const onGuess = vi.fn()
    const onReplay = vi.fn()
    const onNext = vi.fn()
    render(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={makeGuessingState(makeRound([I_MAJ]))}
        onGuess={onGuess}
        onReplay={onReplay}
        onNext={onNext}
      />
    )
    dispatchKey('a')
    dispatchKey('A')
    expect(onReplay).not.toHaveBeenCalled()
    expect(onNext).not.toHaveBeenCalled()
  })

  it("'n' fires onNext only when state.phase === 'revealed'", () => {
    const onNext = vi.fn()
    const round = makeRound([I_MAJ])
    const guessing = makeGuessingState(round)
    const { rerender } = render(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={guessing}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onNext={onNext}
      />
    )
    dispatchKey('n')
    expect(onNext).not.toHaveBeenCalled()

    const revealed: TrainerState = {
      phase: 'revealed',
      round,
      currentSlot: 1,
      slots: [{ userGuess: I_MAJ }],
      sessionStats: { correct: 1, total: 1 },
    }
    rerender(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={revealed}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onNext={onNext}
      />
    )
    dispatchKey('n')
    expect(onNext).toHaveBeenCalledTimes(1)
    dispatchKey('N')
    expect(onNext).toHaveBeenCalledTimes(2)
  })

  // ─── Plan 06-4 Item 4: Enter advances ────────────────────────────────────

  it("'Enter' fires onNext when phase === 'revealed' (Plan 06-4 Item 4)", () => {
    const onNext = vi.fn()
    const round = makeRound([I_MAJ])
    const revealed: TrainerState = {
      phase: 'revealed',
      round,
      currentSlot: 1,
      slots: [{ userGuess: I_MAJ }],
      sessionStats: { correct: 1, total: 1 },
    }
    render(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={revealed}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onNext={onNext}
      />
    )
    dispatchKey('Enter')
    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it("'Enter' is a no-op in guessing phase (doesn't double-submit / advance)", () => {
    const onNext = vi.fn()
    render(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={makeGuessingState(makeRound([I_MAJ]))}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onNext={onNext}
      />
    )
    dispatchKey('Enter')
    expect(onNext).not.toHaveBeenCalled()
  })

  // ─── ♭-armed visual hint ─────────────────────────────────────────────────

  it("pressing 'b' toggles the visible ♭-armed indicator", () => {
    render(
      <AnswerGrid
        toggled={[...FULL_FLATS, I_MAJ]}
        state={makeGuessingState(makeRound([I_MAJ]))}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    const hint = screen.getByTestId('flat-armed-indicator')
    expect(hint.className).toMatch(/opacity-0/)
    // Wrap in act() — the window-level keydown handler isn't a React-managed
    // event, so React 19 won't auto-flush its setFlatArmed call.
    act(() => { dispatchKey('b') })
    expect(hint.className).toMatch(/opacity-100/)
    // Pressing a flat digit clears the indicator
    act(() => { dispatchDigit(2) })
    expect(hint.className).toMatch(/opacity-0/)
  })

  // ─── Key hint rendered on chord buttons ──────────────────────────────────

  it('renders the digit hint subscript on the resolver-preferred button', () => {
    render(
      <AnswerGrid
        toggled={FULL_MAJOR_DIATONIC}
        state={makeGuessingState(makeRound(FULL_MAJOR_DIATONIC))}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    const buttons = screen.getAllByRole('button')
    // Buttons are sorted by compareChords → I, ii, iii, IV, V, vi, vii°
    expect(buttons[0].textContent).toContain('1')
    expect(buttons[1].textContent).toContain('2')
    expect(buttons[6].textContent).toContain('7')
  })
})
