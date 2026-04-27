/**
 * Phase 2 sampler hook — implementation from plan 02-02.
 * DO NOT modify useAudioEngine.ts (AUDIO-06).
 *
 * Architecture: SamplerEngineCore class holds all orchestration logic so tests
 * can operate without React (@testing-library/react not needed). The useSamplerEngine
 * React adapter is a thin wrapper: useRef holds the Core instance, useState({})
 * forces re-render via the Core's onChange callback, useEffect disposes on unmount.
 */

import { useRef, useState, useEffect } from 'react'
import * as Tone from 'tone'
import { pickInstrumentManifest } from '../training/samples'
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

// ---------------------------------------------------------------------------
// Pure helper — exported for direct unit testing
// ---------------------------------------------------------------------------

/**
 * Converts voiced chords array to Tone.Part event objects with cumulative
 * measure-position timestamps.
 */
export function buildPartEvents(
  voicedChords: { notes: string[]; bars: number }[]
): { time: string; index: number; notes: string[]; bars: number }[] {
  let m = 0
  return voicedChords.map((vc, i) => {
    const evt = { time: `${m}m`, index: i, notes: vc.notes, bars: vc.bars }
    m += vc.bars
    return evt
  })
}

// ---------------------------------------------------------------------------
// SamplerEngineCore — exported class for direct unit testing without React
// ---------------------------------------------------------------------------

export class SamplerEngineCore {
  status: SamplerStatus = 'idle'
  error: string | null = null
  currentInstrument: Instrument | null = null

  private sampler: Tone.Sampler | null = null
  // Monotonic counter for instrument-switch abort (AUDIO-04).
  // Only the onload/onerror that captures the matching generation commits state.
  private loadGeneration = 0
  private activePart: Tone.Part<{ time: string; index: number; notes: string[]; bars: number }> | null = null
  private readonly onChange: () => void

  constructor(onChange: () => void) {
    this.onChange = onChange
  }

  /**
   * Lazily constructs a Tone.Sampler for the given instrument.
   * Sets status idle → loading → ready (on onload) or → error (on onerror).
   *
   * NOTE: AudioContext unlock (via the tone library's start function) is
   * intentionally NOT called here — it must be invoked by the consumer's Play
   * handler before calling loadInstrument() or any play path, to satisfy the
   * iOS user-gesture AudioContext resume requirement (CONTEXT.md; AUDIO-03).
   *
   * If a newer loadInstrument() call arrives before this onload fires, the
   * stale onload silently disposes its sampler without committing state.
   * The stale Promise returned to the original caller will never resolve or
   * reject — this is intentional; callers must not await the previous
   * loadInstrument promise after initiating a new load.
   */
  async loadInstrument(instrument: Instrument): Promise<void> {
    // Increment generation — captures this load's identity in the closure below
    const generation = ++this.loadGeneration

    // Transition to loading state
    this.status = 'loading'
    this.error = null
    this.onChange()

    // Plan 05-02 DP-2: pick MP3 fallback on Safari/WebKit; OGG everywhere else.
    const manifest = pickInstrumentManifest(instrument)

    return new Promise<void>((resolve, reject) => {
      const sampler = new Tone.Sampler({
        urls: manifest.urls,
        baseUrl: manifest.baseUrl,
        onload: () => {
          // Stale load check (AUDIO-04): a newer loadInstrument call supersedes this one
          if (this.loadGeneration !== generation) {
            sampler.dispose()
            return  // do NOT commit state; the newer load owns state
          }
          // Dispose previous sampler if any
          if (this.sampler && this.sampler !== sampler) {
            this.sampler.dispose()
          }
          this.sampler = sampler
          this.status = 'ready'
          this.currentInstrument = instrument
          this.onChange()
          resolve()
        },
        onerror: (err: Error) => {
          // Stale load check: ignore onerror from superseded loads
          if (this.loadGeneration !== generation) {
            sampler.dispose()
            return
          }
          this.status = 'error'
          this.error = err.message
          this.onChange()
          reject(err)
        },
      }).toDestination()
    })
  }

  /**
   * Plays a single chord immediately.
   * Lookhead set per call to match useAudioEngine pattern.
   */
  playChord(notes: string[], durationBars: number, time?: Tone.Unit.Time): void {
    if (!this.sampler || this.status !== 'ready') return
    Tone.getTransport().stop()
    Tone.getTransport().cancel()
    // Increase lookahead to 300ms — ensures first event queued in time (mirrors useAudioEngine)
    Tone.getContext().lookAhead = 0.3
    this.sampler.triggerAttackRelease(notes, `${durationBars}m`, time)
  }

