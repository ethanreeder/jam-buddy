// src/components/Sidebar.test.tsx — Plan 05-01 Task 1.
//
// Asserts all 4 nav items render, click wiring fires onModeChange with the
// correct Mode id (regression for the existing 3 + the new 'chord-trainer'),
// and active-mode styling applies the locked `bg-indigo-600` class.

import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Sidebar } from './Sidebar'
import type { Mode } from '../types'

describe('Sidebar', () => {
  it('renders all 4 nav items by accessible name', () => {
    render(<Sidebar activeMode="chord-player" onModeChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: /Chord Player/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Metronome/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Scale Explorer/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Chord Trainer/i })).toBeInTheDocument()
  })

  it('clicking "Chord Trainer" calls onModeChange("chord-trainer")', async () => {
    const onModeChange = vi.fn<(mode: Mode) => void>()
    const user = userEvent.setup()
    render(<Sidebar activeMode="chord-player" onModeChange={onModeChange} />)
    await user.click(screen.getByRole('button', { name: /Chord Trainer/i }))
    expect(onModeChange).toHaveBeenCalledTimes(1)
    expect(onModeChange).toHaveBeenCalledWith('chord-trainer')
  })

  it('clicking each existing entry routes to its mode id (regression)', async () => {
    const onModeChange = vi.fn<(mode: Mode) => void>()
    const user = userEvent.setup()
    render(<Sidebar activeMode="chord-player" onModeChange={onModeChange} />)

    await user.click(screen.getByRole('button', { name: /Chord Player/i }))
    expect(onModeChange).toHaveBeenLastCalledWith('chord-player')

    await user.click(screen.getByRole('button', { name: /Metronome/i }))
    expect(onModeChange).toHaveBeenLastCalledWith('metronome')

    await user.click(screen.getByRole('button', { name: /Scale Explorer/i }))
    expect(onModeChange).toHaveBeenLastCalledWith('scale-explorer')

    expect(onModeChange).toHaveBeenCalledTimes(3)
  })

  it('applies bg-indigo-600 to the active mode button only', () => {
    render(<Sidebar activeMode="chord-trainer" onModeChange={vi.fn()} />)
    const trainerBtn = screen.getByRole('button', { name: /Chord Trainer/i })
    expect(trainerBtn.className).toContain('bg-indigo-600')

    for (const name of [/Chord Player/i, /Metronome/i, /Scale Explorer/i]) {
      const btn = screen.getByRole('button', { name })
      expect(btn.className).not.toContain('bg-indigo-600')
    }
  })
})
