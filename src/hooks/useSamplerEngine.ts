/**
 * Phase 2 sampler hook — scaffold from plan 02-01. Implementation in plan 02-02.
 * DO NOT modify useAudioEngine.ts (AUDIO-06).
 */

import { useRef, useState, useCallback, useEffect } from 'react'
import * as Tone from 'tone'
import { SAMPLE_MANIFESTS } from '../training/samples'
import type { Instrument } from '../training/samples'

export type { Instrument } from '../training/samples'

export type SamplerStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface SamplerEngine {
  status: SamplerStatus
  error: string | null
  currentInstrument: Instrument | null
  loadInstrument(instrument: Instrument): Promise<void>
  playChord(notes: string[], durationBars: number, time?: Tone.Unit.Time): void
  playProgression(
    voicedChords: { notes: string[]; bars: number }[],
    tempo: number,
    onChordStart: (index: number) => void
  ): Promise<void>
  releaseAll(): void
  dispose(): void
}

export function useSamplerEngine(): SamplerEngine {
  const samplerRef = useRef<Tone.Sampler | null>(null)
  const loadGenerationRef = useRef<number>(0)
  const [status, setStatus] = useState<SamplerStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [currentInstrument, setCurrentInstrument] = useState<Instrument | null>(null)

  // Suppress unused-variable warnings — these refs/state are consumed by the
  // implementation in plan 02-02; stubs reference them to keep TypeScript happy.
  void SAMPLE_MANIFESTS
  void setStatus
  void setError
  void setCurrentInstrument
  void loadGenerationRef

  const loadInstrument = useCallback(async (_instrument: Instrument): Promise<void> => {
    throw new Error('not implemented — plan 02-02')
  }, [])

  const playChord = useCallback(
    (_notes: string[], _durationBars: number, _time?: Tone.Unit.Time): void => {
      throw new Error('not implemented — plan 02-02')
    },
    []
  )

  const playProgression = useCallback(
    async (
      _voicedChords: { notes: string[]; bars: number }[],
      _tempo: number,
      _onChordStart: (index: number) => void
    ): Promise<void> => {
      throw new Error('not implemented — plan 02-02')
    },
    []
  )

  const releaseAll = useCallback((): void => {
    throw new Error('not implemented — plan 02-02')
  }, [])

  const dispose = useCallback((): void => {
    throw new Error('not implemented — plan 02-02')
  }, [])

  // Cleanup on unmount — no-op in scaffold; plan 02-02 adds sampler disposal
  useEffect(() => {
    return () => {
      samplerRef.current?.dispose()
      samplerRef.current = null
    }
  }, [])

  return {
    status,
    error,
    currentInstrument,
    loadInstrument,
    playChord,
    playProgression,
    releaseAll,
    dispose,
  }
}