  /**
   * Plays a chord progression using Tone.Part.
   *
   * Replay pop mitigation (AUDIO-05 / PITFALLS #3):
   *   1. releaseAll() to stop any still-sounding voices
   *   2. Transport stop + cancel to clear stale scheduled events
   *   3. 50ms silence gap (setTimeout) — allows release envelope to flatten
   *      below audible threshold before new voices start
   *
   * onChordStart routes through Tone.getDraw().schedule (Pitfall 4) so
   * React state updates happen in the animation frame closest to audio time,
   * never ahead of audio.
   */
  async playProgression(
    voicedChords: { notes: string[]; bars: number }[],
    tempo: number,
    onChordStart: (index: number) => void,
  ): Promise<void> {
    if (!this.sampler || this.status !== 'ready') return

    // Replay pop mitigation — release all active voices first
    this.sampler.releaseAll()
    Tone.getTransport().stop()
    Tone.getTransport().cancel()

    // Dispose stale Part if any
    if (this.activePart) {
      this.activePart.dispose()
      this.activePart = null
    }

    // 50ms silence gap (PITFALLS #3 — replay pop mitigation)
    // Prevents gain-envelope collision clicks when rapidly replaying
    await new Promise<void>(resolve => setTimeout(resolve, 50))

    // Increase lookahead to 300ms (mirrors useAudioEngine pattern)
    Tone.getContext().lookAhead = 0.3

    const events = buildPartEvents(voicedChords)
    const sampler = this.sampler  // capture for Part callback closure

    this.activePart = new Tone.Part<typeof events[number]>((time, evt) => {
      sampler.triggerAttackRelease(evt.notes, `${evt.bars}m`, time)
      // Route onChordStart through Tone.Draw to sync with audio frame (Pitfall 4)
      Tone.getDraw().schedule(() => { onChordStart(evt.index) }, time)
    }, events)

    this.activePart.start(0)
    Tone.getTransport().bpm.value = tempo
    Tone.getTransport().start('+0.1')
  }

  /**
   * Releases all active sampler voices (forwarded to Tone.Sampler.releaseAll).
   */
  releaseAll(): void {
    this.sampler?.releaseAll()
  }

  /**
   * Tears down all Tone.js resources and resets state to idle.
   * Called on React hook unmount via useEffect cleanup.
   */
  dispose(): void {
    Tone.getTransport().stop()
    Tone.getTransport().cancel()
    if (this.activePart) {
      this.activePart.dispose()
      this.activePart = null
    }
    if (this.sampler) {
      this.sampler.dispose()
      this.sampler = null
    }
    this.status = 'idle'
    this.error = null
    this.currentInstrument = null
    this.onChange()
  }
}

// ---------------------------------------------------------------------------
// useSamplerEngine — React adapter (thin wrapper over SamplerEngineCore)
// ---------------------------------------------------------------------------

/**
 * React hook exposing the SamplerEngine contract.
 * useRef holds a SamplerEngineCore instance. useState({}) is bumped by the
 * Core's onChange callback to trigger re-render whenever status/error change.
 * useEffect disposes the Core on unmount.
 *
 * NOTE: AudioContext unlock (tone library's start function) must be called by
 * the consumer before calling loadInstrument() or any play method —
 * iOS AudioContext gesture requirement.
 */
export function useSamplerEngine(): SamplerEngine {
  const [, forceRender] = useState({})
  const coreRef = useRef<SamplerEngineCore | null>(null)

  // Lazily initialize the core (stable across renders)
  if (!coreRef.current) {
    coreRef.current = new SamplerEngineCore(() => forceRender({}))
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      coreRef.current?.dispose()
    }
  }, [])

  const core = coreRef.current

  // Plan 05-02 DP-1: expose status/error/currentInstrument as getters so the
  // wrapper, even if its object identity is captured by a downstream consumer
  // (e.g. TrainerCore.sampler), reflects the live SamplerEngineCore state on
  // every property read. Closes the headless-only stale-snapshot race where
  // play() resumed after `await loadInstrument()` and read a frozen 'loading'.
  return {
    get status() {
      return core.status
    },
    get error() {
      return core.error
    },
    get currentInstrument() {
      return core.currentInstrument
    },
    loadInstrument: (instrument) => core.loadInstrument(instrument),
    playChord: (notes, durationBars, time) => core.playChord(notes, durationBars, time),
    playProgression: (voicedChords, tempo, onChordStart) =>
      core.playProgression(voicedChords, tempo, onChordStart),
    releaseAll: () => core.releaseAll(),
    dispose: () => core.dispose(),
  }
}
