import { describe, it, expect } from 'vitest'
import {
  CHROMATIC_NOTES,
  KEYS,
  validateChord,
  chordKey,
  parseChordKey,
  chordLabel,
  chordRootPitch,
  chordIntervalsFromRoot,
  DEGREE_ORDER,
  QUALITY_ORDER,
  compareChords,
  DEGREE_SEMITONES_MAJOR,
  resolveDegreeToChord,
} from './chordVocab'
import type { Chord, DegreeSymbol, Quality } from './chordVocab'

// ─── TC-VOCAB-01: chordKey / parseChordKey round-trip ────────────────────────
describe('TC-VOCAB-01: chordKey / parseChordKey round-trip', () => {
  const cases: Chord[] = [
    { degree: 'I',     quality: 'maj',      inversion: 0 },
    { degree: 'I',     quality: 'maj',      inversion: 1 },
    { degree: 'I',     quality: 'maj',      inversion: 2 },
    { degree: 'ii',    quality: 'min',      inversion: 0 },
    { degree: 'iii',   quality: 'min',      inversion: 1 },
    { degree: 'IV',    quality: 'maj',      inversion: 2 },
    { degree: 'V',     quality: 'dom7',     inversion: 0 },
    { degree: 'V',     quality: 'dom7',     inversion: 1 },
    { degree: 'V',     quality: 'dom7',     inversion: 2 },
    { degree: 'V',     quality: 'dom7',     inversion: 3 },
    { degree: 'vi',    quality: 'min',      inversion: 0 },
    { degree: 'vii°',  quality: 'dim',      inversion: 0 },
    { degree: 'bVII',  quality: 'maj',      inversion: 0 },
    { degree: 'bVI',   quality: 'maj',      inversion: 0 },
    { degree: 'bII',   quality: 'maj',      inversion: 0 },
    { degree: 'bIII',  quality: 'maj',      inversion: 0 },
    { degree: 'V/V',   quality: 'dom7',     inversion: 0 },
    { degree: 'V/ii',  quality: 'dom7',     inversion: 0 },
    { degree: 'V/IV',  quality: 'dom7',     inversion: 0 },
    { degree: '#iv°',  quality: 'dim',      inversion: 0 },
    { degree: 'ii',    quality: 'm7b5',     inversion: 0 },
    { degree: 'I',     quality: 'maj7',     inversion: 3 },
    { degree: 'I',     quality: 'add9',     inversion: 2 },
  ]

  for (const chord of cases) {
    it(`round-trips ${JSON.stringify(chord)}`, () => {
      expect(parseChordKey(chordKey(chord))).toEqual(chord)
    })
  }
})

// ─── TC-VOCAB-02: chordRootPitch — sharp-canonical, every key × every degree ─
describe('TC-VOCAB-02: chordRootPitch sharp-canonical across all keys × all degrees', () => {
  const DEGREES: DegreeSymbol[] = [
    'I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°',
    'i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII',
    'bII', 'bIII', 'bVI', 'bVII',
    '#iv°',
    'V/ii', 'V/iii', 'V/IV', 'V/V', 'V/vi',
  ]

  const FLAT_NOTES = ['Bb', 'Eb', 'Ab', 'Db', 'Gb']

  it.each(KEYS)('key %s — all degree roots are in CHROMATIC_NOTES (no flats)', (key) => {
    for (const degree of DEGREES) {
      const { note } = chordRootPitch(key, degree)
      expect(CHROMATIC_NOTES).toContain(note)
      for (const flat of FLAT_NOTES) {
        expect(note).not.toBe(flat)
      }
    }
  })
})

