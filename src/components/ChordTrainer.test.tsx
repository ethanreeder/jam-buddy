// src/components/ChordTrainer.test.tsx — Plan 04-04 Task 1.
//
// Composition-root tests. useTrainer is mocked via vi.mock so each test passes
// a crafted UseTrainer return value via vi.mocked(useTrainer).mockReturnValue
// and asserts (a) all 6 sub-panels render, (b) Play wiring, (c) canPlay gate,
// (d) toggle add/remove, (e) preset replace/stack semantics.

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ChordTrainer } from './ChordTrainer'
import { useTrainer, type UseTrainer } from '../hooks/useTrainer'
import { defaults } from '../training/persistence'
import { initialTrainerState } from '../hooks/useTrainerState'
import { PRESETS } from '../training/presets'
import { chordKey } from '../training/chordVocab'

vi.mock('../hooks/useTrainer', () => ({
  useTrainer: vi.fn(),
}))

function makeMockTrainer(overrides: Partial<UseTrainer> = {}): UseTrainer {
  const { prefs, stats } = defaults()
  return {
    state: initialTrainerState,
    prefs,
    stats,
    playback: { isPlaying: false, currentChordIndex: null },
    samplerStatus: { status: 'ready' as const, error: null },
    play: vi.fn(),
    replay: vi.fn(),
    guess: vi.fn(),
    next: vi.fn(),
    playSingleChord: vi.fn().mockResolvedValue(undefined),
    setPrefs: vi.fn(),
    ...overrides,
  }
}

