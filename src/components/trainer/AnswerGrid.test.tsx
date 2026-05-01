// src/components/trainer/AnswerGrid.test.tsx — Phase 06 polish.
//
// AnswerGrid is now visible only during 'guessing' phase. Show Answer + 'a'
// shortcut were removed. Wrong-flash visual was removed (auto-advance fills
// the slot, FeedbackPanel handles visualization).

import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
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

function dispatchKey(key: string, opts: KeyboardEventInit = {}) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts }))
}

const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const V_DOM7: Chord = { degree: 'V', quality: 'dom7', inversion: 0 }
const VI_MIN: Chord = { degree: 'vi', quality: 'min', inversion: 0 }

describe('AnswerGrid', () => {
  it('renders one button per chord with chordLabel text (during guessing)', () => {
    const toggled = [I_MAJ, V_DOM7, VI_MIN]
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
    await user.click(buttons[1])
    expect(onGuess).toHaveBeenCalledTimes(1)
    expect(onGuess).toHaveBeenCalledWith(V_DOM7)
  })

  it('renders chords sorted by compareChords', () => {
    const random: Chord[] = [V_DOM7, I_MAJ, VI_MIN]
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

  it("keydown 1..9 dispatches onGuess only during guessing", () => {
    const onGuess = vi.fn()
    const toggled = [V_DOM7, I_MAJ, VI_MIN]
    render(
      <AnswerGrid
        toggled={toggled}
        state={makeGuessingState(makeRound(toggled))}
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchKey('1')
    expect(onGuess).toHaveBeenLastCalledWith(I_MAJ) // sorted: I, V, vi
  })

  it("keydown 1..9 is gated to guessing phase only", () => {
    const onGuess = vi.fn()
    render(
      <AnswerGrid
        toggled={[I_MAJ, V_DOM7, VI_MIN]}
        state={makeState()} // idle
        onGuess={onGuess}
        onReplay={vi.fn()}
        onNext={vi.fn()}
      />
    )
    dispatchKey('1')
    expect(onGuess).not.toHaveBeenCalled()
  })

  it("keydown 'r' fires onReplay in any phase that the grid is mounted", () => {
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
    // We cannot test absence directly without a new prop; assert by ensuring
    // dispatching 'a' triggers no callbacks aside from the (now-removed) one.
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
})
