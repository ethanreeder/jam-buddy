import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { SpyInstance } from 'vitest'
import {
  STORAGE_KEY,
  CURRENT_VERSION,
  defaults,
  serialize,
  parse,
  loadTrainerDataWith,
  saveTrainerDataWith,
} from './persistence'

// ─── Storage stub helper ──────────────────────────────────────────────────────

function makeStub(storedValue: string | null): Pick<Storage, 'getItem' | 'setItem'> {
  return {
    getItem: (_key: string) => storedValue,
    setItem: (_key: string, _value: string) => {},
  }
}

// ─── Shared warn spy ──────────────────────────────────────────────────────────

let warnSpy: SpyInstance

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

  it('CURRENT_VERSION is 1', () => {
    expect(CURRENT_VERSION).toBe(1)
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
    expect(warnSpy).toHaveBeenCalledAtLeastOnce()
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
    expect(warnSpy).toHaveBeenCalledAtLeastOnce()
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
    expect(warnSpy).toHaveBeenCalledAtLeastOnce()
  })
})
