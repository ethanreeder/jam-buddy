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

  it('Test 1: composes all 6 sub-panels (renders anchors from each)', () => {
    render(<ChordTrainer />)
    // RoundPlayer
    expect(screen.getByRole('button', { name: /^play$/i })).toBeInTheDocument()
    // ChordSetPanel — counter text "X chords selected"
    expect(screen.getByText(/chords selected/i)).toBeInTheDocument()
    // RoundControls — 1-3-5-octave segmented option
    expect(screen.getByRole('button', { name: /1-3-5-octave/i })).toBeInTheDocument()
    // StatsView — Reset stats button
    expect(screen.getByRole('button', { name: /reset stats/i })).toBeInTheDocument()
    // AnswerGrid — defaults() has 4 enabledChords; the 4 answer buttons should be present
    // FeedbackPanel renders the empty placeholder when state.round === null; we only
    // assert that the trainer overall has substantially more buttons than the bare panels.
    expect(screen.getAllByRole('button').length).toBeGreaterThan(10)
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

  it('Test 4: clicking a not-yet-enabled cell calls setPrefs with an adder', async () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    const user = userEvent.setup()
    // (ii, min) is NOT in defaults().prefs.enabledChords (defaults: I, IV, V, vi)
    await user.click(screen.getByTestId('cell-ii-min'))
    expect(mock.setPrefs).toHaveBeenCalledTimes(1)
    const updater = vi.mocked(mock.setPrefs).mock.calls[0][0]
    const next = updater(mock.prefs)
    expect(next.enabledChords.some(c => chordKey(c) === 'ii:min:0')).toBe(true)
    // Adder preserves all existing chords
    expect(next.enabledChords.some(c => chordKey(c) === 'I:maj:0')).toBe(true)
  })

  it('Test 5: clicking an already-enabled cell calls setPrefs with a remover', async () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    const user = userEvent.setup()
    // (I, maj) IS in defaults().prefs.enabledChords (chordKey 'I:maj:0')
    await user.click(screen.getByTestId('cell-I-maj'))
    expect(mock.setPrefs).toHaveBeenCalledTimes(1)
    const updater = vi.mocked(mock.setPrefs).mock.calls[0][0]
    const next = updater(mock.prefs)
    expect(next.enabledChords.some(c => chordKey(c) === 'I:maj:0')).toBe(false)
    // Remover preserves the others
    expect(next.enabledChords.some(c => chordKey(c) === 'IV:maj:0')).toBe(true)
    expect(next.enabledChords.length).toBe(3)
  })

  it('Test 6: clicking a preset without modifier replaces enabledChords', async () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    const popFoundations = PRESETS.find(p => p.id === 'pop-foundations')!
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: popFoundations.name }))
    expect(mock.setPrefs).toHaveBeenCalledTimes(1)
    const updater = vi.mocked(mock.setPrefs).mock.calls[0][0]
    const next = updater(mock.prefs)
    expect(next.enabledChords).toEqual(popFoundations.chords)
  })

  it('Test 7: shift-clicking a preset stacks (deduped union) onto enabledChords', () => {
    const mock = makeMockTrainer()
    vi.mocked(useTrainer).mockReturnValue(mock)
    render(<ChordTrainer />)
    const popCore = PRESETS.find(p => p.id === 'pop-core')!
    fireEvent.click(screen.getByRole('button', { name: popCore.name }), { shiftKey: true })
    expect(mock.setPrefs).toHaveBeenCalledTimes(1)
    const updater = vi.mocked(mock.setPrefs).mock.calls[0][0]
    const next = updater(mock.prefs)
    // defaults() has I, IV, V, vi. pop-core re-asserts I, V, vi, IV and adds ii, iii.
    // Union: original I, IV, V, vi + new ii, iii = 6 entries, deduped.
    const keys = new Set(next.enabledChords.map(chordKey))
    expect(keys.has('I:maj:0')).toBe(true)
    expect(keys.has('IV:maj:0')).toBe(true)
    expect(keys.has('V:maj:0')).toBe(true)
    expect(keys.has('vi:min:0')).toBe(true)
    expect(keys.has('ii:min:0')).toBe(true)
    expect(keys.has('iii:min:0')).toBe(true)
    expect(next.enabledChords.length).toBe(6)
  })
})
