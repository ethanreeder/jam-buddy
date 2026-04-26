// src/components/trainer/AnswerGrid.test.tsx — Plan 04-03 Task 2.
//
// Covers REQ ANSWER-01 (one button per chord, chordLabel text),
// ANSWER-02 (click → onGuess), ANSWER-04 (wrong-flash visual on the
// just-tapped wrong button), and ANSWER-07 (keyboard 1..9, shift+1..9 to
// 10..18, r/R, a/A, n/N gated on revealed phase, INPUT focus suppression).

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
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

function dispatchKey(key: string, opts: KeyboardEventInit = {}) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts }))
}

const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const V_DOM7: Chord = { degree: 'V', quality: 'dom7', inversion: 0 }
const VI_MIN: Chord = { degree: 'vi', quality: 'min', inversion: 0 }

describe('AnswerGrid', () => {
  it('renders one button per chord with chordLabel text (ANSWER-01)', () => {
    const toggled = [I_MAJ, V_DOM7, VI_MIN]
    render(
      <AnswerGrid
        toggled={toggled}
        state={makeState()}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onShowAnswer={vi.fn()}
        onNext={vi.fn()}
      />
    )
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(3)
    // Each toggled chord's label appears in some button (substring match — buttons may carry kbd hint suffix)
    for (const c of toggled) {
      const label = chordLabel(c)
      const matched = buttons.some(b => b.textContent?.includes(label))
      expect(matched).toBe(true)
    }
  })

  it('clicking a button calls onGuess with the matching Chord (ANSWER-02)', async () => {
    const onGuess = vi.fn()
    const user = userEvent.setup()
    render(
      <AnswerGrid
        toggled={[I_MAJ, V_DOM7]}
        state={makeState()}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onShowAnswer={vi.fn()}
        onNext={vi.fn()}
      />
    )
    // Sorted: I_MAJ comes first, V_DOM7 second
    const buttons = screen.getAllByRole('button')
    await user.click(buttons[1])
    expect(onGuess).toHaveBeenCalledTimes(1)
    expect(onGuess).toHaveBeenCalledWith(V_DOM7)
  })

  it('button for chord at slots[currentSlot] with status wrong-attempted carries wrong-flash class (ANSWER-04)', () => {
    const round = makeRound([I_MAJ, V_DOM7])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 0,
      slots: [
        { guess: V_DOM7, status: 'wrong-attempted' },
        { guess: null, status: 'open' },
      ],
    })
    render(
      <AnswerGrid
        toggled={[I_MAJ, V_DOM7, VI_MIN]}
        state={state}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onShowAnswer={vi.fn()}
        onNext={vi.fn()}
      />
    )
    const buttons = screen.getAllByRole('button')
    // Sorted: I < V < vi → V is index 1
    expect(buttons[1]).toHaveClass('animate-pulse')
    // Other buttons must NOT carry the wrong-flash class
    expect(buttons[0]).not.toHaveClass('animate-pulse')
    expect(buttons[2]).not.toHaveClass('animate-pulse')
  })

  it('renders chords sorted by compareChords (degree → quality → inversion)', () => {
    const random: Chord[] = [V_DOM7, I_MAJ, VI_MIN]
    render(
      <AnswerGrid
        toggled={random}
        state={makeState()}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onShowAnswer={vi.fn()}
        onNext={vi.fn()}
      />
    )
    const expected = [...random].sort(compareChords).map(chordLabel)
    const buttons = screen.getAllByRole('button')
    for (let i = 0; i < expected.length; i++) {
      expect(buttons[i].textContent).toContain(expected[i])
    }
  })

  it('keydown 1..9 dispatches onGuess with sorted[idx] (ANSWER-07)', () => {
    const onGuess = vi.fn()
    const toggled = [V_DOM7, I_MAJ, VI_MIN] // sorted: I, V, vi
    render(
      <AnswerGrid
        toggled={toggled}
        state={makeState()}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onShowAnswer={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchKey('1')
    expect(onGuess).toHaveBeenLastCalledWith(I_MAJ)
    dispatchKey('3')
    expect(onGuess).toHaveBeenLastCalledWith(VI_MIN)
  })

  it('shift+1 routes to the 10th sorted chord (ANSWER-07 shift)', () => {
    const onGuess = vi.fn()
    // Build 12 distinct chords across degrees so sorted index 9 is well-defined.
    const toggled: Chord[] = [
      { degree: 'I', quality: 'maj', inversion: 0 },
      { degree: 'ii', quality: 'min', inversion: 0 },
      { degree: 'iii', quality: 'min', inversion: 0 },
      { degree: 'IV', quality: 'maj', inversion: 0 },
      { degree: 'V', quality: 'maj', inversion: 0 },
      { degree: 'V', quality: 'dom7', inversion: 0 },
      { degree: 'vi', quality: 'min', inversion: 0 },
      { degree: 'vii°', quality: 'dim', inversion: 0 },
      { degree: 'i', quality: 'min', inversion: 0 },
      { degree: 'iv', quality: 'min', inversion: 0 },
      { degree: 'bVII', quality: 'maj', inversion: 0 },
      { degree: 'V/V', quality: 'dom7', inversion: 0 },
    ]
    const sorted = [...toggled].sort(compareChords)
    render(
      <AnswerGrid
        toggled={toggled}
        state={makeState()}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onShowAnswer={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchKey('1', { shiftKey: true })
    expect(onGuess).toHaveBeenCalledWith(sorted[9])
  })

  it("keydown 'r' and 'R' both fire onReplay (ANSWER-07)", () => {
    const onReplay = vi.fn()
    render(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={makeState()}
        onGuess={vi.fn()}
        onReplay={onReplay}
        onShowAnswer={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchKey('r')
    dispatchKey('R')
    expect(onReplay).toHaveBeenCalledTimes(2)
  })

  it("keydown 'a' and 'A' both fire onShowAnswer (ANSWER-07)", () => {
    const onShowAnswer = vi.fn()
    render(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={makeState()}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onShowAnswer={onShowAnswer}
        onNext={vi.fn()}
      />
    )
    dispatchKey('a')
    dispatchKey('A')
    expect(onShowAnswer).toHaveBeenCalledTimes(2)
  })

  it("keydown 'n' fires onNext only when phase === 'revealed' (ANSWER-07 gating)", () => {
    const onNext = vi.fn()
    const round = makeRound([I_MAJ])
    const guessing = makeState({
      phase: 'guessing',
      round,
      currentSlot: 0,
      slots: [{ guess: null, status: 'open' }],
    })
    const { rerender } = render(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={guessing}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onShowAnswer={vi.fn()}
        onNext={onNext}
      />
    )
    dispatchKey('n')
    expect(onNext).not.toHaveBeenCalled()

    const revealed = makeState({
      phase: 'revealed',
      round,
      currentSlot: 1,
      slots: [{ guess: I_MAJ, status: 'locked-correct' }],
    })
    rerender(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={revealed}
        onGuess={vi.fn()}
        onReplay={vi.fn()}
        onShowAnswer={vi.fn()}
        onNext={onNext}
      />
    )
    dispatchKey('n')
    expect(onNext).toHaveBeenCalledTimes(1)
    dispatchKey('N')
    expect(onNext).toHaveBeenCalledTimes(2)
  })

  it('keydown from an INPUT focus does NOT fire onGuess (focus suppression defense-in-depth)', () => {
    const onGuess = vi.fn()
    const input = document.createElement('input')
    document.body.appendChild(input)
    render(
      <AnswerGrid
        toggled={[I_MAJ]}
        state={makeState()}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onShowAnswer={vi.fn()}
        onNext={vi.fn()}
      />
    )
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true, cancelable: true }))
    expect(onGuess).not.toHaveBeenCalled()
    input.remove()
  })
})
