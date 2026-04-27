/// <reference types="node" />
// src/hooks/useTrainerState.test.ts — Pure reducer test suite (plan 03-01)
// Covers every (action, phase) transition + purity guard + SHOW_ANSWER preservation.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  trainerReducer,
  initialTrainerState,
  type TrainerState,
  type TrainerAction,
  type SlotState,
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
  return { phase: 'idle', round: null, currentSlot: 0, slots: [], showAnswerUsed: false }
}
function freshPlaying(round: Round): TrainerState {
  return {
    phase: 'playing',
    round,
    currentSlot: 0,
    slots: round.chords.map(() => ({ guess: null, status: 'open' as const })),
    showAnswerUsed: false,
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
    slots: round.chords.map(c => ({ guess: c, status: 'revealed-only' as const })),
    showAnswerUsed: true,
  }
}

// ─── initialTrainerState ──────────────────────────────────────────────────────

describe('initialTrainerState', () => {
  it('has phase=idle, round=null, currentSlot=0, slots=[], showAnswerUsed=false', () => {
    expect(initialTrainerState.phase).toBe('idle')
    expect(initialTrainerState.round).toBe(null)
    expect(initialTrainerState.currentSlot).toBe(0)
    expect(initialTrainerState.slots.length).toBe(0)
    expect(initialTrainerState.showAnswerUsed).toBe(false)
  })
})

// ─── PLAY ────────────────────────────────────────────────────────────────────

