import type { Chord } from './chordVocab'
import type { StatsStore } from './stats'

export const STORAGE_KEY = 'jam-buddy.trainer'
export const CURRENT_VERSION = 1 as const

export interface TrainerPrefs {
  enabledChords: Chord[]
  instrument: 'piano' | 'guitar'
  tonicMode: 'off' | 'root' | 'chord'
  keyMode: 'fixed' | 'random'
  fixedKey: string
  length: number
  tempo: number
  adaptiveWeighting: boolean
  startOnTonic: boolean
}

export function defaults(): { prefs: TrainerPrefs; stats: StatsStore } {
  throw new Error('not implemented — plan 01-06')
}

export function serialize(_prefs: TrainerPrefs, _stats: StatsStore): string {
  throw new Error('not implemented — plan 01-06')
}

export function parse(_raw: string): { prefs: TrainerPrefs; stats: StatsStore } | null {
  throw new Error('not implemented — plan 01-06')
}

export function loadTrainerData(): { prefs: TrainerPrefs; stats: StatsStore } {
  throw new Error('not implemented — plan 01-06')
}

export function saveTrainerData(_data: { prefs: TrainerPrefs; stats: StatsStore }): void {
  throw new Error('not implemented — plan 01-06')
}
