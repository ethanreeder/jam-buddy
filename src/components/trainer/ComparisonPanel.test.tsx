import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ComparisonPanel } from './ComparisonPanel'
import type { TrainerState } from '../../hooks/useTrainerState'
import { initialTrainerState } from '../../hooks/useTrainerState'
import type { Chord } from '../../training/chordVocab'
import type { Round } from '../../training/roundEngine'

const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const I_MAJ_1: Chord = { degree: 'I', quality: 'maj', inversion: 1 }
const IV_MAJ: Chord = { degree: 'IV', quality: 'maj', inversion: 0 }
const V_MAJ: Chord = { degree: 'V', quality: 'maj', inversion: 0 }

function makeRound(chords: Chord[]): Round {
  return { key: 'C', chords }
}

function revealedState(round: Round, slots: TrainerState['slots']): TrainerState {
  return {
    phase: 'revealed',
    round,
    currentSlot: round.chords.length,
    slots,
    sessionStats: { correct: 0, total: round.chords.length },
  }
}

describe('ComparisonPanel', () => {
  it('renders nothing when state.round is null', () => {
    const { container } = render(<ComparisonPanel state={initialTrainerState} />)
    expect(container.firstChild).toBeNull()
  })

  it('renders nothing when phase !== "revealed"', () => {
    const round = makeRound([I_MAJ, V_MAJ])
    const state: TrainerState = {
      phase: 'guessing',
      round,
      currentSlot: 0,
      slots: round.chords.map(() => ({ userGuess: null })),
      sessionStats: { correct: 0, total: 0 },
    }
    const { container } = render(<ComparisonPanel state={state} />)
    expect(container.firstChild).toBeNull()
  })

  it('all-correct: shows "Nailed it!" with emerald border', () => {
    const round = makeRound([I_MAJ, V_MAJ])
    const state = revealedState(round, [{ userGuess: I_MAJ }, { userGuess: V_MAJ }])
    render(<ComparisonPanel state={state} />)
    const panel = screen.getByTestId('comparison-panel')
    expect(panel.className).toMatch(/border-emerald-500/)
    expect(screen.getByText(/nailed it/i)).toBeInTheDocument()
    // No "click your answer" hint when all correct
    expect(screen.queryByText(/click your answer/i)).not.toBeInTheDocument()
  })

  it('any-wrong: shows "Not quite" with red border + click-your-answer hint', () => {
    const round = makeRound([I_MAJ, V_MAJ])
    const state = revealedState(round, [{ userGuess: V_MAJ }, { userGuess: V_MAJ }])
    render(<ComparisonPanel state={state} />)
    const panel = screen.getByTestId('comparison-panel')
    expect(panel.className).toMatch(/border-red-500/)
    expect(screen.getByText(/not quite/i)).toBeInTheDocument()
    expect(screen.getByText(/click your answer/i)).toBeInTheDocument()
  })

  it('renders chord labels in progression order with arrows between', () => {
    const round = makeRound([IV_MAJ, I_MAJ, I_MAJ, I_MAJ])
    const state = revealedState(round, round.chords.map(c => ({ userGuess: c })))
    const { container } = render(<ComparisonPanel state={state} />)
    // Arrow count = chords.length - 1
    const arrows = container.querySelectorAll('span[aria-hidden="true"]')
    expect(arrows).toHaveLength(3)
    // Each arrow text content is "→"
    arrows.forEach(a => expect(a.textContent).toBe('→'))
  })

  it('renders inversion annotation per chord ("Root" / "1st inv")', () => {
    const round = makeRound([I_MAJ, I_MAJ_1])
    const state = revealedState(round, round.chords.map(c => ({ userGuess: c })))
    render(<ComparisonPanel state={state} />)
    expect(screen.getByText('Root')).toBeInTheDocument()
    expect(screen.getByText('1st inv')).toBeInTheDocument()
  })
})
