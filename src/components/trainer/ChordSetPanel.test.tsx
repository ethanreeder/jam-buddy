// src/components/trainer/ChordSetPanel.test.tsx — Plan 04-03 Task 3.
//
// Covers preset row (replace + shift-stack), Drill Weak Chords disabled gate,
// per-cell toggle (with DEGREE_ALLOWED_QUALITIES whitelist enforcement),
// inversion sub-toggles, and the "X chords selected" counter.

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ChordSetPanel } from './ChordSetPanel'
import { PRESETS } from '../../training/presets'
import { emptyStatsStore, recordOutcome, type StatsStore } from '../../training/stats'
import type { Chord } from '../../training/chordVocab'

const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const V_MAJ: Chord = { degree: 'V', quality: 'maj', inversion: 0 }
const VI_MIN: Chord = { degree: 'vi', quality: 'min', inversion: 0 }
const IV_MAJ: Chord = { degree: 'IV', quality: 'maj', inversion: 0 }

function buildWeakStats(): StatsStore {
  // Build a stats store that produces ≥ 1 weak chord:
  //   8 exposures all wrong → recentAccuracy = 0/8 < 0.75 → weak
  let s = emptyStatsStore()
  for (let i = 0; i < 8; i++) {
    s = recordOutcome(s, I_MAJ, false)
  }
  return s
}

describe('ChordSetPanel', () => {
  it('renders one preset button per PRESETS entry (14 total: 12 rungs + drill + custom)', () => {
    render(
      <ChordSetPanel
        toggled={[]}
        stats={emptyStatsStore()}
        onToggleChord={vi.fn()}
        onApplyPreset={vi.fn()}
      />
    )
    for (const preset of PRESETS) {
      expect(screen.getByRole('button', { name: preset.name })).toBeInTheDocument()
    }
  })

  it('clicking a preset without modifier calls onApplyPreset(preset, false) — replace', async () => {
    const onApplyPreset = vi.fn()
    const user = userEvent.setup()
    render(
      <ChordSetPanel
        toggled={[]}
        stats={emptyStatsStore()}
        onToggleChord={vi.fn()}
        onApplyPreset={onApplyPreset}
      />
    )
    const popFoundations = PRESETS.find(p => p.id === 'pop-foundations')!
    const button = screen.getByRole('button', { name: popFoundations.name })
    await user.click(button)
    expect(onApplyPreset).toHaveBeenCalledTimes(1)
    expect(onApplyPreset).toHaveBeenCalledWith(popFoundations, false)
  })

  it('shift-clicking a preset calls onApplyPreset(preset, true) — stack/add', () => {
    const onApplyPreset = vi.fn()
    render(
      <ChordSetPanel
        toggled={[]}
        stats={emptyStatsStore()}
        onToggleChord={vi.fn()}
        onApplyPreset={onApplyPreset}
      />
    )
    const popFoundations = PRESETS.find(p => p.id === 'pop-foundations')!
    const button = screen.getByRole('button', { name: popFoundations.name })
    fireEvent.click(button, { shiftKey: true })
    expect(onApplyPreset).toHaveBeenCalledTimes(1)
    expect(onApplyPreset).toHaveBeenCalledWith(popFoundations, true)
  })

  it('Drill Weak Chords button is disabled when weakChords(stats).length === 0', () => {
    render(
      <ChordSetPanel
        toggled={[]}
        stats={emptyStatsStore()}
        onToggleChord={vi.fn()}
        onApplyPreset={vi.fn()}
      />
    )
    const drill = screen.getByRole('button', { name: 'Drill Weak Chords' })
    expect(drill).toBeDisabled()
  })

  it('Drill Weak Chords button is enabled when at least one weak chord exists', () => {
    render(
      <ChordSetPanel
        toggled={[]}
        stats={buildWeakStats()}
        onToggleChord={vi.fn()}
        onApplyPreset={vi.fn()}
      />
    )
    const drill = screen.getByRole('button', { name: 'Drill Weak Chords' })
    expect(drill).not.toBeDisabled()
  })

  it('clicking the (I, maj) toggle cell calls onToggleChord with that chord', async () => {
    const onToggleChord = vi.fn()
    const user = userEvent.setup()
    render(
      <ChordSetPanel
        toggled={[]}
        stats={emptyStatsStore()}
        onToggleChord={onToggleChord}
        onApplyPreset={vi.fn()}
      />
    )
    const cell = screen.getByTestId('cell-I-maj')
    await user.click(cell)
    expect(onToggleChord).toHaveBeenCalledTimes(1)
    expect(onToggleChord).toHaveBeenCalledWith({ degree: 'I', quality: 'maj', inversion: 0 })
  })

  it('does NOT render a cell for (vii°, sus2) — sus2 not in DEGREE_ALLOWED_QUALITIES[vii°]', () => {
    render(
      <ChordSetPanel
        toggled={[]}
        stats={emptyStatsStore()}
        onToggleChord={vi.fn()}
        onApplyPreset={vi.fn()}
      />
    )
    expect(screen.queryByTestId('cell-vii°-sus2')).not.toBeInTheDocument()
  })

  it("renders 'X chords selected' counter reflecting toggled.length", () => {
    const toggled = [I_MAJ, V_MAJ, VI_MIN, IV_MAJ]
    render(
      <ChordSetPanel
        toggled={toggled}
        stats={emptyStatsStore()}
        onToggleChord={vi.fn()}
        onApplyPreset={vi.fn()}
      />
    )
    expect(screen.getByText('4 chords selected')).toBeInTheDocument()
  })

  it('inversion sub-toggle chips appear ONLY when the (degree, quality) root is toggled on; clicking inv 1 chip emits inversion 1 chord', async () => {
    const onToggleChord = vi.fn()
    const user = userEvent.setup()

    // First render: I_MAJ is NOT toggled — chip should not exist
    const { rerender } = render(
      <ChordSetPanel
        toggled={[]}
        stats={emptyStatsStore()}
        onToggleChord={onToggleChord}
        onApplyPreset={vi.fn()}
      />
    )
    expect(screen.queryByTestId('chip-I-maj-1')).not.toBeInTheDocument()

    // Re-render with I_MAJ toggled on — chips for inversions 1 and 2 should appear (MAX_INVERSION['maj']===2)
    rerender(
      <ChordSetPanel
        toggled={[I_MAJ]}
        stats={emptyStatsStore()}
        onToggleChord={onToggleChord}
        onApplyPreset={vi.fn()}
      />
    )
    expect(screen.getByTestId('chip-I-maj-1')).toBeInTheDocument()
    expect(screen.getByTestId('chip-I-maj-2')).toBeInTheDocument()

    await user.click(screen.getByTestId('chip-I-maj-1'))
    expect(onToggleChord).toHaveBeenCalledWith({ degree: 'I', quality: 'maj', inversion: 1 })
  })
})
