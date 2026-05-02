/// <reference types="node" />
// src/hooks/useTrainerState.test.ts — Pure reducer test suite (phase 06 polish).
// Covers every (action, phase) transition + purity guard + auto-advance + sessionStats.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  trainerReducer,
  initialTrainerState,
  isSlotCorrect,
  type TrainerState,
  type TrainerAction,
} from './useTrainerState'
import type { Chord } from '../training/chordVocab'
import type { Round } from '../training/roundEngine'

// ─── Fixtures ────────────────────────────────────────────────────────────────

const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const V_MAJ: Chord = { degree: 'V', quality: 'maj', inversion: 0 }
const IV_MAJ: Chord = { degree: 'IV', quality: 'maj', inversion: 0 }
const VI_MIN: Chord = { degree: 'vi', quality: 'min', inversion: 0 }
const round1: Round = { key: 'C', chords: [I_MAJ] }
const round2: Round = { key: 'C', chords: [I_MAJ, V_MAJ] }
const round4: Round = { key: 'C', chords: [I_MAJ, IV_MAJ, V_MAJ, VI_MIN] }

// Deterministic state factories. Each returns a FRESH object so mutation in
// one test cannot leak into another.
function freshIdle(): TrainerState {
  return {
    phase: 'idle',
    round: null,
    currentSlot: 0,
    slots: [],
    sessionStats: { correct: 0, total: 0 },
  }
}
function freshPlaying(round: Round): TrainerState {
  return {
    phase: 'playing',
    round,
    currentSlot: 0,
    slots: round.chords.map(() => ({ userGuess: null })),
    sessionStats: { correct: 0, total: 0 },
  }
}
function freshGuessing(round: Round, currentSlot = 0): TrainerState {
  return { ...freshPlaying(round), phase: 'guessing', currentSlot }
}
function freshRevealed(round: Round): TrainerState {
  return {
    phase: 'revealed',
    round,
    currentSlot: round.chords.length,
    slots: round.chords.map(c => ({ userGuess: c })),
    sessionStats: { correct: round.chords.length, total: round.chords.length },
  }
}

// ─── initialTrainerState ──────────────────────────────────────────────────────

describe('initialTrainerState', () => {
  it('has phase=idle, round=null, currentSlot=0, slots=[], sessionStats={0,0}', () => {
    expect(initialTrainerState.phase).toBe('idle')
    expect(initialTrainerState.round).toBe(null)
    expect(initialTrainerState.currentSlot).toBe(0)
    expect(initialTrainerState.slots.length).toBe(0)
    expect(initialTrainerState.sessionStats).toEqual({ correct: 0, total: 0 })
  })
})

// ─── isSlotCorrect helper ─────────────────────────────────────────────────────

describe('isSlotCorrect', () => {
  it('returns true when userGuess matches actual chord by chordKey', () => {
    expect(isSlotCorrect({ userGuess: I_MAJ }, I_MAJ)).toBe(true)
  })
  it('returns false when userGuess is null', () => {
    expect(isSlotCorrect({ userGuess: null }, I_MAJ)).toBe(false)
  })
  it('returns false when chord differs', () => {
    expect(isSlotCorrect({ userGuess: I_MAJ }, V_MAJ)).toBe(false)
  })
})

// ─── PLAY ────────────────────────────────────────────────────────────────────

describe('PLAY', () => {
  it('from idle with 4-chord round: phase→playing, round populated, 4 empty slots, currentSlot=0', () => {
    const before = freshIdle()
    const action: TrainerAction = { type: 'PLAY', round: round4 }
    const after = trainerReducer(before, action)
    expect(after.phase).toBe('playing')
    expect(after.round).toBe(round4)
    expect(after.currentSlot).toBe(0)
    expect(after.slots.length).toBe(4)
    expect(after.slots.every(s => s.userGuess === null)).toBe(true)
  })

  it('from idle preserves existing sessionStats', () => {
    const before: TrainerState = { ...freshIdle(), sessionStats: { correct: 5, total: 8 } }
    const after = trainerReducer(before, { type: 'PLAY', round: round4 })
    expect(after.sessionStats).toEqual({ correct: 5, total: 8 })
  })

  it('from idle with 2-chord round: builds exactly 2 open slots', () => {
    const before = freshIdle()
    const after = trainerReducer(before, { type: 'PLAY', round: round2 })
    expect(after.slots.length).toBe(2)
    expect(after.slots[0]).toEqual({ userGuess: null })
    expect(after.slots[1]).toEqual({ userGuess: null })
  })

  it('from playing: returns state unchanged (object identity)', () => {
    const before = freshPlaying(round4)
    const after = trainerReducer(before, { type: 'PLAY', round: round2 })
    expect(after).toBe(before)
  })

  it('from guessing: returns state unchanged (object identity)', () => {
    const before = freshGuessing(round4)
    const after = trainerReducer(before, { type: 'PLAY', round: round2 })
    expect(after).toBe(before)
  })

  it('from revealed: returns state unchanged (object identity)', () => {
    const before = freshRevealed(round4)
    const after = trainerReducer(before, { type: 'PLAY', round: round2 })
    expect(after).toBe(before)
  })
})

