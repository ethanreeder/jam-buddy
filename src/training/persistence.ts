import type { Chord } from './chordVocab'
import { emptyStatsStore, type StatsStore } from './stats'

// ─── Constants ────────────────────────────────────────────────────────────────

/** Stable localStorage key — version lives inside the JSON body, not here. */
export const STORAGE_KEY = 'jam-buddy.trainer'

/**
 * Current schema version. Increment when a breaking shape change lands.
 *
 * v1 → v2 (Plan 06-2 Item 4): added `baseOctave: number` to TrainerPrefs.
 * Migration stamps existing v1 prefs with `baseOctave: 4` (middle octave).
 *
 * v2 → v3 (Plan 06-4 Item 1): removed `startOnTonic: boolean` from TrainerPrefs.
 * Migration drops the field (ignored on read; never re-emitted on save).
 */
export const CURRENT_VERSION = 3 as const

/** Default baseOctave for new installs and v1→v2 migration (middle octave). */
export const DEFAULT_BASE_OCTAVE = 4 as const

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
  /** Octave where the chord root sits. Plan 06-2: range 2..6, default 4. */
  baseOctave: number
}

/** Shape of the blob written to localStorage. */
interface StoredBlob {
  version: number
  prefs: TrainerPrefs
  stats: StatsStore
}

/** Pre-v2 (v1) prefs shape — used only for the v1→v2 migration. */
interface TrainerPrefsV1 {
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

/** Pre-v3 (v2) prefs shape — used only for the v2→v3 migration. */
interface TrainerPrefsV2 {
  enabledChords: Chord[]
  instrument: 'piano' | 'guitar'
  tonicMode: 'off' | 'root' | 'chord'
  keyMode: 'fixed' | 'random'
  fixedKey: string
  length: number
  tempo: number
  adaptiveWeighting: boolean
  startOnTonic: boolean
  baseOctave: number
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
    baseOctave: DEFAULT_BASE_OCTAVE,
  }
  return { prefs, stats: emptyStatsStore() }
}

/**
 * Migrate a v1 prefs blob to v2 by stamping `baseOctave: DEFAULT_BASE_OCTAVE` (= 4).
 *
 * The v1 codebase used a hardcoded BASE_OCTAVE=3 in useTrainer.ts, but the user's
 * intent for "middle octave" is 4 — so the migration target is 4, not 3. Existing
 * users will hear chords one octave higher than before; that's the point.
 *
 * Returns a v2-shaped object (still carries the legacy `startOnTonic` field);
 * the caller chains migrateV2toV3 to strip it.
 */
export function migrateV1toV2(v1: TrainerPrefsV1): TrainerPrefsV2 {
  return { ...v1, baseOctave: DEFAULT_BASE_OCTAVE }
}

/**
 * Migrate a v2 prefs blob to v3 by dropping the obsolete `startOnTonic` field.
 *
 * Plan 06-4 Item 1: "Start on tonic" was conflated with the tonic preview.
 * The flag that forced first chord = I/i is gone; the three-way tonicMode
 * (off | root | chord) survives and is relabeled as "Start on tonic" in UI.
 */
export function migrateV2toV3(v2: TrainerPrefsV2): TrainerPrefs {
  // Destructure to drop startOnTonic without retaining a reference to it.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { startOnTonic: _drop, ...rest } = v2
  return rest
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
 * - Returns null when the stored version is unknown (older than the migration
 *   chain handles, or newer than CURRENT_VERSION) so the caller resets to defaults.
 * - On v1: applies migrateV1toV2 then migrateV2toV3 and returns the upgraded blob.
 * - On v2: applies migrateV2toV3 (drops `startOnTonic`) and returns the upgraded blob.
 * - On v3 (current): returns { prefs, stats } as-is.
 */
export function parse(raw: string): { prefs: TrainerPrefs; stats: StatsStore } | null {
  // JSON.parse may throw SyntaxError — that's intentional; callers catch it
  const parsed = JSON.parse(raw) as StoredBlob
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Stored blob is not an object')
  }
  if (parsed.version === 1) {
    // v1 → v2 → v3 migration chain.
    const v1Prefs = parsed.prefs as unknown as TrainerPrefsV1
    const v2Prefs = migrateV1toV2(v1Prefs)
    return { prefs: migrateV2toV3(v2Prefs), stats: parsed.stats }
  }
  if (parsed.version === 2) {
    // v2 → v3 migration: drop `startOnTonic`.
    const v2Prefs = parsed.prefs as unknown as TrainerPrefsV2
    return { prefs: migrateV2toV3(v2Prefs), stats: parsed.stats }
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
