// src/hooks/useTrainerState.ts — STUB (plan 03-01 Task 1 RED)
// Type signatures present so the test file compiles under `tsc --noEmit`.
// Runtime body throws so every test fails until plan 03-01 Task 2 GREEN.
import type { Chord } from '../training/chordVocab'
import type { Round } from '../training/roundEngine'

export type Phase = 'idle' | 'playing' | 'guessing' | 'revealed'

export interface SlotState {
  guess: Chord | null
  status: 'open' | 'wrong-attempted' | 'locked-correct' | 'revealed-only'
}

export interface TrainerState {
  phase: Phase
  round: Round | null
  currentSlot: number
  slots: SlotState[]
  showAnswerUsed: boolean
}

export type TrainerAction =
  | { type: 'PLAY'; round: Round }
  | { type: 'AUDIO_FINISHED' }
  | { type: 'GUESS'; chord: Chord }
  | { type: 'SHOW_ANSWER' }
  | { type: 'NEXT' }
  | { type: 'CLEAR_WRONG' }

// Stub: structurally a valid TrainerState so test factories can spread into it
// without crashing during fixture construction. The reducer below throws so
// every test body fails individually (RED).
export const initialTrainerState: TrainerState = {
  phase: 'idle',
  round: null,
  currentSlot: 0,
  slots: [],
  showAnswerUsed: false,
}

export function trainerReducer(_state: TrainerState, _action: TrainerAction): TrainerState {
  throw new Error('useTrainerState not implemented (plan 03-01 Task 2)')
}