// ─── AUDIO_FINISHED ──────────────────────────────────────────────────────────

describe('AUDIO_FINISHED', () => {
  it('from playing: phase→guessing; round, slots, currentSlot, sessionStats preserved', () => {
    const before = freshPlaying(round4)
    const after = trainerReducer(before, { type: 'AUDIO_FINISHED' })
    expect(after.phase).toBe('guessing')
    expect(after.round).toBe(before.round)
    expect(after.slots).toEqual(before.slots)
    expect(after.currentSlot).toBe(before.currentSlot)
    expect(after.sessionStats).toBe(before.sessionStats)
  })

  it('from idle: returns state unchanged (object identity)', () => {
    const before = freshIdle()
    const after = trainerReducer(before, { type: 'AUDIO_FINISHED' })
    expect(after).toBe(before)
  })

  it('from guessing: returns state unchanged (object identity)', () => {
    const before = freshGuessing(round4)
    const after = trainerReducer(before, { type: 'AUDIO_FINISHED' })
    expect(after).toBe(before)
  })

  it('from revealed: returns state unchanged (object identity)', () => {
    const before = freshRevealed(round4)
    const after = trainerReducer(before, { type: 'AUDIO_FINISHED' })
    expect(after).toBe(before)
  })
})

// ─── GUESS — auto-advance semantics ──────────────────────────────────────────

