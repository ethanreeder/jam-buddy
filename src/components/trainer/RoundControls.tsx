// src/components/trainer/RoundControls.tsx — Plan 04-02 Task 2.
//
// Stateless leaf component: 7 prefs controls (tonic preview, key mode + fixedKey,
// length slider, tempo slider, instrument, adaptive weighting checkbox, start
// on tonic checkbox). Edits flow exclusively through the onChange(updater) callback;
// the component does NOT own any prefs state.
//
// REQ coverage: implicit-but-required (Spec § user flow — 7 controls).
// REQ ANSWER (Safari hint): renders the OGG/Safari guitar limitation note BELOW
// the Instrument segmented control when isSafari() returns true.
//
// Component contract (Pitfall 9): pure-prop only — never imports the composition hook.
// Pitfall 5: All Tailwind class strings are static literals — no dynamic concatenation.

import type { TrainerPrefs } from '../../training/persistence'
import { KEYS } from '../../training/chordVocab'
import { isSafari } from '../../utils/browser'

interface RoundControlsProps {
  value: TrainerPrefs
  onChange: (updater: (p: TrainerPrefs) => TrainerPrefs) => void
}

// ─── Static class palette ─────────────────────────────────────────────────────

const SECTION = 'bg-zinc-800 rounded-xl p-4 flex flex-col gap-2'
const LABEL = 'text-sm font-medium text-zinc-300 uppercase tracking-wider'
const SEG_ON = 'px-3 py-1.5 rounded-lg text-sm font-medium bg-indigo-600 text-white'
const SEG_OFF = 'px-3 py-1.5 rounded-lg text-sm font-medium bg-zinc-900 text-zinc-400 hover:text-white'
const KEY_ON = 'py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white'
const KEY_OFF = 'py-2 rounded-lg text-sm font-medium bg-zinc-900 text-zinc-400 hover:text-white'
const SLIDER = 'w-full accent-indigo-500'
const VALUE_TEXT = 'text-zinc-300 font-mono text-sm tabular-nums'
const CHECKBOX_ROW = 'flex items-center gap-2 text-sm text-zinc-300'
const STEPPER_BTN = 'min-w-9 min-h-9 px-3 rounded-lg text-sm font-medium bg-zinc-900 text-zinc-200 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'

// ─── Base octave bounds (Plan 06-2 Item 4) ────────────────────────────────────

const BASE_OCTAVE_MIN = 2
const BASE_OCTAVE_MAX = 6

// ─── Component ────────────────────────────────────────────────────────────────

