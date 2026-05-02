// src/hooks/useTrainer.ts — TrainerCore composition layer (phase 06 polish).
//
// TrainerCore wires the pure trainerReducer to useSamplerEngine + roundEngine,
// voicings, stats, persistence. Orchestration logic lives in this class so unit
// tests can run without React.
//
// PHASE 06 SEMANTICS:
//   - showAnswer() removed; SHOW_ANSWER + CLEAR_WRONG removed.
//   - Wrong-flash timer removed; guess() just dispatches GUESS (every guess
//     auto-advances the slot). No mid-round retries.
//   - playSingleChord(chord, key?) plays one isolated chord — used by
//     FeedbackPanel slot clicks (A/B comparison) and the post-check chord strip.
//   - state.sessionStats (correct / total) accumulates across rounds; resets
//     only on page reload because TrainerCore is constructed once per mount.
//   - next() commits per-slot stats: correct → recordOutcome(true);
//     userGuess !== null && wrong → recordOutcome(false); userGuess === null
//     (defensive — shouldn't occur in revealed phase) → recordOutcome(false).

import { useEffect, useRef, useState } from 'react'
import * as Tone from 'tone'
import { chordKey, type Chord } from '../training/chordVocab'
import { generateRound, type RoundConfig } from '../training/roundEngine'
import { weakChords, recordOutcome, type StatsStore } from '../training/stats'
import { voiceChord, pitchToMidi, midiToPitch } from '../training/voicings'
import {
  loadTrainerData,
  saveTrainerData,
  type TrainerPrefs,
} from '../training/persistence'
import type { Instrument } from '../training/samples'
import { useSamplerEngine, type SamplerEngine, type SamplerStatus } from './useSamplerEngine'
import {
  initialTrainerState,
  trainerReducer,
  type TrainerState,
  type TrainerAction,
} from './useTrainerState'

// ─── Constants ────────────────────────────────────────────────────────────────

/** Piano voicing reference octave (matches Phase 1 baseOctave default). */
const BASE_OCTAVE = 3

/** Default duration (in bars) for a single isolated chord preview. */
const SINGLE_CHORD_BARS = 1

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PlaybackState {
  isPlaying: boolean
  currentChordIndex: number | null
}

export interface UseTrainer {
  state: TrainerState
  prefs: TrainerPrefs
  stats: StatsStore
  samplerStatus: { status: SamplerStatus; error: string | null }
  playback: PlaybackState
  play(): Promise<void>
  replay(): Promise<void>
  guess(chord: Chord): void
  next(): void
  /** Play a single chord in isolation. Used for A/B chord comparison in revealed phase. */
  playSingleChord(chord: Chord, key?: string): Promise<void>
  setPrefs(updater: (p: TrainerPrefs) => TrainerPrefs): void
}

export interface TrainerCoreDeps {
  sampler: SamplerEngine
  storage: {
    load(): { prefs: TrainerPrefs; stats: StatsStore }
    save(d: { prefs: TrainerPrefs; stats: StatsStore }): void
  }
  onChange: () => void
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Compute the preview notes for the round key (CTRL-01).
 *
 *   - 'off'   → []  (caller short-circuits playChord)
 *   - 'root'  → single bass pitch (the lowest voice of a I-maj triad in this key)
 *   - 'chord' → 4-note 1-3-5-octave shape
 */
function computePreviewNotes(
  key: string,
  tonicMode: 'off' | 'root' | 'chord',
  instrument: Instrument,
): string[] {
  if (tonicMode === 'off') return []
  const tonicChord: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
  const fullVoicing = voiceChord(tonicChord, key, instrument, BASE_OCTAVE)
  if (tonicMode === 'root') {
    return [fullVoicing[0]]
  }
  if (fullVoicing.length >= 4) {
    return fullVoicing.slice(0, 4)
  }
  const bassMidi = pitchToMidi(fullVoicing[0])
  const octaveUp = midiToPitch(bassMidi + 12)
  return [...fullVoicing, octaveUp]
}

// ─── TrainerCore ──────────────────────────────────────────────────────────────

export class TrainerCore {
  state: TrainerState = initialTrainerState
  prefs: TrainerPrefs
  stats: StatsStore
  playback: PlaybackState = { isPlaying: false, currentChordIndex: null }

  private sampler: SamplerEngine
  private readonly storage: TrainerCoreDeps['storage']
  private readonly onChange: () => void

  constructor(deps: TrainerCoreDeps) {
    this.sampler = deps.sampler
    this.storage = deps.storage
    this.onChange = deps.onChange
    const loaded = this.storage.load()
    this.prefs = loaded.prefs
    this.stats = loaded.stats
  }

  /** Re-bind the sampler closure; Phase 2's hook returns fresh object identity per render. */
  bindSampler(s: SamplerEngine): void {
    this.sampler = s
  }

