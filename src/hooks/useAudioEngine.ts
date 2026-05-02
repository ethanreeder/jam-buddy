/**
 * Chord Player audio engine — Sampler-based.
 *
 * Replaces the prior Tone.PolySynth (synth triangle wave) backend with a
 * Tone.Sampler driven by the same SAMPLE_MANIFESTS infrastructure that powers
 * the Chord Trainer. Plays real piano (Salamander) or guitar (tonejs guitar
 * acoustic OGG with WebKit MP3 fallback) samples through the existing
 * Tone.Part/Transport scheduling.
 *
 * Architecture mirrors useSamplerEngine.ts, with the chord-player twist that
 * Tone.Part events are flattened from the section/repeat/barCounts model
 * (parseProgression + getChordNotes from nashville.ts) rather than a
 * pre-voiced chord array.
 *
 * Pitfalls honored:
 *   2. Mid-load instrument switch — generation counter aborts stale onloads.
 *   3. Replay pop — releaseAll + 50ms gap on re-entry while playing.
 *   4. UI sync — onChordChange routed through Tone.getDraw().schedule.
 *   AUDIO-03: Tone.start() called inside start() to satisfy iOS gesture chain.
 */

import { useRef, useState, useEffect, useCallback } from 'react'
import * as Tone from 'tone'
import { getChordNotes, parseProgression } from '../utils/nashville'
import { pickInstrumentManifest } from '../training/samples'
import type { Instrument } from '../training/samples'
import type { Section } from '../types'

export type { Instrument } from '../training/samples'

export type AudioEngineStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface ChordPartEvent {
  time: string
  si: number
  ci: number
  degree: number
  bars: number
}

// ---------------------------------------------------------------------------
// Pure helper — exported for direct unit testing.
// ---------------------------------------------------------------------------

/**
 * Flattens sections (with repeats and per-chord bar counts) into a list of
 * Tone.Part events at explicit measure-position timestamps, plus the total
 * measure offset (used as Tone.Part.loopEnd).
 *
 * Sections with empty/unparseable progressions are skipped; their bar count
 * does NOT advance the offset (matches the previous PolySynth behavior).
 */
export function buildPartEventsFromSections(
  sections: Section[],
): { events: ChordPartEvent[]; totalMeasures: number } {
  const events: ChordPartEvent[] = []
  let measureOffset = 0

  for (const [si, section] of sections.entries()) {
    const degrees = parseProgression(section.progression)
    if (degrees.length === 0) continue
    for (let r = 0; r < Math.max(1, section.repeats); r++) {
      for (const [ci, degree] of degrees.entries()) {
        const bars = section.barCounts[ci] ?? 1
        events.push({ time: `${measureOffset}m`, si, ci, degree, bars })
        measureOffset += bars
      }
    }
  }

  return { events, totalMeasures: measureOffset }
}

// ---------------------------------------------------------------------------
// AudioEngineCore — exported class for direct unit testing without React.
// ---------------------------------------------------------------------------

export interface AudioEngineStartParams {
  sections: Section[]
  key: string
  tempo: number
  timeSignature: string
  volume: number
  octave: number
  chordType: 'triad' | 'seventh'
  instrument: Instrument
  onChordChange: (si: number, ci: number) => void
}

export class AudioEngineCore {
  status: AudioEngineStatus = 'idle'
  error: string | null = null
  currentInstrument: Instrument | null = null

  private sampler: Tone.Sampler | null = null
  private loadGeneration = 0
  private activePart: Tone.Part<ChordPartEvent> | null = null
  private isPlaying = false
  private readonly onChange: () => void

  constructor(onChange: () => void) {
    this.onChange = onChange
  }

