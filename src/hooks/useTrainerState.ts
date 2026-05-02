// src/hooks/useTrainerState.ts — Pure FSM reducer for the trainer (phase 06 polish).
// No React, no Tone, no side effects, no time/random/IO dependence.
// Allowed imports: chordKey + Chord (value/type) from chordVocab; Round (type) from roundEngine.
//
// PHASE 06 SEMANTICS (UX overhaul):
//   - GUESS auto-advances every guess (right or wrong); slot is locked once filled.
//   - The reveal/clear actions and the transient wrong-flash status were removed.
//   - SlotState only tracks `userGuess` — correctness is derived against round.chords[i].
//   - sessionStats counts correct/total across rounds (resets only on page reload, since
//     NEXT preserves it).
import { chordKey, type Chord } from '../training/chordVocab'
import type { Round } from '../training/roundEngine'

// ─── Types ────────────────────────────────────────────────────────────────────

export type Phase = 'idle' | 'playing' | 'guessing' | 'revealed'

export interface SlotState {
  /** The chord the user clicked when this slot was active. null = slot still open. */
  userGuess: Chord | null
}

export interface SessionStats {
  correct: number
  total: number
}

export interface TrainerState {
  phase: Phase
  round: Round | null
  currentSlot: number
  slots: SlotState[]
  sessionStats: SessionStats
}

export type TrainerAction =
  | { type: 'PLAY'; round: Round }
  | { type: 'AUDIO_FINISHED' }
  | { type: 'GUESS'; chord: Chord }
  | { type: 'NEXT' }
  | { type: 'REPLAY_RESET' }

// ─── Initial state ────────────────────────────────────────────────────────────

export const initialTrainerState: TrainerState = {
  phase: 'idle',
  round: null,
  currentSlot: 0,
  slots: [],
  sessionStats: { correct: 0, total: 0 },
}

// ─── Helpers (pure) ───────────────────────────────────────────────────────────

/** True iff the slot's userGuess matches the actual chord at that index. */
export function isSlotCorrect(slot: SlotState, actual: Chord): boolean {
  return slot.userGuess !== null && chordKey(slot.userGuess) === chordKey(actual)
}

// ─── Reducer ──────────────────────────────────────────────────────────────────

/**
 * Pure FSM reducer. Same input → same output, every call.
 *
 * NEXT returns a fresh idle state that PRESERVES sessionStats — counters keep
 * accumulating across rounds and only reset when the module is re-imported
 * (i.e. page reload).
 */
export function trainerReducer(state: TrainerState, action: TrainerAction): TrainerState {
  switch (action.type) {
    case 'PLAY':
      if (state.phase !== 'idle') return state
      return {
        phase: 'playing',
        round: action.round,
        currentSlot: 0,
        slots: action.round.chords.map(() => ({ userGuess: null })),
        sessionStats: state.sessionStats,
      }
    case 'AUDIO_FINISHED':
      if (state.phase !== 'playing') return state
      return { ...state, phase: 'guessing' }
    case 'GUESS': {
      if (state.phase !== 'guessing' || state.round === null) return state
      const slots = state.slots.slice()
      slots[state.currentSlot] = { userGuess: action.chord }
      const nextSlot = state.currentSlot + 1
      const done = nextSlot >= state.round.chords.length
      if (!done) {
        return { ...state, slots, currentSlot: nextSlot }
      }
      // Round complete — count correct slots and update sessionStats.
      const round = state.round
      let correctCount = 0
      for (let i = 0; i < slots.length; i++) {
        if (isSlotCorrect(slots[i], round.chords[i])) correctCount++
      }
      return {
        ...state,
        slots,
        currentSlot: nextSlot,
        phase: 'revealed',
        sessionStats: {
          correct: state.sessionStats.correct + correctCount,
          total: state.sessionStats.total + slots.length,
        },
      }
    }
    case 'NEXT':
      // Preserve sessionStats across round boundaries. Page reload is the only reset.
      return {
        phase: 'idle',
        round: null,
        currentSlot: 0,
        slots: [],
        sessionStats: state.sessionStats,
      }
    case 'REPLAY_RESET':
      // Re-guess the current round from scratch.
      // Only valid when a round is in flight (non-idle); preserve round and sessionStats.
      // Clears all slot guesses and sets phase back to 'playing' for fresh audio playback.
      if (state.phase === 'idle' || state.round === null) return state
      return {
        phase: 'playing',
        round: state.round,
        currentSlot: 0,
        slots: state.round.chords.map(() => ({ userGuess: null })),
        sessionStats: state.sessionStats,
      }
    default: {
      const _exhaustive: never = action
      void _exhaustive
      return state
    }
  }
}