  /** Apply a reducer action and notify the React adapter to re-render. */
  dispatch(action: TrainerAction): void {
    this.state = trainerReducer(this.state, action)
    this.onChange()
  }

  /** Replace prefs and persist immediately. Single onChange notification per call. */
  setPrefs(updater: (p: TrainerPrefs) => TrainerPrefs): void {
    this.prefs = updater(this.prefs)
    this.storage.save({ prefs: this.prefs, stats: this.stats })
    this.onChange()
  }

  /** Forward sampler status snapshot. */
  get samplerStatus(): { status: SamplerStatus; error: string | null } {
    return { status: this.sampler.status, error: this.sampler.error }
  }

  /**
   * Cancel any in-flight playback synchronously.
   *
   * Stops the Tone Transport, clears scheduled events, releases all sampler
   * voices, and resets local playback state. Called at the top of replay()
   * and next() so a click on Replay/Next while audio is firing kills the
   * current playback instead of stacking another voicing on top.
   *
   * NOTE: this also drops any AUDIO_FINISHED that scheduleOnce had pending.
   * That's fine: replay() dispatches REPLAY_RESET which itself transitions
   * back to 'playing' (and schedules a new AUDIO_FINISHED), and next()
   * dispatches NEXT which resets to 'idle'.
   */
  private stopPlayback(): void {
    Tone.getTransport().stop()
    Tone.getTransport().cancel()
    this.sampler.releaseAll()
    this.playback = { isPlaying: false, currentChordIndex: null }
  }

  /**
   * Voice the current round, fire optional tonic preview, schedule progression
   * + AUDIO_FINISHED. Shared between play() and replay().
   *
   * Precondition: this.state.round !== null and sampler.status === 'ready'.
   * The caller is responsible for putting the FSM in the 'playing' phase
   * (via PLAY or REPLAY_RESET) before invoking this.
   */
  private async playRound(): Promise<void> {
    const round = this.state.round
    if (round === null) return

    const voiced = round.chords.map(chord => ({
      notes: voiceChord(chord, round.key, this.prefs.instrument, BASE_OCTAVE),
      bars: 1,
    }))

    if (this.prefs.tonicMode !== 'off') {
      const previewNotes = computePreviewNotes(round.key, this.prefs.tonicMode, this.prefs.instrument)
      if (previewNotes.length > 0) {
        this.playback = { isPlaying: true, currentChordIndex: -1 }
        this.onChange()
        this.sampler.playChord(previewNotes, 1)
        const previewMs = (60 / this.prefs.tempo) * 4 * 1000
        await new Promise<void>(resolve => setTimeout(resolve, previewMs))
      }
    }

    await this.sampler.playProgression(voiced, this.prefs.tempo, idx => {
      this.playback = { isPlaying: true, currentChordIndex: idx }
      this.onChange()
    })

    const totalBars = voiced.reduce((acc, vc) => acc + vc.bars, 0)
    Tone.getTransport().scheduleOnce(time => {
      Tone.getDraw().schedule(() => {
        this.playback = { isPlaying: false, currentChordIndex: null }
        this.dispatch({ type: 'AUDIO_FINISHED' })
      }, time)
    }, `${totalBars}m`)
  }

  /**
   * Start a new round.
   *
   * Sequence:
   *   1. await Tone.start() (consumer-side AUDIO-03 gesture chain)
   *   2. Lazy-load sampler if status==='idle'
   *   3. Build RoundConfig from prefs; query weakChords(this.stats) at play time
   *   4. generateRound; dispatch PLAY
   *   5. Delegate to playRound() for voicing + preview + scheduling
   */
  async play(): Promise<void> {
    await Tone.start()

    if (this.state.phase !== 'idle') return

    if (this.sampler.status === 'idle') {
      await this.sampler.loadInstrument(this.prefs.instrument)
    }
    if (this.sampler.status !== 'ready') return

    const cfg: RoundConfig = {
      toggledChords: this.prefs.enabledChords,
      length: this.prefs.length,
      keyMode: this.prefs.keyMode,
      fixedKey: this.prefs.fixedKey,
      adaptiveWeighting: this.prefs.adaptiveWeighting,
      allowRepeats: true,
      startOnTonic: this.prefs.startOnTonic,
    }
    const weak = weakChords(this.stats)
    const round = generateRound(cfg, weak)

    this.dispatch({ type: 'PLAY', round })
    this.playback = { isPlaying: true, currentChordIndex: null }
    this.onChange()

    await this.playRound()
  }

  /**
   * Re-fire the current round's progression AND clear the user's slot guesses.
   *
   * Cancels any in-flight playback first (stopPlayback) so clicking Replay
   * mid-progression doesn't stack a second voicing on top. Then dispatches
   * REPLAY_RESET to clear slots and put the FSM back in 'playing' so the
   * user can re-guess from scratch.
   */
  async replay(): Promise<void> {
    this.stopPlayback()
    await Tone.start()
    if (this.state.phase === 'idle' || this.state.round === null) return
    if (this.sampler.status !== 'ready') return

    this.dispatch({ type: 'REPLAY_RESET' })
    this.playback = { isPlaying: true, currentChordIndex: null }
    this.onChange()

    await this.playRound()
  }