export function RoundControls({ value, onChange }: RoundControlsProps) {
  const safari = isSafari()

  // Helper: produce an updater that merges a partial onto prev.
  // Matches the setPrefs(updater: (p) => p) signature on UseTrainer.
  const set = <K extends keyof TrainerPrefs>(k: K, v: TrainerPrefs[K]) => {
    onChange(p => ({ ...p, [k]: v }))
  }

  return (
    <div className="flex flex-col gap-4">
      {/* ── 1. Tonic preview ──────────────────────────────────────────── */}
      <section className={SECTION}>
        <span className={LABEL}>Tonic preview</span>
        <div className="flex gap-2" role="group" aria-label="Tonic preview">
          {(['off', 'root', 'chord'] as const).map(mode => (
            <button
              key={mode}
              onClick={() => set('tonicMode', mode)}
              className={value.tonicMode === mode ? SEG_ON : SEG_OFF}
            >
              {mode === 'chord' ? '1-3-5-octave' : mode === 'root' ? 'Root' : 'Off'}
            </button>
          ))}
        </div>
      </section>

      {/* ── 2. Key mode + fixedKey picker ─────────────────────────────── */}
      <section className={SECTION}>
        <span className={LABEL}>Key mode</span>
        <div className="flex gap-2" role="group" aria-label="Key mode">
          {(['fixed', 'random'] as const).map(mode => (
            <button
              key={mode}
              onClick={() => set('keyMode', mode)}
              className={value.keyMode === mode ? SEG_ON : SEG_OFF}
            >
              {mode === 'fixed' ? 'Fixed' : 'Random'}
            </button>
          ))}
        </div>
        {value.keyMode === 'fixed' && (
          <div className="grid grid-cols-6 gap-2 mt-2" role="group" aria-label="Fixed key">
            {KEYS.map(k => (
              <button
                key={k}
                onClick={() => set('fixedKey', k)}
                className={value.fixedKey === k ? KEY_ON : KEY_OFF}
              >
                {k}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ── 3. Length slider 2..8 ─────────────────────────────────────── */}
      <section className={SECTION}>
        <label htmlFor="rc-length-slider" className={LABEL}>Length</label>
        <div className="flex items-center gap-3">
          <input
            id="rc-length-slider"
            type="range"
            min={2}
            max={8}
            step={1}
            value={value.length}
            onChange={e => set('length', Number(e.target.value))}
            className={SLIDER}
          />
          <span className={VALUE_TEXT}>{value.length}</span>
        </div>
      </section>

      {/* ── 4. Tempo slider 40..160 BPM ──────────────────────────────── */}
      <section className={SECTION}>
        <label htmlFor="rc-tempo-slider" className={LABEL}>Tempo</label>
        <div className="flex items-center gap-3">
          <input
            id="rc-tempo-slider"
            type="range"
            min={40}
            max={160}
            step={1}
            value={value.tempo}
            onChange={e => set('tempo', Number(e.target.value))}
            className={SLIDER}
          />
          <span className={VALUE_TEXT}>{value.tempo} BPM</span>
        </div>
      </section>

      {/* ── 4b. Base octave stepper (Plan 06-2 Item 4) ─────────────────── */}
      <section className={SECTION}>
        <span className={LABEL}>Base octave</span>
        <div className="flex items-center gap-3" role="group" aria-label="Base octave">
          <button
            type="button"
            onClick={() => set('baseOctave', Math.max(BASE_OCTAVE_MIN, value.baseOctave - 1))}
            disabled={value.baseOctave <= BASE_OCTAVE_MIN}
            aria-label="Decrease base octave"
            className={STEPPER_BTN}
          >
            −
          </button>
          <span
            className={VALUE_TEXT}
            data-testid="base-octave-value"
            aria-live="polite"
          >
            {value.baseOctave}
          </span>
          <button
            type="button"
            onClick={() => set('baseOctave', Math.min(BASE_OCTAVE_MAX, value.baseOctave + 1))}
            disabled={value.baseOctave >= BASE_OCTAVE_MAX}
            aria-label="Increase base octave"
            className={STEPPER_BTN}
          >
            +
          </button>
          <span className="text-xs text-zinc-500">range {BASE_OCTAVE_MIN}–{BASE_OCTAVE_MAX}</span>
        </div>
      </section>

      {/* ── 5. Instrument segmented + Safari note ────────────────────── */}
      <section className={SECTION}>
        <span className={LABEL}>Instrument</span>
        <div className="flex gap-2" role="group" aria-label="Instrument">
          {(['piano', 'guitar'] as const).map(inst => (
            <button
              key={inst}
              onClick={() => set('instrument', inst)}
              className={value.instrument === inst ? SEG_ON : SEG_OFF}
            >
              {inst === 'piano' ? 'Piano' : 'Guitar'}
            </button>
          ))}
        </div>
        {safari && (
          <p className="text-xs text-amber-400/80 mt-1">
            Guitar uses MP3 samples on Safari for full compatibility.
          </p>
        )}
      </section>

      {/* ── 6. Adaptive weighting checkbox ───────────────────────────── */}
      <section className={SECTION}>
        <label className={CHECKBOX_ROW}>
          <input
            type="checkbox"
            checked={value.adaptiveWeighting}
            onChange={e => set('adaptiveWeighting', e.target.checked)}
            className="accent-indigo-500"
          />
          Adaptive weighting (bias toward weak chords)
        </label>
      </section>

      {/* ── 7. Start on tonic checkbox ───────────────────────────────── */}
      <section className={SECTION}>
        <label className={CHECKBOX_ROW}>
          <input
            type="checkbox"
            checked={value.startOnTonic}
            onChange={e => set('startOnTonic', e.target.checked)}
            className="accent-indigo-500"
          />
          Start on tonic (force first chord = I/i)
        </label>
      </section>
    </div>
  )
}