describe('GUESS (auto-advance)', () => {
  it('correct on slot 0 of length-2 round: slot 0 userGuess set, currentSlot→1, phase stays guessing', () => {
    const before = freshGuessing(round2)
    const after = trainerReducer(before, { type: 'GUESS', chord: I_MAJ })
    expect(after.slots[0].userGuess).toEqual(I_MAJ)
    expect(after.currentSlot).toBe(1)
    expect(after.phase).toBe('guessing')
  })

  it('WRONG on slot 0 of length-2 round: slot 0 userGuess set to wrong chord; auto-advances to slot 1', () => {
    const before = freshGuessing(round2)
    const after = trainerReducer(before, { type: 'GUESS', chord: V_MAJ }) // target is I_MAJ
    expect(after.slots[0].userGuess).toEqual(V_MAJ)
    expect(after.currentSlot).toBe(1)
    expect(after.phase).toBe('guessing') // not yet revealed; one more slot to fill
  })

  it('correct on the only slot of length-1 round: phase→revealed, currentSlot=1, sessionStats.correct=1', () => {
    const before = freshGuessing(round1)
    const after = trainerReducer(before, { type: 'GUESS', chord: I_MAJ })
    expect(after.phase).toBe('revealed')
    expect(after.currentSlot).toBe(1)
    expect(after.slots[0].userGuess).toEqual(I_MAJ)
    expect(after.sessionStats).toEqual({ correct: 1, total: 1 })
  })

  it('WRONG on the only slot of length-1 round: phase→revealed, sessionStats.correct=0, total=1', () => {
    const before = freshGuessing(round1)
    const after = trainerReducer(before, { type: 'GUESS', chord: V_MAJ })
    expect(after.phase).toBe('revealed')
    expect(after.slots[0].userGuess).toEqual(V_MAJ)
    expect(after.sessionStats).toEqual({ correct: 0, total: 1 })
  })

  it('two correct guesses on length-2 round: phase→revealed after second; sessionStats={2,2}', () => {
    const start = freshGuessing(round2)
    const mid = trainerReducer(start, { type: 'GUESS', chord: I_MAJ })
    expect(mid.phase).toBe('guessing')
    const end = trainerReducer(mid, { type: 'GUESS', chord: V_MAJ })
    expect(end.phase).toBe('revealed')
    expect(end.currentSlot).toBe(2)
    expect(end.slots[0].userGuess).toEqual(I_MAJ)
    expect(end.slots[1].userGuess).toEqual(V_MAJ)
    expect(end.sessionStats).toEqual({ correct: 2, total: 2 })
  })

  it('one correct + one wrong on length-2 round: sessionStats={1,2}', () => {
    const start = freshGuessing(round2)
    const mid = trainerReducer(start, { type: 'GUESS', chord: I_MAJ }) // correct
    const end = trainerReducer(mid, { type: 'GUESS', chord: I_MAJ }) // wrong (target was V)
    expect(end.phase).toBe('revealed')
    expect(end.sessionStats).toEqual({ correct: 1, total: 2 })
  })

  it('GUESS adds onto preexisting sessionStats (does not reset)', () => {
    const before: TrainerState = {
      ...freshGuessing(round1),
      sessionStats: { correct: 3, total: 5 },
    }
    const after = trainerReducer(before, { type: 'GUESS', chord: I_MAJ })
    expect(after.sessionStats).toEqual({ correct: 4, total: 6 })
  })

  it('from idle: returns state unchanged (object identity)', () => {
    const before = freshIdle()
    const after = trainerReducer(before, { type: 'GUESS', chord: I_MAJ })
    expect(after).toBe(before)
  })

  it('from playing: returns state unchanged (object identity)', () => {
    const before = freshPlaying(round2)
    const after = trainerReducer(before, { type: 'GUESS', chord: I_MAJ })
    expect(after).toBe(before)
  })

  it('from revealed: returns state unchanged (object identity)', () => {
    const before = freshRevealed(round2)
    const after = trainerReducer(before, { type: 'GUESS', chord: I_MAJ })
    expect(after).toBe(before)
  })

  it('with phase=guessing but round=null (synthetic invalid state): returns state unchanged', () => {
    const before: TrainerState = {
      phase: 'guessing',
      round: null,
      currentSlot: 0,
      slots: [],
      sessionStats: { correct: 0, total: 0 },
    }
    const after = trainerReducer(before, { type: 'GUESS', chord: I_MAJ })
    expect(after).toBe(before)
  })
})

// ─── NEXT ────────────────────────────────────────────────────────────────────

describe('NEXT', () => {
  it('from revealed: returns idle state PRESERVING sessionStats', () => {
    const before: TrainerState = {
      ...freshRevealed(round4),
      sessionStats: { correct: 7, total: 10 },
    }
    const after = trainerReducer(before, { type: 'NEXT' })
    expect(after.phase).toBe('idle')
    expect(after.round).toBe(null)
    expect(after.currentSlot).toBe(0)
    expect(after.slots).toEqual([])
    expect(after.sessionStats).toEqual({ correct: 7, total: 10 })
  })

  it('from idle: returns idle state preserving sessionStats', () => {
    const before: TrainerState = { ...freshIdle(), sessionStats: { correct: 3, total: 4 } }
    const after = trainerReducer(before, { type: 'NEXT' })
    expect(after.phase).toBe('idle')
    expect(after.sessionStats).toEqual({ correct: 3, total: 4 })
  })

  it('from playing: returns idle state preserving sessionStats', () => {
    const before = freshPlaying(round4)
    const after = trainerReducer(before, { type: 'NEXT' })
    expect(after.phase).toBe('idle')
    expect(after.sessionStats).toEqual(before.sessionStats)
  })

  it('from guessing: returns idle state preserving sessionStats', () => {
    const before = freshGuessing(round4)
    const after = trainerReducer(before, { type: 'NEXT' })
    expect(after.phase).toBe('idle')
    expect(after.sessionStats).toEqual(before.sessionStats)
  })
})

// ─── REPLAY_RESET ────────────────────────────────────────────────────────────

