// src/hooks/useTrainer.ts — TrainerCore composition layer for plan 03-02.
//
// TrainerCore wires Plan 03-01's pure trainerReducer to Phase 2's useSamplerEngine
// plus Phase 1's roundEngine, voicings, stats, and persistence. Orchestration logic
// lives in this class so unit tests can run without React (mirrors SamplerEngineCore).
//
// useTrainer() (the React adapter) is a thin wrapper over TrainerCore that wires
// onChange→re-render via useState({}) and disposes on unmount.

import * as Tone from 'tone'
import type { Chord } from '../training/chordVocab'
import { generateRound, type RoundConfig } from '../training/roundEngine'
import { weakChords, recordOutcome, type StatsStore } from '../training/stats'
import { voiceChord } from '../training/voicings'
import {
  type TrainerPrefs,
} from '../training/persistence'
import type { SamplerEngine, SamplerStatus } from './useSamplerEngine'
import {
  initialTrainerState,
  trainerReducer,
  type TrainerState,
  type TrainerAction,
} from './useTrainerState'

// ─── Constants ────────────────────────────────────────────────────────────────

/** Piano voicing reference octave (matches Phase 1 baseOctave default). */
const BASE_OCTAVE = 3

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
  showAnswer(): void
  guess(chord: Chord): void
  next(): void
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

// ─── TrainerCore ──────────────────────────────────────────────────────────────

export class TrainerCore {
  state: TrainerState = initialTrainerState
  prefs: TrainerPrefs
  stats: StatsStore
  playback: PlaybackState = { isPlaying: false, currentChordIndex: null }

  private sampler: SamplerEngine
  private readonly storage: TrainerCoreDeps['storage']
  private readonly onChange: () => void

  private wrongTimer: ReturnType<typeof setTimeout> | null = null
  private static readonly WRONG_CLEAR_DELAY_MS = 1500

  constructor(deps: TrainerCoreDeps) {
    this.sampler = deps.sampler
    this.storage = deps.storage
    this.onChange = deps.onChange
    const loaded = this.storage.load()
    this.prefs = loaded.prefs
    this.stats = loaded.stats
  }

  /** Re-bind the sampler closure; Phase 2's hook returns fresh object identity per render (Pitfall 1). */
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
   * Start a new round.
   *
   * Sequence:
   *   1. await Tone.start() (consumer-side AUDIO-03 gesture chain)
   *   2. Lazy-load sampler if status==='idle' (AUDIO-02 — first play of session)
   *   3. Build RoundConfig from prefs (CTRL-02..07); query weakChords(this.stats) at play time (CTRL-06)
   *   4. generateRound; dispatch PLAY
   *   5. Voice each chord for current instrument (CTRL-05)
   *   6. [Task 3 will insert tonic preview here when prefs.tonicMode !== 'off']
   *   7. await sampler.playProgression(voiced, tempo, onChordStart) — Promise resolves at SCHEDULING done
   *   8. Schedule AUDIO_FINISHED via Tone.getTransport().scheduleOnce wrapped in Tone.getDraw().schedule
   *      — fires when audio actually finishes, not at scheduling time (Pitfall 2 / Research §4 Option C)
   */
  async play(): Promise<void> {
    // Consumer-side AUDIO-03 — gesture chain
    await Tone.start()

    if (this.state.phase !== 'idle') return

    // Lazy load on first play (AUDIO-02)
    if (this.sampler.status === 'idle') {
      await this.sampler.loadInstrument(this.prefs.instrument)
    }
    if (this.sampler.status !== 'ready') return

    // Build cfg from current prefs (CTRL-02, CTRL-03, CTRL-06, CTRL-07)
    const cfg: RoundConfig = {
      toggledChords: this.prefs.enabledChords,
      length: this.prefs.length,
      keyMode: this.prefs.keyMode,
      fixedKey: this.prefs.fixedKey,
      adaptiveWeighting: this.prefs.adaptiveWeighting,
      allowRepeats: true,
      startOnTonic: this.prefs.startOnTonic,
    }
    // weakChords queried at play time — adaptive bias responsive (CTRL-06)
    const weak = weakChords(this.stats)
    const round = generateRound(cfg, weak)

    this.dispatch({ type: 'PLAY', round })
    this.playback = { isPlaying: true, currentChordIndex: null }
    this.onChange()

    // Voice each chord for current instrument (CTRL-05)
    const voiced = round.chords.map(chord => ({
      notes: voiceChord(chord, round.key, this.prefs.instrument, BASE_OCTAVE),
      bars: 1,
    }))

    // ── Tonic preview branch is a no-op in Task 2; Task 3 implements it ──

    // Schedule progression (CTRL-04 tempo; PLAYER-05 onChordStart routed via Tone.Draw inside the sampler)
    await this.sampler.playProgression(voiced, this.prefs.tempo, idx => {
      this.playback = { isPlaying: true, currentChordIndex: idx }
      this.onChange()
    })

    // Schedule AUDIO_FINISHED — Pitfall 2: playProgression Promise resolves at scheduling time.
    // scheduleOnce + Tone.Draw double-callback keeps the dispatch frame-aligned to audio.
    const totalBars = voiced.reduce((acc, vc) => acc + vc.bars, 0)
    Tone.getTransport().scheduleOnce(time => {
      Tone.getDraw().schedule(() => {
        this.playback = { isPlaying: false, currentChordIndex: null }
        this.dispatch({ type: 'AUDIO_FINISHED' })
      }, time)
    }, `${totalBars}m`)
  }

  /**
   * Re-fire the current round's progression. FSM untouched (PLAYER-02 — no penalty).
   * No AUDIO_FINISHED dispatch — replay does not advance state. The next play()
   * resets currentChordIndex to null on PLAY dispatch.
   */
  async replay(): Promise<void> {
    await Tone.start()
    if (this.state.phase === 'idle' || this.state.round === null) return
    if (this.sampler.status !== 'ready') return

    const round = this.state.round
    const voiced = round.chords.map(chord => ({
      notes: voiceChord(chord, round.key, this.prefs.instrument, BASE_OCTAVE),
      bars: 1,
    }))
    await this.sampler.playProgression(voiced, this.prefs.tempo, idx => {
      this.playback = { isPlaying: true, currentChordIndex: idx }
      this.onChange()
    })
  }

  // ─── Stubs filled in Task 3 ──────────────────────────────────────────────────

  showAnswer(): void {
    throw new Error('TrainerCore.showAnswer not implemented (plan 03-02 Task 3)')
  }

  guess(_c: Chord): void {
    throw new Error('TrainerCore.guess not implemented (plan 03-02 Task 3)')
  }

  next(): void {
    throw new Error('TrainerCore.next not implemented (plan 03-02 Task 3)')
  }

  /**
   * Tear down: cancel any pending wrong-attempt timer.
   * Called by the React adapter's useEffect cleanup on unmount.
   */
  dispose(): void {
    if (this.wrongTimer !== null) {
      clearTimeout(this.wrongTimer)
      this.wrongTimer = null
    }
  }
}

// ─── React adapter ────────────────────────────────────────────────────────────

export function useTrainer(): UseTrainer {
  throw new Error('useTrainer not implemented (plan 03-02 Task 3)')
}
