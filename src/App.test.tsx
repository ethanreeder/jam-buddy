// src/App.test.tsx — Plan 05-01 Task 2.
//
// Composition test for the renderMode switch. Heavy mode children are mocked
// (Tone.js / sample manifests / useTrainer all bypassed) so we can assert
// click-to-route behavior in jsdom without booting the real audio stack.
// Mocks are declared with vi.mock at module-top BEFORE the App import so they
// hoist correctly — same pattern used in src/components/ChordTrainer.test.tsx.

import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('./components/ChordPlayer', () => ({
  ChordPlayer: () => <h1>Chord Player Mock</h1>,
}))
vi.mock('./components/Metronome', () => ({
  Metronome: () => <h1>Metronome Mock</h1>,
}))
vi.mock('./components/ScaleExplorer', () => ({
  ScaleExplorer: () => <h1>Scale Explorer Mock</h1>,
}))
vi.mock('./components/ChordTrainer', () => ({
  ChordTrainer: () => <h1>Chord Trainer</h1>,
}))

import App from './App'

describe('App', () => {
  it('renders ChordTrainer by default (Plan 06-2 Item 2 — initial mode = chord-trainer)', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /Chord Trainer/i })).toBeInTheDocument()
  })

  it('clicking "Chord Trainer" routes to <ChordTrainer /> (regression)', async () => {
    const user = userEvent.setup()
    render(<App />)
    // Start by leaving default mode then re-clicking Chord Trainer to confirm wiring
    await user.click(screen.getByRole('button', { name: /Metronome/i }))
    await user.click(screen.getByRole('button', { name: /Chord Trainer/i }))
    expect(screen.getByRole('heading', { name: /Chord Trainer/i })).toBeInTheDocument()
  })

  it('clicking "Metronome" routes to <Metronome /> (regression)', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /Metronome/i }))
    expect(screen.getByRole('heading', { name: /Metronome Mock/i })).toBeInTheDocument()
  })

  it('clicking "Scale Explorer" routes to <ScaleExplorer /> (regression)', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /Scale Explorer/i }))
    expect(screen.getByRole('heading', { name: /Scale Explorer Mock/i })).toBeInTheDocument()
  })

  it('clicking "Chord Player" routes to <ChordPlayer /> (regression)', async () => {
    const user = userEvent.setup()
    render(<App />)
    // Start by leaving default mode then re-clicking the entry to confirm wiring
    await user.click(screen.getByRole('button', { name: /Metronome/i }))
    await user.click(screen.getByRole('button', { name: /Chord Player/i }))
    expect(screen.getByRole('heading', { name: /Chord Player Mock/i })).toBeInTheDocument()
  })
})
