import { chordKey, parseChordKey, type Chord } from './chordVocab'

// ─── Constants ────────────────────────────────────────────────────────────────

const RECENT_BUFFER_SIZE = 20
const DEFAULT_WEAK_THRESHOLD = 0.75
const DEFAULT_MIN_EXPOSURES = 8

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ChordStat {
  exposures: number
  correct: number
  recent: boolean[]
  lastSeenAt: number
}

export interface StatsStore {
  byChord: Record<string, ChordStat>
  version: 1
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Returns a new empty StatsStore. Pure — no side effects.
 */
export function emptyStatsStore(): StatsStore {
  return { byChord: {}, version: 1 }
}

/**
 * Returns a NEW StatsStore with the outcome recorded for the given chord.
 * Never mutates the input store. Keyed by chordKey(chord) — key-agnostic
 * (round key is not part of the API or data model).
 *
 * Rolling buffer: appends to recent, truncating from the front when
 * recent.length > RECENT_BUFFER_SIZE. The slice approach creates a new array
 * from prev.recent without aliasing.
 */
export function recordOutcome(store: StatsStore, chord: Chord, correct: boolean): StatsStore {
  const key = chordKey(chord)
  const prev: ChordStat = store.byChord[key] ?? {
    exposures: 0,
    correct: 0,
    recent: [],
    lastSeenAt: 0,
  }

  // Build new recent array — slice from -(RECENT_BUFFER_SIZE - 1) to keep last N-1 entries,
  // then append the new outcome. This avoids mutation entirely.
  const nextRecent: boolean[] =
    prev.recent.length < RECENT_BUFFER_SIZE
      ? [...prev.recent, correct]
      : [...prev.recent.slice(-(RECENT_BUFFER_SIZE - 1)), correct]

  const next: ChordStat = {
    exposures: prev.exposures + 1,
    correct: prev.correct + (correct ? 1 : 0),
    recent: nextRecent,
    lastSeenAt: Date.now(),
  }

  return {
    ...store,
    byChord: { ...store.byChord, [key]: next },
  }
}

/**
 * Returns chords whose rolling accuracy is below threshold AND whose total
 * exposures >= minExposures. Chords with fewer than minExposures are excluded
 * even if their accuracy is 0% — prevents "100% on 1 exposure" false positives.
 *
 * Uses recentAccuracy (recent array only, not total correct/exposures) so that
 * improvement over time is reflected quickly.
 */
export function weakChords(
  store: StatsStore,
  threshold: number = DEFAULT_WEAK_THRESHOLD,
  minExposures: number = DEFAULT_MIN_EXPOSURES,
): Chord[] {
  const result: Chord[] = []
  for (const [key, stat] of Object.entries(store.byChord)) {
    if (stat.exposures < minExposures) continue
    if (stat.recent.length === 0) continue
    const accuracy = stat.recent.filter(Boolean).length / stat.recent.length
    if (accuracy < threshold) {
      result.push(parseChordKey(key))
    }
  }
  return result
}

/**
 * Helper: recent accuracy for a chord key in the store.
 * Returns null if no stat exists or recent array is empty.
 */
export function recentAccuracy(store: StatsStore, chord: Chord): number | null {
  const key = chordKey(chord)
  const stat = store.byChord[key]
  if (!stat || stat.recent.length === 0) return null
  return stat.recent.filter(Boolean).length / stat.recent.length
}
