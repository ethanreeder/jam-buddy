// src/components/trainer/ComparisonPanel.tsx — Phase 06 polish.
//
// Shown only in 'revealed' phase. Renders:
//   - Headline: "✗ Not quite" (red border) or "✓ Nailed it!" (green border)
//   - The actual progression as `IV → I → I → I`
//   - Inversion annotation under each chord ("Root" / "1st inv" / "2nd inv" / "3rd inv")
//   - Hint when wrong: "Click your answer above to hear what it would sound like"
//
// Pure-prop component. Renders nothing when round is null or phase !== 'revealed'.

import { Fragment } from 'react'
import type { TrainerState } from '../../hooks/useTrainerState'
import { isSlotCorrect } from '../../hooks/useTrainerState'
import { chordLabel, type Inversion } from '../../training/chordVocab'

interface ComparisonPanelProps {
  state: TrainerState
}

const INVERSION_LABEL: Record<Inversion, string> = {
  0: 'Root',
  1: '1st inv',
  2: '2nd inv',
  3: '3rd inv',
}

export function ComparisonPanel({ state }: ComparisonPanelProps) {
  if (state.round === null || state.phase !== 'revealed') {
    return null
  }
  const round = state.round
  const allCorrect = state.slots.every((slot, i) => isSlotCorrect(slot, round.chords[i]))

  const containerCls = allCorrect
    ? 'rounded-xl p-4 border-2 border-emerald-500 bg-emerald-950/30 flex flex-col gap-2 items-center'
    : 'rounded-xl p-4 border-2 border-red-500 bg-red-950/30 flex flex-col gap-2 items-center'
  const headlineCls = allCorrect
    ? 'text-lg font-bold text-emerald-300'
    : 'text-lg font-bold text-red-300'

  return (
    <div className={containerCls} data-testid="comparison-panel">
      <span className={headlineCls}>
        {allCorrect ? '✓ Nailed it!' : '✗ Not quite'}
      </span>
      <div className="flex items-center gap-3 flex-wrap justify-center">
        {round.chords.map((chord, i) => (
          <Fragment key={i}>
            <div className="flex flex-col items-center">
              <span className="text-2xl font-bold text-zinc-100">{chordLabel(chord)}</span>
              <span className="text-[10px] text-zinc-500 uppercase tracking-wider mt-0.5">
                {INVERSION_LABEL[chord.inversion]}
              </span>
            </div>
            {i < round.chords.length - 1 && (
              <span className="text-zinc-600 text-2xl" aria-hidden="true">→</span>
            )}
          </Fragment>
        ))}
      </div>
      {!allCorrect && (
        <p className="text-xs text-zinc-400 italic mt-1">
          Click your answer above to hear what it would sound like.
        </p>
      )}
    </div>
  )
}
