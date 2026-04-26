// src/hooks/useTrainer.ts — TrainerCore composition layer for plan 03-02.
//
// TrainerCore wires Plan 03-01's pure trainerReducer to Phase 2's useSamplerEngine
// plus Phase 1's roundEngine, voicings, stats, and persistence. Orchestration logic
// lives in this class so unit tests can run without React (mirrors SamplerEngineCore).
//
// useTrainer() (the React adapter) is a thin wrapper over TrainerCore that wires
// onChange→re-render via useState({}) and disposes on unmount.

import { useEffect, useRef, useState } from 'react'
import * as Tone from 'tone'
import type { Chord } from '../training/chordVocab'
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

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Compute the preview notes for the round key (CTRL-01).
 *
 *   - 'off'   → []  (caller short-circuits playChord)
 *   - 'root'  → single bass pitch (the lowest voice of a I-maj triad in this key)
 *   - 'chord' → 4-note 1-3-5-octave shape (root + 3rd + 5th + octave-up root) —
 *               always exactly 4 notes regardless of instrument so the preview
 *               sounds the same shape on piano (which would otherwise return a
 *               3-voice triad) and guitar (which has 6 open-C voices).
 *
 * The base voicing is computed via voiceChord on a synthetic I-maj inv-0 chord
 * so the preview uses the same MIDI math as the progression voicings. The
 * 'chord' mode then explicitly appends the octave-up root computed from the
 * lowest voice, ensuring the 4-note shape on every instrument.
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
  // 'chord' — guarantee exactly four notes: root + 3rd + 5th + octave-up root.
  // For piano (3-voice triad) we synthesize the octave-up note from the bass.
  // For guitar (6-voice open-C shape) we slice to the first four entries which
  // already form the 1-3-5-octave shape.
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

    // Tonic preview (CTRL-01) — separate playChord call BEFORE the progression
    if (this.prefs.tonicMode !== 'off') {
      const previewNotes = computePreviewNotes(round.key, this.prefs.tonicMode, this.prefs.instrument)
      if (previewNotes.length > 0) {
        this.playback = { isPlaying: true, currentChordIndex: -1 }
        this.onChange()
        this.sampler.playChord(previewNotes, 1)
        // 1 bar at tempo BPM = (60 / tempo) * 4 seconds wallclock
        const previewMs = (60 / this.prefs.tempo) * 4 * 1000
        await new Promise<void>(resolve => setTimeout(resolve, previewMs))
      }
    }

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

  /** Reveal still-open slots; locked-correct slots preserved by reducer (PLAYER-03 invariant). */
  showAnswer(): void {
    this.dispatch({ type: 'SHOW_ANSWER' })
  }

  /**
   * Submit a guess. Correct guesses dispatch GUESS straight through. Wrong guesses
   * leave the slot in 'wrong-attempted' state and start a 1500ms timer to dispatch
   * CLEAR_WRONG. The timer is cleared on every new guess() (so back-to-back wrong
   * guesses restart the countdown), on next(), and on dispose() (Pitfall 3).
   */
  guess(chord: Chord): void {
    if (this.wrongTimer !== null) {
      clearTimeout(this.wrongTimer)
      this.wrongTimer = null
    }
    this.dispatch({ type: 'GUESS', chord })
    const hasWrong = this.state.slots.some(s => s.status === 'wrong-attempted')
    if (hasWrong) {
      this.wrongTimer = setTimeout(() => {
        this.dispatch({ type: 'CLEAR_WRONG' })
        this.wrongTimer = null
      }, TrainerCore.WRONG_CLEAR_DELAY_MS)
    }
  }

  /**
   * Commit the round's stats and clear back to idle (PLAYER-04).
   *
   * Strict ordering: per-slot recordOutcome → storage.save → dispatch NEXT.
   * After dispatch, the reducer returns initialTrainerState by reference, so
   * stat collection MUST happen first (Plan 03-01 decision: hook commits before NEXT).
   *
   * Any pending wrong-timer is cleared. Defensive: 'open' or 'wrong-attempted'
   * slots are recorded as incorrect even though next() should only run from
   * 'revealed' (where SHOW_ANSWER has flipped them to 'revealed-only').
   */
  next(): void {
    if (this.wrongTimer !== null) {
      clearTimeout(this.wrongTimer)
      this.wrongTimer = null
    }
    if (this.state.round !== null) {
      const round = this.state.round
      this.state.slots.forEach((slot, i) => {
        const target = round.chords[i]
        if (slot.status === 'locked-correct') {
          this.stats = recordOutcome(this.stats, target, true)
        } else if (slot.status === 'revealed-only') {
          this.stats = recordOutcome(this.stats, target, false)
        } else {
          // 'open' or 'wrong-attempted' — defensive: should not occur because
          // SHOW_ANSWER flips both to 'revealed-only' before next() can run.
          this.stats = recordOutcome(this.stats, target, false)
        }
      })
      this.storage.save({ prefs: this.prefs, stats: this.stats })
    }
    this.dispatch({ type: 'NEXT' })
    this.playback = { isPlaying: false, currentChordIndex: null }
    this.onChange()
  }

  /**
   * Tear down: cancel any pending wrong-attempt timer and notify subscribers
   * one final time. Called by the React adapter's useEffect cleanup on unmount.
   */
  dispose(): void {
    if (this.wrongTimer !== null) {
      clearTimeout(this.wrongTimer)
      this.wrongTimer = null
    }
    this.onChange()
  }
}

// ─── React adapter ────────────────────────────────────────────────────────────

/**
 * Thin React adapter: lazily constructs a TrainerCore inside a useRef so the
 * orchestration state survives across renders, calls useSamplerEngine() and
 * rebinds it on every render (Pitfall 1 — Phase 2 hook returns fresh wrapper
 * object identity per render but the underlying Core is stable), eagerly reloads
 * the sampler when prefs.instrument changes AFTER an initial instrument has
 * already loaded (lazy-then-eager — preserves AUDIO-02 first-play laziness while
 * making sidebar instrument toggles responsive), and disposes on unmount.
 *
 * The onChange callback bumps a useState({}) to trigger re-render — the same
 * pattern used by useSamplerEngine. Reads return the live core fields, not a
 * snapshot, so post-render reads always see the latest state.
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

  // Re-bind sampler whenever the wrapper object identity changes (Pitfall 1)
  useEffect(() => {
    coreRef.current!.bindSampler(sampler)
  }, [sampler.loadInstrument, sampler.playChord, sampler.playProgression, sampler.releaseAll, sampler.status, sampler])

  // Lazy-then-eager loadInstrument: only fire when an instrument has already
  // loaded once AND prefs.instrument now differs (CTRL-05). This keeps the very
  // first play() responsible for loading (AUDIO-02) while making subsequent
  // sidebar instrument toggles eager.
  const corePrefsInstrument = coreRef.current.prefs.instrument
  useEffect(() => {
    if (
      sampler.currentInstrument !== null &&
      sampler.currentInstrument !== corePrefsInstrument
    ) {
      void sampler.loadInstrument(corePrefsInstrument)
    }
  }, [corePrefsInstrument, sampler.currentInstrument, sampler])

  // Dispose on unmount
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
    showAnswer: () => c.showAnswer(),
    guess: chord => c.guess(chord),
    next: () => c.next(),
    setPrefs: updater => c.setPrefs(updater),
  }
}
