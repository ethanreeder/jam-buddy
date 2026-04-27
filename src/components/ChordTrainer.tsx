// src/components/ChordTrainer.tsx — Plan 04-04 Task 1.
//
// The composition root of the trainer mode and the ONLY component in the codebase
// that imports useTrainer (locked component contract — Pitfall 9). Every sub-panel
// (ChordSetPanel, RoundControls, RoundPlayer, FeedbackPanel, AnswerGrid, StatsView)
// is pure-prop / callback; data flows down from useTrainer's surface and user
// actions flow back up through the callbacks plumbed here.
//
// Helpers (toggleChord, unionChords) are file-private — single-call-site, KISS.
//
// onResetStats writes empty stats via persistence and reloads the page. CONTEXT.md
// explicitly authorizes "via persistence" with YAGNI on undo, and a page reload is
// the simplest path that doesn't extend the Phase 3 useTrainer surface (lock invariant).

import { useTrainer } from '../hooks/useTrainer'
import { ChordSetPanel } from './trainer/ChordSetPanel'
import { RoundControls } from './trainer/RoundControls'
import { RoundPlayer } from './trainer/RoundPlayer'
import { FeedbackPanel } from './trainer/FeedbackPanel'
import { AnswerGrid } from './trainer/AnswerGrid'
import { StatsView } from './trainer/StatsView'
import { emptyStatsStore } from '../training/stats'
import { saveTrainerData } from '../training/persistence'
import { chordKey, type Chord } from '../training/chordVocab'
import type { Preset } from '../training/presets'

// ─── File-private helpers ─────────────────────────────────────────────────────

/** Toggle a chord in/out of a chord list, by chordKey identity. */
function toggleChord(list: Chord[], target: Chord): Chord[] {
  const k = chordKey(target)
  const present = list.some(c => chordKey(c) === k)
  return present
    ? list.filter(c => chordKey(c) !== k)
    : [...list, target]
}

/**
 * Dedupe-union of two chord arrays by chordKey, preserving order: original
 * entries first (in their original order), then any new entries from b.
 */
function unionChords(a: Chord[], b: Chord[]): Chord[] {
  const seen = new Set(a.map(chordKey))
  const result = [...a]
  for (const c of b) {
    const k = chordKey(c)
    if (!seen.has(k)) {
      seen.add(k)
      result.push(c)
    }
  }
  return result
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ChordTrainer() {
  const trainer = useTrainer()

  const onToggleChord = (chord: Chord) => {
    trainer.setPrefs(p => ({ ...p, enabledChords: toggleChord(p.enabledChords, chord) }))
  }

  const onApplyPreset = (preset: Preset, stack: boolean) => {
    trainer.setPrefs(p => ({
      ...p,
      enabledChords: stack ? unionChords(p.enabledChords, preset.chords) : preset.chords,
    }))
  }

  const onResetStats = () => {
    saveTrainerData({ prefs: trainer.prefs, stats: emptyStatsStore() })
    window.location.reload()
  }

  const canPlay = trainer.prefs.enabledChords.length >= 2

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto p-8 bg-zinc-900 min-h-screen">
      <h1 className="text-white font-bold text-2xl">Chord Trainer</h1>

      <section className="flex flex-col lg:flex-row gap-6">
        <div className="flex-1">
          <ChordSetPanel
            toggled={trainer.prefs.enabledChords}
            stats={trainer.stats}
            onToggleChord={onToggleChord}
            onApplyPreset={onApplyPreset}
          />
        </div>
        <div className="lg:w-80">
          <RoundControls value={trainer.prefs} onChange={trainer.setPrefs} />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <RoundPlayer
          state={trainer.state}
          sampler={trainer.samplerStatus}
          canPlay={canPlay}
          onPlay={trainer.play}
          onReplay={trainer.replay}
          onShowAnswer={trainer.showAnswer}
          onNext={trainer.next}
        />
        <FeedbackPanel state={trainer.state} playback={trainer.playback} />
      </section>

      <section>
        <AnswerGrid
          toggled={trainer.prefs.enabledChords}
          state={trainer.state}
          onGuess={trainer.guess}
          onReplay={trainer.replay}
          onShowAnswer={trainer.showAnswer}
          onNext={trainer.next}
        />
      </section>

      <section>
        <StatsView stats={trainer.stats} onReset={onResetStats} />
      </section>
    </div>
  )
}
