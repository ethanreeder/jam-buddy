// src/components/trainer/ChordSetPanel.test.tsx — Phase 06 polish.
//
// Each (degree, quality) cell now contains 4 inversion sub-toggles (R / 1 / 2 / 3).
// Sub-toggles for inv > MAX_INVERSION[quality] render disabled.

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ChordSetPanel } from './ChordSetPanel'
import { PRESETS } from '../../training/presets'
import { emptyStatsStore, recordOutcome, type StatsStore } from '../../training/stats'
import type { Chord } from '../../training/chordVocab'

const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const I_MAJ_1: Chord = { degree: 'I', quality: 'maj', inversion: 1 }
const I_MAJ_2: Chord = { degree: 'I', quality: 'maj', inversion: 2 }
const V_MAJ: Chord = { degree: 'V', quality: 'maj', inversion: 0 }
const VI_MIN: Chord = { degree: 'vi', quality: 'min', inversion: 0 }
const IV_MAJ: Chord = { degree: 'IV', quality: 'maj', inversion: 0 }

function buildWeakStats(): StatsStore {
  let s = emptyStatsStore()
  for (let i = 0; i < 8; i++) {
    s = recordOutcome(s, I_MAJ, false)
  }
  return s
}

describe('ChordSetPanel', () => {
  it('renders one preset button per PRESETS entry', () => {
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

  it('clicking a preset without modifier calls onApplyPreset(preset, false)', async () => {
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
    await user.click(screen.getByRole('button', { name: popFoundations.name }))
    expect(onApplyPreset).toHaveBeenCalledWith(popFoundations, false)
  })

  it('shift-clicking a preset calls onApplyPreset(preset, true)', () => {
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
    fireEvent.click(screen.getByRole('button', { name: popFoundations.name }), { shiftKey: true })
    expect(onApplyPreset).toHaveBeenCalledWith(popFoundations, true)
  })

  it('Drill Weak Chords disabled when weakChords is empty', () => {
    render(
      <ChordSetPanel
        toggled={[]}
        stats={emptyStatsStore()}
        onToggleChord={vi.fn()}
        onApplyPreset={vi.fn()}
      />
    )
    expect(screen.getByRole('button', { name: 'Drill Weak Chords' })).toBeDisabled()
  })

  it('Drill Weak Chords enabled when at least one weak chord exists', () => {
    render(
      <ChordSetPanel
        toggled={[]}
        stats={buildWeakStats()}
        onToggleChord={vi.fn()}
        onApplyPreset={vi.fn()}
      />
    )
    expect(screen.getByRole('button', { name: 'Drill Weak Chords' })).not.toBeDisabled()
  })

  it("'X chords selected' counter reflects toggled.length", () => {
    render(
      <ChordSetPanel
        toggled={[I_MAJ, V_MAJ, VI_MIN, IV_MAJ]}
        stats={emptyStatsStore()}
        onToggleChord={vi.fn()}
        onApplyPreset={vi.fn()}
      />
    )
    expect(screen.getByText('4 chords selected')).toBeInTheDocument()
  })

  it('singular form when exactly 1 chord selected', () => {
    render(
      <ChordSetPanel
        toggled={[I_MAJ]}
        stats={emptyStatsStore()}
        onToggleChord={vi.fn()}
        onApplyPreset={vi.fn()}
      />
    )
    expect(screen.getByText('1 chord selected')).toBeInTheDocument()
  })

  describe('inversion sub-toggles per (degree, quality) cell', () => {
    it('renders all 4 inversion chips per cell (R / 1 / 2 / 3)', () => {
      render(
        <ChordSetPanel
          toggled={[]}
          stats={emptyStatsStore()}
          onToggleChord={vi.fn()}
          onApplyPreset={vi.fn()}
        />
      )
      // Every cell that exists renders all 4 chips (some disabled)
      expect(screen.getByTestId('chip-I-maj-0')).toBeInTheDocument()
      expect(screen.getByTestId('chip-I-maj-1')).toBeInTheDocument()
      expect(screen.getByTestId('chip-I-maj-2')).toBeInTheDocument()
      expect(screen.getByTestId('chip-I-maj-3')).toBeInTheDocument()
    })

    it('inv chip 3 is DISABLED for triads (maj has MAX_INVERSION === 2)', () => {
      render(
        <ChordSetPanel
          toggled={[]}
          stats={emptyStatsStore()}
          onToggleChord={vi.fn()}
          onApplyPreset={vi.fn()}
        />
      )
      const chip = screen.getByTestId('chip-I-maj-3')
      expect(chip).toBeDisabled()
    })

    it('inv chip 3 is ENABLED for tetrads (V dom7 has MAX_INVERSION === 3)', () => {
      render(
        <ChordSetPanel
          toggled={[]}
          stats={emptyStatsStore()}
          onToggleChord={vi.fn()}
          onApplyPreset={vi.fn()}
        />
      )
      expect(screen.getByTestId('chip-V-dom7-3')).not.toBeDisabled()
    })

    it('clicking a Root chip toggles the (degree, quality, inversion=0) chord', async () => {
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
      await user.click(screen.getByTestId('chip-I-maj-0'))
      expect(onToggleChord).toHaveBeenCalledWith(I_MAJ)
    })

    it('clicking inv 1 chip toggles the inversion-1 chord', async () => {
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
      await user.click(screen.getByTestId('chip-I-maj-1'))
      expect(onToggleChord).toHaveBeenCalledWith({ degree: 'I', quality: 'maj', inversion: 1 })
    })

    it('toggled inversion chips are styled as ON; un-toggled chips are styled as OFF', () => {
      render(
        <ChordSetPanel
          toggled={[I_MAJ, I_MAJ_1, I_MAJ_2]}
          stats={emptyStatsStore()}
          onToggleChord={vi.fn()}
          onApplyPreset={vi.fn()}
        />
      )
      // I:maj 0/1/2 ON
      expect(screen.getByTestId('chip-I-maj-0').className).toMatch(/bg-indigo-500/)
      expect(screen.getByTestId('chip-I-maj-1').className).toMatch(/bg-indigo-500/)
      expect(screen.getByTestId('chip-I-maj-2').className).toMatch(/bg-indigo-500/)
      // V:maj 0 OFF
      expect(screen.getByTestId('chip-V-maj-0').className).not.toMatch(/bg-indigo-500/)
    })

    it('cells for (degree, quality) NOT in DEGREE_ALLOWED_QUALITIES are not rendered (vii°, sus2)', () => {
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
  })
})
