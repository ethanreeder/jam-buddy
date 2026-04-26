import type { Chord } from './chordVocab'

export type Instrument = 'piano' | 'guitar'

export function voiceChord(_chord: Chord, _key: string, _instrument: Instrument, _baseOctave: number): string[] {
  throw new Error('not implemented — plan 01-03')
}

export function voicePianoChord(_chord: Chord, _key: string, _baseOctave: number): string[] {
  throw new Error('not implemented — plan 01-03')
}

export function voiceGuitarChord(_chord: Chord, _key: string): string[] {
  throw new Error('not implemented — plan 01-03')
}
