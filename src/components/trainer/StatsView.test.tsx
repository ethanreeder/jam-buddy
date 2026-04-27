import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StatsView, accuracyColor } from './StatsView'
import { emptyStatsStore, recordOutcome, type StatsStore } from '../../training/stats'
import type { Chord } from '../../training/chordVocab'

// ─── Test fixtures ────────────────────────────────────────────────────────────

const C_I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const C_V_DOM7: Chord = { degree: 'V', quality: 'dom7', inversion: 0 }
const C_VI_MIN: Chord = { degree: 'vi', quality: 'min', inversion: 0 }
const C_IV_MAJ: Chord = { degree: 'IV', quality: 'maj', inversion: 0 }

// ─── Tests ────────────────────────────────────────────────────────────────────

afterEach(() => {
  vi.restoreAllMocks()
})

describe('accuracyColor', () => {
  it('returns desaturated zinc when exposures < 8', () => {
    expect(accuracyColor(0, 0)).toBe('bg-zinc-700 text-zinc-500')
    expect(accuracyColor(7, 7)).toBe('bg-zinc-700 text-zinc-500')   // 100% but only 7 exposures
    expect(accuracyColor(0, 5)).toBe('bg-zinc-700 text-zinc-500')   // 0% but only 5 exposures
  })

  it('returns red when accuracy < 50% and exposures >= 8', () => {
    expect(accuracyColor(3, 8)).toBe('bg-red-600 text-white')      // 37.5% with 8 exposures
    expect(accuracyColor(4, 10)).toBe('bg-red-600 text-white')     // 40%
    expect(accuracyColor(0, 8)).toBe('bg-red-600 text-white')      // 0%
  })

  it('returns yellow when 50% <= accuracy < 75%', () => {
    expect(accuracyColor(4, 8)).toBe('bg-yellow-500 text-zinc-900')  // exactly 50%
    expect(accuracyColor(7, 10)).toBe('bg-yellow-500 text-zinc-900') // 70%
    expect(accuracyColor(11, 16)).toBe('bg-yellow-500 text-zinc-900') // 68.75%
  })

  it('returns green when accuracy >= 75%', () => {
    expect(accuracyColor(6, 8)).toBe('bg-green-600 text-white')   // exactly 75%
    expect(accuracyColor(8, 10)).toBe('bg-green-600 text-white')  // 80%
    expect(accuracyColor(12, 12)).toBe('bg-green-600 text-white') // 100%
  })

  it('boundary: exactly 8 exposures and exactly 50% transitions zinc -> yellow', () => {
    expect(accuracyColor(3, 8)).toBe('bg-red-600 text-white')     // 37.5%
    expect(accuracyColor(4, 8)).toBe('bg-yellow-500 text-zinc-900') // 50% (>=50)
    expect(accuracyColor(6, 8)).toBe('bg-green-600 text-white')    // 75% (>=75)
  })
})

describe('StatsView', () => {
  it('Test 3: empty stats renders empty-state copy', () => {
    render(<StatsView stats={emptyStatsStore()} onReset={vi.fn()} />)
    expect(screen.getByText(/No weak chords yet — keep practicing\./i)).toBeInTheDocument()
  })

  it('Test 1: heatmap renders one cell per exposed (degree, quality) pair with correct colors', () => {
    // Build 3 distinct chords with different exposure profiles
    let s: StatsStore = emptyStatsStore()
    // 1) I:maj — 5 exposures (under-exposed → desaturated zinc)
    for (let i = 0; i < 5; i++) s = recordOutcome(s, C_I_MAJ, true)
    // 2) V:dom7 — 10 exposures, 4 correct → 40% accuracy → red
    for (let i = 0; i < 10; i++) s = recordOutcome(s, C_V_DOM7, i < 4)
    // 3) vi:min — 12 exposures, 12 correct → 100% accuracy → green
    for (let i = 0; i < 12; i++) s = recordOutcome(s, C_VI_MIN, true)

    const { container } = render(<StatsView stats={s} onReset={vi.fn()} />)
    const heatmap = container.querySelector('[data-testid="heatmap"]')
    expect(heatmap).not.toBeNull()
    // 3 cells (one per exposed chord pair)
    const cells = container.querySelectorAll('[data-testid="heatmap-cell"]')
    expect(cells.length).toBe(3)

    // Find each by their label and check class
    const allCellHTML = Array.from(cells).map(c => c.outerHTML).join('\n')
    expect(allCellHTML).toMatch(/bg-zinc-700/)   // under-exposed cell
    expect(allCellHTML).toMatch(/bg-red-600/)    // 40% red cell
    expect(allCellHTML).toMatch(/bg-green-600/)  // 100% green cell
  })

  it('Test 4: weak list shows chord labels for chords returned by weakChords()', () => {
    let s: StatsStore = emptyStatsStore()
    // V:dom7 — 8 exposures, 4 correct → 50% < default 75% threshold → weak
    for (let i = 0; i < 8; i++) s = recordOutcome(s, C_V_DOM7, i < 4)
    // IV:maj — 8 exposures, 5 correct → 62.5% < 75% → weak
    for (let i = 0; i < 8; i++) s = recordOutcome(s, C_IV_MAJ, i < 5)
    // I:maj — 8 exposures, 8 correct → 100% → not weak
    for (let i = 0; i < 8; i++) s = recordOutcome(s, C_I_MAJ, true)

    const { container } = render(<StatsView stats={s} onReset={vi.fn()} />)
    // chordLabel(V:dom7:0) === 'V7'  ;  chordLabel(IV:maj:0) === 'IV'
    // Heatmap cells AND weak-list items both render these labels — scope query
    // to the weak-list <ul> so we assert specifically the weak-list contents.
    const weakList = container.querySelector('ul')
    expect(weakList).not.toBeNull()
    const weakItems = Array.from(weakList!.querySelectorAll('li')).map(li => li.textContent)
    expect(weakItems).toContain('V7')
    expect(weakItems).toContain('IV')
    // I:maj at 100% is not weak — should not appear in weak-list
    expect(weakItems).not.toContain('I')
    // No empty-state copy
    expect(screen.queryByText(/No weak chords yet/i)).not.toBeInTheDocument()
  })

  // Test 5 — Reset confirm = TRUE: onReset called
  it('Test 5: Reset button — confirm TRUE invokes onReset', async () => {
    const user = userEvent.setup()
    const onReset = vi.fn()
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(true)
    render(<StatsView stats={emptyStatsStore()} onReset={onReset} />)
    await user.click(screen.getByRole('button', { name: /reset/i }))
    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  // Test 6 — Reset confirm = FALSE: onReset NOT called (mandatory must-have)
  it('Test 6: Reset button — confirm FALSE does NOT invoke onReset', async () => {
    const user = userEvent.setup()
    const onReset = vi.fn()
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    render(<StatsView stats={emptyStatsStore()} onReset={onReset} />)
    await user.click(screen.getByRole('button', { name: /reset/i }))
    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(onReset).not.toHaveBeenCalled()
  })
})
