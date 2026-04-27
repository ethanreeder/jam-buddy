// src/hooks/useTrainerState.ts — Pure FSM reducer for the trainer (plan 03-01).
// No React, no Tone, no side effects, no time/random/IO dependence.
// Allowed imports: chordKey + Chord (value/type) from chordVocab; Round (type) from roundEngine.
import { chordKey, type Chord } from '../training/chordVocab'
import type { Round } from '../training/roundEngine'

// ─── Types ────────────────────────────────────────────────────────────────────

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

// ─── Initial state ────────────────────────────────────────────────────────────

export const initialTrainerState: TrainerState = {
  phase: 'idle',
  round: null,
  currentSlot: 0,
  slots: [],
  showAnswerUsed: false,
}

// ─── Reducer ──────────────────────────────────────────────────────────────────

/**
 * Pure FSM reducer. Same input → same output, every call.
 *
 * NEXT returns `initialTrainerState` (the imported constant — same reference).
 * The hook (Plan 03-02) MUST commit stats BEFORE dispatching NEXT, since the
 * reducer itself only resets and has no access to the previous round's slots
 * after this dispatch.
 */
export function trainerReducer(state: TrainerState, action: TrainerAction): TrainerState {
  switch (action.type) {
    case 'PLAY':
      if (state.phase !== 'idle') return state
      return {
        phase: 'playing',
        round: action.round,
        currentSlot: 0,
        slots: action.round.chords.map(() => ({ guess: null, status: 'open' as const })),
        showAnswerUsed: false,
      }
    case 'AUDIO_FINISHED':
      if (state.phase !== 'playing') return state
      return { ...state, phase: 'guessing' }
    case 'GUESS': {
      if (state.phase !== 'guessing' || state.round === null) return state
      const target = state.round.chords[state.currentSlot]
      const correct = chordKey(action.chord) === chordKey(target)
      const slots = state.slots.slice()
      if (correct) {
        slots[state.currentSlot] = { guess: action.chord, status: 'locked-correct' }
        const nextSlot = state.currentSlot + 1
        const done = nextSlot >= state.round.chords.length
        return { ...state, slots, currentSlot: nextSlot, phase: done ? 'revealed' : 'guessing' }
      }
      slots[state.currentSlot] = { ...slots[state.currentSlot], status: 'wrong-attempted' }
      return { ...state, slots }
    }
    case 'CLEAR_WRONG': {
      if (state.phase !== 'guessing') return state
      const slots = state.slots.map(s =>
        s.status === 'wrong-attempted' ? { ...s, status: 'open' as const } : s
      )
      return { ...state, slots }
    }
    case 'SHOW_ANSWER': {
      if (state.phase !== 'guessing' || state.round === null) return state
      const slots = state.slots.map(s =>
        s.status === 'open' || s.status === 'wrong-attempted'
          ? { ...s, status: 'revealed-only' as const }
          : s
      )
      return { ...state, slots, phase: 'revealed', showAnswerUsed: true }
    }
    case 'NEXT':
      return initialTrainerState
    default: {
      const _exhaustive: never = action
      void _exhaustive // satisfy TS6133 (noUnusedLocals) while preserving exhaustiveness check
      return state
    }
  }
}