describe('ChordTrainer', () => {
  beforeEach(() => {
    vi.mocked(useTrainer).mockReturnValue(makeMockTrainer())
  })

  it('Test 1: main view exposes RoundPlayer + SessionStatsBar + gear icon + TempoControl', () => {
    render(<ChordTrainer />)
    expect(screen.getByRole('button', { name: /^play$/i })).toBeInTheDocument()
    expect(screen.getByTestId('stat-correct')).toBeInTheDocument()
    expect(screen.getByTestId('stat-total')).toBeInTheDocument()
    expect(screen.getByTestId('stat-accuracy')).toBeInTheDocument()
    expect(screen.getByTestId('open-settings')).toBeInTheDocument()
    // Plan 06-4 Item 5: Tempo lives on the main view now.
    expect(screen.getByTestId('tempo-control')).toBeInTheDocument()
  })

  it('Test 1c: tempo slider on the main view drives setPrefs with the new tempo', () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    const slider = screen.getByLabelText(/tempo/i) as HTMLInputElement
    fireEvent.change(slider, { target: { value: '120' } })
    expect(mock.setPrefs).toHaveBeenCalledTimes(1)
    const updater = vi.mocked(mock.setPrefs).mock.calls[0][0]
    const next = updater(mock.prefs)
    expect(next.tempo).toBe(120)
  })

  it('Test 1b: drawer (when opened) exposes ChordSetPanel + RoundControls + StatsView', async () => {
    const user = userEvent.setup()
    render(<ChordTrainer />)
    await user.click(screen.getByTestId('open-settings'))
    // ChordSetPanel — counter text
    expect(screen.getByText(/chords selected/i)).toBeInTheDocument()
    // RoundControls — 1-3-5-1 button (Plan 06-4 Item 1 rename)
    expect(screen.getByRole('button', { name: /1-3-5-1/i })).toBeInTheDocument()
    // StatsView — Reset stats
    expect(screen.getByRole('button', { name: /reset stats/i })).toBeInTheDocument()
    // Plan 06-4 Item 5: tempo slider is NOT in the drawer — only one tempo
    // slider total, the one on the main view.
    const tempoSliders = screen.getAllByLabelText(/tempo/i)
    expect(tempoSliders).toHaveLength(1)
  })

  it('clicking the gear opens the settings drawer (panel slides in)', async () => {
    const user = userEvent.setup()
    render(<ChordTrainer />)
    const panel = screen.getByTestId('settings-drawer')
    expect(panel.className).toMatch(/translate-x-full/)
    await user.click(screen.getByTestId('open-settings'))
    expect(panel.className).toMatch(/translate-x-0/)
  })

  it('Test 2: clicking Play invokes the mocked play()', async () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /^play$/i }))
    expect(mock.play).toHaveBeenCalledTimes(1)
  })

  it('Test 3a: Play disabled when enabledChords.length < 2', () => {
    const { prefs } = defaults()
    const mock = makeMockTrainer({
      prefs: { ...prefs, enabledChords: [prefs.enabledChords[0]] },
    })
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    expect(screen.getByRole('button', { name: /^play$/i })).toBeDisabled()
  })

  it('Test 3b: Play enabled when enabledChords.length >= 2 (sampler ready)', () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    expect(screen.getByRole('button', { name: /^play$/i })).not.toBeDisabled()
  })

  it('Test 4: clicking a not-yet-enabled root chip calls setPrefs with an adder', async () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    const user = userEvent.setup()
    await user.click(screen.getByTestId('open-settings'))
    // (ii, min, root) is NOT in defaults().prefs.enabledChords (defaults: I, IV, V, vi)
    await user.click(screen.getByTestId('chip-ii-min-0'))
    expect(mock.setPrefs).toHaveBeenCalledTimes(1)
    const updater = vi.mocked(mock.setPrefs).mock.calls[0][0]
    const next = updater(mock.prefs)
    expect(next.enabledChords.some(c => chordKey(c) === 'ii:min:0')).toBe(true)
    expect(next.enabledChords.some(c => chordKey(c) === 'I:maj:0')).toBe(true)
  })

  it('Test 5: clicking an already-enabled root chip calls setPrefs with a remover', async () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    const user = userEvent.setup()
    await user.click(screen.getByTestId('open-settings'))
    await user.click(screen.getByTestId('chip-I-maj-0'))
    expect(mock.setPrefs).toHaveBeenCalledTimes(1)
    const updater = vi.mocked(mock.setPrefs).mock.calls[0][0]
    const next = updater(mock.prefs)
    expect(next.enabledChords.some(c => chordKey(c) === 'I:maj:0')).toBe(false)
    expect(next.enabledChords.some(c => chordKey(c) === 'IV:maj:0')).toBe(true)
    expect(next.enabledChords.length).toBe(3)
  })

  it('clicking an inversion chip toggles the inversion-N chord', async () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    const user = userEvent.setup()
    await user.click(screen.getByTestId('open-settings'))
    await user.click(screen.getByTestId('chip-I-maj-1'))
    expect(mock.setPrefs).toHaveBeenCalledTimes(1)
    const updater = vi.mocked(mock.setPrefs).mock.calls[0][0]
    const next = updater(mock.prefs)
    expect(next.enabledChords.some(c => chordKey(c) === 'I:maj:1')).toBe(true)
  })

  it('Test 6: clicking a preset without modifier replaces enabledChords', async () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    const user = userEvent.setup()
    await user.click(screen.getByTestId('open-settings'))
    const popFoundations = PRESETS.find(p => p.id === 'pop-foundations')!
    await user.click(screen.getByRole('button', { name: popFoundations.name }))
    expect(mock.setPrefs).toHaveBeenCalledTimes(1)
    const updater = vi.mocked(mock.setPrefs).mock.calls[0][0]
    const next = updater(mock.prefs)
    expect(next.enabledChords).toEqual(popFoundations.chords)
  })

  it('Test 7: shift-clicking a preset stacks (deduped union) onto enabledChords', async () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    const user = userEvent.setup()
    await user.click(screen.getByTestId('open-settings'))
    const popCore = PRESETS.find(p => p.id === 'pop-core')!
    fireEvent.click(screen.getByRole('button', { name: popCore.name }), { shiftKey: true })
    expect(mock.setPrefs).toHaveBeenCalledTimes(1)
    const updater = vi.mocked(mock.setPrefs).mock.calls[0][0]
    const next = updater(mock.prefs)
    const keys = new Set(next.enabledChords.map(chordKey))
    expect(keys.has('I:maj:0')).toBe(true)
    expect(keys.has('IV:maj:0')).toBe(true)
    expect(keys.has('V:maj:0')).toBe(true)
    expect(keys.has('vi:min:0')).toBe(true)
    expect(keys.has('ii:min:0')).toBe(true)
    expect(keys.has('iii:min:0')).toBe(true)
    expect(next.enabledChords.length).toBe(6)
  })

  // ─── Spacebar shortcut (Plan 06-2 Item 1) + Enter (Plan 06-4 Item 4) ─────────
  describe('spacebar / Enter advance the trainer', () => {
    function dispatchSpace(): void {
      const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
      window.dispatchEvent(event)
    }
    function dispatchEnter(): void {
      const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      window.dispatchEvent(event)
    }

    it('idle phase: pressing Space calls play()', () => {
      const mock = makeMockTrainer({ state: { ...initialTrainerState, phase: 'idle' } })
      vi.mocked(useTrainer).mockReturnValue(mock)
      render(<ChordTrainer />)
      dispatchSpace()
      expect(mock.play).toHaveBeenCalledTimes(1)
      expect(mock.next).not.toHaveBeenCalled()
    })

    it('revealed phase: pressing Space calls next()', () => {
      const mock = makeMockTrainer({ state: { ...initialTrainerState, phase: 'revealed' } })
      vi.mocked(useTrainer).mockReturnValue(mock)
      render(<ChordTrainer />)
      dispatchSpace()
      expect(mock.next).toHaveBeenCalledTimes(1)
      expect(mock.play).not.toHaveBeenCalled()
    })

    it('playing phase: pressing Space is a no-op', () => {
      const mock = makeMockTrainer({ state: { ...initialTrainerState, phase: 'playing' } })
      vi.mocked(useTrainer).mockReturnValue(mock)
      render(<ChordTrainer />)
      dispatchSpace()
      expect(mock.play).not.toHaveBeenCalled()
      expect(mock.next).not.toHaveBeenCalled()
    })

    it('guessing phase: pressing Space is a no-op', () => {
      const mock = makeMockTrainer({ state: { ...initialTrainerState, phase: 'guessing' } })
      vi.mocked(useTrainer).mockReturnValue(mock)
      render(<ChordTrainer />)
      dispatchSpace()
      expect(mock.play).not.toHaveBeenCalled()
      expect(mock.next).not.toHaveBeenCalled()
    })

    it('idle phase but canPlay=false: pressing Space is a no-op', () => {
      const { prefs } = defaults()
      const mock = makeMockTrainer({
        state: { ...initialTrainerState, phase: 'idle' },
        prefs: { ...prefs, enabledChords: [prefs.enabledChords[0]] },
      })
      vi.mocked(useTrainer).mockReturnValue(mock)
      render(<ChordTrainer />)
      dispatchSpace()
      expect(mock.play).not.toHaveBeenCalled()
    })

    // Plan 06-4 Item 4: Enter advances when revealed.
    it('revealed phase: pressing Enter calls next()', () => {
      const mock = makeMockTrainer({ state: { ...initialTrainerState, phase: 'revealed' } })
      vi.mocked(useTrainer).mockReturnValue(mock)
      render(<ChordTrainer />)
      dispatchEnter()
      expect(mock.next).toHaveBeenCalledTimes(1)
    })

    it('idle phase: pressing Enter is a no-op (only Space starts playback)', () => {
      const mock = makeMockTrainer({ state: { ...initialTrainerState, phase: 'idle' } })
      vi.mocked(useTrainer).mockReturnValue(mock)
      render(<ChordTrainer />)
      dispatchEnter()
      expect(mock.play).not.toHaveBeenCalled()
    })

    it('guessing phase: pressing Enter is a no-op at the ChordTrainer level', () => {
      const mock = makeMockTrainer({ state: { ...initialTrainerState, phase: 'guessing' } })
      vi.mocked(useTrainer).mockReturnValue(mock)
      render(<ChordTrainer />)
      dispatchEnter()
      expect(mock.next).not.toHaveBeenCalled()
    })
  })
})
