import { describe, it, expect } from 'vitest'
import { validateChord, chordKey } from './chordVocab'
import { PRESETS } from './presets'

const EXPECTED_RUNG_NAMES = [
  'Pop Foundations',
  'Pop Core',
  'Pop Complete',
  'Full Major Diatonic',
  'Minor Key Diatonic',
  'Diatonic 7ths',
  'Dominant Family',
  'Suspended & Add',
  'Borrowed (parallel minor)',
  'Secondary Dominants',
  'Diminished Family',
  'Modal Color',
]

describe('PRESETS', () => {
  // TC-PRESET-01: every chord in every preset is constructible (validateChord does not throw)
  it('TC-PRESET-01: every chord in every preset is constructible', () => {
    for (const preset of PRESETS) {
      for (const chord of preset.chords) {
        expect(() => validateChord(chord)).not.toThrow()
      }
    }
  })

  // TC-PRESET-02: exactly 14 entries; drill and custom slots exist
  it('TC-PRESET-02: PRESETS contains exactly 14 entries with drill and custom slots', () => {
    expect(PRESETS.length).toBe(14)
    expect(PRESETS.find(p => p.id === 'drill')).toBeDefined()
    expect(PRESETS.find(p => p.id === 'custom')).toBeDefined()
  })

  // TC-PRESET-03: drill and custom have empty chords arrays
  it('TC-PRESET-03: drill has empty chords array and custom has empty chords array', () => {
    const drill = PRESETS.find(p => p.id === 'drill')
    const custom = PRESETS.find(p => p.id === 'custom')
    expect(drill?.chords.length).toBe(0)
    expect(custom?.chords.length).toBe(0)
  })

  // TC-PRESET-04: 12 non-drill non-custom presets appear in spec order with exact names
  it('TC-PRESET-04: the 12 named ladder rungs appear in spec order with exact names', () => {
    const ladder = PRESETS.filter(p => p.id !== 'drill' && p.id !== 'custom')
    const names = ladder.map(p => p.name)
    expect(names).toEqual(EXPECTED_RUNG_NAMES)
  })

  // TC-PRESET-05: ladder property — each rung after the first adds at least one new chord
  it('TC-PRESET-05: each named rung after the first adds at least one chord not in the previous rung', () => {
    const ladder = PRESETS.filter(p => p.id !== 'drill' && p.id !== 'custom')
    for (let i = 1; i < ladder.length; i++) {
      const prevKeys = new Set(ladder[i - 1].chords.map(chordKey))
      const currKeys = new Set(ladder[i].chords.map(chordKey))
      const newChords = [...currKeys].filter(k => !prevKeys.has(k))
      expect(
        newChords.length,
        `Rung "${ladder[i].name}" (index ${i}) must add at least one new chord vs "${ladder[i - 1].name}"`
      ).toBeGreaterThan(0)
    }
  })
})
