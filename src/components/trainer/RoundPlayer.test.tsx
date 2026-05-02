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
    slots: FAKE_ROUND.chords.map(() => ({ userGuess: null })),
    sessionStats: { correct: 0, total: 0 },
  }
}

function makeProps(overrides: Partial<Parameters<typeof RoundPlayer>[0]> = {}) {
  return {
    state: makeState('idle'),
    sampler: { status: 'ready' as const, error: null },
    canPlay: true,
    onPlay: vi.fn(),
    onReplay: vi.fn(),
    onNext: vi.fn(),
    ...overrides,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('RoundPlayer', () => {
  it('renders Play button with accessible name', () => {
    render(<RoundPlayer {...makeProps()} />)
    expect(screen.getByRole('button', { name: /play/i })).toBeInTheDocument()
  })

  it('Play button enabled when canPlay && sampler ready; click calls onPlay', async () => {
    const user = userEvent.setup()
    const props = makeProps()
    render(<RoundPlayer {...props} />)
    const playBtn = screen.getByRole('button', { name: /^play$/i })
    expect(playBtn).not.toBeDisabled()
    await user.click(playBtn)
    expect(props.onPlay).toHaveBeenCalledTimes(1)
  })

  it('Play disabled when canPlay === false', () => {
    render(<RoundPlayer {...makeProps({ canPlay: false })} />)
    expect(screen.getByRole('button', { name: /^play$/i })).toBeDisabled()
  })

  it('Play disabled when sampler.status === "loading"', () => {
    render(<RoundPlayer {...makeProps({ sampler: { status: 'loading', error: null } })} />)
    expect(screen.getByRole('button', { name: /^play$/i })).toBeDisabled()
  })

  it('Play disabled when sampler.status === "error"', () => {
    render(<RoundPlayer {...makeProps({ sampler: { status: 'error', error: 'oops' } })} />)
    expect(screen.getByRole('button', { name: /^play$/i })).toBeDisabled()
  })

  describe('Replay availability', () => {
    it('hidden when state.phase === "idle"', () => {
      render(<RoundPlayer {...makeProps({ state: makeState('idle') })} />)
      expect(screen.queryByRole('button', { name: /replay/i })).not.toBeInTheDocument()
    })

    it('visible as the prominent yellow button when state.phase === "guessing"', async () => {
      const user = userEvent.setup()
      const props = makeProps({ state: makeState('guessing') })
      render(<RoundPlayer {...props} />)
      const replayBtn = screen.getByTestId('replay-big')
      expect(replayBtn).toBeInTheDocument()
      expect(replayBtn.className).toMatch(/bg-yellow/)
      await user.click(replayBtn)
      expect(props.onReplay).toHaveBeenCalledTimes(1)
    })

    it('visible as a smaller secondary button when state.phase === "revealed"', async () => {
      const user = userEvent.setup()
      const props = makeProps({ state: makeState('revealed') })
      render(<RoundPlayer {...props} />)
      const replayBtn = screen.getByRole('button', { name: /^replay$/i })
      expect(replayBtn).toBeInTheDocument()
      // Not the big yellow card
      expect(replayBtn.className).not.toMatch(/bg-yellow/)
      await user.click(replayBtn)
      expect(props.onReplay).toHaveBeenCalledTimes(1)
    })
  })

  it('Show Answer button is GONE in all phases (phase 06 removal)', () => {
    for (const phase of ['idle', 'playing', 'guessing', 'revealed'] as const) {
      const { unmount } = render(<RoundPlayer {...makeProps({ state: makeState(phase) })} />)
      expect(screen.queryByRole('button', { name: /show answer/i })).not.toBeInTheDocument()
      unmount()
    }
  })

  it('Next hidden in idle, visible in playing/guessing/revealed; click calls onNext', async () => {
    const user = userEvent.setup()

    // idle → no Next
    const { unmount: u1 } = render(<RoundPlayer {...makeProps({ state: makeState('idle') })} />)
    expect(screen.queryByRole('button', { name: /next/i })).not.toBeInTheDocument()
    u1()

    // playing → Next visible (mid-round bail)
    const playingProps = makeProps({ state: makeState('playing') })
    const { unmount: u2 } = render(<RoundPlayer {...playingProps} />)
    expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument()
    u2()

    // guessing → Next visible (mid-round bail)
    const guessingProps = makeProps({ state: makeState('guessing') })
    const { unmount: u3 } = render(<RoundPlayer {...guessingProps} />)
    expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument()
    u3()

    // revealed → Next visible and click wires through
    const revealedProps = makeProps({ state: makeState('revealed') })
    render(<RoundPlayer {...revealedProps} />)
    const nextBtn = screen.getByRole('button', { name: /next/i })
    await user.click(nextBtn)
    expect(revealedProps.onNext).toHaveBeenCalledTimes(1)
  })

  it('Replay is NEVER disabled during "playing" phase (cancel-on-click is the design)', async () => {
    const user = userEvent.setup()
    const props = makeProps({ state: makeState('playing') })
    render(<RoundPlayer {...props} />)
    const replayBtn = screen.getByRole('button', { name: /^replay$/i })
    expect(replayBtn).toBeInTheDocument()
    expect(replayBtn).not.toBeDisabled()
    await user.click(replayBtn)
    expect(props.onReplay).toHaveBeenCalledTimes(1)
  })

  it('Next is NEVER disabled during "playing" phase (cancel-on-click is the design)', async () => {
    const user = userEvent.setup()
    const props = makeProps({ state: makeState('playing') })
    render(<RoundPlayer {...props} />)
    const nextBtn = screen.getByRole('button', { name: /next/i })
    expect(nextBtn).not.toBeDisabled()
    await user.click(nextBtn)
    expect(props.onNext).toHaveBeenCalledTimes(1)
  })

  it('sampler status text is shown; sampler.error appears verbatim when status === "error"', () => {
    const { unmount } = render(<RoundPlayer {...makeProps({ sampler: { status: 'ready', error: null } })} />)
    expect(screen.getByText(/sampler:/i)).toHaveTextContent(/ready/i)
    unmount()

    const errorMsg = 'Failed to fetch C4.ogg'
    render(<RoundPlayer {...makeProps({ sampler: { status: 'error', error: errorMsg } })} />)
    expect(screen.getByText(errorMsg)).toBeInTheDocument()
  })
})
