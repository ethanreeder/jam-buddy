// src/components/trainer/AnswerGrid.tsx — Plan 06-4 Items 3, 4, 6.
//
// Stateless leaf component. Renders one button per toggled chord, sorted by
// compareChords (degree → quality → inversion).
//
// Plan 06-4 keyboard mapping (driven by useAnswerKeyboard):
//   1..7              → I, ii, iii, IV, V, vi, vii° (default major-diatonic)
//   Shift+1..7        → i, II, III, iv, v, VI, VII  (inverse-quality variant)
//   b → 2/3/6/7        → bII, bIII, bVI, bVII (1500 ms prefix window)
//   r / R             → onReplay
//   n / N / Enter     → onNext (only when phase === 'revealed')
//
// When a degree is resolved but no matching chord is toggled on, the keypress
// is a silent no-op (resolver returns null). When 'b' is armed a small "♭"
// indicator surfaces above the grid so the user knows the buffer is hot.
//
// Component contract: pure-prop only — never imports the composition hook.

import { useMemo, useState } from 'react'
import type { Chord, DegreeSymbol } from '../../training/chordVocab'
import { chordLabel, compareChords, resolveDegreeToChord } from '../../training/chordVocab'
import type { TrainerState } from '../../hooks/useTrainerState'
import { useAnswerKeyboard } from '../../hooks/useAnswerKeyboard'

interface AnswerGridProps {
  toggled: Chord[]
  state: TrainerState
  onGuess: (chord: Chord) => void
  onReplay: () => void
  onNext: () => void
}

// ─── Key-hint helpers ─────────────────────────────────────────────────────────

/** Default major-diatonic plain-digit degrees, indexed by digit (1..7). */
const PLAIN_DEGREE_BY_DIGIT: Record<number, DegreeSymbol> = {
  1: 'I', 2: 'ii', 3: 'iii', 4: 'IV', 5: 'V', 6: 'vi', 7: 'vii°',
}

/** Shift+digit inverse-quality degrees. */
const SHIFT_DEGREE_BY_DIGIT: Record<number, DegreeSymbol> = {
  1: 'i', 2: 'II', 3: 'III', 4: 'iv', 5: 'v', 6: 'VI', 7: 'VII',
}

/** Borrowed flats. */
const FLAT_DEGREE_BY_DIGIT: Partial<Record<number, DegreeSymbol>> = {
  2: 'bII', 3: 'bIII', 6: 'bVI', 7: 'bVII',
}

/**
 * Pick the most natural key hint for a chord button.
 *
 * Order:
 *   plain 1..7        → "1", "2", … (the most user-friendly mapping)
 *   shift 1..7        → "⇧1", "⇧2", …
 *   flats             → "b 2", "b 3", "b 6", "b 7"
 *
 * Hint is shown only when the chord IS the one the resolver would pick for
 * that degree — otherwise multiple buttons could claim the same hint string.
 */
function pickKeyHint(chord: Chord, toggled: readonly Chord[]): string | null {
  for (const [digit, degree] of Object.entries(PLAIN_DEGREE_BY_DIGIT) as [string, DegreeSymbol][]) {
    if (chord.degree === degree && resolveDegreeToChord(degree, toggled) === chord) {
      return digit
    }
  }
  for (const [digit, degree] of Object.entries(SHIFT_DEGREE_BY_DIGIT) as [string, DegreeSymbol][]) {
    if (chord.degree === degree && resolveDegreeToChord(degree, toggled) === chord) {
      return `⇧${digit}`
    }
  }
  for (const [digit, degree] of Object.entries(FLAT_DEGREE_BY_DIGIT) as [string, DegreeSymbol][]) {
    if (degree !== undefined && chord.degree === degree && resolveDegreeToChord(degree, toggled) === chord) {
      return `b ${digit}`
    }
  }
  return null
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AnswerGrid({
  toggled, state, onGuess, onReplay, onNext,
}: AnswerGridProps) {
  const sorted = useMemo(() => [...toggled].sort(compareChords), [toggled])
  const [flatArmed, setFlatArmed] = useState(false)

  useAnswerKeyboard({
    toggled,
    phase: state.phase,
    onGuess,
    onReplay,
    onNext,
    onFlatArmedChange: setFlatArmed,
  })

  // AnswerGrid renders only during 'guessing'. Caller gates visibility, but we
  // also short-circuit defensively: no buttons render outside 'guessing'.
  if (state.phase !== 'guessing') {
    return null
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={
          'text-xs uppercase tracking-widest text-amber-400 font-mono transition-opacity duration-100 ' +
          (flatArmed ? 'opacity-100' : 'opacity-0')
        }
        data-testid="flat-armed-indicator"
        aria-hidden={!flatArmed}
      >
        ♭ armed — press 2 / 3 / 6 / 7
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
        {sorted.map(chord => {
          const hint = pickKeyHint(chord, toggled)
          return (
            <button
              key={`${chord.degree}-${chord.quality}-${chord.inversion}`}
              onClick={() => onGuess(chord)}
              className="min-w-11 min-h-11 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium"
            >
              {chordLabel(chord)}
              {hint !== null && (
                <span className="ml-1 text-[10px] text-zinc-500 font-mono">
                  {hint}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