  /**
   * Submit a guess. Auto-advances the active slot — every tap (right or wrong)
   * fills slots[currentSlot] and locks it. No retries, no timers.
   */
  guess(chord: Chord): void {
    this.dispatch({ type: 'GUESS', chord })
  }

  /**
   * Play a single chord in isolation. Used by FeedbackPanel slot A/B comparison
   * and the post-check chord strip. If `key` is omitted, uses the current
   * round's key when available, otherwise prefs.fixedKey.
   */
  async playSingleChord(chord: Chord, key?: string): Promise<void> {
    await Tone.start()
    if (this.sampler.status === 'idle') {
      await this.sampler.loadInstrument(this.prefs.instrument)
    }
    if (this.sampler.status !== 'ready') return
    const resolvedKey = key ?? this.state.round?.key ?? this.prefs.fixedKey
    const notes = voiceChord(chord, resolvedKey, this.prefs.instrument, BASE_OCTAVE)
    this.sampler.playChord(notes, SINGLE_CHORD_BARS)
  }

  /**
   * Cancel any in-flight playback, optionally commit the round's stats, then
   * clear back to idle.
   *
   * Stats commit policy: only when phase === 'revealed' (i.e. the user
   * actually finished guessing the round). If they bail mid-round via Next
   * during 'playing' or 'guessing', we skip the recordOutcome calls — half-
   * filled slots aren't honest signal for the per-chord stats store. The FSM
   * still resets to idle either way (so they can start a new round).
   *
   * sessionStats are unaffected here — they're updated only inside the
   * reducer's GUESS path when a round completes naturally.
   *
   * Strict ordering when committing: per-slot recordOutcome → storage.save
   * → dispatch NEXT.
   *
   * Per-slot rules (revealed only):
   *   - userGuess matches actual chord → recordOutcome(true)
   *   - userGuess set but wrong       → recordOutcome(false)
   *   - userGuess null (defensive)    → recordOutcome(false)
   */
  next(): void {
    this.stopPlayback()
    if (this.state.phase === 'revealed' && this.state.round !== null) {
      const round = this.state.round
      this.state.slots.forEach((slot, i) => {
        const target = round.chords[i]
        const correct =
          slot.userGuess !== null && chordKey(slot.userGuess) === chordKey(target)
        this.stats = recordOutcome(this.stats, target, correct)
      })
      this.storage.save({ prefs: this.prefs, stats: this.stats })
    }
    this.dispatch({ type: 'NEXT' })
    this.playback = { isPlaying: false, currentChordIndex: null }
    this.onChange()
  }

  /**
   * Tear down: notify subscribers one final time. (No timers to clear in 06.)
   */
  dispose(): void {
    this.onChange()
  }
}

// ─── React adapter ────────────────────────────────────────────────────────────

/**
 * Thin React adapter: lazily constructs a TrainerCore inside a useRef so the
 * orchestration state survives across renders, calls useSamplerEngine() and
 * rebinds it on every render, eagerly reloads the sampler when prefs.instrument
 * changes AFTER an initial instrument has loaded, and disposes on unmount.
 */
export function useTrainer(): UseTrainer {
  const [, forceRender] = useState({})
  const sampler = useSamplerEngine()
  const coreRef = useRef<TrainerCore | null>(null)

  if (!coreRef.current) {
    coreRef.current = new TrainerCore({
      sampler,
      storage: { load: loadTrainerData, save: saveTrainerData },
      onChange: () => forceRender({}),
    })
  }

  useEffect(() => {
    coreRef.current!.bindSampler(sampler)
  }, [sampler.loadInstrument, sampler.playChord, sampler.playProgression, sampler.releaseAll, sampler.status, sampler])

  const corePrefsInstrument = coreRef.current.prefs.instrument
  useEffect(() => {
    if (
      sampler.currentInstrument !== null &&
      sampler.currentInstrument !== corePrefsInstrument
    ) {
      void sampler.loadInstrument(corePrefsInstrument)
    }
  }, [corePrefsInstrument, sampler.currentInstrument, sampler])

  useEffect(() => () => coreRef.current?.dispose(), [])

  const c = coreRef.current
  return {
    state: c.state,
    prefs: c.prefs,
    stats: c.stats,
    playback: c.playback,
    samplerStatus: { status: sampler.status, error: sampler.error },
    play: () => c.play(),
    replay: () => c.replay(),
    guess: chord => c.guess(chord),
    next: () => c.next(),
    playSingleChord: (chord, key) => c.playSingleChord(chord, key),
    setPrefs: updater => c.setPrefs(updater),
  }
}