describe('REPLAY_RESET', () => {
  it('from idle: returns state unchanged (object identity)', () => {
    const before = freshIdle()
    const after = trainerReducer(before, { type: 'REPLAY_RESET' })
    expect(after).toBe(before)
  })

  it('from playing: clears slot guesses, resets currentSlot to 0, phase stays playing, preserves round + sessionStats', () => {
    const before: TrainerState = {
      ...freshPlaying(round4),
      sessionStats: { correct: 5, total: 8 },
    }
    const after = trainerReducer(before, { type: 'REPLAY_RESET' })
    expect(after.phase).toBe('playing')
    expect(after.round).toBe(before.round)
    expect(after.currentSlot).toBe(0)
    expect(after.slots.length).toBe(4)
    expect(after.slots.every(s => s.userGuess === null)).toBe(true)
    expect(after.sessionStats).toEqual({ correct: 5, total: 8 })
  })

  it('from guessing mid-round: clears any user guesses, resets currentSlot to 0, transitions phase to playing', () => {
    // Simulate user has guessed slots 0 and 1 of a 4-slot round
    const before: TrainerState = {
      phase: 'guessing',
      round: round4,
      currentSlot: 2,
      slots: [
        { userGuess: I_MAJ },
        { userGuess: V_MAJ },
        { userGuess: null },
        { userGuess: null },
      ],
      sessionStats: { correct: 0, total: 0 },
    }
    const after = trainerReducer(before, { type: 'REPLAY_RESET' })
    expect(after.phase).toBe('playing')
    expect(after.round).toBe(round4)
    expect(after.currentSlot).toBe(0)
    expect(after.slots).toEqual([
      { userGuess: null },
      { userGuess: null },
      { userGuess: null },
      { userGuess: null },
    ])
    expect(after.sessionStats).toEqual({ correct: 0, total: 0 })
  })

  it('from revealed: clears all slot guesses, resets currentSlot to 0, transitions phase to playing, preserves sessionStats', () => {
    const before: TrainerState = {
      ...freshRevealed(round2),
      sessionStats: { correct: 3, total: 4 },
    }
    const after = trainerReducer(before, { type: 'REPLAY_RESET' })
    expect(after.phase).toBe('playing')
    expect(after.round).toBe(round2)
    expect(after.currentSlot).toBe(0)
    expect(after.slots).toEqual([
      { userGuess: null },
      { userGuess: null },
    ])
    // sessionStats are not rolled back — REPLAY_RESET only resets round-local state
    expect(after.sessionStats).toEqual({ correct: 3, total: 4 })
  })

  it('with phase=guessing but round=null (synthetic invalid state): returns state unchanged', () => {
    const before: TrainerState = {
      phase: 'guessing',
      round: null,
      currentSlot: 0,
      slots: [],
      sessionStats: { correct: 0, total: 0 },
    }
    const after = trainerReducer(before, { type: 'REPLAY_RESET' })
    expect(after).toBe(before)
  })
})

// ─── purity ──────────────────────────────────────────────────────────────────

describe('purity', () => {
  it('1000 calls with identical inputs produce deep-equal output (no time/random/IO dependence)', () => {
    const state = freshGuessing(round4)
    const action: TrainerAction = { type: 'GUESS', chord: I_MAJ }
    const baseline = trainerReducer(state, action)
    for (let i = 0; i < 1000; i++) {
      const result = trainerReducer(state, action)
      expect(result).toEqual(baseline)
    }
  })

  it('static grep guard: source file contains zero forbidden side-effect patterns', () => {
    const path = resolve(__dirname, 'useTrainerState.ts')
    const src = readFileSync(path, 'utf8')
    expect(src).not.toMatch(/setTimeout/)
    expect(src).not.toMatch(/setInterval/)
    expect(src).not.toMatch(/Date\.now/)
    expect(src).not.toMatch(/Math\.random/)
    expect(src).not.toMatch(/localStorage/)
    expect(src).not.toMatch(/window\./)
    expect(src).not.toMatch(/from 'tone'/)
    expect(src).not.toMatch(/from "tone"/)
    expect(src).not.toMatch(/from 'react'/)
    expect(src).not.toMatch(/from "react"/)
  })

  it('SHOW_ANSWER and CLEAR_WRONG action strings are GONE from the source', () => {
    const path = resolve(__dirname, 'useTrainerState.ts')
    const src = readFileSync(path, 'utf8')
    expect(src).not.toMatch(/SHOW_ANSWER/)
    expect(src).not.toMatch(/CLEAR_WRONG/)
    expect(src).not.toMatch(/wrong-attempted/)
    expect(src).not.toMatch(/locked-correct/)
    expect(src).not.toMatch(/revealed-only/)
    expect(src).not.toMatch(/showAnswerUsed/)
  })
})
