import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { MockInstance } from 'vitest'
import {
  STORAGE_KEY,
  CURRENT_VERSION,
  DEFAULT_BASE_OCTAVE,
  defaults,
  migrateV1toV2,
  migrateV2toV3,
  serialize,
  parse,
  loadTrainerDataWith,
  saveTrainerDataWith,
} from './persistence'
import type { TrainerPrefs } from './persistence'

// ─── Storage stub helper ──────────────────────────────────────────────────────

function makeStub(storedValue: string | null): Pick<Storage, 'getItem' | 'setItem'> {
  return {
    getItem: (_key: string) => storedValue,
    setItem: (_key: string, _value: string) => {},
  }
}

// ─── Shared warn spy ──────────────────────────────────────────────────────────

let warnSpy: MockInstance

beforeEach(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  warnSpy.mockRestore()
})

// ─── Constants (existing scaffold tests preserved) ────────────────────────────

describe('persistence constants', () => {
  it('STORAGE_KEY is the stable key (no version in key name)', () => {
    expect(STORAGE_KEY).toBe('jam-buddy.trainer')
  })

  it('CURRENT_VERSION is 3 (Plan 06-4 — startOnTonic dropped from TrainerPrefs)', () => {
    expect(CURRENT_VERSION).toBe(3)
  })

  it('DEFAULT_BASE_OCTAVE is 4 (middle octave per MIDI convention)', () => {
    expect(DEFAULT_BASE_OCTAVE).toBe(4)
  })
})

// ─── v1 → v2 migration (Plan 06-2 Item 4) ─────────────────────────────────────

