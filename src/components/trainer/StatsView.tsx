// src/components/trainer/StatsView.tsx — Plan 04-02 Task 3.
//
// Stateless leaf component: accuracy heatmap (one cell per exposed
// (degree, quality) pair, aggregated over inversions per 04-RESEARCH.md
// Open Q recommendation) + weak-chord list + Reset stats button gated on
// window.confirm().
//
// REQ STATS-05: per-chord accuracy view + weak-chords list + reset path.
// Reset gated on window.confirm() — both true/false branches tested.
//
// Component contract (Pitfall 9): pure-prop only — never imports the composition hook.
// Pitfall 5: All Tailwind class strings are static literals (no concat/interp).

import type { StatsStore } from '../../training/stats'
import { weakChords } from '../../training/stats'
import { chordLabel, parseChordKey } from '../../training/chordVocab'
import type { Chord, DegreeSymbol, Quality } from '../../training/chordVocab'

interface StatsViewProps {
  stats: StatsStore
  onReset: () => void
}

// ─── Public helper ────────────────────────────────────────────────────────────

/**
 * Returns the literal Tailwind class string for a heatmap cell given exposure
 * count and correct-count. Exposures < 8 → desaturated zinc (still warming up).
 * Otherwise: red < 50%, yellow 50%-75%, green ≥ 75%.
 *
 * Returned class strings are LITERAL constants — Pitfall 5 protection
 * (Tailwind cannot scan dynamic class names).
 */
export function accuracyColor(correct: number, exposures: number): string {
  if (exposures < 8) return 'bg-zinc-700 text-zinc-500'
  const acc = correct / exposures
  if (acc < 0.5) return 'bg-red-600 text-white'
  if (acc < 0.75) return 'bg-yellow-500 text-zinc-900'
  return 'bg-green-600 text-white'
}

// ─── Heatmap aggregation (over inversions) ────────────────────────────────────

interface HeatmapEntry {
  key: string                 // `${degree}:${quality}`
  degree: DegreeSymbol
  quality: Quality
  exposures: number
  correct: number
}

/**
 * Walks stats.byChord and groups entries by (degree, quality), summing
 * exposures and correct counts. Inversion is dropped at this layer per
 * 04-RESEARCH.md Open Q recommendation — heatmap is per chord type, not
 * per voicing (the weak-list still keeps full Chord including inversion).
 */
function buildHeatmap(stats: StatsStore): HeatmapEntry[] {
  const groups = new Map<string, HeatmapEntry>()
  for (const [storedKey, stat] of Object.entries(stats.byChord)) {
    let chord: Chord
    try {
      chord = parseChordKey(storedKey)
    } catch {
      continue  // skip malformed keys defensively
    }
    const groupKey = `${chord.degree}:${chord.quality}`
    const prev = groups.get(groupKey)
    if (prev) {
      prev.exposures += stat.exposures
      prev.correct += stat.correct
    } else {
      groups.set(groupKey, {
        key: groupKey,
        degree: chord.degree,
        quality: chord.quality,
        exposures: stat.exposures,
        correct: stat.correct,
      })
    }
  }
  // Stable order: by groupKey string for deterministic rendering
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key))
}

// ─── Component ────────────────────────────────────────────────────────────────

export function StatsView({ stats, onReset }: StatsViewProps) {
  const heatmap = buildHeatmap(stats)
  const weak = weakChords(stats)

  const handleReset = () => {
    if (window.confirm('Reset all stats? This cannot be undone.')) {
      onReset()
    }
  }

  return (
    <div className="flex flex-col gap-4 bg-zinc-800 rounded-xl p-4">
      <span className="text-sm font-medium text-zinc-300 uppercase tracking-wider">
        Stats
      </span>

      {/* Heatmap */}
      <div data-testid="heatmap" className="flex flex-wrap gap-2">
        {heatmap.length === 0 ? (
          <p className="text-xs text-zinc-500">No exposures yet — play a round to start tracking accuracy.</p>
        ) : (
          heatmap.map(entry => {
            // Use a representative Chord (inversion 0) for the cell label
            const repChord: Chord = { degree: entry.degree, quality: entry.quality, inversion: 0 }
            return (
              <div
                key={entry.key}
                data-testid="heatmap-cell"
                className={`px-2 py-1 rounded-md text-xs font-mono ${accuracyColor(entry.correct, entry.exposures)}`}
                title={`${entry.correct}/${entry.exposures}`}
              >
                {chordLabel(repChord)}
              </div>
            )
          })
        )}
      </div>

      {/* Weak chord list */}
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
          Weak chords
        </span>
        {weak.length === 0 ? (
          <p className="text-xs text-zinc-500">No weak chords yet — keep practicing.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {weak.map((chord, i) => (
              <li
                key={`${chord.degree}:${chord.quality}:${chord.inversion}:${i}`}
                className="px-2 py-1 rounded-md text-xs font-mono bg-zinc-900 text-zinc-200"
              >
                {chordLabel(chord)}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Reset */}
      <div>
        <button
          onClick={handleReset}
          className="px-3 py-1.5 rounded-lg text-sm font-medium bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-700"
        >
          Reset stats
        </button>
      </div>
    </div>
  )
}
