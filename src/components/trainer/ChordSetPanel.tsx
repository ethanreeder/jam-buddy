// src/components/trainer/ChordSetPanel.tsx — Plan 04-03 Task 3.
//
// Stateless leaf component: preset rung row (12 named ladder rungs + Drill +
// Custom from PRESETS), a degree×quality toggle grid (rows = DegreeSymbol in
// stable order, cols = qualities allowed for that degree per
// DEGREE_ALLOWED_QUALITIES), inversion sub-toggle chips below a cell when its
// root inversion is enabled, and a "X chords selected" counter.
//
// Click a preset → onApplyPreset(preset, false) (replace). Shift-click →
// onApplyPreset(preset, true) (stack/add). Drill Weak Chords is disabled when
// weakChords(stats).length === 0.
//
// Component contract (Pitfall 9): pure-prop only — never imports the composition hook.

import { PRESETS, type Preset } from '../../training/presets'
import {
  DEGREE_ORDER,
  QUALITY_ORDER,
  DEGREE_ALLOWED_QUALITIES,
  MAX_INVERSION,
  chordKey,
  type Chord,
  type Inversion,
} from '../../training/chordVocab'
import { weakChords, type StatsStore } from '../../training/stats'

interface ChordSetPanelProps {
  toggled: Chord[]
  stats: StatsStore
  onToggleChord: (chord: Chord) => void
  onApplyPreset: (preset: Preset, stack: boolean) => void
}

export function ChordSetPanel({
  toggled, stats, onToggleChord, onApplyPreset,
}: ChordSetPanelProps) {
  const toggledKeys = new Set(toggled.map(chordKey))
  const noWeakChords = weakChords(stats).length === 0

  return (
    <div className="flex flex-col gap-4">
      {/* Preset row */}
      <div className="flex gap-2 flex-wrap">
        {PRESETS.map(preset => {
          const isDrill = preset.id === 'drill'
          const disabled = isDrill && noWeakChords
          return (
            <button
              key={preset.id}
              disabled={disabled}
              title="Click to replace toggled set; shift-click to stack/add"
              onClick={e => onApplyPreset(preset, e.shiftKey)}
              className={disabled
                ? 'px-3 py-1.5 rounded-lg bg-zinc-700 text-zinc-500 cursor-not-allowed'
                : 'px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200'}
            >
              {preset.name}
            </button>
          )
        })}
      </div>

      {/* Counter */}
      <p className="text-xs text-zinc-500">
        {toggled.length} chord{toggled.length === 1 ? '' : 's'} selected
      </p>

      {/* Toggle grid */}
      <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-700/50 overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr>
              <th></th>
              {QUALITY_ORDER.map(q => (
                <th
                  key={q}
                  className="px-2 py-1 text-zinc-500 font-mono text-[10px]"
                >
                  {q}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DEGREE_ORDER.map(deg => (
              <tr key={deg}>
                <td className="px-2 py-1 text-zinc-400 font-medium">{deg}</td>
                {QUALITY_ORDER.map(q => {
                  if (!DEGREE_ALLOWED_QUALITIES[deg].has(q)) {
                    return <td key={q} aria-hidden="true" />
                  }
                  const rootChord: Chord = { degree: deg, quality: q, inversion: 0 }
                  const rootOn = toggledKeys.has(chordKey(rootChord))
                  return (
                    <td key={q} className="px-1 py-1 align-top">
                      <button
                        onClick={() => onToggleChord(rootChord)}
                        data-testid={`cell-${deg}-${q}`}
                        className={rootOn
                          ? 'px-2 py-1 rounded bg-indigo-600 text-white text-xs'
                          : 'px-2 py-1 rounded bg-zinc-800 text-zinc-400 hover:text-white text-xs'}
                      >
                        {q}
                      </button>
                      {rootOn && MAX_INVERSION[q] > 0 && (
                        <div className="flex gap-0.5 mt-1">
                          {Array.from({ length: MAX_INVERSION[q] }, (_, idx) => idx + 1).map(inv => {
                            const invChord: Chord = {
                              degree: deg,
                              quality: q,
                              inversion: inv as Inversion,
                            }
                            const invOn = toggledKeys.has(chordKey(invChord))
                            return (
                              <button
                                key={inv}
                                onClick={() => onToggleChord(invChord)}
                                data-testid={`chip-${deg}-${q}-${inv}`}
                                className={invOn
                                  ? 'text-[10px] px-1 rounded bg-indigo-500 text-white'
                                  : 'text-[10px] px-1 rounded bg-zinc-700 text-zinc-400 hover:text-white'}
                              >
                                /{inv}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
