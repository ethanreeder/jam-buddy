import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Mock isSafari BEFORE importing RoundControls (vi.mock is hoisted)
vi.mock('../../utils/browser', () => ({
  isSafari: vi.fn(() => false),
}))

import { RoundControls } from './RoundControls'
import { defaults } from '../../training/persistence'
import type { TrainerPrefs } from '../../training/persistence'
import { isSafari } from '../../utils/browser'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getPrefs(): TrainerPrefs {
  return defaults().prefs
}

beforeEach(() => {
  vi.mocked(isSafari).mockReturnValue(false)
})

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('RoundControls', () => {
  // Test 1: Tonic preview segmented control
  describe('Tonic preview', () => {
    it('clicking Root produces updater that sets tonicMode = "root"', async () => {
      const user = userEvent.setup()
      const onChange = vi.fn()
      const prefs = getPrefs()
      render(<RoundControls value={prefs} onChange={onChange} />)
      await user.click(screen.getByRole('button', { name: /^root$/i }))
      expect(onChange).toHaveBeenCalledTimes(1)
      const updater = onChange.mock.calls[0][0] as (p: TrainerPrefs) => TrainerPrefs
      expect(updater(prefs)).toEqual({ ...prefs, tonicMode: 'root' })
    })

    it('clicking 1-3-5-octave produces updater that sets tonicMode = "chord"', async () => {
      const user = userEvent.setup()
      const onChange = vi.fn()
      const prefs = getPrefs()
      render(<RoundControls value={prefs} onChange={onChange} />)
      await user.click(screen.getByRole('button', { name: /1-3-5-octave/i }))
      const updater = onChange.mock.calls[0][0] as (p: TrainerPrefs) => TrainerPrefs
      expect(updater(prefs)).toEqual({ ...prefs, tonicMode: 'chord' })
    })

    it('clicking Off produces updater that sets tonicMode = "off"', async () => {
      const user = userEvent.setup()
      const onChange = vi.fn()
      const prefs = getPrefs()
      render(<RoundControls value={prefs} onChange={onChange} />)
      await user.click(screen.getByRole('button', { name: /^off$/i }))
      const updater = onChange.mock.calls[0][0] as (p: TrainerPrefs) => TrainerPrefs
      expect(updater(prefs)).toEqual({ ...prefs, tonicMode: 'off' })
    })
  })

  // Test 2: Key mode + fixedKey
  describe('Key mode', () => {
    it('renders key picker when keyMode === "fixed"', () => {
      render(<RoundControls value={getPrefs()} onChange={vi.fn()} />)
      // Default prefs has keyMode 'fixed' — key picker should be present
      expect(screen.getByRole('button', { name: /^D#$/ })).toBeInTheDocument()
    })

    it('clicking D# in key picker produces updater that sets fixedKey', async () => {
      const user = userEvent.setup()
      const onChange = vi.fn()
      const prefs = getPrefs()
      render(<RoundControls value={prefs} onChange={onChange} />)
      await user.click(screen.getByRole('button', { name: /^D#$/ }))
      expect(onChange).toHaveBeenCalledTimes(1)
      const updater = onChange.mock.calls[0][0] as (p: TrainerPrefs) => TrainerPrefs
      expect(updater(prefs)).toEqual({ ...prefs, fixedKey: 'D#' })
    })

    it('clicking Random produces updater that sets keyMode = "random"', async () => {
      const user = userEvent.setup()
      const onChange = vi.fn()
      const prefs = getPrefs()
      render(<RoundControls value={prefs} onChange={onChange} />)
      await user.click(screen.getByRole('button', { name: /^random$/i }))
      const updater = onChange.mock.calls[0][0] as (p: TrainerPrefs) => TrainerPrefs
      expect(updater(prefs)).toEqual({ ...prefs, keyMode: 'random' })
    })

    it('hides key picker when keyMode === "random"', () => {
      render(<RoundControls value={{ ...getPrefs(), keyMode: 'random' }} onChange={vi.fn()} />)
      expect(screen.queryByRole('button', { name: /^D#$/ })).not.toBeInTheDocument()
    })
  })

  // Test 3: Length slider
  it('Test 3: changing Length slider to 6 produces updater with length=6', async () => {
    const onChange = vi.fn()
    const prefs = getPrefs()
    render(<RoundControls value={prefs} onChange={onChange} />)
    const slider = screen.getByLabelText(/length/i) as HTMLInputElement
    expect(slider.type).toBe('range')
    expect(slider.min).toBe('2')
    expect(slider.max).toBe('8')
    // fireEvent on a range input is the simplest way to drive a value change
    const { fireEvent } = await import('@testing-library/react')
    fireEvent.change(slider, { target: { value: '6' } })
    expect(onChange).toHaveBeenCalledTimes(1)
    const updater = onChange.mock.calls[0][0] as (p: TrainerPrefs) => TrainerPrefs
    expect(updater(prefs)).toEqual({ ...prefs, length: 6 })
  })

  // Test 4: Tempo slider
  it('Test 4: changing Tempo slider to 120 produces updater with tempo=120', async () => {
    const onChange = vi.fn()
    const prefs = getPrefs()
    render(<RoundControls value={prefs} onChange={onChange} />)
    const slider = screen.getByLabelText(/tempo/i) as HTMLInputElement
    expect(slider.type).toBe('range')
    expect(slider.min).toBe('40')
    expect(slider.max).toBe('160')
    const { fireEvent } = await import('@testing-library/react')
    fireEvent.change(slider, { target: { value: '120' } })
    const updater = onChange.mock.calls[0][0] as (p: TrainerPrefs) => TrainerPrefs
    expect(updater(prefs)).toEqual({ ...prefs, tempo: 120 })
  })

  // Test 5: Instrument segmented + Safari note
  describe('Instrument', () => {
    it('clicking Guitar produces updater with instrument="guitar"', async () => {
      const user = userEvent.setup()
      const onChange = vi.fn()
      const prefs = getPrefs()
      render(<RoundControls value={prefs} onChange={onChange} />)
      await user.click(screen.getByRole('button', { name: /^guitar$/i }))
      const updater = onChange.mock.calls[0][0] as (p: TrainerPrefs) => TrainerPrefs
      expect(updater(prefs)).toEqual({ ...prefs, instrument: 'guitar' })
    })

    it('renders Safari note (MP3 fallback) when isSafari() === true', () => {
      vi.mocked(isSafari).mockReturnValue(true)
      render(<RoundControls value={getPrefs()} onChange={vi.fn()} />)
      expect(screen.getByText(/MP3 samples on Safari/i)).toBeInTheDocument()
    })

    it('does NOT render Safari note when isSafari() === false', () => {
      vi.mocked(isSafari).mockReturnValue(false)
      const { container } = render(<RoundControls value={getPrefs()} onChange={vi.fn()} />)
      expect(container.textContent).not.toMatch(/MP3 samples on Safari/i)
    })
  })

  // Test 6: Adaptive weighting checkbox
  it('Test 6: toggling Adaptive weighting produces updater that flips adaptiveWeighting', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const prefs = getPrefs()  // default adaptiveWeighting === false
    render(<RoundControls value={prefs} onChange={onChange} />)
    const checkbox = screen.getByRole('checkbox', { name: /adaptive/i })
    expect(checkbox).not.toBeChecked()
    await user.click(checkbox)
    const updater = onChange.mock.calls[0][0] as (p: TrainerPrefs) => TrainerPrefs
    expect(updater(prefs)).toEqual({ ...prefs, adaptiveWeighting: true })
  })

  // Test 7: Start on tonic checkbox
  it('Test 7: toggling Start on tonic produces updater that flips startOnTonic', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const prefs = getPrefs()  // default startOnTonic === false
    render(<RoundControls value={prefs} onChange={onChange} />)
    const checkbox = screen.getByRole('checkbox', { name: /start on tonic/i })
    expect(checkbox).not.toBeChecked()
    await user.click(checkbox)
    const updater = onChange.mock.calls[0][0] as (p: TrainerPrefs) => TrainerPrefs
    expect(updater(prefs)).toEqual({ ...prefs, startOnTonic: true })
  })

  // Test 8: smoke render with default TrainerPrefs
  it('Test 8: renders all 7 controls with default TrainerPrefs (smoke)', () => {
    render(<RoundControls value={getPrefs()} onChange={vi.fn()} />)
    // 7 controls visible
    expect(screen.getByRole('group', { name: /tonic preview/i })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: /key mode/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/length/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/tempo/i)).toBeInTheDocument()
    expect(screen.getByRole('group', { name: /instrument/i })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /adaptive/i })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /start on tonic/i })).toBeInTheDocument()
  })
})
