import { useState, useCallback } from 'react'
import type { SavedPattern, PatternState } from '../types'

const PATTERNS_KEY = 'jam-buddy-patterns'
const CURRENT_ID_KEY = 'jam-buddy-current-id'

function genId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

function readPatterns(): SavedPattern[] {
  try { return JSON.parse(localStorage.getItem(PATTERNS_KEY) ?? '[]') }
  catch { return [] }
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
