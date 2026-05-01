// src/components/trainer/SessionStatsBar.tsx — Phase 06 polish.
//
// Top-of-page session counter. Renders three big numbers (correct, total,
// accuracy %) with small uppercase labels underneath, matching the screenshot
// reference. Counters scope to the current session: they reset only on page
// reload (because TrainerCore is constructed once per mount).
//
// Pure-prop component — receives sessionStats from TrainerState.

import type { SessionStats } from '../../hooks/useTrainerState'

interface SessionStatsBarProps {
  sessionStats: SessionStats
}

const STAT_NUMBER = 'text-3xl font-bold text-zinc-100 tabular-nums'
const STAT_LABEL = 'text-[10px] uppercase tracking-widest text-zinc-500 mt-1'
const DIVIDER = 'h-10 w-px bg-zinc-700'

export function SessionStatsBar({ sessionStats }: SessionStatsBarProps) {
  const { correct, total } = sessionStats
  const accuracy = total === 0 ? 0 : Math.round((correct / total) * 100)

  return (
    <div className="flex items-center justify-center gap-6 px-6 py-3 bg-zinc-800/50 rounded-xl">
      <div className="flex flex-col items-center" data-testid="stat-correct">
        <span className={STAT_NUMBER}>{correct}</span>
        <span className={STAT_LABEL}>Correct</span>
      </div>
      <div className={DIVIDER} />
      <div className="flex flex-col items-center" data-testid="stat-total">
        <span className={STAT_NUMBER}>{total}</span>
        <span className={STAT_LABEL}>Total</span>
      </div>
      <div className={DIVIDER} />
      <div className="flex flex-col items-center" data-testid="stat-accuracy">
        <span className={STAT_NUMBER}>{accuracy}%</span>
        <span className={STAT_LABEL}>Accuracy</span>
      </div>
    </div>
  )
}
