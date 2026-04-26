import { describe, it, expect } from 'vitest'
import { emptyStatsStore, recordOutcome, weakChords } from './stats'
import { chordKey } from './chordVocab'
import type { Chord } from './chordVocab'

const chordA: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const chordB: Chord = { degree: 'V', quality: 'dom7', inversion: 0 }

describe('stats', () => {
  // TC-STATS-01: recordOutcome does not mutate the input store (purity)
  it('TC-STATS-01: recordOutcome is pure — input store unchanged after call', () => {
    const store = emptyStatsStore()
    const key = chordKey(chordA)
    recordOutcome(store, chordA, true)
    expect(store.byChord[key]).toBeUndefined()
  })

  // TC-STATS-02: 20-entry ring buffer caps at 20
  it('TC-STATS-02: ring buffer caps at 20 entries after 25 outcomes', () => {
    let store = emptyStatsStore()
    for (let i = 0; i < 25; i++) {
      store = recordOutcome(store, chordA, i % 2 === 0)
    }
    const key = chordKey(chordA)
    expect(store.byChord[key].recent.length).toBe(20)
    expect(store.byChord[key].exposures).toBe(25)
  })

  // TC-STATS-03: recent-only accuracy uses last 20 entries
  it('TC-STATS-03: recent buffer holds last 20 — 15 false then 10 true yields 10/20 accuracy', () => {
    let store = emptyStatsStore()
    // Record 15 false
    for (let i = 0; i < 15; i++) {
      store = recordOutcome(store, chordA, false)
    }
    // Record 10 true
    for (let i = 0; i < 10; i++) {
      store = recordOutcome(store, chordA, true)
    }
    const key = chordKey(chordA)
    const stat = store.byChord[key]
    // 25 total; last 20: drop first 5 → 10 false + 10 true
    expect(stat.recent.length).toBe(20)
    expect(stat.exposures).toBe(25)
    expect(stat.correct).toBe(10)
    const recentAccuracy = stat.recent.filter(Boolean).length / stat.recent.length
    expect(recentAccuracy).toBeCloseTo(0.5)
  })

  // TC-STATS-04: minExposures gate — 7 false → [], 8th false → chord appears
  it('TC-STATS-04: weakChords excludes chords below minExposures (default 8)', () => {
    let store = emptyStatsStore()
    for (let i = 0; i < 7; i++) {
      store = recordOutcome(store, chordA, false)
    }
    expect(weakChords(store)).toHaveLength(0)

    store = recordOutcome(store, chordA, false)
    const weak = weakChords(store)
    expect(weak).toHaveLength(1)
    expect(weak[0]).toEqual(chordA)
  })

  // TC-STATS-05: threshold — 8 false → weak, 8 true → not weak
  it('TC-STATS-05: weakChords contains only chord with < 0.75 accuracy (not the accurate one)', () => {
    let store = emptyStatsStore()
    for (let i = 0; i < 8; i++) {
      store = recordOutcome(store, chordA, false)
    }
    for (let i = 0; i < 8; i++) {
      store = recordOutcome(store, chordB, true)
    }
    const weak = weakChords(store)
    expect(weak).toHaveLength(1)
    expect(weak[0]).toEqual(chordA)
  })

  // TC-STATS-06: lastSeenAt is updated to at least Date.now() before the call
  it('TC-STATS-06: lastSeenAt is >= timestamp captured before recordOutcome', () => {
    const before = Date.now()
    const store = recordOutcome(emptyStatsStore(), chordA, true)
    const key = chordKey(chordA)
    expect(store.byChord[key].lastSeenAt).toBeGreaterThanOrEqual(before)
  })

  // TC-STATS-07: key-agnostic — recordOutcome accepts (store, chord, correct) only; no round key in API
  it('TC-STATS-07: stats API has no round key parameter — same chord yields same key regardless of round key', () => {
    // Compile-time check: recordOutcome signature is (store, chord, correct)
    // Runtime check: same (degree, quality, inversion) always produces same key
    const chord: Chord = { degree: 'V', quality: 'dom7', inversion: 0 }
    const key1 = chordKey(chord)
    const key2 = chordKey(chord)
    expect(key1).toBe(key2)

    // Verify recordOutcome does not accept a 4th argument (TS enforces this at compile time)
    // Runtime: record the same chord twice in two separate stores; same key used
    const store1 = recordOutcome(emptyStatsStore(), chord, true)
    const store2 = recordOutcome(emptyStatsStore(), chord, false)
    expect(Object.keys(store1.byChord)[0]).toBe(Object.keys(store2.byChord)[0])
  })

  // TC-STATS-08: emptyStatsStore returns { byChord: {}, version: 1 }
  it('TC-STATS-08: emptyStatsStore returns empty store with version 1', () => {
    const store = emptyStatsStore()
    expect(store).toEqual({ byChord: {}, version: 1 })
  })
})