// ─── TC-VOCAB-03: chordIntervalsFromRoot root-position intervals ──────────────
describe('TC-VOCAB-03: chordIntervalsFromRoot root-position intervals', () => {
  const cases: Array<[Quality, readonly number[]]> = [
    ['maj',      [0, 4, 7]],
    ['min',      [0, 3, 7]],
    ['dim',      [0, 3, 6]],
    ['aug',      [0, 4, 8]],
    ['sus2',     [0, 2, 7]],
    ['sus4',     [0, 5, 7]],
    ['add9',     [0, 4, 7, 14]],
    ['maj7',     [0, 4, 7, 11]],
    ['min7',     [0, 3, 7, 10]],
    ['dom7',     [0, 4, 7, 10]],
    ['m7b5',     [0, 3, 6, 10]],
    ['dim7',     [0, 3, 6, 9]],
    ['dom7sus4', [0, 5, 7, 10]],
    ['maj9',     [0, 4, 7, 11, 14]],
    ['min9',     [0, 3, 7, 10, 14]],
    ['dom9',     [0, 4, 7, 10, 14]],
    ['dom13',    [0, 4, 7, 10, 14, 21]],
  ]

  for (const [quality, expected] of cases) {
    it(`${quality} root position returns [${expected.join(', ')}] non-decreasing`, () => {
      const result = chordIntervalsFromRoot(quality, 0)
      expect(result).toEqual(expected)
      // verify non-decreasing
      for (let i = 1; i < result.length; i++) {
        expect(result[i]).toBeGreaterThan(result[i - 1])
      }
    })
  }
})

// ─── TC-VOCAB-04: inversion range enforcement ─────────────────────────────────
describe('TC-VOCAB-04: inversion range enforcement', () => {
  it('TC-VOCAB-04a: triad (maj) with inversion 3 throws', () => {
    expect(() => validateChord({ degree: 'I', quality: 'maj', inversion: 3 })).toThrow()
  })

  it('TC-VOCAB-04b: add9 with inversion 3 throws (max is 2)', () => {
    expect(() => validateChord({ degree: 'I', quality: 'add9', inversion: 3 })).toThrow()
  })

  it('TC-VOCAB-04c: dom7 with inversion 3 does NOT throw', () => {
    expect(() => validateChord({ degree: 'V', quality: 'dom7', inversion: 3 })).not.toThrow()
  })
})

// ─── TC-VOCAB-05: structurally-incompatible (degree, quality) combos ──────────
describe('TC-VOCAB-05: structurally-incompatible combos throw', () => {
  it('TC-VOCAB-05a: vii° + sus2 throws', () => {
    expect(() => validateChord({ degree: 'vii°', quality: 'sus2', inversion: 0 })).toThrow()
  })

  it('TC-VOCAB-05b: I + m7b5 throws', () => {
    expect(() => validateChord({ degree: 'I', quality: 'm7b5', inversion: 0 })).toThrow()
  })
})

// ─── TC-VOCAB-06: chordLabel canonical UI strings ─────────────────────────────
describe('TC-VOCAB-06: chordLabel canonical UI strings', () => {
  it("{ V, dom7, 0 } → 'V7'", () => {
    expect(chordLabel({ degree: 'V', quality: 'dom7', inversion: 0 })).toBe('V7')
  })

  it("{ V, dom7, 3 } → 'V7/3'", () => {
    expect(chordLabel({ degree: 'V', quality: 'dom7', inversion: 3 })).toBe('V7/3')
  })

  it("{ V, dom7, 1 } → 'V7/1'", () => {
    expect(chordLabel({ degree: 'V', quality: 'dom7', inversion: 1 })).toBe('V7/1')
  })

  it("{ ii, m7b5, 0 } → 'iim7b5'", () => {
    expect(chordLabel({ degree: 'ii', quality: 'm7b5', inversion: 0 })).toBe('iim7b5')
  })

  it("{ bVII, maj, 0 } → 'bVII'", () => {
    expect(chordLabel({ degree: 'bVII', quality: 'maj', inversion: 0 })).toBe('bVII')
  })

  it("{ V/V, dom7, 0 } → 'V/V7'", () => {
    expect(chordLabel({ degree: 'V/V', quality: 'dom7', inversion: 0 })).toBe('V/V7')
  })

  it("{ I, maj, 0 } → 'I'", () => {
    expect(chordLabel({ degree: 'I', quality: 'maj', inversion: 0 })).toBe('I')
  })

  it("{ i, min, 0 } → 'i'", () => {
    expect(chordLabel({ degree: 'i', quality: 'min', inversion: 0 })).toBe('i')
  })
})

