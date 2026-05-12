// src/components/trainer/FeedbackPanel.test.tsx — Phase 06 polish.
//
// Auto-advance flow: every guess fills the slot. Slot rendering rules:
//   - filled + correct → green border, single chord label
//   - filled + wrong   → red border, two stacked labels (top: user guess
//     strike-through; bottom: actual chord)
//   - active (guessing, currentSlot)  → indigo pulse
//   - empty            → zinc placeholder
//
// In revealed phase, slot click → onPlayChord(chord) for A/B comparison.

import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
  it('renders nothing when round is null (idle)', () => {
    const { container } = render(<FeedbackPanel state={makeState()} playback={NO_PLAYBACK} />)
    expect(container.firstChild).toBeNull()
  })

  it('correct filled slot shows chordLabel(userGuess) with green border', () => {
    const round = makeRound([I_MAJ, V_DOM7])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 1,
      slots: [{ userGuess: I_MAJ }, { userGuess: null }],
    })
    render(<FeedbackPanel state={state} playback={NO_PLAYBACK} />)
    const slot0 = screen.getByTestId('feedback-slot-0')
    expect(slot0).toHaveTextContent(chordLabel(I_MAJ))
    expect(slot0.className).toMatch(/border-emerald-500/)
  })

  it('wrong filled slot shows top=userGuess (strike-through) + bottom=actual chord with red border', () => {
    const round = makeRound([I_MAJ, V_DOM7])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 1,
      slots: [{ userGuess: V_DOM7 }, { userGuess: null }],
    })
    render(<FeedbackPanel state={state} playback={NO_PLAYBACK} />)
    const slot0 = screen.getByTestId('feedback-slot-0')
    expect(slot0.className).toMatch(/border-red-500/)
    const guessEl = screen.getByTestId('feedback-slot-0-guess')
    expect(guessEl).toHaveTextContent(chordLabel(V_DOM7))
    expect(guessEl.className).toMatch(/line-through/)
    const actualEl = screen.getByTestId('feedback-slot-0-actual')
    expect(actualEl).toHaveTextContent(chordLabel(I_MAJ))
  })

  it('active slot in guessing phase carries indigo pulse class', () => {
    const round = makeRound([I_MAJ, IV_MAJ])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 0,
      slots: [{ userGuess: null }, { userGuess: null }],
    })
    render(<FeedbackPanel state={state} playback={NO_PLAYBACK} />)
    expect(screen.getByTestId('feedback-slot-0').className).toMatch(/border-indigo-500/)
    expect(screen.getByTestId('feedback-slot-0').className).toMatch(/animate-pulse/)
  })

  it('empty placeholder slots after currentSlot show zinc border', () => {
    const round = makeRound([I_MAJ, IV_MAJ, V_DOM7])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 0,
      slots: round.chords.map(() => ({ userGuess: null })),
    })
    render(<FeedbackPanel state={state} playback={NO_PLAYBACK} />)
    expect(screen.getByTestId('feedback-slot-1').className).toMatch(/border-zinc-700/)
    expect(screen.getByTestId('feedback-slot-2').className).toMatch(/border-zinc-700/)
  })

  it('revealed phase: clicking the user-guess label calls onPlayChord(userGuess)', async () => {
    const onPlayChord = vi.fn()
    const user = userEvent.setup()
    const round = makeRound([I_MAJ, V_DOM7])
    // slot 0 wrong (V_DOM7), slot 1 correct (V_DOM7)
    const state = makeState({
      phase: 'revealed',
      round,
      currentSlot: 2,
      slots: [{ userGuess: V_DOM7 }, { userGuess: V_DOM7 }],
    })
    render(<FeedbackPanel state={state} playback={NO_PLAYBACK} onPlayChord={onPlayChord} />)
    await user.click(screen.getByTestId('feedback-slot-0-guess'))
    expect(onPlayChord).toHaveBeenCalledWith(V_DOM7)
  })

  it('revealed phase: clicking the actual-chord label on a wrong slot calls onPlayChord(actual)', async () => {
    const onPlayChord = vi.fn()
    const user = userEvent.setup()
    const round = makeRound([I_MAJ, V_DOM7])
    const state = makeState({
      phase: 'revealed',
      round,
      currentSlot: 2,
      slots: [{ userGuess: V_DOM7 }, { userGuess: V_DOM7 }],
    })
    render(<FeedbackPanel state={state} playback={NO_PLAYBACK} onPlayChord={onPlayChord} />)
    await user.click(screen.getByTestId('feedback-slot-0-actual'))
    expect(onPlayChord).toHaveBeenCalledWith(I_MAJ)
  })

  it('revealed phase: clicking a correct slot calls onPlayChord(userGuess)', async () => {
    const onPlayChord = vi.fn()
    const user = userEvent.setup()
    const round = makeRound([I_MAJ, V_DOM7])
    const state = makeState({
      phase: 'revealed',
      round,
      currentSlot: 2,
      slots: [{ userGuess: I_MAJ }, { userGuess: V_DOM7 }],
    })
    render(<FeedbackPanel state={state} playback={NO_PLAYBACK} onPlayChord={onPlayChord} />)
    await user.click(screen.getByTestId('feedback-slot-0'))
    expect(onPlayChord).toHaveBeenCalledWith(I_MAJ)
  })

  it('guessing phase wrong slot is NOT clickable for playback (no onPlayChord trigger)', async () => {
    const onPlayChord = vi.fn()
    const user = userEvent.setup()
    const round = makeRound([I_MAJ, V_DOM7])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 1,
      slots: [{ userGuess: V_DOM7 }, { userGuess: null }],
    })
    render(<FeedbackPanel state={state} playback={NO_PLAYBACK} onPlayChord={onPlayChord} />)
    await user.click(screen.getByTestId('feedback-slot-0-guess'))
    expect(onPlayChord).not.toHaveBeenCalled()
  })

  it('now-playing ring lands on the cell where playback.currentChordIndex matches', () => {
    const round = makeRound([I_MAJ, IV_MAJ, V_DOM7])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 0,
      slots: round.chords.map(() => ({ userGuess: null })),
    })
    render(<FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: 1 }} />)
    expect(screen.getByTestId('feedback-slot-1').className).toMatch(/ring-amber-400/)
    expect(screen.getByTestId('feedback-slot-0').className).not.toMatch(/ring-amber-400/)
  })

  it('now-playing highlight hops cells as currentChordIndex changes 0 → 1 → 2', () => {
    const round = makeRound([I_MAJ, IV_MAJ, V_DOM7, VI_MIN])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 0,
      slots: round.chords.map(() => ({ userGuess: null })),
    })
    const { rerender } = render(
      <FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: 0 }} />
    )
    expect(screen.getByTestId('feedback-slot-0').className).toMatch(/ring-amber-400/)

    rerender(<FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: 1 }} />)
    expect(screen.getByTestId('feedback-slot-0').className).not.toMatch(/ring-amber-400/)
    expect(screen.getByTestId('feedback-slot-1').className).toMatch(/ring-amber-400/)
  })

  it('now-playing cell carries the prominent highlight classes (Plan 06-4 Item 2)', () => {
    const round = makeRound([I_MAJ, IV_MAJ])
    const state = makeState({
      phase: 'playing',
      round,
      currentSlot: 0,
      slots: round.chords.map(() => ({ userGuess: null })),
    })
    render(<FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: 0 }} />)
    const cell = screen.getByTestId('feedback-slot-0')
    expect(cell.className).toMatch(/ring-amber-400/)
    expect(cell.className).toMatch(/scale-110/)
    expect(cell.className).toMatch(/animate-pulse/)
    expect(cell.className).toMatch(/shadow-amber-400/)
  })

  it('currentChordIndex === null (idle / not playing) renders no active highlight', () => {
    const round = makeRound([I_MAJ, IV_MAJ])
    const state = makeState({
      phase: 'guessing',
      round,
      currentSlot: 0,
      slots: round.chords.map(() => ({ userGuess: null })),
    })
    render(<FeedbackPanel state={state} playback={{ isPlaying: false, currentChordIndex: null }} />)
    expect(screen.getByTestId('feedback-slot-0').className).not.toMatch(/ring-amber-400/)
    expect(screen.getByTestId('feedback-slot-1').className).not.toMatch(/ring-amber-400/)
  })

  it('currentChordIndex === -1 (tonic preview) does NOT mark any slot as now-playing', () => {
    const round = makeRound([I_MAJ, IV_MAJ])
    const state = makeState({
      phase: 'playing',
      round,
      currentSlot: 0,
      slots: round.chords.map(() => ({ userGuess: null })),
    })
    render(<FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: -1 }} />)
    expect(screen.getByTestId('feedback-slot-0').className).not.toMatch(/ring-amber-400/)
    expect(screen.getByTestId('feedback-slot-1').className).not.toMatch(/ring-amber-400/)
  })

  it('currentChordIndex === -1 + isPlaying → "♪ Tonic" indicator is visible (Plan 06-4 Item 2)', () => {
    const round = makeRound([I_MAJ, IV_MAJ])
    const state = makeState({
      phase: 'playing',
      round,
      currentSlot: 0,
      slots: round.chords.map(() => ({ userGuess: null })),
    })
    render(<FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: -1 }} />)
    const indicator = screen.getByTestId('tonic-preview-indicator')
    expect(indicator.textContent).toMatch(/tonic/i)
    expect(indicator.className).toMatch(/opacity-100/)
  })

  it('currentChordIndex !== -1 hides the "♪ Tonic" indicator (opacity-0)', () => {
    const round = makeRound([I_MAJ, IV_MAJ])
    const state = makeState({
      phase: 'playing',
      round,
      currentSlot: 0,
      slots: round.chords.map(() => ({ userGuess: null })),
    })
    render(<FeedbackPanel state={state} playback={{ isPlaying: true, currentChordIndex: 0 }} />)
    const indicator = screen.getByTestId('tonic-preview-indicator')
    expect(indicator.className).toMatch(/opacity-0/)
  })
})
