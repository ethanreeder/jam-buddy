// src/training/chordVocab.ts — Wave 0 scaffold; logic lands in plan 01-02
// Single source of truth for the trainer subsystem. Independent of nashville.ts (per VOCAB-01).

export const CHROMATIC_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

export const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

export type DegreeSymbol =
  | 'I' | 'ii' | 'iii' | 'IV' | 'V' | 'vi' | 'vii°'
  | 'i' | 'ii°' | 'III' | 'iv' | 'v' | 'VI' | 'VII'
  | 'bII' | 'bIII' | 'bVI' | 'bVII'
  | '#iv°'
  | 'V/ii' | 'V/iii' | 'V/IV' | 'V/V' | 'V/vi'

export type Quality =
  | 'maj' | 'min' | 'dim' | 'aug'
  | 'maj7' | 'min7' | 'dom7' | 'm7b5' | 'dim7'
  | 'maj9' | 'min9' | 'dom9' | 'dom13'
  | 'sus2' | 'sus4' | 'add9' | 'dom7sus4'

export type Inversion = 0 | 1 | 2 | 3

export interface Chord {
  degree: DegreeSymbol
  quality: Quality
  inversion: Inversion
}

export function validateChord(_c: Chord): void {
  throw new Error('not implemented — plan 01-02')
}

export function chordKey(_c: Chord): string {
  throw new Error('not implemented — plan 01-02')
}

export function parseChordKey(_s: string): Chord {
  throw new Error('not implemented — plan 01-02')
}

export function chordLabel(_c: Chord): string {
  throw new Error('not implemented — plan 01-02')
}

export function chordRootPitch(_key: string, _degree: DegreeSymbol): { note: string; octaveOffset: number } {
  throw new Error('not implemented — plan 01-02')
}

export function chordIntervalsFromRoot(_quality: Quality, _inversion: Inversion): number[] {
  throw new Error('not implemented — plan 01-02')
}
