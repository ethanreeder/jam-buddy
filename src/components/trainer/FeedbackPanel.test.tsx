// src/components/trainer/FeedbackPanel.test.tsx — Plan 04-03 Task 3.
//
// Covers REQ ANSWER-03 (correct guess shown locked-correct), the visual half
// of ANSWER-04 (wrong-attempted slot transient red), revealed-only state
// (post-Show Answer), and ANSWER-05 (now-playing highlight follows
// playback.currentChordIndex through 0..N-1).

import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FeedbackPanel } from './FeedbackPanel'
import { initialTrainerState, type TrainerState } from '../../hooks/useTrainerState'
import type { PlaybackState } from '../../hooks/useTrainer'
import { chordLabel, type Chord } from '../../training/chordVocab'
import type { Round } from '../../training/roundEngine'

const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const IV_MAJ: Chord = { degree: 'IV', quality: 'maj', inversion: 0 }
const V_DOM7: Chord = { degree: 'V', quality: 'dom7', inversion: 0 }
const VI_MIN: Chord = { degree: 'vi', quality: 'min', inversion: 0 }

function makeRound(chords: Chord[]): Round {
  return { key: 'C', chords }
}

function makeState(over: Partial<TrainerState> = {}): TrainerState {
  return { ...initialTrainerState, ...over }
}

const NO_PLAYBACK: PlaybackState = { isPlaying: false, currentChordIndex: null }

describe('FeedbackPanel', () => {
  it('renders no slot cells when round is null (idle)', () => {
    render(<FeedbackPanel state={makeState()} playback={NO_PLAYBACK} />)
    // No slots — assert no testid matches
    expect(screen.queryByTestId('feedback-slot-0')).not.toBeInTheDocument()
  })

  it('locked-correct slot shows chordLabel(guess) with bg-green-600 (ANSWER-03)', () => {
    const round = makeRound([I_MAJ, V_DOM7])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 1,
      slots: [
        { guess: I_MAJ, status: 'locked-correct' },
        { guess: null, status: 'open' },
      ],
    })
    render(<FeedbackPanel state={state} playback={NO_PLAYBACK} />)
    const slot0 = screen.getByTestId('feedback-slot-0')
    expect(slot0).toHaveTextContent(chordLabel(I_MAJ))
    expect(slot0).toHaveClass('bg-green-600')
  })

  it('wrong-attempted slot carries transient red class (ANSWER-04 visual)', () => {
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
    render(<FeedbackPanel state={state} playback={NO_PLAYBACK} />)
    const slot0 = screen.getByTestId('feedback-slot-0')
    expect(slot0).toHaveClass('animate-pulse')
  })

  it('revealed-only slot shows chordLabel(target) in gray', () => {
    const round = makeRound([I_MAJ, IV_MAJ])
    const state = makeState({
      phase: 'revealed',
      round,
      currentSlot: 0,
      slots: [
        { guess: null, status: 'revealed-only' },
        { guess: null, status: 'revealed-only' },
      ],
      showAnswerUsed: true,
    })
    render(<FeedbackPanel state={state} playback={NO_PLAYBACK} />)
    const slot0 = screen.getByTestId('feedback-slot-0')
    expect(slot0).toHaveTextContent(chordLabel(I_MAJ))
    expect(slot0).toHaveClass('bg-zinc-700')
    expect(slot0).toHaveClass('text-zinc-400')
  })

  it('now-playing class lands on the cell where playback.currentChordIndex matches (ANSWER-05)', () => {
    const round = makeRound([I_MAJ, IV_MAJ, V_DOM7])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 0,
      slots: [
        { guess: null, status: 'open' },
        { guess: null, status: 'open' },
        { guess: null, status: 'open' },
      ],
    })
    render(<FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: 1 }} />)
    expect(screen.getByTestId('feedback-slot-1')).toHaveClass('ring-indigo-500')
    expect(screen.getByTestId('feedback-slot-0')).not.toHaveClass('ring-indigo-500')
    expect(screen.getByTestId('feedback-slot-2')).not.toHaveClass('ring-indigo-500')
  })

  it('now-playing highlight hops cells as currentChordIndex changes 0 → 1 → 2 (ANSWER-05 time-sync)', () => {
    const round = makeRound([I_MAJ, IV_MAJ, V_DOM7, VI_MIN])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 0,
      slots: round.chords.map(() => ({ guess: null, status: 'open' as const })),
    })
    const { rerender } = render(
      <FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: 0 }} />
    )
    expect(screen.getByTestId('feedback-slot-0')).toHaveClass('ring-indigo-500')
    expect(screen.getByTestId('feedback-slot-1')).not.toHaveClass('ring-indigo-500')

    rerender(<FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: 1 }} />)
    expect(screen.getByTestId('feedback-slot-0')).not.toHaveClass('ring-indigo-500')
    expect(screen.getByTestId('feedback-slot-1')).toHaveClass('ring-indigo-500')

    rerender(<FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: 2 }} />)
    expect(screen.getByTestId('feedback-slot-1')).not.toHaveClass('ring-indigo-500')
    expect(screen.getByTestId('feedback-slot-2')).toHaveClass('ring-indigo-500')

    rerender(<FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: 3 }} />)
    expect(screen.getByTestId('feedback-slot-2')).not.toHaveClass('ring-indigo-500')
    expect(screen.getByTestId('feedback-slot-3')).toHaveClass('ring-indigo-500')
  })

  it('currentChordIndex === -1 (tonic preview) does NOT mark any slot as now-playing', () => {
    const round = makeRound([I_MAJ, IV_MAJ])
    const state = makeState({
      phase: 'playing',
      round,
      currentSlot: 0,
      slots: round.chords.map(() => ({ guess: null, status: 'open' as const })),
    })
    render(<FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: -1 }} />)
    expect(screen.getByTestId('feedback-slot-0')).not.toHaveClass('ring-indigo-500')
    expect(screen.getByTestId('feedback-slot-1')).not.toHaveClass('ring-indigo-500')
  })
})
