// src/components/trainer/ChordSetPanel.tsx — Phase 06 polish.
//
// Toggle matrix where each (degree, quality) cell embeds 4 inversion
// sub-toggles laid out horizontally: `R 1 2 3`. Each sub-toggle is independently
// clickable and toggles a single (degree, quality, inversion) chord on/off.
// Sub-toggles for inversions > MAX_INVERSION[quality] render disabled (greyed).
//
// Above the matrix we keep the preset row + `X chords selected` counter, both
// unchanged from prior behavior.
//
// The major use case this enables: the user toggles e.g. "I R", "I 1", "I 2"
// and trains on inversion recognition for a single chord type.
//
// Pure-prop component.

import {
  PRESETS,
  type Preset,
} from '../../training/presets'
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

const INVERSIONS: readonly Inversion[] = [0, 1, 2, 3] as const

const SUB_ON = 'text-[10px] px-1.5 py-0.5 rounded bg-indigo-500 text-white font-mono'
const SUB_OFF = 'text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700 font-mono'
const SUB_DISABLED = 'text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-700 cursor-not-allowed font-mono opacity-40'

const INVERSION_TICK: Record<Inversion, string> = {
  0: 'R',
  1: '1',
  2: '2',
  3: '3',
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
                ? 'px-3 py-1.5 rounded-lg bg-zinc-700 text-zinc-500 cursor-not-allowed text-sm'
                : 'px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm'}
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

      {/* Matrix: rows = degree, columns = quality, each cell = 4 inversion chips */}
      <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-700/50 overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr>
              <th></th>
              {QUALITY_ORDER.map(q => (
                <th
                  key={q}
                  className="px-2 py-1 text-zinc-500 font-mono text-[10px] text-left"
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
                  const maxInv = MAX_INVERSION[q]
                  return (
                    <td key={q} className="px-1 py-1 align-top">
                      <div
                        className="flex gap-0.5"
                        data-testid={`cell-${deg}-${q}`}
                      >
                        {INVERSIONS.map(inv => {
                          if (inv > maxInv) {
                            return (
                              <button
                                key={inv}
                                disabled
                                aria-disabled="true"
                                className={SUB_DISABLED}
                                data-testid={`chip-${deg}-${q}-${inv}`}
                              >
                                {INVERSION_TICK[inv]}
                              </button>
                            )
                          }
                          const chord: Chord = { degree: deg, quality: q, inversion: inv }
                          const on = toggledKeys.has(chordKey(chord))
                          return (
                            <button
                              key={inv}
                              onClick={() => onToggleChord(chord)}
                              className={on ? SUB_ON : SUB_OFF}
                              data-testid={`chip-${deg}-${q}-${inv}`}
                            >
                              {INVERSION_TICK[inv]}
                            </button>
                          )
                        })}
                      </div>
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
