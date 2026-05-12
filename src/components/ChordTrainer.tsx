// src/components/ChordTrainer.tsx — Phase 06 polish (UX overhaul).
//
// Composition root. ChordTrainer owns:
//   - useTrainer (the only place this hook is called)
//   - the local `settingsOpen` state for the slide-in drawer
//
// Main view layout (top to bottom):
//   - SessionStatsBar + gear icon (top-right, opens drawer)
//   - "What progression did you hear?" prompt (revealed only)
//   - RoundPlayer (Play / Replay / Next)
//   - FeedbackPanel slot row
//   - AnswerGrid (guessing) OR ComparisonPanel + PostCheckChordStrip (revealed)
//
// Drawer (slide-in from right) holds: ChordSetPanel + RoundControls + StatsView.

import { useMemo, useState } from 'react'
import { useTrainer } from '../hooks/useTrainer'
import { useKeyboardShortcuts, type ShortcutMap } from '../hooks/useKeyboardShortcuts'
import { ChordSetPanel } from './trainer/ChordSetPanel'
import { RoundControls } from './trainer/RoundControls'
import { RoundPlayer } from './trainer/RoundPlayer'
import { FeedbackPanel } from './trainer/FeedbackPanel'
import { AnswerGrid } from './trainer/AnswerGrid'
import { StatsView } from './trainer/StatsView'
import { SessionStatsBar } from './trainer/SessionStatsBar'
import { ComparisonPanel } from './trainer/ComparisonPanel'
import { PostCheckChordStrip } from './trainer/PostCheckChordStrip'
import { SettingsDrawer } from './trainer/SettingsDrawer'
import { TempoControl } from './trainer/TempoControl'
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

/** Dedupe-union of two chord arrays by chordKey, preserving order. */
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
  const [settingsOpen, setSettingsOpen] = useState(false)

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
  const phase = trainer.state.phase

  // Spacebar / Enter advance the trainer:
  //   idle     → Space → play()
  //   revealed → Space or Enter → next()  (Plan 06-4 Item 4 adds Enter)
  //   playing/guessing → no-op (don't surprise the user mid-flow;
  //                            guessing-phase Enter is handled by AnswerGrid)
  // useKeyboardShortcuts already suppresses when focus is on input/textarea/contenteditable.
  const advanceShortcuts = useMemo<ShortcutMap>(() => {
    const m: ShortcutMap = {}
    if (phase === 'idle' && canPlay) {
      m[' '] = () => { void trainer.play() }
    } else if (phase === 'revealed') {
      m[' '] = () => trainer.next()
      m['Enter'] = () => trainer.next()
    }
    return m
  }, [phase, canPlay, trainer])
  useKeyboardShortcuts(advanceShortcuts)

  return (
    <div className="flex flex-col gap-6 max-w-3xl mx-auto p-6 bg-zinc-900 min-h-screen relative">
      {/* Top bar: title + session stats + gear */}
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-white font-bold text-xl">Chord Trainer</h1>
        <button
          onClick={() => setSettingsOpen(true)}
          className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white"
          aria-label="Open settings"
          data-testid="open-settings"
        >
          ⚙
        </button>
      </header>

      <SessionStatsBar sessionStats={trainer.state.sessionStats} />

      {/* Plan 06-4 Item 5: Tempo lives on the main view, not in the drawer. */}
      <div className="flex justify-center">
        <TempoControl
          value={trainer.prefs.tempo}
          onChange={tempo => trainer.setPrefs(p => ({ ...p, tempo }))}
        />
      </div>

      {/* Prompt + slot row */}
      <section className="flex flex-col items-center gap-4">
        {phase !== 'idle' && (
          <p className="text-zinc-300 text-sm uppercase tracking-widest">
            What progression did you hear?
          </p>
        )}

        <RoundPlayer
          state={trainer.state}
          sampler={trainer.samplerStatus}
          canPlay={canPlay}
          onPlay={trainer.play}
          onReplay={trainer.replay}
          onNext={trainer.next}
        />

        <FeedbackPanel
          state={trainer.state}
          playback={trainer.playback}
          onPlayChord={trainer.playSingleChord}
        />
      </section>

      {/* Guessing → AnswerGrid; Revealed → Comparison + Strip */}
      <section className="flex flex-col gap-4 items-center">
        {phase === 'guessing' && (
          <AnswerGrid
            toggled={trainer.prefs.enabledChords}
            state={trainer.state}
            onGuess={trainer.guess}
            onReplay={trainer.replay}
            onNext={trainer.next}
          />
        )}
        {phase === 'revealed' && (
          <>
            <ComparisonPanel state={trainer.state} />
            <PostCheckChordStrip
              toggled={trainer.prefs.enabledChords}
              roundKey={trainer.state.round?.key ?? trainer.prefs.fixedKey}
              instrument={trainer.prefs.instrument}
              baseOctave={trainer.prefs.baseOctave}
              onPlayChord={trainer.playSingleChord}
            />
          </>
        )}
      </section>

      {/* Settings drawer holds chord matrix + round controls + stats */}
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)}>
        <ChordSetPanel
          toggled={trainer.prefs.enabledChords}
          stats={trainer.stats}
          onToggleChord={onToggleChord}
          onApplyPreset={onApplyPreset}
        />
        <RoundControls value={trainer.prefs} onChange={trainer.setPrefs} />
        <StatsView stats={trainer.stats} onReset={onResetStats} />
      </SettingsDrawer>
    </div>
  )
}
