import { describe, it, expect } from 'vitest'
import { migratePattern } from './usePatterns'

describe('migratePattern: legacy blob (no instrument field)', () => {
  it('defaults instrument to piano when missing', () => {
    const legacy = {
      id: 'abc',
      name: 'Old Pattern',
      savedAt: 1700000000000,
      state: {
        sections: [{ id: 's1', name: 'A', progression: '1-4', barCounts: [1, 1], repeats: 1 }],
        selectedKey: 'D',
        keyMode: 'specific',
        tempo: 120,
        timeSignature: '4/4',
        volume: 70,
        octave: 4,
        chordType: 'triad',
        // intentionally NO instrument
      },
    }
    const m = migratePattern(legacy)
    expect(m.id).toBe('abc')
    expect(m.name).toBe('Old Pattern')
    expect(m.savedAt).toBe(1700000000000)
    expect(m.state.instrument).toBe('piano')
    expect(m.state.sections).toEqual(legacy.state.sections)
    expect(m.state.tempo).toBe(120)
  })

  it('preserves instrument when explicitly set to guitar', () => {
    const stored = {
      id: 'g1',
      name: 'Guitar pattern',
      savedAt: 1700000000000,
      state: {
        sections: [],
        selectedKey: 'C',
        keyMode: 'specific',
        tempo: 100,
        timeSignature: '4/4',
        volume: 80,
        octave: 4,
        chordType: 'triad',
        instrument: 'guitar',
      },
    }
    const m = migratePattern(stored)
    expect(m.state.instrument).toBe('guitar')
  })

  it('preserves instrument when explicitly set to piano', () => {
    const stored = {
      id: 'p1',
      name: 'Piano pattern',
      savedAt: 1700000000000,
      state: {
        sections: [],
        selectedKey: 'C',
        keyMode: 'specific',
        tempo: 100,
        timeSignature: '4/4',
        volume: 80,
        octave: 4,
        chordType: 'triad',
        instrument: 'piano',
      },
    }
    const m = migratePattern(stored)
    expect(m.state.instrument).toBe('piano')
  })

  it('coerces unknown instrument values to piano', () => {
    const corrupt = {
      id: 'x',
      name: 'X',
      savedAt: 1,
      state: {
        sections: [],
        selectedKey: 'C',
        keyMode: 'specific',
        tempo: 100,
        timeSignature: '4/4',
        volume: 80,
        octave: 4,
        chordType: 'triad',
        instrument: 'kazoo',
      },
    }
    const m = migratePattern(corrupt)
    expect(m.state.instrument).toBe('piano')
  })

  it('throws on non-object input (explicit error, no silent fallback)', () => {
    expect(() => migratePattern(null)).toThrow('migratePattern: input is not an object')
    expect(() => migratePattern('not an object')).toThrow()
    expect(() => migratePattern(42)).toThrow()
  })

  it('throws when state is missing', () => {
    expect(() => migratePattern({ id: 'x', name: 'x', savedAt: 1 }))
      .toThrow('migratePattern: missing state object')
  })

  it('fills missing state fields with safe defaults', () => {
    const minimal = {
      id: 'm',
      name: 'Min',
      savedAt: 1,
      state: {},
    }
    const m = migratePattern(minimal)
    expect(m.state.sections).toEqual([])
    expect(m.state.selectedKey).toBe('C')
    expect(m.state.keyMode).toBe('specific')
    expect(m.state.tempo).toBe(100)
    expect(m.state.timeSignature).toBe('4/4')
    expect(m.state.volume).toBe(80)
    expect(m.state.octave).toBe(4)
    expect(m.state.chordType).toBe('triad')
    expect(m.state.instrument).toBe('piano')
  })

  it('generates an id when missing', () => {
    const m = migratePattern({
      name: 'no-id',
      savedAt: 1,
      state: {},
    })
    expect(typeof m.id).toBe('string')
    expect(m.id.length).toBeGreaterThan(0)
  })
})
