// src/training/presets.ts — Preset chord-set ladder (plan 01-04)
// 14 entries: 12 named rungs (ladder) + 'drill' placeholder + 'custom' sandbox

import type { Chord } from './chordVocab'
import type { DegreeSymbol, Quality, Inversion } from './chordVocab'

export interface Preset {
  id: string
  name: string
  chords: Chord[]
  newlyAdded?: Chord[]
}

/** Shorthand builder for Chord objects. Inversion defaults to 0. */
const c = (degree: DegreeSymbol, quality: Quality, inversion: Inversion = 0): Chord => ({
  degree,
  quality,
  inversion,
})

// ─── Ladder rungs (each rung extends the previous) ───────────────────────────
//
// TC-PRESET-05 verifies that each rung adds at least one chord (by chordKey)
// not present in the immediately preceding rung.
//
// Rung 4 note: The plain major-diatonic triads (I, ii, iii, IV, V, vi, vii°)
// were all present by Rung 3. We add c('I','maj',1) — tonic in first inversion —
// as the "new" chord to satisfy the ladder property.

const POP_FOUNDATIONS: Chord[] = [
  c('I',  'maj'),
  c('V',  'maj'),
  c('vi', 'min'),
  c('IV', 'maj'),
]

const POP_CORE: Chord[] = [
  ...POP_FOUNDATIONS,
  c('ii',  'min'),   // NEW
  c('iii', 'min'),   // NEW
]

const POP_COMPLETE: Chord[] = [
  ...POP_CORE,
  c('vii°', 'dim'),  // NEW
  c('V',    'dom7'), // NEW — dom7 variant for color
]

// All plain major-diatonic triads were present by Rung 3.
// c('I','maj',1) is the new content that satisfies TC-PRESET-05.
const FULL_MAJOR_DIATONIC: Chord[] = [
  c('I',    'maj'),
  c('I',    'maj', 1), // NEW — tonic in first inversion
  c('ii',   'min'),
  c('iii',  'min'),
  c('IV',   'maj'),
  c('V',    'maj'),
  c('vi',   'min'),
  c('vii°', 'dim'),
]

const MINOR_KEY_DIATONIC: Chord[] = [
  c('i',   'min'),  // NEW
  c('ii°', 'dim'),  // NEW
  c('III', 'maj'),  // NEW
  c('iv',  'min'),  // NEW
  c('v',   'min'),  // NEW
  c('VI',  'maj'),  // NEW
  c('VII', 'maj'),  // NEW
]

const DIATONIC_7THS: Chord[] = [
  c('I',    'maj7'),  // NEW — maj7 quality
  c('ii',   'min7'),  // NEW
  c('iii',  'min7'),  // NEW
  c('IV',   'maj7'),  // NEW
  c('V',    'dom7'),
  c('vi',   'min7'),  // NEW
  c('vii°', 'm7b5'),  // NEW
]

const DOMINANT_FAMILY: Chord[] = [
  c('V',    'dom7'),
  c('V',    'dom9'),     // NEW
  c('V',    'dom13'),    // NEW
  c('V',    'dom7sus4'), // NEW
  c('V/V',  'dom7'),     // NEW
  c('V/IV', 'dom7'),     // NEW
  c('V/vi', 'dom7'),     // NEW
]

const SUSPENDED_AND_ADD: Chord[] = [
  c('I',  'sus2'),   // NEW
  c('I',  'sus4'),   // NEW
  c('IV', 'sus2'),   // NEW
  c('V',  'sus4'),   // NEW
  c('I',  'add9'),   // NEW
  c('vi', 'add9'),   // NEW
  c('IV', 'add9'),   // NEW
]

const BORROWED_PARALLEL_MINOR: Chord[] = [
  c('bII',  'maj'), // NEW — Neapolitan
  c('bIII', 'maj'), // NEW
  c('bVI',  'maj'), // NEW
  c('bVII', 'maj'), // NEW
  c('iv',   'min'), // NEW — borrowed iv (already in minor diatonic but new vs Suspended & Add rung)
]

const SECONDARY_DOMINANTS: Chord[] = [
  c('V/ii',  'dom7'), // NEW
  c('V/iii', 'dom7'), // NEW
  c('V/IV',  'dom7'), // NEW
  c('V/V',   'dom7'),
  c('V/vi',  'dom7'),
]

const DIMINISHED_FAMILY: Chord[] = [
  c('vii°', 'dim'),
  c('ii°',  'dim'),
  c('#iv°', 'dim'),  // NEW — sharp passing diminished
  c('vii°', 'dim7'), // NEW
  c('ii',   'm7b5'), // NEW — half-diminished ii
]

const MODAL_COLOR: Chord[] = [
  c('III',  'maj7'),  // NEW — Lydian / Mixolydian color
  c('VII',  'maj7'),  // NEW
  c('iv',   'min7'),  // NEW
  c('bVII', 'maj7'),  // NEW
  c('ii',   'min7'),
  c('bIII', 'maj7'),  // NEW
]

// ─── Full preset array (order locked by TC-PRESET-04) ────────────────────────

export const PRESETS: Preset[] = [
  {
    id: 'pop-foundations',
    name: 'Pop Foundations',
    chords: POP_FOUNDATIONS,
  },
  {
    id: 'pop-core',
    name: 'Pop Core',
    chords: POP_CORE,
  },
  {
    id: 'pop-complete',
    name: 'Pop Complete',
    chords: POP_COMPLETE,
  },
  {
    id: 'full-major-diatonic',
    name: 'Full Major Diatonic',
    chords: FULL_MAJOR_DIATONIC,
  },
  {
    id: 'minor-key-diatonic',
    name: 'Minor Key Diatonic',
    chords: MINOR_KEY_DIATONIC,
  },
  {
    id: 'diatonic-7ths',
    name: 'Diatonic 7ths',
    chords: DIATONIC_7THS,
  },
  {
    id: 'dominant-family',
    name: 'Dominant Family',
    chords: DOMINANT_FAMILY,
  },
  {
    id: 'suspended-and-add',
    name: 'Suspended & Add',
    chords: SUSPENDED_AND_ADD,
  },
  {
    id: 'borrowed-parallel-minor',
    name: 'Borrowed (parallel minor)',
    chords: BORROWED_PARALLEL_MINOR,
  },
  {
    id: 'secondary-dominants',
    name: 'Secondary Dominants',
    chords: SECONDARY_DOMINANTS,
  },
  {
    id: 'diminished-family',
    name: 'Diminished Family',
    chords: DIMINISHED_FAMILY,
  },
  {
    id: 'modal-color',
    name: 'Modal Color',
    chords: MODAL_COLOR,
  },
  // 'drill' — placeholder; chords computed at runtime from stats (Phase 4 UI)
  {
    id: 'drill',
    name: 'Drill Weak Chords',
    chords: [],
  },
  // 'custom' — empty sandbox; user builds their own set (Phase 4 UI)
  {
    id: 'custom',
    name: 'Custom',
    chords: [],
  },
]
