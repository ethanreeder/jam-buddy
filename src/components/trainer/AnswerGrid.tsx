// src/components/trainer/AnswerGrid.tsx — Plan 04-03 Task 2.
//
// Stateless leaf component: one button per chord in the toggled set, sorted by
// compareChords (degree → quality → inversion). Clicks emit onGuess(chord).
// Wrong-flash visual is derived purely from
// state.slots[state.currentSlot].status === 'wrong-attempted' (the 1500ms
// CLEAR_WRONG dispatch lives in TrainerCore, Phase 3 — this component owns
// no internal state).
//
// Keyboard shortcuts (ANSWER-07):
//   1..9            → first 9 sorted chords
//   shift+1..shift+9 → chords 10..18
//   r / R           → onReplay
//   a / A           → onShowAnswer
//   n / N           → onNext (only when state.phase === 'revealed')
//
// Component contract (Pitfall 9): pure-prop only — never imports the composition hook.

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
  onShowAnswer: () => void
  onNext: () => void
}

export function AnswerGrid({
  toggled, state, onGuess, onReplay, onShowAnswer, onNext,
}: AnswerGridProps) {
  const sorted = useMemo(() => [...toggled].sort(compareChords), [toggled])

  // Keyboard shortcuts (ANSWER-07). All handlers are wired through useMemo so the
  // ShortcutMap reference is stable across renders that don't change inputs.
  const shortcuts = useMemo<ShortcutMap>(() => {
    const m: ShortcutMap = {}
    for (let key = 1; key <= 9; key++) {
      m[String(key)] = (e: KeyboardEvent) => {
        const idx = e.shiftKey ? key - 1 + 9 : key - 1
        if (idx < sorted.length) onGuess(sorted[idx])
      }
    }
    m['r'] = () => onReplay()
    m['R'] = () => onReplay()
    m['a'] = () => onShowAnswer()
    m['A'] = () => onShowAnswer()
    if (state.phase === 'revealed') {
      m['n'] = () => onNext()
      m['N'] = () => onNext()
    }
    return m
  }, [sorted, onGuess, onReplay, onShowAnswer, onNext, state.phase])
  useKeyboardShortcuts(shortcuts)

  // Wrong-flash visual: which chord is currently in wrong-attempted state at
  // the active slot? Derived purely from props.
  const activeSlot = state.slots[state.currentSlot]
  const wrongChord =
    activeSlot && activeSlot.status === 'wrong-attempted' ? activeSlot.guess : null

  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
      {sorted.map((chord, i) => {
        const isWrong = wrongChord !== null
          && wrongChord.degree === chord.degree
          && wrongChord.quality === chord.quality
          && wrongChord.inversion === chord.inversion
        return (
          <button
            key={`${chord.degree}-${chord.quality}-${chord.inversion}`}
            onClick={() => onGuess(chord)}
            className={isWrong
              ? 'min-w-11 min-h-11 px-3 py-2 rounded-lg bg-red-600/40 animate-pulse text-white font-medium'
              : 'min-w-11 min-h-11 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium'}
          >
            {chordLabel(chord)}
            {i < 18 && (
              <span className="ml-1 text-[10px] text-zinc-500 font-mono">
                {i < 9 ? i + 1 : `⇧${i - 8}`}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
