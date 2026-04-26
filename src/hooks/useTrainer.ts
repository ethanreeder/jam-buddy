// src/hooks/useTrainer.ts — STUB for plan 03-02 (Task 1 RED).
// Real implementation lands in Tasks 2 + 3. Every method body throws so that
// the test scaffold registers RED on first run.

import type { Chord } from '../training/chordVocab'
import type { StatsStore } from '../training/stats'
import type { TrainerPrefs } from '../training/persistence'
import type { SamplerEngine, SamplerStatus } from './useSamplerEngine'
import type { TrainerState, TrainerAction } from './useTrainerState'
import { initialTrainerState } from './useTrainerState'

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

export class TrainerCore {
  state: TrainerState = initialTrainerState
  // Non-null assertions — the real constructor will populate these from storage.load().
  prefs!: TrainerPrefs
  stats!: StatsStore
  playback: PlaybackState = { isPlaying: false, currentChordIndex: null }

  // Stub: real constructor lands in Task 2.
  constructor(_deps: TrainerCoreDeps) {
    throw new Error('TrainerCore.constructor not implemented (plan 03-02 Task 2)')
  }

  get samplerStatus(): { status: SamplerStatus; error: string | null } {
    throw new Error('TrainerCore.samplerStatus not implemented (plan 03-02 Task 2)')
  }

  dispatch(_a: TrainerAction): void {
    throw new Error('TrainerCore.dispatch not implemented (plan 03-02 Task 2)')
  }

  async play(): Promise<void> {
    throw new Error('TrainerCore.play not implemented (plan 03-02 Task 2)')
  }

  async replay(): Promise<void> {
    throw new Error('TrainerCore.replay not implemented (plan 03-02 Task 2)')
  }

  showAnswer(): void {
    throw new Error('TrainerCore.showAnswer not implemented (plan 03-02 Task 3)')
  }

  guess(_c: Chord): void {
    throw new Error('TrainerCore.guess not implemented (plan 03-02 Task 3)')
  }

  next(): void {
    throw new Error('TrainerCore.next not implemented (plan 03-02 Task 3)')
  }

  setPrefs(_u: (p: TrainerPrefs) => TrainerPrefs): void {
    throw new Error('TrainerCore.setPrefs not implemented (plan 03-02 Task 2)')
  }

  bindSampler(_s: SamplerEngine): void {
    throw new Error('TrainerCore.bindSampler not implemented (plan 03-02 Task 2)')
  }

  dispose(): void {
    throw new Error('TrainerCore.dispose not implemented (plan 03-02 Task 2)')
  }
}

export function useTrainer(): UseTrainer {
  throw new Error('useTrainer not implemented (plan 03-02 Task 3)')
}
