import type { Chord } from './chordVocab'

export interface RoundConfig {
  toggledChords: Chord[]
  length: number
  keyMode: 'fixed' | 'random'
  fixedKey: string
  adaptiveWeighting: boolean
  allowRepeats: boolean
  startOnTonic: boolean
}

export interface Round {
  key: string
  chords: Chord[]
}

export function generateRound(
  _cfg: RoundConfig,
  _weakChords: Chord[],
  _rng: () => number = Math.random,
): Round {
  throw new Error('not implemented — plan 01-07')
}
