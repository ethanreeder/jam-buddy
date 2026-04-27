// src/components/trainer/FeedbackPanel.tsx — Plan 04-03 Task 3.
//
// Stateless leaf component: one cell per round.chords slot, in progression
// order. Cell visual derives PURELY from props:
//   - state.slots[i].status (open / wrong-attempted / locked-correct / revealed-only)
//   - playback.currentChordIndex (now-playing highlight when === i)
//
// No internal state. The 1500ms wrong-flash CLEAR_WRONG dispatch lives in
// TrainerCore (Phase 3), not here.
//
// Component contract (Pitfall 9): pure-prop only — never imports the composition hook.

import type { TrainerState } from '../../hooks/useTrainerState'
import type { PlaybackState } from '../../hooks/useTrainer'
import { chordLabel } from '../../training/chordVocab'

interface FeedbackPanelProps {
  state: TrainerState
  playback: PlaybackState
}

export function FeedbackPanel({ state, playback }: FeedbackPanelProps) {
  if (state.round === null) {
    return (
      <div className="bg-zinc-800 rounded-xl p-4 text-zinc-500 text-sm">
        No round in progress
      </div>
    )
  }

  return (
    <div className="bg-zinc-800 rounded-xl p-4 flex gap-2 flex-wrap">
      {state.round.chords.map((target, i) => {
        const slot = state.slots[i]
        const isNowPlaying = playback.currentChordIndex === i

        let cls = 'min-w-14 min-h-14 px-3 py-2 rounded-lg flex items-center justify-center font-medium '
        let text = ''

        if (slot && slot.status === 'locked-correct' && slot.guess) {
          cls += 'bg-green-600 text-white'
          text = chordLabel(slot.guess)
        } else if (slot && slot.status === 'wrong-attempted') {
          cls += 'bg-red-600/40 animate-pulse text-white'
          text = ''
        } else if (slot && slot.status === 'revealed-only') {
          cls += 'bg-zinc-700 text-zinc-400'
          text = chordLabel(target)
        } else {
          // open (or undefined slot — defensive default)
          cls += 'bg-zinc-900 text-zinc-600'
          text = ''
        }

        if (isNowPlaying) {
          cls += ' scale-105 ring-2 ring-indigo-500 shadow-lg shadow-indigo-500/30'
        }

        return (
          <div key={i} data-testid={`feedback-slot-${i}`} className={cls}>
            {text || '—'}
          </div>
        )
      })}
    </div>
  )
}
