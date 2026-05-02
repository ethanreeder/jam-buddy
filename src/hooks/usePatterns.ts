import { useState, useCallback } from 'react'
import type { SavedPattern, PatternState, Instrument } from '../types'

const PATTERNS_KEY = 'jam-buddy-patterns'
const CURRENT_ID_KEY = 'jam-buddy-current-id'

function genId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

/**
 * Migrates a single SavedPattern blob from any prior on-disk shape to the
 * current PatternState contract. Currently the only delta is the addition
 * of `state.instrument` (defaults to 'piano' when missing).
 *
 * Pure function — exported for direct unit testing.
 */
export function migratePattern(raw: unknown): SavedPattern {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('migratePattern: input is not an object')
  }
  const r = raw as { id?: unknown; name?: unknown; savedAt?: unknown; state?: unknown }
  if (typeof r.state !== 'object' || r.state === null) {
    throw new Error('migratePattern: missing state object')
  }
  const s = r.state as Partial<PatternState> & { instrument?: unknown }
  const instrument: Instrument =
    s.instrument === 'guitar' ? 'guitar' : 'piano'
  const migratedState: PatternState = {
    sections: s.sections ?? [],
    selectedKey: s.selectedKey ?? 'C',
    keyMode: s.keyMode ?? 'specific',
    tempo: s.tempo ?? 100,
    timeSignature: s.timeSignature ?? '4/4',
    volume: s.volume ?? 80,
    octave: s.octave ?? 4,
    chordType: s.chordType ?? 'triad',
    instrument,
  }
  return {
    id: typeof r.id === 'string' ? r.id : genId(),
    name: typeof r.name === 'string' ? r.name : 'Untitled',
    savedAt: typeof r.savedAt === 'number' ? r.savedAt : Date.now(),
    state: migratedState,
  }
}

function readPatterns(): SavedPattern[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PATTERNS_KEY) ?? '[]')
    if (!Array.isArray(raw)) return []
    return raw.map(migratePattern)
  } catch {
    return []
  }
}

function writePatterns(p: SavedPattern[]) {
  try { localStorage.setItem(PATTERNS_KEY, JSON.stringify(p)) }
  catch { /* quota / SSR */ }
}

export function usePatterns() {
  const [patterns, setPatterns] = useState<SavedPattern[]>(readPatterns)

  // Upsert (insert or update) a pattern. Returns the id.
  const upsert = useCallback((id: string, name: string, state: PatternState): string => {
    const entry: SavedPattern = { id, name, savedAt: Date.now(), state }
    setPatterns(prev => {
      const idx = prev.findIndex(p => p.id === id)
      const next = idx >= 0
        ? prev.map((p, i) => (i === idx ? entry : p))
        : [...prev, entry]
      writePatterns(next)
      return next
    })
    return id
  }, [])

  const remove = useCallback((id: string) => {
    setPatterns(prev => {
      const next = prev.filter(p => p.id !== id)
      writePatterns(next)
      return next
    })
  }, [])

  const rename = useCallback((id: string, name: string) => {
    setPatterns(prev => {
      const next = prev.map(p => p.id === id ? { ...p, name } : p)
      writePatterns(next)
      return next
    })
  }, [])

  // Persistent current-pattern ID helpers (stored in localStorage, not React state)
  const getCurrentId = useCallback((): string | null =>
    localStorage.getItem(CURRENT_ID_KEY), [])

  const setCurrentId = useCallback((id: string) =>
    localStorage.setItem(CURRENT_ID_KEY, id), [])

  return { patterns, upsert, remove, rename, genId, getCurrentId, setCurrentId }
}

// Export genId for use outside the hook too
export { genId }