  /**
   * Loads a Tone.Sampler for the given instrument.
   *
   * Generation counter (Pitfall 2): if a newer load supersedes this one before
   * onload fires, the stale onload disposes its sampler and does NOT commit
   * state. The stale Promise never resolves/rejects — callers must not await
   * it after starting a new load.
   *
   * NOTE: AudioContext unlock (Tone.start) is intentionally NOT called here —
   * it is the consumer's responsibility (start() does it before invoking
   * loadInstrument).
   */
  async loadInstrument(instrument: Instrument): Promise<void> {
    // Reuse current sampler if instrument matches and ready.
    if (this.currentInstrument === instrument && this.status === 'ready' && this.sampler) {
      return
    }

    const generation = ++this.loadGeneration
    this.status = 'loading'
    this.error = null
    this.onChange()

    const manifest = pickInstrumentManifest(instrument)

    return new Promise<void>((resolve, reject) => {
      const sampler = new Tone.Sampler({
        urls: manifest.urls,
        baseUrl: manifest.baseUrl,
        onload: () => {
          if (this.loadGeneration !== generation) {
            sampler.dispose()
            return
          }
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
   * Starts (or restarts) playback of a section list as a looping Tone.Part.
   *
   * On re-entry while already playing (replay path):
   *   1. releaseAll() — flatten any still-sounding voices.
   *   2. Transport stop + cancel — clear stale scheduled events.
   *   3. 50 ms gap — release envelope falls below audible threshold before
   *      new voices fire (Pitfall 3).
   */
  async start(params: AudioEngineStartParams): Promise<void> {
    // Ensure sampler matches requested instrument.
    if (this.currentInstrument !== params.instrument || this.status !== 'ready') {
      await this.loadInstrument(params.instrument)
    }
    if (!this.sampler || this.status !== 'ready') return

    const sampler = this.sampler

    // Replay-pop mitigation if already playing.
    const wasPlaying = this.isPlaying
    sampler.releaseAll()
    Tone.getTransport().stop()
    Tone.getTransport().cancel()
    if (this.activePart) {
      this.activePart.dispose()
      this.activePart = null
    }
    if (wasPlaying) {
      await new Promise<void>(resolve => setTimeout(resolve, 50))
    }

    const { events, totalMeasures } = buildPartEventsFromSections(params.sections)
    if (events.length === 0) {
      this.isPlaying = false
      return
    }

    sampler.volume.value = Tone.gainToDb(params.volume / 100)
    Tone.getTransport().bpm.value = params.tempo
    const beats = Number(params.timeSignature.split('/')[0])
    Tone.getTransport().timeSignature = beats
    Tone.getContext().lookAhead = 0.3

    const onChordChange = params.onChordChange
    const key = params.key
    const octave = params.octave
    const chordType = params.chordType

    this.activePart = new Tone.Part<ChordPartEvent>((time, event) => {
      const notes = getChordNotes(key, event.degree, octave, chordType)
      sampler.triggerAttackRelease(notes, `${event.bars}m`, time)
      Tone.getDraw().schedule(() => {
        onChordChange(event.si, event.ci)
      }, time)
    }, events)

    this.activePart.loop = true
    this.activePart.loopEnd = `${totalMeasures}m`
    this.activePart.start(0)
    Tone.getTransport().start('+0.1')
    this.isPlaying = true
  }

  stop(): void {
    Tone.getTransport().stop()
    if (this.activePart) {
      this.activePart.stop()
      this.activePart.dispose()
      this.activePart = null
    }
    this.sampler?.releaseAll()
    this.isPlaying = false
  }

  setVolume(v: number): void {
    if (this.sampler) {
      this.sampler.volume.value = Tone.gainToDb(v / 100)
    }
  }

  setTempo(bpm: number): void {
    Tone.getTransport().bpm.value = bpm
  }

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
    this.isPlaying = false
    this.onChange()
  }
}

// ---------------------------------------------------------------------------
// useAudioEngine — React adapter (thin wrapper over AudioEngineCore).
// ---------------------------------------------------------------------------

export interface UseAudioEngine {
  status: AudioEngineStatus
  error: string | null
  currentInstrument: Instrument | null
  loadInstrument: (instrument: Instrument) => Promise<void>
  start: (params: AudioEngineStartParams) => Promise<void>
  stop: () => void
  setVolume: (v: number) => void
  setTempo: (bpm: number) => void
}

export function useAudioEngine(): UseAudioEngine {
  const [, forceRender] = useState({})
  const coreRef = useRef<AudioEngineCore | null>(null)

  if (!coreRef.current) {
    coreRef.current = new AudioEngineCore(() => forceRender({}))
  }

  useEffect(() => {
    return () => {
      coreRef.current?.dispose()
    }
  }, [])

  const core = coreRef.current

  const loadInstrument = useCallback(
    (instrument: Instrument) => core.loadInstrument(instrument),
    [core],
  )
  const start = useCallback(
    async (params: AudioEngineStartParams) => {
      // Consumer-side gesture chain (AUDIO-03) — must run inside the user
      // gesture that called start() to satisfy iOS AudioContext resume.
      await Tone.start()
      return core.start(params)
    },
    [core],
  )
  const stop = useCallback(() => core.stop(), [core])
  const setVolume = useCallback((v: number) => core.setVolume(v), [core])
  const setTempo = useCallback((bpm: number) => core.setTempo(bpm), [core])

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
    loadInstrument,
    start,
    stop,
    setVolume,
    setTempo,
  }
}
