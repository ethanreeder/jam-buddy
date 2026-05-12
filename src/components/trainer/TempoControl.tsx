// src/components/trainer/TempoControl.tsx — Plan 06-4 Item 5.
//
// Inline tempo slider for the main trainer view. Previously lived inside the
// SettingsDrawer's RoundControls; pulled out so the user can adjust BPM
// without opening the drawer.
//
// Persistence: tempo still lives on TrainerPrefs.tempo — no data model change.
// Range matches the previous RoundControls implementation (40..160 BPM).

import type { TrainerPrefs } from '../../training/persistence'

interface TempoControlProps {
  value: TrainerPrefs['tempo']
  onChange: (next: TrainerPrefs['tempo']) => void
}

const MIN_BPM = 40
const MAX_BPM = 160

export function TempoControl({ value, onChange }: TempoControlProps) {
  return (
    <div className="flex items-center gap-3 bg-zinc-800/60 rounded-lg px-3 py-2 w-full max-w-sm" data-testid="tempo-control">
      <label
        htmlFor="trainer-tempo-slider"
        className="text-xs font-medium text-zinc-400 uppercase tracking-wider shrink-0"
      >
        Tempo
      </label>
      <input
        id="trainer-tempo-slider"
        type="range"
        min={MIN_BPM}
        max={MAX_BPM}
        step={1}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full accent-indigo-500"
      />
      <span className="text-zinc-300 font-mono text-sm tabular-nums shrink-0">
        {value} BPM
      </span>
    </div>
  )
}
