// src/components/trainer/AnswerGrid.tsx — Plan 04-03 Task 2.
//
// Stateless leaf component: one button per chord in the toggled set, sorted by
// compareChords (degree → quality → inversion). Clicks emit onGuess(chord).
// Wrong-flash visual is derived purely from
// state.slots[state.currentSlot].status === 'wrong-attempted' (the 1500ms
// CLEAR_WRONG dispatch lives in TrainerCore, Phase 3 — this component owns
// no internal state).
//
// Keyboard shortcuts (phase 06):
//   1..9             → first 9 sorted chords (gated to 'guessing' phase)
//   shift+1..shift+9 → chords 10..18
//   r / R            → onReplay
//   n / N            → onNext (only when state.phase === 'revealed')
//
// Show Answer ('a' shortcut) was removed in phase 06.
// AnswerGrid only renders during 'guessing' phase.
//
// Component contract: pure-prop only — never imports the composition hook.

import { useMemo } from 'react'
import type { Chord } from '../../training/chordVocab'
import { chordLabel, compareChords } from '../../training/chordVocab'
import type { TrainerState } from '../../hooks/useTrainerState'
import { useKeyboardShortcuts, type ShortcutMap } from '../../hooks/useKeyboardShortcuts'

interface AnswerGridProps {
  toggled: Chord[]
  state: TrainerState
  onGuess: (chord: Chord) => void
  onReplay: () => void
  onNext: () => void
}

export function AnswerGrid({
  toggled, state, onGuess, onReplay, onNext,
}: AnswerGridProps) {
  const sorted = useMemo(() => [...toggled].sort(compareChords), [toggled])

  const shortcuts = useMemo<ShortcutMap>(() => {
    const m: ShortcutMap = {}
    if (state.phase === 'guessing') {
      for (let key = 1; key <= 9; key++) {
        m[String(key)] = (e: KeyboardEvent) => {
          const idx = e.shiftKey ? key - 1 + 9 : key - 1
          if (idx < sorted.length) onGuess(sorted[idx])
        }
      }
    }
    m['r'] = () => onReplay()
    m['R'] = () => onReplay()
    if (state.phase === 'revealed') {
      m['n'] = () => onNext()
      m['N'] = () => onNext()
    }
    return m
  }, [sorted, onGuess, onReplay, onNext, state.phase])
  useKeyboardShortcuts(shortcuts)

  // AnswerGrid renders only during 'guessing'. Caller gates visibility, but we
  // also short-circuit defensively: no buttons render outside 'guessing'.
  if (state.phase !== 'guessing') {
    return null
  }

  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
      {sorted.map((chord, i) => (
        <button
          key={`${chord.degree}-${chord.quality}-${chord.inversion}`}
          onClick={() => onGuess(chord)}
          className="min-w-11 min-h-11 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium"
        >
          {chordLabel(chord)}
          {i < 18 && (
            <span className="ml-1 text-[10px] text-zinc-500 font-mono">
              {i < 9 ? i + 1 : `⇧${i - 8}`}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