// ─── TC-VOCAB-07: parseChordKey handles V/V and V/ii notation ─────────────────
describe('TC-VOCAB-07: parseChordKey handles secondary-dominant slash notation', () => {
  it("parseChordKey('V/V:dom7:0').degree === 'V/V'", () => {
    expect(parseChordKey('V/V:dom7:0').degree).toBe('V/V')
  })

  it("parseChordKey('V/ii:dom7:0').degree === 'V/ii'", () => {
    expect(parseChordKey('V/ii:dom7:0').degree).toBe('V/ii')
  })

  it('throws on invalid chordKey format', () => {
    expect(() => parseChordKey('invalid')).toThrow()
    expect(() => parseChordKey('I:maj')).toThrow()
  })
})

// ─── TC-VOCAB-08: chordRootPitch known reference values ───────────────────────
describe('TC-VOCAB-08: chordRootPitch reference values', () => {
  it("chordRootPitch('C', 'I').note === 'C'", () => {
    expect(chordRootPitch('C', 'I').note).toBe('C')
  })

  it("chordRootPitch('C', 'V').note === 'G'", () => {
    expect(chordRootPitch('C', 'V').note).toBe('G')
  })

  it("chordRootPitch('C', 'bVII').note === 'A#' (not Bb)", () => {
    expect(chordRootPitch('C', 'bVII').note).toBe('A#')
  })

  it("chordRootPitch('F', 'IV').note === 'A#' (not Bb)", () => {
    expect(chordRootPitch('F', 'IV').note).toBe('A#')
  })

  it("chordRootPitch('C', 'V/V').note === 'D'", () => {
    expect(chordRootPitch('C', 'V/V').note).toBe('D')
  })

  it("chordRootPitch('C', '#iv°').note === 'F#'", () => {
    expect(chordRootPitch('C', '#iv°').note).toBe('F#')
  })
})

// ─── TC-VOCAB-09: DEGREE_ORDER + QUALITY_ORDER + compareChords (plan 04-03) ──
describe('TC-VOCAB-09: DEGREE_ORDER + compareChords', () => {
  it('DEGREE_ORDER.length === 25 (matches DegreeSymbol union, +II added in 06-4)', () => {
    expect(DEGREE_ORDER.length).toBe(25)
  })

  it('DEGREE_ORDER sentinel positions match the union order', () => {
    expect(DEGREE_ORDER[0]).toBe('I')
    expect(DEGREE_ORDER[6]).toBe('vii°')
    expect(DEGREE_ORDER[7]).toBe('i')
    // Plan 06-4 Item 3: II slotted between ii° and III in the minor-context group.
    expect(DEGREE_ORDER[9]).toBe('II')
    expect(DEGREE_ORDER[19]).toBe('#iv°')
    expect(DEGREE_ORDER[24]).toBe('V/vi')
  })

  it('every DegreeSymbol from DEGREE_SEMITONES_MAJOR appears in DEGREE_ORDER exactly once', () => {
    const allDegrees = Object.keys(DEGREE_SEMITONES_MAJOR) as DegreeSymbol[]
    expect(allDegrees.length).toBe(DEGREE_ORDER.length)
    for (const deg of allDegrees) {
      const occurrences = DEGREE_ORDER.filter(d => d === deg).length
      expect(occurrences).toBe(1)
    }
    // No DEGREE_ORDER entry is missing from DEGREE_SEMITONES_MAJOR
    for (const deg of DEGREE_ORDER) {
      expect(allDegrees).toContain(deg)
    }
  })

  it('compareChords: degree precedence — I < ii', () => {
    const a: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
    const b: Chord = { degree: 'ii', quality: 'min', inversion: 0 }
    expect(compareChords(a, b)).toBeLessThan(0)
  })

  it('compareChords: same degree, quality precedence — maj < min', () => {
    const a: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
    const b: Chord = { degree: 'I', quality: 'min', inversion: 0 }
    expect(compareChords(a, b)).toBeLessThan(0)
  })

  it('compareChords: same (degree, quality), inversion ascending — inv 0 < inv 1', () => {
    const a: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
    const b: Chord = { degree: 'I', quality: 'maj', inversion: 1 }
    expect(compareChords(a, b)).toBeLessThan(0)
  })

  it('compareChords: symmetric — inv 1 > inv 0', () => {
    const a: Chord = { degree: 'I', quality: 'maj', inversion: 1 }
    const b: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
    expect(compareChords(a, b)).toBeGreaterThan(0)
  })

  it('compareChords: identical chords return 0 (sort stability)', () => {
    const a: Chord = { degree: 'V', quality: 'dom7', inversion: 2 }
    const b: Chord = { degree: 'V', quality: 'dom7', inversion: 2 }
    expect(compareChords(a, b)).toBe(0)
  })

  it('QUALITY_ORDER sentinel positions match the union order', () => {
    expect(QUALITY_ORDER[0]).toBe('maj')
    expect(QUALITY_ORDER[1]).toBe('min')
    expect(QUALITY_ORDER[QUALITY_ORDER.length - 1]).toBe('dom7sus4')
    expect(QUALITY_ORDER.length).toBe(17)
  })

  it('compareChords sorts a randomized array deterministically', () => {
    const arr: Chord[] = [
      { degree: 'V', quality: 'dom7', inversion: 1 },
      { degree: 'I', quality: 'maj', inversion: 0 },
      { degree: 'I', quality: 'maj', inversion: 1 },
      { degree: 'V', quality: 'dom7', inversion: 0 },
      { degree: 'ii', quality: 'min', inversion: 0 },
    ]
    const sorted = [...arr].sort(compareChords)
    expect(sorted[0]).toEqual({ degree: 'I', quality: 'maj', inversion: 0 })
    expect(sorted[1]).toEqual({ degree: 'I', quality: 'maj', inversion: 1 })
    expect(sorted[2]).toEqual({ degree: 'ii', quality: 'min', inversion: 0 })
    expect(sorted[3]).toEqual({ degree: 'V', quality: 'dom7', inversion: 0 })
    expect(sorted[4]).toEqual({ degree: 'V', quality: 'dom7', inversion: 1 })
  })
})

