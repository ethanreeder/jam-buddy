import type { Chord } from './chordVocab'

export interface ChordStat {
  exposures: number
  correct: number
  recent: boolean[]
  lastSeenAt: number
}

export interface StatsStore {
  byChord: Record<string, ChordStat>
  version: 1
}

export function emptyStatsStore(): StatsStore {
  throw new Error('not implemented — plan 01-05')
}

export function recordOutcome(_store: StatsStore, _chord: Chord, _correct: boolean): StatsStore {
  throw new Error('not implemented — plan 01-05')
}

export function weakChords(_store: StatsStore, _threshold?: number, _minExposures?: number): Chord[] {
  throw new Error('not implemented — plan 01-05')
}
