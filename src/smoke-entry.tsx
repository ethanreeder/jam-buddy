/**
 * Smoke test harness entry point — NOT imported by src/main.tsx or App.tsx.
 * Loaded only via /smoke/ in dev server (Vite multi-page input).
 * Exposes window.__sampler for Playwright-driven smoke tests.
 */

import React, { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import * as Tone from 'tone'
import { useSamplerEngine } from './hooks/useSamplerEngine'

// Extend window type for harness globals
declare global {
  interface Window {
    __sampler: {
      load(instrument: 'piano' | 'guitar'): Promise<void>
      playOne(): void
      playProgression(): Promise<void>
      replay(): Promise<void>
      snapshot(): { status: string; error: string | null; currentInstrument: string | null }
      toneState(): string
    }
  }
}

const C_MAJOR = ['C3', 'E3', 'G3']
const I_IV_V_I = [
  { notes: ['C3', 'E3', 'G3'], bars: 1 },
  { notes: ['F3', 'A3', 'C4'], bars: 1 },
  { notes: ['G3', 'B3', 'D4'], bars: 1 },
  { notes: ['C3', 'E3', 'G3'], bars: 1 },
]

function SmokeHarness() {
  const engine = useSamplerEngine()

  // Wire window.__sampler on every render (so references stay fresh)
  useEffect(() => {
    window.__sampler = {
      load: async (instrument: 'piano' | 'guitar') => {
        await Tone.start()
        return engine.loadInstrument(instrument)
      },
      playOne: () => {
        engine.playChord(C_MAJOR, 1)
      },
      playProgression: async () => {
        await engine.playProgression(I_IV_V_I, 120, () => {})
      },
      replay: async () => {
        await engine.playProgression(I_IV_V_I, 120, () => {})
      },
      snapshot: () => ({
        status: engine.status,
        error: engine.error,
        currentInstrument: engine.currentInstrument,
      }),
      toneState: () => Tone.context.state,
    }
  })

  return (
    <div style={{ fontFamily: 'monospace', padding: '20px', background: '#111', color: '#eee', minHeight: '100vh' }}>
      <h1 style={{ fontSize: '18px', marginBottom: '16px' }}>Music Buddy — Smoke Harness</h1>

      <div style={{ marginBottom: '16px', padding: '8px', background: '#222', borderRadius: '4px' }}>
        <div>Status: <span id="status" style={{ color: engine.status === 'ready' ? '#4f4' : engine.status === 'error' ? '#f44' : '#fa4' }}>{engine.status}</span></div>
        <div>Instrument: <span id="instrument">{engine.currentInstrument ?? 'none'}</span></div>
        <div>Error: <span id="error">{engine.error ?? 'none'}</span></div>
        <div>Tone.context.state: <span id="ctx-state">{Tone.context.state}</span></div>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button
          id="btn-load-piano"
          onClick={async () => {
            await Tone.start()
            await engine.loadInstrument('piano')
          }}
          style={{ padding: '8px 16px', background: '#335', border: '1px solid #559', borderRadius: '4px', color: '#eef', cursor: 'pointer' }}
        >
          Load Piano
        </button>

        <button
          id="btn-load-guitar"
          onClick={async () => {
            await Tone.start()
            await engine.loadInstrument('guitar')
          }}
          style={{ padding: '8px 16px', background: '#353', border: '1px solid #595', borderRadius: '4px', color: '#efe', cursor: 'pointer' }}
        >
          Load Guitar
        </button>

        <button
          id="btn-play-chord"
          onClick={() => {
            engine.playChord(C_MAJOR, 1)
          }}
          style={{ padding: '8px 16px', background: '#533', border: '1px solid #955', borderRadius: '4px', color: '#fee', cursor: 'pointer' }}
        >
          Play Chord
        </button>

        <button
          id="btn-replay"
          onClick={() => {
            engine.playProgression(I_IV_V_I, 120, () => {})
          }}
          style={{ padding: '8px 16px', background: '#553', border: '1px solid #995', borderRadius: '4px', color: '#ffe', cursor: 'pointer' }}
        >
          Replay Progression
        </button>
      </div>

      <div style={{ marginTop: '20px', fontSize: '12px', color: '#666' }}>
        <div>window.__sampler is {typeof window.__sampler !== 'undefined' ? 'READY' : 'NOT YET READY'}</div>
        <div>Open DevTools console: window.__sampler.snapshot()</div>
      </div>
    </div>
  )
}

const root = document.getElementById('smoke-root')
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <SmokeHarness />
    </React.StrictMode>
  )
}
