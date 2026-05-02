/**
 * ChordPlayer component tests — focus on the new instrument toggle UI
 * (Plan 06-3 task 3) and the persistence wiring (Plan 06-3 task 2).
 *
 * Audio is mocked at the useAudioEngine module level so we can assert exactly
 * what the component passes into start() without spinning up Tone.js.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// ─── localStorage shim ───────────────────────────────────────────────────────
// jsdom 25 in this vitest config doesn't ship a working Storage on
// globalThis.localStorage — we install a real Map-backed Storage so the
// component's persistence layer can read/write as it would in the browser.

function installStorageShim(): void {
  const store = new Map<string, string>()
  const shim: Storage = {
    get length() { return store.size },
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)) },
    removeItem: (k: string) => { store.delete(k) },
    clear: () => { store.clear() },
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: shim,
    writable: true,
    configurable: true,
  })
}
installStorageShim()

// ─── useAudioEngine mock ─────────────────────────────────────────────────────

const audioState = vi.hoisted(() => ({
  start: vi.fn().mockResolvedValue(undefined),
  stop: vi.fn(),
  setVolume: vi.fn(),
  setTempo: vi.fn(),
  loadInstrument: vi.fn().mockResolvedValue(undefined),
  status: 'idle' as 'idle' | 'loading' | 'ready' | 'error',
  error: null as string | null,
  currentInstrument: null as 'piano' | 'guitar' | null,
}))

vi.mock('../hooks/useAudioEngine', () => ({
  useAudioEngine: () => audioState,
}))

// ─── useMetronome mock ───────────────────────────────────────────────────────

vi.mock('../hooks/useMetronome', () => ({
  useMetronome: () => ({
    enable: vi.fn().mockResolvedValue(undefined),
    disable: vi.fn(),
  }),
}))

import { ChordPlayer } from './ChordPlayer'

beforeEach(() => {
  audioState.start.mockClear()
  audioState.stop.mockClear()
  audioState.setVolume.mockClear()
  audioState.setTempo.mockClear()
  audioState.loadInstrument.mockClear()
  audioState.status = 'idle'
  audioState.error = null
  audioState.currentInstrument = null
  localStorage.clear()
})

describe('Instrument toggle', () => {
  it('renders Piano and Guitar buttons in an aria-labeled group', () => {
    render(<ChordPlayer />)
    const group = screen.getByRole('group', { name: /instrument/i })
    expect(within(group).getByRole('button', { name: 'Piano' })).toBeInTheDocument()
    expect(within(group).getByRole('button', { name: 'Guitar' })).toBeInTheDocument()
  })

  it('defaults to Piano selected', () => {
    render(<ChordPlayer />)
    const group = screen.getByRole('group', { name: /instrument/i })
    const pianoBtn = within(group).getByRole('button', { name: 'Piano' })
    const guitarBtn = within(group).getByRole('button', { name: 'Guitar' })
    expect(pianoBtn.className).toContain('bg-indigo-600')
    expect(guitarBtn.className).not.toContain('bg-indigo-600')
  })

  it('clicking Guitar selects guitar (highlight moves)', async () => {
    const user = userEvent.setup()
    render(<ChordPlayer />)
    const group = screen.getByRole('group', { name: /instrument/i })
    const guitarBtn = within(group).getByRole('button', { name: 'Guitar' })
    await user.click(guitarBtn)
    expect(guitarBtn.className).toContain('bg-indigo-600')
    const pianoBtn = within(group).getByRole('button', { name: 'Piano' })
    expect(pianoBtn.className).not.toContain('bg-indigo-600')
  })

  it('eagerly calls loadInstrument when toggling instrument', async () => {
    const user = userEvent.setup()
    render(<ChordPlayer />)
    // Initial mount triggers loadInstrument('piano') via the effect.
    audioState.loadInstrument.mockClear()
    const group = screen.getByRole('group', { name: /instrument/i })
    await user.click(within(group).getByRole('button', { name: 'Guitar' }))
    expect(audioState.loadInstrument).toHaveBeenCalledWith('guitar')
  })

  it('passes the selected instrument to start()', async () => {
    const user = userEvent.setup()
    render(<ChordPlayer />)
    const group = screen.getByRole('group', { name: /instrument/i })
    await user.click(within(group).getByRole('button', { name: 'Guitar' }))

    // Click Play on the floating transport
    const playBtn = screen.getByTitle(/play \/ pause/i)
    await act(async () => { await user.click(playBtn) })

    expect(audioState.start).toHaveBeenCalled()
    const arg = audioState.start.mock.calls[0][0]
    expect(arg.instrument).toBe('guitar')
  })

  it('preloads the default piano instrument on mount', () => {
    render(<ChordPlayer />)
    expect(audioState.loadInstrument).toHaveBeenCalledWith('piano')
  })
})

describe('Persistence: instrument round-trips through localStorage', () => {
  it('selecting guitar writes instrument: "guitar" to the saved pattern', async () => {
    const user = userEvent.setup()
    render(<ChordPlayer />)
    const group = screen.getByRole('group', { name: /instrument/i })
    await user.click(within(group).getByRole('button', { name: 'Guitar' }))
    // Auto-save debounce is 600 ms — wait long enough for it to flush.
    await new Promise(resolve => setTimeout(resolve, 800))
    const stored = JSON.parse(localStorage.getItem('jam-buddy-patterns') ?? '[]')
    expect(stored.length).toBeGreaterThan(0)
    expect(stored[0].state.instrument).toBe('guitar')
  })

  it('legacy pattern without instrument loads as piano on restore', () => {
    // Seed localStorage with a pre-instrument blob.
    const legacyId = 'legacy-1'
    localStorage.setItem('jam-buddy-current-id', legacyId)
    localStorage.setItem('jam-buddy-patterns', JSON.stringify([{
      id: legacyId,
      name: 'Legacy',
      savedAt: 1700000000000,
      state: {
        sections: [{ id: 's', name: 'A', progression: '1-4', barCounts: [1, 1], repeats: 1 }],
        selectedKey: 'C',
        keyMode: 'specific',
        tempo: 100,
        timeSignature: '4/4',
        volume: 80,
        octave: 4,
        chordType: 'triad',
        // NO instrument
      },
    }]))

    render(<ChordPlayer />)
    const group = screen.getByRole('group', { name: /instrument/i })
    const pianoBtn = within(group).getByRole('button', { name: 'Piano' })
    expect(pianoBtn.className).toContain('bg-indigo-600')
  })
})

describe('Loading + error UX', () => {
  it('disables Play and shows a loading hint when status is "loading"', () => {
    audioState.status = 'loading'
    render(<ChordPlayer />)
    const playBtn = screen.getByTestId('play-button') as HTMLButtonElement
    expect(playBtn.disabled).toBe(true)
    expect(screen.getByTestId('audio-loading')).toHaveTextContent(/loading piano/i)
  })

  it('Play title swaps to "Loading samples…" while loading', () => {
    audioState.status = 'loading'
    render(<ChordPlayer />)
    const playBtn = screen.getByTestId('play-button')
    expect(playBtn.getAttribute('title')).toMatch(/loading samples/i)
  })

  it('does NOT call start() when Play is clicked during loading', async () => {
    audioState.status = 'loading'
    const user = userEvent.setup()
    render(<ChordPlayer />)
    // The button is disabled — userEvent respects disabled. Click anyway via fireEvent fallback.
    const playBtn = screen.getByTestId('play-button')
    await user.click(playBtn)
    expect(audioState.start).not.toHaveBeenCalled()
  })

  it('renders the engine error message verbatim', () => {
    audioState.status = 'error'
    audioState.error = 'CDN 404: guitar samples unreachable'
    render(<ChordPlayer />)
    const errorEl = screen.getByTestId('audio-error')
    expect(errorEl).toHaveTextContent('CDN 404: guitar samples unreachable')
  })

  it('does not render the error block when error is null', () => {
    audioState.status = 'idle'
    audioState.error = null
    render(<ChordPlayer />)
    expect(screen.queryByTestId('audio-error')).toBeNull()
  })

  it('rolls isPlaying back to false when start() rejects', async () => {
    audioState.start.mockRejectedValueOnce(new Error('load died'))
    const user = userEvent.setup()
    render(<ChordPlayer />)
    const playBtn = screen.getByTestId('play-button')
    await act(async () => { await user.click(playBtn) })
    // After the rejection settles, isPlaying flips back so the icon is ▶ (not ⏹)
    expect(playBtn.textContent).toBe('▶')
  })
})
