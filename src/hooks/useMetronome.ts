import { useRef, useCallback } from 'react'
import * as Tone from 'tone'
import type { MetronomeSound } from '../types'

interface MetroSynth {
  trigger: (time: number) => void
  dispose: () => void
}

function buildMetroSynth(sound: MetronomeSound): MetroSynth {
  switch (sound) {
    case 'click': {
      const s = new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.02 },
      }).toDestination()
      s.volume.value = 6
      return { trigger: (t) => s.triggerAttackRelease('A5', '16n', t), dispose: () => s.dispose() }
    }
    case 'woodblock': {
      const s = new Tone.Synth({
        oscillator: { type: 'square' },
        envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.01 },
      }).toDestination()
      s.volume.value = 2
      return { trigger: (t) => s.triggerAttackRelease('G5', '32n', t), dispose: () => s.dispose() }
    }
    case 'kickdrum': {
      const s = new Tone.MembraneSynth({
        pitchDecay: 0.12,
        octaves: 5,
        envelope: { attack: 0.001, decay: 0.22, sustain: 0, release: 0.08 },
      }).toDestination()
      s.volume.value = 4
      return { trigger: (t) => s.triggerAttackRelease('C2', '8n', t), dispose: () => s.dispose() }
    }
    case 'bassdrum': {
      const s = new Tone.MembraneSynth({
        pitchDecay: 0.45,
        octaves: 10,
        envelope: { attack: 0.001, decay: 0.5, sustain: 0, release: 0.1 },
      }).toDestination()
      s.volume.value = 6
      return { trigger: (t) => s.triggerAttackRelease('C1', '8n', t), dispose: () => s.dispose() }
    }
    case 'clap': {
      const s = new Tone.NoiseSynth({
        noise: { type: 'white' },
        envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.02 },
      }).toDestination()
      s.volume.value = 2
      return { trigger: (t) => s.triggerAttackRelease('16n', t), dispose: () => s.dispose() }
    }
    case 'hihat': {
      // MetalSynth: frequency is a Signal set after construction, not a constructor option
      const s = new Tone.MetalSynth({
        envelope: { attack: 0.001, decay: 0.07, release: 0.01 },
        harmonicity: 5.1,
        modulationIndex: 32,
        resonance: 4000,
        octaves: 1.5,
      }).toDestination()
      s.frequency.value = 400
      s.volume.value = -2
      return { trigger: (t) => s.triggerAttackRelease('A4', '32n', t), dispose: () => s.dispose() }
    }
    case 'cowbell': {
      const s = new Tone.MetalSynth({
        envelope: { attack: 0.001, decay: 0.4, release: 0.1 },
        harmonicity: 5.1,
        modulationIndex: 16,
        resonance: 3500,
        octaves: 0.5,
      }).toDestination()
      s.frequency.value = 562
      s.volume.value = -4
      return { trigger: (t) => s.triggerAttackRelease('A4', '8n', t), dispose: () => s.dispose() }
    }
    case 'rimshot': {
      // Rimshot: short mid-frequency noise burst
      const s = new Tone.NoiseSynth({
        noise: { type: 'pink' },
        envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.01 },
      }).toDestination()
      s.volume.value = 4
      return { trigger: (t) => s.triggerAttackRelease('32n', t), dispose: () => s.dispose() }
    }
  }
}

export function useMetronome() {
  const metroSynthRef = useRef<MetroSynth | null>(null)
  const scheduleIdRef = useRef<number>(-1)
  const currentSoundRef = useRef<MetronomeSound | null>(null)
  const currentIntervalRef = useRef<string | null>(null)

  const enable = useCallback(async (beatInterval: string, sound: MetronomeSound) => {
    const unchanged =
      scheduleIdRef.current !== -1 &&
      currentSoundRef.current === sound &&
      currentIntervalRef.current === beatInterval
    if (unchanged) return

    // Clear previous schedule and synth
    if (scheduleIdRef.current !== -1) {
      Tone.getTransport().clear(scheduleIdRef.current)
      scheduleIdRef.current = -1
    }
    metroSynthRef.current?.dispose()
    metroSynthRef.current = null

    await Tone.start()

    const metro = buildMetroSynth(sound)
    metroSynthRef.current = metro
    currentSoundRef.current = sound
    currentIntervalRef.current = beatInterval

    // startTime=0: TransportRepeatEvent._restart() computes the next beat
    // boundary from current transport ticks automatically, so the first click
    // lands on the correct beat whether the transport is already running or not.
    scheduleIdRef.current = Tone.getTransport().scheduleRepeat(
      (time) => metro.trigger(time),
      beatInterval,
      0
    )
  }, [])

  const disable = useCallback(() => {
    if (scheduleIdRef.current !== -1) {
      Tone.getTransport().clear(scheduleIdRef.current)
      scheduleIdRef.current = -1
    }
    metroSynthRef.current?.dispose()
    metroSynthRef.current = null
    currentSoundRef.current = null
    currentIntervalRef.current = null
  }, [])

  return { enable, disable }
}
