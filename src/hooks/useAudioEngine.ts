import { useRef, useCallback } from 'react'
import * as Tone from 'tone'
import { getChordNotes, parseProgression } from '../utils/nashville'
import type { Section } from '../types'

// Tone.Part events can be plain objects with a `time` property
type ChordEvent = { time: string; si: number; ci: number; degree: number; bars: number }

export function useAudioEngine() {
  const synthRef = useRef<Tone.PolySynth | null>(null)
  const partRef = useRef<Tone.Part<ChordEvent> | null>(null)

  const getSynth = useCallback(() => {
    if (!synthRef.current) {
      synthRef.current = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.05, decay: 0.3, sustain: 0.6, release: 1.2 },
      }).toDestination()
    }
    return synthRef.current
  }, [])

  const start = useCallback(async (params: {
    sections: Section[]
    key: string
    tempo: number
    timeSignature: string
    volume: number
    octave: number
    chordType: 'triad' | 'seventh'
    onChordChange: (si: number, ci: number) => void
  }) => {
    await Tone.start()

    const { sections, key, tempo, timeSignature, volume, octave, chordType, onChordChange } = params

    Tone.getTransport().stop()
    if (partRef.current) {
      partRef.current.stop()
      partRef.current.dispose()
      partRef.current = null
    }

    const synth = getSynth()
    synth.volume.value = Tone.gainToDb(volume / 100)
    Tone.getTransport().bpm.value = tempo
    const [beats] = timeSignature.split('/').map(Number)
    Tone.getTransport().timeSignature = beats

    // Increase lookahead to 300 ms. With default ~25 ms scheduler polling,
    // a 300 ms lookahead guarantees the first event at transport position 0
    // (scheduled at AudioContext.now + 0.1 s) is always queued in time.
    Tone.getContext().lookAhead = 0.3

    // Build Tone.Part events at explicit transport-position timestamps.
    // Unlike Sequence (which steps at a fixed interval), Part schedules each
    // event at a known offset — no step-zero ambiguity.
    // Use object format { time, ...data } which Part.add() handles natively.
    const partEvents: ChordEvent[] = []
    let measureOffset = 0

    for (const [si, section] of sections.entries()) {
      const degrees = parseProgression(section.progression)
      if (degrees.length === 0) continue
      for (let r = 0; r < Math.max(1, section.repeats); r++) {
        for (const [ci, degree] of degrees.entries()) {
          const bars = section.barCounts[ci] ?? 1
          partEvents.push({ time: `${measureOffset}m`, si, ci, degree, bars })
          measureOffset += bars
        }
      }
    }

    if (partEvents.length === 0) return

    partRef.current = new Tone.Part<ChordEvent>((time, event) => {
      const notes = getChordNotes(key, event.degree, octave, chordType)
      synth.triggerAttackRelease(notes, `${event.bars}m`, time)
      Tone.getDraw().schedule(() => {
        onChordChange(event.si, event.ci)
      }, time)
    }, partEvents)

    partRef.current.loop = true
    partRef.current.loopEnd = `${measureOffset}m`
    partRef.current.start(0)

    Tone.getTransport().start('+0.1')
  }, [getSynth])

  const stop = useCallback(() => {
    Tone.getTransport().stop()
    if (partRef.current) {
      partRef.current.stop()
      partRef.current.dispose()
      partRef.current = null
    }
    synthRef.current?.releaseAll()
  }, [])

  const setVolume = useCallback((v: number) => {
    if (synthRef.current) {
      synthRef.current.volume.value = Tone.gainToDb(v / 100)
    }
  }, [])

  const setTempo = useCallback((bpm: number) => {
    Tone.getTransport().bpm.value = bpm
  }, [])

  return { start, stop, setVolume, setTempo }
}