describe('v1 → v2 migration', () => {
  /**
   * The v1 codebase had no `baseOctave` field; useTrainer.ts hardcoded
   * BASE_OCTAVE=3. The migration target is 4 (DEFAULT_BASE_OCTAVE = "middle
   * octave") per the user's intent — NOT the old hardcoded 3.
   */
  it('migrateV1toV2: stamps baseOctave: 4 onto v1 prefs', () => {
    const v1Prefs = {
      enabledChords: [{ degree: 'I' as const, quality: 'maj' as const, inversion: 0 as const }],
      instrument: 'piano' as const,
      tonicMode: 'chord' as const,
      keyMode: 'fixed' as const,
      fixedKey: 'C',
      length: 4,
      tempo: 90,
      adaptiveWeighting: false,
      startOnTonic: false,
    }
    const migrated = migrateV1toV2(v1Prefs)
    expect(migrated.baseOctave).toBe(DEFAULT_BASE_OCTAVE)
    expect(migrated.baseOctave).toBe(4)
    // All other fields preserved (v2 shape — startOnTonic is still present here)
    expect(migrated.enabledChords).toEqual(v1Prefs.enabledChords)
    expect(migrated.instrument).toBe(v1Prefs.instrument)
    expect(migrated.tonicMode).toBe(v1Prefs.tonicMode)
    expect(migrated.keyMode).toBe(v1Prefs.keyMode)
    expect(migrated.fixedKey).toBe(v1Prefs.fixedKey)
    expect(migrated.length).toBe(v1Prefs.length)
    expect(migrated.tempo).toBe(v1Prefs.tempo)
    expect(migrated.adaptiveWeighting).toBe(v1Prefs.adaptiveWeighting)
    expect(migrated.startOnTonic).toBe(v1Prefs.startOnTonic)
  })

  it('migrateV2toV3: drops startOnTonic from v2 prefs (Plan 06-4 Item 1)', () => {
    const v2Prefs = {
      enabledChords: [{ degree: 'I' as const, quality: 'maj' as const, inversion: 0 as const }],
      instrument: 'piano' as const,
      tonicMode: 'chord' as const,
      keyMode: 'fixed' as const,
      fixedKey: 'C',
      length: 4,
      tempo: 90,
      adaptiveWeighting: false,
      startOnTonic: true,
      baseOctave: 4,
    }
    const migrated = migrateV2toV3(v2Prefs)
    expect('startOnTonic' in migrated).toBe(false)
    // All other fields preserved
    expect(migrated.tonicMode).toBe('chord')
    expect(migrated.baseOctave).toBe(4)
    expect(migrated.fixedKey).toBe('C')
  })

  it('parse() applies v1→v2→v3 migration chain when blob.version === 1', () => {
    const v1Blob = JSON.stringify({
      version: 1,
      prefs: {
        enabledChords: [{ degree: 'I', quality: 'maj', inversion: 0 }],
        instrument: 'guitar',
        tonicMode: 'root',
        keyMode: 'random',
        fixedKey: 'D#',
        length: 6,
        tempo: 120,
        adaptiveWeighting: true,
        startOnTonic: true,
      },
      stats: { entries: {} },
    })
    const result = parse(v1Blob)
    expect(result).not.toBeNull()
    expect((result!.prefs as TrainerPrefs).baseOctave).toBe(4)
    // v3 prefs drop startOnTonic
    expect('startOnTonic' in result!.prefs).toBe(false)
    // Other fields preserved
    expect(result!.prefs.tempo).toBe(120)
    expect(result!.prefs.fixedKey).toBe('D#')
    expect(result!.prefs.tonicMode).toBe('root')
  })

  it('parse() applies v2→v3 migration when blob.version === 2', () => {
    const v2Blob = JSON.stringify({
      version: 2,
      prefs: {
        enabledChords: [{ degree: 'I', quality: 'maj', inversion: 0 }],
        instrument: 'guitar',
        tonicMode: 'chord',
        keyMode: 'fixed',
        fixedKey: 'F',
        length: 5,
        tempo: 110,
        adaptiveWeighting: false,
        startOnTonic: true,
        baseOctave: 5,
      },
      stats: { entries: {} },
    })
    const result = parse(v2Blob)
    expect(result).not.toBeNull()
    expect('startOnTonic' in result!.prefs).toBe(false)
    expect(result!.prefs.baseOctave).toBe(5)
    expect(result!.prefs.tempo).toBe(110)
    expect(result!.prefs.tonicMode).toBe('chord')
  })

  it('loadTrainerDataWith returns migrated prefs (no warn) when storage holds a v1 blob', () => {
    const v1Blob = JSON.stringify({
      version: 1,
      prefs: {
        enabledChords: [{ degree: 'I', quality: 'maj', inversion: 0 }],
        instrument: 'piano',
        tonicMode: 'chord',
        keyMode: 'fixed',
        fixedKey: 'C',
        length: 4,
        tempo: 90,
        adaptiveWeighting: false,
        startOnTonic: false,
      },
      stats: { entries: {} },
    })
    const stub: Pick<Storage, 'getItem' | 'setItem'> = {
      getItem: () => v1Blob,
      setItem: () => {},
    }
    const result = loadTrainerDataWith(stub)
    expect(result.prefs.baseOctave).toBe(4)
    expect('startOnTonic' in result.prefs).toBe(false)
    // v1 migration is a successful path — no warn fired
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('loadTrainerDataWith returns migrated prefs (no warn) when storage holds a v2 blob', () => {
    const v2Blob = JSON.stringify({
      version: 2,
      prefs: {
        enabledChords: [{ degree: 'I', quality: 'maj', inversion: 0 }],
        instrument: 'piano',
        tonicMode: 'chord',
        keyMode: 'fixed',
        fixedKey: 'C',
        length: 4,
        tempo: 90,
        adaptiveWeighting: false,
        startOnTonic: false,
        baseOctave: 4,
      },
      stats: { entries: {} },
    })
    const stub: Pick<Storage, 'getItem' | 'setItem'> = {
      getItem: () => v2Blob,
      setItem: () => {},
    }
    const result = loadTrainerDataWith(stub)
    expect('startOnTonic' in result.prefs).toBe(false)
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('parse() still returns null for unknown future versions', () => {
    const futureBlob = JSON.stringify({
      version: 99,
      prefs: defaults().prefs,
      stats: defaults().stats,
    })
    expect(parse(futureBlob)).toBeNull()
  })
})

// ─── Pure-logic core ─────────────────────────────────────────────────────────

describe('pure-logic core', () => {
  /**
   * TC-PERSIST-01 (PRESET-05 + PERSIST-01 + PERSIST-02)
   * Round-trip: serialize → parse preserves prefs (incl. enabledChords) and stats.
   */
  it('TC-PERSIST-01: round-trip preserves defaults prefs and stats', () => {
    const { prefs, stats } = defaults()
    const raw = serialize(prefs, stats)
    const result = parse(raw)
    expect(result).not.toBeNull()
    expect(result!.prefs).toEqual(prefs)
    expect(result!.stats).toEqual(stats)
  })

  it('TC-PERSIST-01b: round-trip preserves non-default enabledChords (PRESET-05)', () => {
    const { prefs, stats } = defaults()
    const customPrefs = {
      ...prefs,
      enabledChords: [
        { degree: 'I' as const, quality: 'maj' as const, inversion: 0 as const },
        { degree: 'ii' as const, quality: 'min' as const, inversion: 0 as const },
        { degree: 'IV' as const, quality: 'maj' as const, inversion: 0 as const },
        { degree: 'V' as const, quality: 'dom7' as const, inversion: 1 as const },
        { degree: 'vi' as const, quality: 'min' as const, inversion: 0 as const },
      ],
    }
    const raw = serialize(customPrefs, stats)
    const result = parse(raw)
    expect(result).not.toBeNull()
    expect(result!.prefs.enabledChords).toEqual(customPrefs.enabledChords)
  })

  /**
   * TC-PERSIST-02 (PERSIST-03)
   * Version mismatch: parse returns null so caller can reset to defaults.
   */
  it('TC-PERSIST-02: version mismatch returns null', () => {
    const { prefs, stats } = defaults()
    const raw = JSON.stringify({ version: 99, prefs, stats })
    const result = parse(raw)
    expect(result).toBeNull()
  })

  /**
   * TC-PERSIST-03 (PERSIST-04)
   * Corrupt JSON: pure-logic parse throws; wrapper layer is responsible for catching.
   */
  it('TC-PERSIST-03: corrupt JSON throws', () => {
    expect(() => parse('{ not valid json')).toThrow()
  })
})

// ─── I/O wrappers (injectable storage stub — no window) ──────────────────────

describe('I/O wrappers (injectable storage)', () => {
  /**
   * TC-PERSIST-04 (PERSIST-04)
   * Empty storage returns defaults. No console.warn fired.
   */
  it('TC-PERSIST-04: empty storage returns defaults without warning', () => {
    const stub = makeStub(null)
    const result = loadTrainerDataWith(stub)
    const expected = defaults()
    expect(result.prefs).toEqual(expected.prefs)
    expect(result.stats).toEqual(expected.stats)
    expect(warnSpy).not.toHaveBeenCalled()
  })

  /**
   * TC-PERSIST-05 (PERSIST-03)
   * Version mismatch resets to defaults and emits console.warn.
   */
  it('TC-PERSIST-05: version mismatch returns defaults and warns', () => {
    const { prefs, stats } = defaults()
    const raw = JSON.stringify({ version: 0, prefs, stats })
    const stub = makeStub(raw)
    const result = loadTrainerDataWith(stub)
    const expected = defaults()
    expect(result.prefs).toEqual(expected.prefs)
    expect(result.stats).toEqual(expected.stats)
    expect(warnSpy).toHaveBeenCalled()
  })

  /**
   * TC-PERSIST-06 (PERSIST-04)
   * Corrupt JSON resets to defaults and emits console.warn.
   */
  it('TC-PERSIST-06: corrupt JSON returns defaults and warns', () => {
    const stub = makeStub('{ corrupt')
    const result = loadTrainerDataWith(stub)
    const expected = defaults()
    expect(result.prefs).toEqual(expected.prefs)
    expect(result.stats).toEqual(expected.stats)
    expect(warnSpy).toHaveBeenCalled()
  })

  /**
   * TC-PERSIST-07 (PERSIST-04)
   * Quota error on setItem is swallowed — never throws — emits console.warn.
   */
  it('TC-PERSIST-07: quota error is swallowed and warns', () => {
    const quotaStub: Pick<Storage, 'getItem' | 'setItem'> = {
      getItem: (_key: string) => null,
      setItem: (_key: string, _value: string) => {
        throw new DOMException('QuotaExceededError', 'QuotaExceededError')
      },
    }
    expect(() => saveTrainerDataWith(quotaStub, defaults())).not.toThrow()
    expect(warnSpy).toHaveBeenCalled()
  })
})
