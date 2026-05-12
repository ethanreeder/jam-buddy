// src/components/trainer/FeedbackPanel.tsx — Phase 06 polish.
//
// Renders one cell per round.chords slot. Auto-advance flow:
//   - phase idle:   no slots rendered (round === null)
//   - phase playing/guessing:
//       slot index < currentSlot          → filled and locked (correct=green, wrong=red+stacked)
//       slot index === currentSlot         → active (subtle pulse highlight)
//       slot index > currentSlot           → empty placeholder
//   - phase revealed:
//       all slots filled. Wrong cells render two stacked labels:
//         top    = userGuess (red, strike-through) — clickable, plays user's wrong chord
//         bottom = actual chord (red, normal)     — clickable, plays correct chord
//       Correct cells render single chord label (green border).
//
// The now-playing highlight (playback.currentChordIndex) takes visual priority
// during the playing/guessing phases.
//
// Pure-prop component. onPlayChord lets revealed-phase clicks A/B preview chords.

import type { TrainerState } from '../../hooks/useTrainerState'
import { isSlotCorrect } from '../../hooks/useTrainerState'
import type { PlaybackState } from '../../hooks/useTrainer'
import { chordLabel, type Chord } from '../../training/chordVocab'

interface FeedbackPanelProps {
  state: TrainerState
  playback: PlaybackState
  /** Plays a single chord in isolation. Wired in revealed phase for A/B comparison. */
  onPlayChord?: (chord: Chord) => void
}

const CELL_BASE = 'min-w-20 min-h-20 px-3 py-2 rounded-lg flex flex-col items-center justify-center font-medium border-2 transition-transform duration-150'
const CELL_EMPTY = 'border-zinc-700 bg-zinc-900 text-zinc-600'
const CELL_ACTIVE = 'border-indigo-500 bg-zinc-800 text-zinc-200 animate-pulse'
const CELL_CORRECT = 'border-emerald-500 bg-emerald-950/30 text-emerald-200'
const CELL_WRONG = 'border-red-500 bg-red-950/30 text-red-200'
// Plan 06-4 Item 2: make the now-playing highlight unmistakable.
//   - Strong amber ring (visible against any cell color)
//   - Amber-tinted glow
//   - 1.10× scale (was 1.05×)
//   - Loud `animate-pulse` overlaid on top of the cell's base color
const NOW_PLAYING_RING = 'ring-4 ring-amber-400 ring-offset-2 ring-offset-zinc-900 shadow-xl shadow-amber-400/40 scale-110 animate-pulse z-10 relative'

export function FeedbackPanel({ state, playback, onPlayChord }: FeedbackPanelProps) {
  if (state.round === null) {
    return null
  }
  const round = state.round
  const phase = state.phase
  // Plan 06-4 Item 2: tonic preview hint above the slot row.
  // The TrainerCore sets currentChordIndex = -1 while the optional 1-3-5-1
  // or root preview is firing, before any progression chord plays.
  const isTonicPreviewActive = playback.currentChordIndex === -1 && playback.isPlaying

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={
          'text-xs uppercase tracking-widest text-amber-400 transition-opacity duration-150 ' +
          (isTonicPreviewActive ? 'opacity-100' : 'opacity-0')
        }
        data-testid="tonic-preview-indicator"
        aria-hidden={!isTonicPreviewActive}
      >
        ♪ Tonic
      </div>
      <div className="bg-zinc-800/50 rounded-xl p-4 flex gap-3 flex-wrap justify-center">
      {round.chords.map((actual, i) => {
        const slot = state.slots[i]
        const isNowPlaying = playback.currentChordIndex === i
        const filled = slot && slot.userGuess !== null
        const isActive = phase === 'guessing' && i === state.currentSlot && !filled
        const correct = filled && isSlotCorrect(slot, actual)

        let cellCls = CELL_BASE + ' '
        if (filled && correct) {
          cellCls += CELL_CORRECT
        } else if (filled && !correct) {
          cellCls += CELL_WRONG
        } else if (isActive) {
          cellCls += CELL_ACTIVE
        } else {
          cellCls += CELL_EMPTY
        }
        if (isNowPlaying) cellCls += ' ' + NOW_PLAYING_RING

        const testId = `feedback-slot-${i}`

        // Filled + wrong → stacked labels (user guess strike-through over actual chord)
        if (filled && !correct && slot.userGuess !== null) {
          const userGuess = slot.userGuess
          const isClickable = phase === 'revealed' && onPlayChord
          const topCls = 'text-sm line-through ' +
            (isClickable ? 'cursor-pointer hover:text-red-100' : '')
          const botCls = 'text-base mt-0.5 ' +
            (isClickable ? 'cursor-pointer hover:text-red-100' : '')
          return (
            <div key={i} data-testid={testId} className={cellCls}>
              <span
                className={topCls}
                data-testid={`feedback-slot-${i}-guess`}
                onClick={isClickable ? () => onPlayChord(userGuess) : undefined}
              >
                {chordLabel(userGuess)}
              </span>
              <span
                className={botCls}
                data-testid={`feedback-slot-${i}-actual`}
                onClick={isClickable ? () => onPlayChord(actual) : undefined}
              >
                {chordLabel(actual)}
              </span>
            </div>
          )
        }

        // Filled + correct → single label (also clickable in revealed phase to hear it)
        if (filled && correct && slot.userGuess !== null) {
          const isClickable = phase === 'revealed' && onPlayChord
          const guess = slot.userGuess
          return (
            <div
              key={i}
              data-testid={testId}
              className={cellCls + (isClickable ? ' cursor-pointer hover:bg-emerald-900/40' : '')}
              onClick={isClickable ? () => onPlayChord(guess) : undefined}
            >
              <span className="text-base">{chordLabel(guess)}</span>
            </div>
          )
        }

        // Active or empty
        return (
          <div key={i} data-testid={testId} className={cellCls}>
            <span className="text-base">—</span>
          </div>
        )
      })}
      </div>
    </div>
  )
}
