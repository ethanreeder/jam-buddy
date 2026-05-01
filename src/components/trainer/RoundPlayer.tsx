// src/components/trainer/RoundPlayer.tsx — Phase 06 polish.
//
// Stateless leaf component. Visibility/disabled logic derives PURELY from props.
//
// Phase 06 layout:
//   - phase idle:     big indigo Play button
//   - phase playing:  Replay (disabled while audio fires, but visible)
//   - phase guessing: prominent yellow Replay button (large card)
//   - phase revealed: smaller Replay + Next link
//
// Show Answer was removed in phase 06 — tap a slot in FeedbackPanel to A/B
// preview chords instead.

import type { TrainerState } from '../../hooks/useTrainerState'
import type { SamplerStatus } from '../../hooks/useSamplerEngine'

interface RoundPlayerProps {
  state: TrainerState
  sampler: { status: SamplerStatus; error: string | null }
  canPlay: boolean
  onPlay: () => void
  onReplay: () => void
  onNext: () => void
}

const PLAY_ENABLED =
  'px-8 py-4 rounded-xl font-bold text-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors'
const PLAY_DISABLED = 'px-8 py-4 rounded-xl font-bold text-lg bg-zinc-700 text-zinc-500 cursor-not-allowed'
const REPLAY_BIG =
  'px-8 py-4 rounded-xl font-bold text-lg bg-yellow-500 hover:bg-yellow-400 text-zinc-900 transition-colors flex items-center gap-2'
const REPLAY_SMALL =
  'px-4 py-2 rounded-lg font-medium bg-zinc-700 hover:bg-zinc-600 text-zinc-200 transition-colors'
const NEXT_LINK =
  'px-4 py-2 rounded-lg font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition-colors'

export function RoundPlayer({
  state, sampler, canPlay, onPlay, onReplay, onNext,
}: RoundPlayerProps) {
  const playDisabled = !canPlay || sampler.status === 'loading' || sampler.status === 'error'
  const phase = state.phase

  return (
    <div className="flex flex-col gap-3 items-center">
      {phase === 'idle' && (
        <button
          onClick={onPlay}
          disabled={playDisabled}
          className={playDisabled ? PLAY_DISABLED : PLAY_ENABLED}
        >
          Play
        </button>
      )}
      {phase === 'guessing' && (
        <button
          onClick={onReplay}
          className={REPLAY_BIG}
          data-testid="replay-big"
        >
          <span aria-hidden="true">↻</span>
          <span>Replay</span>
        </button>
      )}
      {(phase === 'playing' || phase === 'revealed') && (
        <button onClick={onReplay} className={REPLAY_SMALL}>
          Replay
        </button>
      )}
      {phase === 'revealed' && (
        <button onClick={onNext} className={NEXT_LINK}>
          Next →
        </button>
      )}
      <div className="text-xs text-zinc-500">
        Sampler: {sampler.status}
        {sampler.error && <span className="text-red-400 ml-2">{sampler.error}</span>}
      </div>
    </div>
  )
}