describe('PLAY', () => {
  it('from idle with 4-chord round: phase→playing, round populated, 4 open slots, currentSlot=0, showAnswerUsed=false', () => {
    const before = freshIdle()
    const action: TrainerAction = { type: 'PLAY', round: round4 }
    const after = trainerReducer(before, action)
    expect(after.phase).toBe('playing')
    expect(after.round).toBe(round4)
    expect(after.currentSlot).toBe(0)
    expect(after.slots.length).toBe(4)
    expect(after.slots.every(s => s.guess === null && s.status === 'open')).toBe(true)
    expect(after.showAnswerUsed).toBe(false)
  })

  it('from idle with 2-chord round: builds exactly 2 open slots (CTRL-03 length 2-8 fans into reducer)', () => {
    const before = freshIdle()
    const after = trainerReducer(before, { type: 'PLAY', round: round2 })
    expect(after.slots.length).toBe(2)
    expect(after.slots[0]).toEqual({ guess: null, status: 'open' })
    expect(after.slots[1]).toEqual({ guess: null, status: 'open' })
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
  it('from playing: phase→guessing; round, slots, currentSlot, showAnswerUsed preserved', () => {
    const before = freshPlaying(round4)
    const after = trainerReducer(before, { type: 'AUDIO_FINISHED' })
    expect(after.phase).toBe('guessing')
    expect(after.round).toBe(before.round)
    expect(after.slots).toEqual(before.slots)
    expect(after.currentSlot).toBe(before.currentSlot)
    expect(after.showAnswerUsed).toBe(before.showAnswerUsed)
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

// ─── GUESS ───────────────────────────────────────────────────────────────────

describe('GUESS', () => {
  it('correct on slot 0 of length-2 round: slot 0 locked-correct, currentSlot→1, phase stays guessing', () => {
    const before = freshGuessing(round2)
    const after = trainerReducer(before, { type: 'GUESS', chord: I_MAJ })
    expect(after.slots[0].status).toBe('locked-correct')
    expect(after.slots[0].guess).toEqual(I_MAJ)
    expect(after.currentSlot).toBe(1)
    expect(after.phase).toBe('guessing')
  })

  it('correct on the only slot of length-1 round: phase→revealed, currentSlot=1', () => {
    const before = freshGuessing(round1)
    const after = trainerReducer(before, { type: 'GUESS', chord: I_MAJ })
    expect(after.phase).toBe('revealed')
    expect(after.currentSlot).toBe(1)
    expect(after.slots[0].status).toBe('locked-correct')
    expect(after.slots[0].guess).toEqual(I_MAJ)
  })

  it('wrong: slot.status→wrong-attempted, slot.guess stays null, currentSlot unchanged, phase stays guessing', () => {
    const before = freshGuessing(round2)
    const after = trainerReducer(before, { type: 'GUESS', chord: V_MAJ })
    expect(after.slots[0].status).toBe('wrong-attempted')
    expect(after.slots[0].guess).toBe(null)
    expect(after.currentSlot).toBe(0)
    expect(after.phase).toBe('guessing')
  })

  it('two correct guesses in a row on length-2 round: both slots locked-correct, phase→revealed after second', () => {
    const start = freshGuessing(round2)
    const mid = trainerReducer(start, { type: 'GUESS', chord: I_MAJ })
    expect(mid.phase).toBe('guessing')
    const end = trainerReducer(mid, { type: 'GUESS', chord: V_MAJ })
    expect(end.phase).toBe('revealed')
    expect(end.currentSlot).toBe(2)
    expect(end.slots[0].status).toBe('locked-correct')
    expect(end.slots[1].status).toBe('locked-correct')
    expect(end.slots[0].guess).toEqual(I_MAJ)
    expect(end.slots[1].guess).toEqual(V_MAJ)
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
      showAnswerUsed: false,
    }
    const after = trainerReducer(before, { type: 'GUESS', chord: I_MAJ })
    expect(after).toBe(before)
  })
})

// ─── SHOW_ANSWER ─────────────────────────────────────────────────────────────

describe('SHOW_ANSWER', () => {
  it('PLAYER-03 invariant: locked-correct slots PRESERVED (same reference); open and wrong-attempted → revealed-only; phase→revealed; showAnswerUsed=true', () => {
    // Build state: slot 0 already locked-correct, slot 1 open, slot 2 wrong-attempted
    const lockedSlot: SlotState = { guess: I_MAJ, status: 'locked-correct' }
    const openSlot: SlotState = { guess: null, status: 'open' }
    const wrongSlot: SlotState = { guess: null, status: 'wrong-attempted' }
    const before: TrainerState = {
      phase: 'guessing',
      round: round4,
      currentSlot: 1,
      slots: [lockedSlot, openSlot, wrongSlot, openSlot],
      showAnswerUsed: false,
    }
    const after = trainerReducer(before, { type: 'SHOW_ANSWER' })
    // Locked-correct preserved (same reference)
    expect(after.slots[0]).toBe(before.slots[0])
    // Open and wrong-attempted both flip to revealed-only
    expect(after.slots[1].status).toBe('revealed-only')
    expect(after.slots[2].status).toBe('revealed-only')
    expect(after.slots[3].status).toBe('revealed-only')
    expect(after.phase).toBe('revealed')
    expect(after.showAnswerUsed).toBe(true)
  })

  it('all-open slots: every slot becomes revealed-only; phase→revealed; showAnswerUsed=true', () => {
    const before = freshGuessing(round4)
    const after = trainerReducer(before, { type: 'SHOW_ANSWER' })
    expect(after.slots.every(s => s.status === 'revealed-only')).toBe(true)
    expect(after.phase).toBe('revealed')
    expect(after.showAnswerUsed).toBe(true)
  })

  it('from idle: returns state unchanged (object identity)', () => {
    const before = freshIdle()
    const after = trainerReducer(before, { type: 'SHOW_ANSWER' })
    expect(after).toBe(before)
  })

  it('from playing: returns state unchanged (object identity)', () => {
    const before = freshPlaying(round4)
    const after = trainerReducer(before, { type: 'SHOW_ANSWER' })
    expect(after).toBe(before)
  })

  it('from revealed: returns state unchanged (object identity)', () => {
    const before = freshRevealed(round4)
    const after = trainerReducer(before, { type: 'SHOW_ANSWER' })
    expect(after).toBe(before)
  })

  it('with phase=guessing but round=null (synthetic invalid state): returns state unchanged', () => {
    const before: TrainerState = {
      phase: 'guessing',
      round: null,
      currentSlot: 0,
      slots: [],
      showAnswerUsed: false,
    }
    const after = trainerReducer(before, { type: 'SHOW_ANSWER' })
    expect(after).toBe(before)
  })
})

// ─── NEXT ────────────────────────────────────────────────────────────────────

describe('NEXT', () => {
  it('from revealed: returns initialTrainerState (same reference)', () => {
    const before = freshRevealed(round4)
    const after = trainerReducer(before, { type: 'NEXT' })
    expect(after).toBe(initialTrainerState)
  })

  it('from idle: returns initialTrainerState (same reference)', () => {
    const before = freshIdle()
    const after = trainerReducer(before, { type: 'NEXT' })
    expect(after).toBe(initialTrainerState)
  })

  it('from playing: returns initialTrainerState (same reference)', () => {
    const before = freshPlaying(round4)
    const after = trainerReducer(before, { type: 'NEXT' })
    expect(after).toBe(initialTrainerState)
  })

  it('from guessing: returns initialTrainerState (same reference)', () => {
    const before = freshGuessing(round4)
    const after = trainerReducer(before, { type: 'NEXT' })
    expect(after).toBe(initialTrainerState)
  })
})

// ─── CLEAR_WRONG ─────────────────────────────────────────────────────────────

describe('CLEAR_WRONG', () => {
  it('in guessing with one wrong-attempted slot: that slot flips to open; other slot statuses unchanged', () => {
    const before: TrainerState = {
      phase: 'guessing',
      round: round4,
      currentSlot: 1,
      slots: [
        { guess: I_MAJ, status: 'locked-correct' },
        { guess: null, status: 'wrong-attempted' },
        { guess: null, status: 'open' },
        { guess: null, status: 'open' },
      ],
      showAnswerUsed: false,
    }
    const after = trainerReducer(before, { type: 'CLEAR_WRONG' })
    expect(after.slots[0].status).toBe('locked-correct')
    expect(after.slots[1].status).toBe('open')
    expect(after.slots[1].guess).toBe(null)
    expect(after.slots[2].status).toBe('open')
    expect(after.slots[3].status).toBe('open')
    expect(after.phase).toBe('guessing')
  })

  it('in guessing with no wrong-attempted slots: state content deep-equal (slot statuses unchanged)', () => {
    const before = freshGuessing(round4)
    const after = trainerReducer(before, { type: 'CLEAR_WRONG' })
    expect(after.slots).toEqual(before.slots)
    expect(after.phase).toBe('guessing')
    expect(after.round).toBe(before.round)
    expect(after.currentSlot).toBe(before.currentSlot)
  })

  it('from idle: returns state unchanged (object identity)', () => {
    const before = freshIdle()
    const after = trainerReducer(before, { type: 'CLEAR_WRONG' })
    expect(after).toBe(before)
  })

  it('from revealed: returns state unchanged (object identity)', () => {
    const before = freshRevealed(round4)
    const after = trainerReducer(before, { type: 'CLEAR_WRONG' })
    expect(after).toBe(before)
  })

  it('from playing: returns state unchanged (object identity)', () => {
    const before = freshPlaying(round4)
    const after = trainerReducer(before, { type: 'CLEAR_WRONG' })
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
})
