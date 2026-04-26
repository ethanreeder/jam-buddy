// src/components/trainer/RoundPlayer.tsx — Plan 04-02 Task 1.
//
// Stateless leaf component: 4 transport buttons + sampler status line.
// Visibility/disabled logic derives PURELY from props (no internal state).
// REQ ANSWER-06: Replay button is visible in 'guessing' AND 'revealed' phases
// (any phase except 'idle') so the user can re-hear the progression after
// submitting a guess or after Show Answer reveal.
//
// Component contract (Pitfall 9): pure-prop only — never imports the composition hook.

import type { TrainerState } from '../../hooks/useTrainerState'
import type { SamplerStatus } from '../../hooks/useSamplerEngine'

interface RoundPlayerProps {
  state: TrainerState
  sampler: { status: SamplerStatus; error: string | null }
  canPlay: boolean
  onPlay: () => void
  onReplay: () => void
  onShowAnswer: () => void
  onNext: () => void
}

export function RoundPlayer({
  state, sampler, canPlay, onPlay, onReplay, onShowAnswer, onNext,
}: RoundPlayerProps) {
  const playDisabled = !canPlay || sampler.status === 'loading' || sampler.status === 'error'
  const showReplay = state.phase !== 'idle'
  const showShowAnswer = state.phase === 'guessing'
  const showNext = state.phase === 'revealed'

  return (
    <div className="flex flex-col gap-3 bg-zinc-800 rounded-xl p-4">
      <div className="flex gap-2">
        <button
          onClick={onPlay}
          disabled={playDisabled}
          className={
            playDisabled
              ? 'px-4 py-2 rounded-lg font-medium bg-zinc-700 text-zinc-500 cursor-not-allowed'
              : 'px-4 py-2 rounded-lg font-medium bg-indigo-600 hover:bg-indigo-500 text-white'
          }
        >
          Play
        </button>
        {showReplay && (
          <button
            onClick={onReplay}
            className="px-4 py-2 rounded-lg font-medium bg-zinc-700 hover:bg-zinc-600 text-zinc-200"
          >
            Replay
          </button>
        )}
        {showShowAnswer && (
          <button
            onClick={onShowAnswer}
            className="px-4 py-2 rounded-lg font-medium bg-zinc-700 hover:bg-zinc-600 text-zinc-200"
          >
            Show Answer
          </button>
        )}
        {showNext && (
          <button
            onClick={onNext}
            className="px-4 py-2 rounded-lg font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            Next
          </button>
        )}
      </div>
      <div className="text-xs text-zinc-500">
        Sampler: {sampler.status}
        {sampler.error && <span className="text-red-400 ml-2">{sampler.error}</span>}
      </div>
    </div>
  )
}
