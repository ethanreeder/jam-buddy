import type { Chord } from './chordVocab'
import { emptyStatsStore, type StatsStore } from './stats'

// ─── Constants ────────────────────────────────────────────────────────────────

/** Stable localStorage key — version lives inside the JSON body, not here. */
export const STORAGE_KEY = 'jam-buddy.trainer'

/** Current schema version. Increment when a breaking shape change lands. */
export const CURRENT_VERSION = 1 as const

// ─── Types ────────────────────────────────────────────────────────────────────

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

/** Shape of the blob written to localStorage. */
interface StoredBlob {
  version: number
  prefs: TrainerPrefs
  stats: StatsStore
}

// ─── Pure-logic core ──────────────────────────────────────────────────────────

/**
 * Canonical starter values for a fresh install.
 * enabledChords contains the four most common major-key chords (I, IV, V, vi).
 */
export function defaults(): { prefs: TrainerPrefs; stats: StatsStore } {
  const prefs: TrainerPrefs = {
    enabledChords: [
      { degree: 'I', quality: 'maj', inversion: 0 },
      { degree: 'IV', quality: 'maj', inversion: 0 },
      { degree: 'V', quality: 'maj', inversion: 0 },
      { degree: 'vi', quality: 'min', inversion: 0 },
    ],
    instrument: 'piano',
    tonicMode: 'chord',
    keyMode: 'fixed',
    fixedKey: 'C',
    length: 4,
    tempo: 90,
    adaptiveWeighting: false,
    startOnTonic: false,
  }
  return { prefs, stats: emptyStatsStore() }
}

/**
 * Serializes prefs + stats into a JSON string suitable for localStorage.
 * The version field is written at the top level of the JSON body.
 */
export function serialize(prefs: TrainerPrefs, stats: StatsStore): string {
  const blob: StoredBlob = { version: CURRENT_VERSION, prefs, stats }
  return JSON.stringify(blob)
}

/**
 * Parses a raw JSON string from localStorage.
 *
 * - Throws a SyntaxError (via JSON.parse) on syntactically invalid input.
 *   The caller (I/O wrapper) is responsible for catching and resetting.
 * - Returns null when the stored version does not match CURRENT_VERSION,
 *   so the caller can reset to defaults without crashing.
 * - Returns { prefs, stats } when version matches; trusts the shape since
 *   full schema validation is deferred to a v2 migration layer.
 */
export function parse(raw: string): { prefs: TrainerPrefs; stats: StatsStore } | null {
  // JSON.parse may throw SyntaxError — that's intentional; callers catch it
  const parsed = JSON.parse(raw) as StoredBlob
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Stored blob is not an object')
  }
  if (parsed.version !== CURRENT_VERSION) return null
  return { prefs: parsed.prefs, stats: parsed.stats }
}

// ─── I/O wrappers (injectable storage) ───────────────────────────────────────

/**
 * Loads trainer data using the provided Storage-shaped object.
 * Uses Pick<Storage> so tests can pass a simple stub without implementing
 * the full Storage interface (length, key(), removeItem(), clear()).
 *
 * Never throws — returns defaults + console.warn on every failure path.
 */
export function loadTrainerDataWith(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
): { prefs: TrainerPrefs; stats: StatsStore } {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw === null) return defaults()
    const result = parse(raw)
    if (result === null) {
      console.warn('jam-buddy: trainer storage version mismatch. Resetting to defaults.')
      return defaults()
    }
    return result
  } catch (e) {
    console.warn('jam-buddy: trainer storage corrupt. Resetting to defaults.', e)
    return defaults()
  }
}

/**
 * Saves trainer data using the provided Storage-shaped object.
 * Swallows DOMException quota errors — never throws — emits console.warn.
 */
export function saveTrainerDataWith(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  data: { prefs: TrainerPrefs; stats: StatsStore },
): void {
  try {
    storage.setItem(STORAGE_KEY, serialize(data.prefs, data.stats))
  } catch (e) {
    console.warn('jam-buddy: failed to save trainer data.', e)
    // intentional: app continues without persistence; no rethrow
  }
}

// ─── Top-level I/O (direct localStorage) ─────────────────────────────────────

/**
 * Loads trainer data from window.localStorage.
 * Guards against environments where window or localStorage is unavailable (e.g. SSR, node).
 */
export function loadTrainerData(): { prefs: TrainerPrefs; stats: StatsStore } {
  if (typeof window === 'undefined' || !window.localStorage) {
    console.warn('jam-buddy: window.localStorage is unavailable. Using defaults.')
    return defaults()
  }
  return loadTrainerDataWith(window.localStorage)
}

/**
 * Saves trainer data to window.localStorage.
 * Silently skips if localStorage is unavailable (e.g. SSR, node).
 */
export function saveTrainerData(data: { prefs: TrainerPrefs; stats: StatsStore }): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  saveTrainerDataWith(window.localStorage, data)
}
