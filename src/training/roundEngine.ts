// src/training/roundEngine.ts — Full implementation (plan 01-07)
// Seedable round generator: pure function, injectable RNG, adaptive weighting.

import { chordKey, KEYS, type Chord } from './chordVocab'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface RoundConfig {
  toggledChords: Chord[]
  length: number
  keyMode: 'fixed' | 'random'
  fixedKey: string
  adaptiveWeighting: boolean
  allowRepeats: boolean
  startOnTonic: boolean
}

export interface Round {
  key: string
  chords: Chord[]
}

// ─── Constants ────────────────────────────────────────────────────────────────

/** Weak chords receive this weight multiplier relative to baseline (1). */
export const WEAK_WEIGHT_MULTIPLIER = 3

// ─── Seedable RNG ─────────────────────────────────────────────────────────────

/**
 * mulberry32 — fast, high-quality 32-bit seedable PRNG.
 * Inlined per research (no new npm dependency).
 * Returns a closure that advances internal state on each call, producing
 * values in [0, 1).
 *
 * Source: https://gist.github.com/tommyettinger/46a874533244883189143505d203312c
 */
export function mulberry32(seed: number): () => number {
  return function () {
    seed |= 0
    seed = (seed + 0x6D2B79F5) | 0
    let z = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    z = (z ^ (z + Math.imul(z ^ (z >>> 7), 61 | z))) >>> 0
    return z / 4294967296
  }
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

/**
 * Uniformly picks one element from items using the injected rng.
 * Throws explicitly on empty input — never silently returns undefined.
 */
function uniformPick<T>(items: T[], rng: () => number): T {
  if (items.length === 0) throw new Error('uniformPick: empty items array')
  const i = Math.floor(rng() * items.length)
  return items[Math.min(i, items.length - 1)] // guard floating-point rounding edge
}

/**
 * Picks one element proportionally to its weight using the injected rng.
 * Throws explicitly on empty input or mismatched lengths.
 */
function weightedPick<T>(items: T[], weights: number[], rng: () => number): T {
  if (items.length === 0) throw new Error('weightedPick: empty items array')
  if (items.length !== weights.length) {
    throw new Error(`weightedPick: items length ${items.length} !== weights length ${weights.length}`)
  }
  const total = weights.reduce((a, b) => a + b, 0)
  if (total <= 0) throw new Error('weightedPick: total weight is non-positive')

  let r = rng() * total
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]
    if (r <= 0) return items[i]
  }
  return items[items.length - 1] // floating-point safety: last element catches rounding
}

/**
 * Builds the weight array for a chord list.
 * Each chord gets WEAK_WEIGHT_MULTIPLIER if it is in weakKeys AND adaptive is on;
 * otherwise weight is 1.
 */
function buildWeights(chords: Chord[], weakKeys: Set<string>, adaptive: boolean): number[] {
  return chords.map(c =>
    adaptive && weakKeys.has(chordKey(c)) ? WEAK_WEIGHT_MULTIPLIER : 1
  )
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Generates a fully-resolved Round (key + N chords) from the given config.
 *
 * @param cfg         Round configuration — toggledChords, length, key mode, flags.
 * @param weakChords  Chords the stats engine has flagged as weak; used for adaptive weighting.
 * @param rng         Injectable RNG — defaults to Math.random for production.
 *                    Pass mulberry32(seed) in tests for full determinism.
 *
 * Throws explicitly on:
 * - Empty toggledChords
 * - length < 1
 * - startOnTonic=true but no I or i in toggledChords
 *
 * NEVER calls Math.random() directly in the function body — all randomness
 * routes through the rng parameter.
 */
export function generateRound(
  cfg: RoundConfig,
  weakChords: Chord[],
  rng: () => number = Math.random,
): Round {
  if (cfg.toggledChords.length === 0) {
    throw new Error(
      'generateRound: toggledChords is empty — at least one chord must be enabled'
    )
  }
  if (cfg.length < 1) {
    throw new Error('generateRound: length must be >= 1')
  }

  // ── Resolve key ──────────────────────────────────────────────────────────
  const key: string =
    cfg.keyMode === 'fixed'
      ? cfg.fixedKey
      : uniformPick([...KEYS], rng)

  // ── Build weak-chord lookup set ──────────────────────────────────────────
  const weakKeys = new Set(weakChords.map(chordKey))

  // ── Build chord sequence ─────────────────────────────────────────────────
  const chords: Chord[] = []

  // First chord
  let first: Chord
  if (cfg.startOnTonic) {
    const tonic = cfg.toggledChords.find(c => c.degree === 'I' || c.degree === 'i')
    if (tonic === undefined) {
      throw new Error(
        'generateRound: startOnTonic is true but no tonic chord (I or i) exists in toggledChords'
      )
    }
    first = tonic
  } else {
    const weights = buildWeights(cfg.toggledChords, weakKeys, cfg.adaptiveWeighting)
    first = weightedPick(cfg.toggledChords, weights, rng)
  }
  chords.push(first)

  // Subsequent chords
  for (let i = 1; i < cfg.length; i++) {
    const prev = chords[chords.length - 1]

    const candidatePool: Chord[] = cfg.allowRepeats
      ? cfg.toggledChords
      : cfg.toggledChords.filter(c => chordKey(c) !== chordKey(prev))

    if (candidatePool.length === 0) {
      // Edge case: allowRepeats=false with a single toggled chord.
      // Only option is to repeat — document and fall through.
      chords.push(prev)
      continue
    }

    const weights = buildWeights(candidatePool, weakKeys, cfg.adaptiveWeighting)
    const next = weightedPick(candidatePool, weights, rng)
    chords.push(next)
  }

  return { key, chords }
}