// ─── Plan 06-4 Item 3: resolveDegreeToChord (keyboard resolver) ───────────────

describe('resolveDegreeToChord', () => {
  const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
  const I_MAJ_INV1: Chord = { degree: 'I', quality: 'maj', inversion: 1 }
  const I_MAJ7: Chord = { degree: 'I', quality: 'maj7', inversion: 0 }
  const ii_MIN: Chord = { degree: 'ii', quality: 'min', inversion: 0 }
  const V_DOM7: Chord = { degree: 'V', quality: 'dom7', inversion: 0 }

  it('returns null when no chord on that degree is toggled', () => {
    expect(resolveDegreeToChord('IV', [I_MAJ, V_DOM7])).toBeNull()
  })

  it('prefers root-inversion triad (preference 1)', () => {
    expect(resolveDegreeToChord('I', [I_MAJ_INV1, I_MAJ, I_MAJ7])).toBe(I_MAJ)
  })

  it('falls back to any triad when no root-inversion triad exists (preference 2)', () => {
    expect(resolveDegreeToChord('I', [I_MAJ_INV1, I_MAJ7])).toBe(I_MAJ_INV1)
  })

  it('falls back to any matching chord when no triad exists (preference 3)', () => {
    expect(resolveDegreeToChord('I', [I_MAJ7])).toBe(I_MAJ7)
  })

  it('handles all 7 plain major-diatonic degrees', () => {
    const set: Chord[] = [
      { degree: 'I', quality: 'maj', inversion: 0 },
      { degree: 'ii', quality: 'min', inversion: 0 },
      { degree: 'iii', quality: 'min', inversion: 0 },
      { degree: 'IV', quality: 'maj', inversion: 0 },
      { degree: 'V', quality: 'maj', inversion: 0 },
      { degree: 'vi', quality: 'min', inversion: 0 },
      { degree: 'vii°', quality: 'dim', inversion: 0 },
    ]
    for (const c of set) {
      expect(resolveDegreeToChord(c.degree, set)).toEqual(c)
    }
  })

  it('discriminates between plain and Shift-inverse degrees on the same root', () => {
    const both: Chord[] = [ii_MIN, { degree: 'II', quality: 'maj', inversion: 0 }]
    expect(resolveDegreeToChord('ii', both)).toBe(both[0])
    expect(resolveDegreeToChord('II', both)).toBe(both[1])
  })
})
