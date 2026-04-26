import type { Chord } from './chordVocab'

export interface Preset {
  id: string
  name: string
  chords: Chord[]
  newlyAdded?: Chord[]
}

export const PRESETS: Preset[] = []
