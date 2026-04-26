import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RoundPlayer } from './RoundPlayer'
import { initialTrainerState } from '../../hooks/useTrainerState'
import type { TrainerState } from '../../hooks/useTrainerState'
import type { Round } from '../../training/roundEngine'
import type { Chord } from '../../training/chordVocab'

// ─── Test fixtures ────────────────────────────────────────────────────────────

const FAKE_CHORD: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const FAKE_ROUND: Round = {
  key: 'C',
  chords: [FAKE_CHORD, FAKE_CHORD],
}

function makeState(phase: TrainerState['phase']): TrainerState {
  if (phase === 'idle') return initialTrainerState
  return {
    phase,
    round: FAKE_ROUND,
    currentSlot: 0,
    slots: FAKE_ROUND.chords.map(() => ({ guess: null, status: 'open' as const })),
    showAnswerUsed: false,
  }
}

function makeProps(overrides: Partial<Parameters<typeof RoundPlayer>[0]> = {}) {
  return {
    state: makeState('idle'),
    sampler: { status: 'ready' as const, error: null },
    canPlay: true,
    onPlay: vi.fn(),
    onReplay: vi.fn(),
    onShowAnswer: vi.fn(),
    onNext: vi.fn(),
    ...overrides,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('RoundPlayer', () => {
  it('Test 1: renders Play button with accessible name', () => {
    render(<RoundPlayer {...makeProps()} />)
    expect(screen.getByRole('button', { name: /play/i })).toBeInTheDocument()
  })

  it('Test 2: Play button enabled when canPlay && sampler ready; click calls onPlay', async () => {
    const user = userEvent.setup()
    const props = makeProps()
    render(<RoundPlayer {...props} />)
    const playBtn = screen.getByRole('button', { name: /^play$/i })
    expect(playBtn).not.toBeDisabled()
    await user.click(playBtn)
    expect(props.onPlay).toHaveBeenCalledTimes(1)
  })

  it('Test 3: Play disabled when canPlay === false', () => {
    render(<RoundPlayer {...makeProps({ canPlay: false })} />)
    expect(screen.getByRole('button', { name: /^play$/i })).toBeDisabled()
  })

  it('Test 4: Play disabled when sampler.status === "loading"', () => {
    render(<RoundPlayer {...makeProps({ sampler: { status: 'loading', error: null } })} />)
    expect(screen.getByRole('button', { name: /^play$/i })).toBeDisabled()
  })

  it('Test 5: Play disabled when sampler.status === "error"', () => {
    render(<RoundPlayer {...makeProps({ sampler: { status: 'error', error: 'oops' } })} />)
    expect(screen.getByRole('button', { name: /^play$/i })).toBeDisabled()
  })

  // Test 6 — ANSWER-06: Replay visible+clickable in BOTH guessing AND revealed
  describe('ANSWER-06: Replay availability', () => {
    it('Replay is hidden when state.phase === "idle"', () => {
      render(<RoundPlayer {...makeProps({ state: makeState('idle') })} />)
      expect(screen.queryByRole('button', { name: /replay/i })).not.toBeInTheDocument()
    })

    it('Replay is visible AND clickable when state.phase === "guessing"', async () => {
      const user = userEvent.setup()
      const props = makeProps({ state: makeState('guessing') })
      render(<RoundPlayer {...props} />)
      const replayBtn = screen.getByRole('button', { name: /replay/i })
      expect(replayBtn).toBeInTheDocument()
      await user.click(replayBtn)
      expect(props.onReplay).toHaveBeenCalledTimes(1)
    })

    it('Replay is visible AND clickable when state.phase === "revealed"', async () => {
      const user = userEvent.setup()
      const props = makeProps({ state: makeState('revealed') })
      render(<RoundPlayer {...props} />)
      const replayBtn = screen.getByRole('button', { name: /replay/i })
      expect(replayBtn).toBeInTheDocument()
      await user.click(replayBtn)
      expect(props.onReplay).toHaveBeenCalledTimes(1)
    })
  })

  it('Test 7: Show Answer visible only when state.phase === "guessing"; click calls onShowAnswer', async () => {
    const user = userEvent.setup()
    // Hidden in idle
    const { unmount: u1 } = render(<RoundPlayer {...makeProps({ state: makeState('idle') })} />)
    expect(screen.queryByRole('button', { name: /show answer/i })).not.toBeInTheDocument()
    u1()
    // Hidden in revealed
    const { unmount: u2 } = render(<RoundPlayer {...makeProps({ state: makeState('revealed') })} />)
    expect(screen.queryByRole('button', { name: /show answer/i })).not.toBeInTheDocument()
    u2()
    // Visible in guessing; click works
    const props = makeProps({ state: makeState('guessing') })
    render(<RoundPlayer {...props} />)
    const showBtn = screen.getByRole('button', { name: /show answer/i })
    expect(showBtn).toBeInTheDocument()
    await user.click(showBtn)
    expect(props.onShowAnswer).toHaveBeenCalledTimes(1)
  })

  it('Test 8: Next visible only when state.phase === "revealed"; click calls onNext', async () => {
    const user = userEvent.setup()
    const { unmount: u1 } = render(<RoundPlayer {...makeProps({ state: makeState('idle') })} />)
    expect(screen.queryByRole('button', { name: /^next$/i })).not.toBeInTheDocument()
    u1()
    const { unmount: u2 } = render(<RoundPlayer {...makeProps({ state: makeState('guessing') })} />)
    expect(screen.queryByRole('button', { name: /^next$/i })).not.toBeInTheDocument()
    u2()
    const props = makeProps({ state: makeState('revealed') })
    render(<RoundPlayer {...props} />)
    const nextBtn = screen.getByRole('button', { name: /^next$/i })
    expect(nextBtn).toBeInTheDocument()
    await user.click(nextBtn)
    expect(props.onNext).toHaveBeenCalledTimes(1)
  })

  it('Test 9: sampler status text is shown; sampler.error appears verbatim when status === "error"', () => {
    const { unmount } = render(<RoundPlayer {...makeProps({ sampler: { status: 'ready', error: null } })} />)
    expect(screen.getByText(/sampler:/i)).toHaveTextContent(/ready/i)
    unmount()

    const errorMsg = 'Failed to fetch C4.ogg'
    render(<RoundPlayer {...makeProps({ sampler: { status: 'error', error: errorMsg } })} />)
    expect(screen.getByText(errorMsg)).toBeInTheDocument()
  })
})
