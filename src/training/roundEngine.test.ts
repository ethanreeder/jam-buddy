import { describe, it, expect } from 'vitest'
import { generateRound, mulberry32, WEAK_WEIGHT_MULTIPLIER, type RoundConfig } from './roundEngine'
import { chordKey, type Chord } from './chordVocab'

// ─── Fixtures ────────────────────────────────────────────────────────────────

const I_MAJ: Chord   = { degree: 'I',  quality: 'maj', inversion: 0 }
const IV_MAJ: Chord  = { degree: 'IV', quality: 'maj', inversion: 0 }
const V_DOM7: Chord  = { degree: 'V',  quality: 'dom7', inversion: 0 }
const VI_MIN: Chord  = { degree: 'vi', quality: 'min', inversion: 0 }
const II_MIN: Chord  = { degree: 'ii', quality: 'min', inversion: 0 }

/** Returns a fresh default config every call to avoid mutation across tests. */
function defaultCfg(overrides: Partial<RoundConfig> = {}): RoundConfig {
  return {
    toggledChords: [I_MAJ, IV_MAJ, V_DOM7, VI_MIN, II_MIN],
    length: 4,
    keyMode: 'fixed',
    fixedKey: 'C',
    adaptiveWeighting: false,
    allowRepeats: true,
    ...overrides,
  }
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('mulberry32', () => {
  it('is a function that returns a seeded RNG', () => {
    const rng = mulberry32(42)
    const v1 = rng()
    const v2 = rng()
    expect(typeof v1).toBe('number')
    expect(v1).toBeGreaterThanOrEqual(0)
    expect(v1).toBeLessThan(1)
    expect(v2).not.toBe(v1) // should advance state
  })

  it('produces the same sequence for the same seed', () => {
    const r1 = mulberry32(99)
    const r2 = mulberry32(99)
    expect(r1()).toBe(r2())
    expect(r1()).toBe(r2())
  })
})

describe('generateRound', () => {
  // TC-ROUND-01: round generates N chords from toggledChords
  it('TC-ROUND-01: generates exactly cfg.length chords', () => {
    const rng = mulberry32(1)
    const round = generateRound(defaultCfg({ length: 4 }), [], rng)
    expect(round.chords).toHaveLength(4)
  })

  it('TC-ROUND-01b: all chords come from toggledChords (membership invariant)', () => {
    const rng = mulberry32(1)
    const cfg = defaultCfg({ length: 8 })
    const round = generateRound(cfg, [], rng)
    const allowedKeys = new Set(cfg.toggledChords.map(chordKey))
    for (const c of round.chords) {
      expect(allowedKeys.has(chordKey(c))).toBe(true)
    }
  })

  // TC-ROUND-02 (Plan 06-4 Item 1): startOnTonic removed.
  // First chord is now weighted-random against the toggled set, with no special
  // tonic forcing. Across 100 seeded runs with mixed toggled chords, at least
  // one non-tonic first chord should appear (proves the flag truly is gone).
  it('TC-ROUND-02: first chord is unconstrained — non-tonic first chords appear', () => {
    let nonTonicFirsts = 0
    for (let seed = 0; seed < 100; seed++) {
      const rng = mulberry32(seed)
      const round = generateRound(defaultCfg(), [], rng)
      const d = round.chords[0].degree
      if (d !== 'I' && d !== 'i') nonTonicFirsts++
    }
    expect(nonTonicFirsts).toBeGreaterThan(0)
  })

  // TC-ROUND-03a: allowRepeats=true with single chord allows repeats
  it('TC-ROUND-03a: allowRepeats=true with 1 toggled chord fills all slots with that chord', () => {
    const rng = mulberry32(7)
    const cfg = defaultCfg({ toggledChords: [I_MAJ], length: 4, allowRepeats: true })
    const round = generateRound(cfg, [], rng)
    expect(round.chords).toHaveLength(4)
    for (const c of round.chords) {
      expect(chordKey(c)).toBe(chordKey(I_MAJ))
    }
  })

  // TC-ROUND-03b: allowRepeats=false prevents adjacent duplicate chordKeys
  it('TC-ROUND-03b: allowRepeats=false produces no adjacent repeats across 50 seeded runs', () => {
    const cfg = defaultCfg({ allowRepeats: false, length: 8 })
    for (let seed = 0; seed < 50; seed++) {
      const rng = mulberry32(seed)
      const round = generateRound(cfg, [], rng)
      for (let i = 1; i < round.chords.length; i++) {
        expect(chordKey(round.chords[i])).not.toBe(chordKey(round.chords[i - 1]))
      }
    }
  })

  // TC-ROUND-04: keyMode='random' produces varied keys across 50 seeded runs
  it('TC-ROUND-04: keyMode=random produces varied keys (>3 unique keys across 50 seeds)', () => {
    const cfg = defaultCfg({ keyMode: 'random' })
    const keys = new Set<string>()
    for (let seed = 0; seed < 50; seed++) {
      const rng = mulberry32(seed)
      const round = generateRound(cfg, [], rng)
      keys.add(round.key)
    }
    expect(keys.size).toBeGreaterThan(3)
  })

  it('TC-ROUND-04b: keyMode=fixed always returns fixedKey', () => {
    const rng = mulberry32(5)
    const round = generateRound(defaultCfg({ keyMode: 'fixed', fixedKey: 'G#' }), [], rng)
    expect(round.key).toBe('G#')
  })

  // TC-ROUND-05: adaptive weighting biases toward weak chords — 1000 seeded runs
  // Setup: weak = ii/min/0; others = I-maj, IV-maj; toggledChords = [weak, I, IV]
  // WEAK_WEIGHT_MULTIPLIER = 3; weights = [3, 1, 1]; total = 5; expected weak rate ≈ 3/5 = 60%
  // Assert weakCount/1000 ∈ [0.50, 0.75]
  it('TC-ROUND-05: adaptive weighting biases toward weak chords (50–75% over 1000 seeds)', () => {
    const weak: Chord = { degree: 'ii', quality: 'min', inversion: 0 }
    const others: Chord[] = [I_MAJ, IV_MAJ]
    const cfg = defaultCfg({
      toggledChords: [weak, ...others],
      adaptiveWeighting: true,
      length: 1,
    })

    let weakCount = 0
    for (let seed = 0; seed < 1000; seed++) {
      const rng = mulberry32(seed)
      const round = generateRound(cfg, [weak], rng)
      if (chordKey(round.chords[0]) === chordKey(weak)) weakCount++
    }

    const rate = weakCount / 1000
    expect(rate).toBeGreaterThanOrEqual(0.50)
    expect(rate).toBeLessThanOrEqual(0.75)
  })

  // TC-ROUND-06: empty toggledChords throws explicit error
  it('TC-ROUND-06: empty toggledChords throws with actionable message', () => {
    expect(() =>
      generateRound(defaultCfg({ toggledChords: [] }), [], mulberry32(1))
    ).toThrow(/empty/i)
  })

  // TC-ROUND-07 (Plan 06-4 Item 1): startOnTonic dropped, so a tonic-less
  // toggled set is no longer an error. Confirm generateRound runs cleanly.
  it('TC-ROUND-07: tonic-less toggled set produces a valid round (no throw)', () => {
    const cfg = defaultCfg({ toggledChords: [IV_MAJ, V_DOM7], length: 3 })
    const round = generateRound(cfg, [], mulberry32(1))
    expect(round.chords).toHaveLength(3)
    for (const c of round.chords) {
      expect(['IV', 'V']).toContain(c.degree)
    }
  })

  // TC-ROUND-08: same seed → same output (determinism sanity)
  it('TC-ROUND-08: same seed produces identical Round output', () => {
    const cfg = defaultCfg({ length: 6, keyMode: 'random' })
    const weakChords: Chord[] = [II_MIN]

    const r1 = generateRound(cfg, weakChords, mulberry32(42))
    const r2 = generateRound(cfg, weakChords, mulberry32(42))

    expect(r1.key).toBe(r2.key)
    expect(r1.chords).toHaveLength(r2.chords.length)
    for (let i = 0; i < r1.chords.length; i++) {
      expect(chordKey(r1.chords[i])).toBe(chordKey(r2.chords[i]))
    }
  })

  it('WEAK_WEIGHT_MULTIPLIER is exported and equals 3', () => {
    expect(WEAK_WEIGHT_MULTIPLIER).toBe(3)
  })
})
