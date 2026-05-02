// src/hooks/useTrainer.test.ts — TrainerCore tests (phase 06 polish).
//
// Phase 06 scope changes:
//   - SHOW_ANSWER + showAnswer() removed
//   - Wrong-flash 1500ms timer removed; guess() just dispatches GUESS
//   - sessionStats accumulates across rounds (resets only on construction)
//   - playSingleChord(chord, key?) surfaced for slot A/B + post-check strip

import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import type { Chord } from '../training/chordVocab'
import type { StatsStore } from '../training/stats'
import type { TrainerPrefs } from '../training/persistence'
import { defaults } from '../training/persistence'
import * as roundEngineModule from '../training/roundEngine'
import * as statsModule from '../training/stats'
import * as voicingsModule from '../training/voicings'
import { initialTrainerState } from './useTrainerState'

// ---------------------------------------------------------------------------
// vi.hoisted mock harness
// ---------------------------------------------------------------------------

const {
  mockSampler,
  capturedScheduleOnceFns,
  capturedDrawScheduleFns,
  toneStartMock,
} = vi.hoisted(() => {
  const capturedScheduleOnceFns: ((time: number) => void)[] = []
  const capturedDrawScheduleFns: (() => void)[] = []
  const toneStartMock = vi.fn().mockResolvedValue(undefined)
  const mockSampler = {
    status: 'ready' as 'idle' | 'loading' | 'ready' | 'error',
    error: null as string | null,
    currentInstrument: 'piano' as 'piano' | 'guitar' | null,
    loadInstrument: vi.fn().mockResolvedValue(undefined),
    playChord: vi.fn(),
    playProgression: vi.fn().mockImplementation(
      async (
        _v: { notes: string[]; bars: number }[],
        _t: number,
        _onChordStart: (i: number) => void,
      ) => {
        // Default no-op; per-test overrides simulate onChordStart firing.
      },
    ),
    releaseAll: vi.fn(),
    dispose: vi.fn(),
  }
  return { mockSampler, capturedScheduleOnceFns, capturedDrawScheduleFns, toneStartMock }
})

vi.mock('./useSamplerEngine', () => ({
  useSamplerEngine: () => mockSampler,
}))

vi.mock('tone', () => ({
  start: toneStartMock,
  getTransport: vi.fn().mockReturnValue({
    scheduleOnce: vi.fn((cb: (t: number) => void, _time: string) => {
      capturedScheduleOnceFns.push(cb)
    }),
    bpm: { value: 120 },
    stop: vi.fn(),
    cancel: vi.fn(),
    start: vi.fn(),
  }),
  getDraw: vi.fn().mockReturnValue({
    schedule: vi.fn((cb: () => void, _time?: number) => {
      capturedDrawScheduleFns.push(cb)
    }),
  }),
}))

// eslint-disable-next-line import/first
import { TrainerCore, type TrainerCoreDeps } from './useTrainer'

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const IV_MAJ: Chord = { degree: 'IV', quality: 'maj', inversion: 0 }
const V_MAJ: Chord = { degree: 'V', quality: 'maj', inversion: 0 }
const VI_MIN: Chord = { degree: 'vi', quality: 'min', inversion: 0 }

function noPreviewDefaults(): { prefs: TrainerPrefs; stats: StatsStore } {
  const d = defaults()
  d.prefs.tonicMode = 'off'
  return d
}

function stubStorage(initial: { prefs: TrainerPrefs; stats: StatsStore } = noPreviewDefaults()) {
  const saved: { prefs: TrainerPrefs; stats: StatsStore }[] = []
  const load = vi.fn(() => initial)
  const save = vi.fn((d: { prefs: TrainerPrefs; stats: StatsStore }) => {
    saved.push(d)
  })
  return { load, save, saved, initial }
}

function makeCore(
  overrides: {
    storage?: ReturnType<typeof stubStorage>
    onChange?: () => void
    initial?: { prefs: TrainerPrefs; stats: StatsStore }
  } = {},
) {
  const storage = overrides.storage ?? stubStorage(overrides.initial)
  const onChange = overrides.onChange ?? vi.fn()
  const deps: TrainerCoreDeps = {
    sampler: mockSampler,
    storage: { load: storage.load, save: storage.save },
    onChange,
  }
  const core = new TrainerCore(deps)
  return { core, storage, onChange }
}

function fireScheduledAudioFinished() {
  expect(capturedScheduleOnceFns.length).toBeGreaterThan(0)
  while (capturedScheduleOnceFns.length > 0) {
    const cb = capturedScheduleOnceFns.shift()!
    cb(0)
  }
  while (capturedDrawScheduleFns.length > 0) {
    const cb = capturedDrawScheduleFns.shift()!
    cb()
  }
}

// ---------------------------------------------------------------------------
// Reset between tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks()
  mockSampler.status = 'ready'
  mockSampler.error = null
  mockSampler.currentInstrument = 'piano'
  mockSampler.loadInstrument.mockResolvedValue(undefined)
  mockSampler.playProgression.mockImplementation(async () => {})
  capturedScheduleOnceFns.length = 0
  capturedDrawScheduleFns.length = 0
  toneStartMock.mockResolvedValue(undefined)
})

afterEach(() => {
  vi.useRealTimers()
})

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('construction & loading', () => {
  it('calls storage.load() exactly once and assigns prefs/stats', () => {
    const storage = stubStorage()
    const { core } = makeCore({ storage })
    expect(storage.load).toHaveBeenCalledTimes(1)
    expect(core.prefs).toEqual(storage.initial.prefs)
    expect(core.stats).toEqual(storage.initial.stats)
  })

  it('initial state === initialTrainerState', () => {
    const { core } = makeCore()
    expect(core.state).toBe(initialTrainerState)
  })

  it('initial playback === { isPlaying: false, currentChordIndex: null }', () => {
    const { core } = makeCore()
    expect(core.playback).toEqual({ isPlaying: false, currentChordIndex: null })
  })

  it('initial samplerStatus reflects the mocked sampler.status field', () => {
    mockSampler.status = 'ready'
    mockSampler.error = null
    const { core } = makeCore()
    expect(core.samplerStatus).toEqual({ status: 'ready', error: null })
  })

  it('UseTrainer surface does NOT expose showAnswer() (phase 06 removal)', async () => {
    // Import the type-level surface and check the runtime adapter shape via React render
    // Static check: the exported interface must NOT have a `showAnswer` field.
    // Runtime check on Core: no method exists.
    const { core } = makeCore()
    expect((core as unknown as { showAnswer?: unknown }).showAnswer).toBeUndefined()
  })
})

describe('setPrefs persistence', () => {
  it('replaces prefs with updater(prefs)', () => {
    const { core } = makeCore()
    core.setPrefs(p => ({ ...p, length: 6 }))
    expect(core.prefs.length).toBe(6)
  })

  it('calls storage.save with { prefs: nextPrefs, stats } once per call', () => {
    const storage = stubStorage()
    const { core } = makeCore({ storage })
    core.setPrefs(p => ({ ...p, tempo: 120 }))
    expect(storage.save).toHaveBeenCalledTimes(1)
    expect(storage.save).toHaveBeenCalledWith({ prefs: core.prefs, stats: core.stats })
  })

  it('invokes onChange exactly once per setPrefs call', () => {
    const onChange = vi.fn()
    const { core } = makeCore({ onChange })
    core.setPrefs(p => ({ ...p, length: 5 }))
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('multi-field updater results in ONE save call', () => {
    const storage = stubStorage()
    const { core } = makeCore({ storage })
    core.setPrefs(p => ({ ...p, length: 6, tempo: 110, adaptiveWeighting: true }))
    expect(storage.save).toHaveBeenCalledTimes(1)
  })
})

describe('play() orchestration', () => {
  it('awaits Tone.start() before any sampler invocation', async () => {
    const { core } = makeCore()
    await core.play()
    const startOrder = toneStartMock.mock.invocationCallOrder[0]
    const progOrder = mockSampler.playProgression.mock.invocationCallOrder[0]
    expect(startOrder).toBeLessThan(progOrder)
  })

  it('returns early if state.phase !== "idle"', async () => {
    const { core } = makeCore()
    await core.play()
    expect(core.state.phase).toBe('playing')
    const callsAfterFirst = mockSampler.playProgression.mock.calls.length
    await core.play()
    expect(mockSampler.playProgression.mock.calls.length).toBe(callsAfterFirst)
  })

  it('calls generateRound with cfg derived from current prefs', async () => {
    const spy = vi.spyOn(roundEngineModule, 'generateRound')
    const { core } = makeCore()
    await core.play()
    expect(spy).toHaveBeenCalledTimes(1)
    const [cfg] = spy.mock.calls[0]
    expect(cfg).toEqual({
      toggledChords: core.prefs.enabledChords,
      length: core.prefs.length,
      keyMode: core.prefs.keyMode,
      fixedKey: core.prefs.fixedKey,
      adaptiveWeighting: core.prefs.adaptiveWeighting,
      allowRepeats: true,
      startOnTonic: core.prefs.startOnTonic,
    })
    spy.mockRestore()
  })

  it('calls weakChords with current stats AT play time', async () => {
    const spy = vi.spyOn(statsModule, 'weakChords')
    const { core } = makeCore()
    await core.play()
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0][0]).toBe(core.stats)
    spy.mockRestore()
  })

  it('calls voiceChord for each chord with (chord, key, instrument, prefs.baseOctave)', async () => {
    const spy = vi.spyOn(voicingsModule, 'voiceChord')
    const initial = defaults()
    initial.prefs.tonicMode = 'off'
    const { core } = makeCore({ initial })
    await core.play()
    expect(spy).toHaveBeenCalledTimes(core.state.round!.chords.length)
    for (const call of spy.mock.calls) {
      expect(call[1]).toBe(core.state.round!.key)
      expect(call[2]).toBe(core.prefs.instrument)
      expect(call[3]).toBe(core.prefs.baseOctave)
    }
    spy.mockRestore()
  })

  it('voiceChord baseOctave reflects prefs.baseOctave (Plan 06-2 — replaces hardcoded BASE_OCTAVE)', async () => {
    const spy = vi.spyOn(voicingsModule, 'voiceChord')
    const initial = defaults()
    initial.prefs.tonicMode = 'off'
    initial.prefs.baseOctave = 5
    const { core } = makeCore({ initial })
    await core.play()
    for (const call of spy.mock.calls) {
      expect(call[3]).toBe(5)
    }
    spy.mockRestore()
  })

  it('calls sampler.playProgression with voiced array AND prefs.tempo', async () => {
    const { core } = makeCore()
    await core.play()
    expect(mockSampler.playProgression).toHaveBeenCalledTimes(1)
    const args = mockSampler.playProgression.mock.calls[0]
    expect(Array.isArray(args[0])).toBe(true)
    expect(args[1]).toBe(core.prefs.tempo)
    expect(typeof args[2]).toBe('function')
  })

  it('dispatches PLAY — state.phase === "playing"', async () => {
    const { core } = makeCore()
    await core.play()
    expect(core.state.phase).toBe('playing')
    expect(core.state.round).not.toBeNull()
    expect(core.state.round!.chords.length).toBe(core.prefs.length)
  })

  it('captures Tone.getTransport().scheduleOnce once per play', async () => {
    const { core } = makeCore()
    await core.play()
    expect(capturedScheduleOnceFns.length).toBe(1)
    const transport = (await import('tone')).getTransport()
    const scheduleOnceMock = transport.scheduleOnce as ReturnType<typeof vi.fn>
    const totalBars = core.state.round!.chords.length
    expect(scheduleOnceMock.mock.calls[0][1]).toBe(`${totalBars}m`)
  })

  it('firing scheduleOnce + draw chain dispatches AUDIO_FINISHED', async () => {
    const { core } = makeCore()
    await core.play()
    expect(core.state.phase).toBe('playing')
    fireScheduledAudioFinished()
    expect(core.state.phase).toBe('guessing')
    expect(core.playback.currentChordIndex).toBeNull()
    expect(core.playback.isPlaying).toBe(false)
  })
})

describe('lazy instrument load', () => {
  it('when status === "idle" awaits sampler.loadInstrument(prefs.instrument)', async () => {
    mockSampler.status = 'idle'
    mockSampler.loadInstrument.mockImplementation(async () => {
      mockSampler.status = 'ready'
    })
    const { core } = makeCore()
    await core.play()
    expect(mockSampler.loadInstrument).toHaveBeenCalledTimes(1)
    expect(mockSampler.loadInstrument).toHaveBeenCalledWith(core.prefs.instrument)
  })

  it('when status === "ready", loadInstrument is NOT called', async () => {
    mockSampler.status = 'ready'
    const { core } = makeCore()
    await core.play()
    expect(mockSampler.loadInstrument).not.toHaveBeenCalled()
  })
})

describe('tonic preview', () => {
  it('tonicMode === "off" → playChord NEVER called by play()', async () => {
    const initial = defaults()
    initial.prefs.tonicMode = 'off'
    const { core } = makeCore({ initial })
    await core.play()
    expect(mockSampler.playChord).not.toHaveBeenCalled()
  })

  it('tonicMode === "root" → playChord called once before playProgression', async () => {
    vi.useFakeTimers()
    const initial = defaults()
    initial.prefs.tonicMode = 'root'
    const { core } = makeCore({ initial })
    const playPromise = core.play()
    await Promise.resolve()
    await Promise.resolve()
    expect(mockSampler.playChord).toHaveBeenCalledTimes(1)
    const args = mockSampler.playChord.mock.calls[0]
    expect(args[0].length).toBe(1)
    await vi.advanceTimersByTimeAsync((60 / core.prefs.tempo) * 4 * 1000)
    await playPromise
    expect(mockSampler.playProgression).toHaveBeenCalledTimes(1)
  })

  it('tonicMode === "chord" → playChord called once with 4-element notes', async () => {
    vi.useFakeTimers()
    const initial = defaults()
    initial.prefs.tonicMode = 'chord'
    initial.prefs.fixedKey = 'C'
    const { core } = makeCore({ initial })
    const playPromise = core.play()
    await Promise.resolve()
    await Promise.resolve()
    expect(mockSampler.playChord).toHaveBeenCalledTimes(1)
    expect(mockSampler.playChord.mock.calls[0][0].length).toBe(4)
    await vi.advanceTimersByTimeAsync((60 / core.prefs.tempo) * 4 * 1000)
    await playPromise
  })
})

describe('replay', () => {
  it('cannot run from idle (no playProgression)', async () => {
    const { core } = makeCore()
    await core.replay()
    expect(mockSampler.playProgression).not.toHaveBeenCalled()
  })

  it('still cancels in-flight Transport even when called from idle (stopPlayback runs first)', async () => {
    const { core } = makeCore()
    const transport = (await import('tone')).getTransport()
    const stopMock = transport.stop as ReturnType<typeof vi.fn>
    const cancelMock = transport.cancel as ReturnType<typeof vi.fn>
    stopMock.mockClear()
    cancelMock.mockClear()
    mockSampler.releaseAll.mockClear()
    await core.replay()
    expect(stopMock).toHaveBeenCalledTimes(1)
    expect(cancelMock).toHaveBeenCalledTimes(1)
    expect(mockSampler.releaseAll).toHaveBeenCalledTimes(1)
  })

  it('from non-idle: calls sampler.playProgression with current round.chords', async () => {
    const { core } = makeCore()
    await core.play()
    mockSampler.playProgression.mockClear()
    await core.replay()
    expect(mockSampler.playProgression).toHaveBeenCalledTimes(1)
    const args = mockSampler.playProgression.mock.calls[0]
    expect(args[0].length).toBe(core.state.round!.chords.length)
    expect(args[1]).toBe(core.prefs.tempo)
  })

  it('from playing: REPLAY_RESET clears slot guesses and keeps phase=playing; round preserved', async () => {
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ, V_MAJ, IV_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.dispatch({ type: 'GUESS', chord: I_MAJ }) // slot 0 filled
    expect(core.state.slots[0].userGuess).toEqual(I_MAJ)
    expect(core.state.phase).toBe('guessing')

    await core.replay()
    expect(core.state.phase).toBe('playing')
    expect(core.state.currentSlot).toBe(0)
    expect(core.state.slots.every(s => s.userGuess === null)).toBe(true)
    expect(core.state.round).toEqual(round)
  })

  it('from revealed: REPLAY_RESET clears all slots, phase back to playing, round preserved, sessionStats preserved', async () => {
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ, V_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.dispatch({ type: 'GUESS', chord: I_MAJ }) // correct
    core.dispatch({ type: 'GUESS', chord: V_MAJ }) // correct → revealed
    expect(core.state.phase).toBe('revealed')
    const statsBefore = core.state.sessionStats

    await core.replay()
    expect(core.state.phase).toBe('playing')
    expect(core.state.slots.every(s => s.userGuess === null)).toBe(true)
    expect(core.state.round).toEqual(round)
    expect(core.state.sessionStats).toBe(statsBefore)
  })

  it('cancels in-flight playback before scheduling new audio (cancel-on-click)', async () => {
    const { core } = makeCore()
    await core.play()
    expect(core.state.phase).toBe('playing')

    const transport = (await import('tone')).getTransport()
    const stopMock = transport.stop as ReturnType<typeof vi.fn>
    const cancelMock = transport.cancel as ReturnType<typeof vi.fn>
    stopMock.mockClear()
    cancelMock.mockClear()
    mockSampler.releaseAll.mockClear()
    mockSampler.playProgression.mockClear()

    await core.replay()

    // stopPlayback() ran (transport stop + cancel + releaseAll)
    expect(stopMock).toHaveBeenCalledTimes(1)
    expect(cancelMock).toHaveBeenCalledTimes(1)
    expect(mockSampler.releaseAll).toHaveBeenCalledTimes(1)
    // And a fresh progression was scheduled
    expect(mockSampler.playProgression).toHaveBeenCalledTimes(1)
  })

  it('schedules a new AUDIO_FINISHED after replay; firing it transitions phase=playing → guessing', async () => {
    const { core } = makeCore()
    await core.play()
    fireScheduledAudioFinished() // play → guessing
    expect(core.state.phase).toBe('guessing')
    capturedScheduleOnceFns.length = 0
    capturedDrawScheduleFns.length = 0

    await core.replay()
    expect(core.state.phase).toBe('playing')
    expect(capturedScheduleOnceFns.length).toBe(1)

    fireScheduledAudioFinished()
    expect(core.state.phase).toBe('guessing')
  })
})

describe('now-playing highlight', () => {
  it('onChordStart(0) sets playback.currentChordIndex === 0', async () => {
    mockSampler.playProgression.mockImplementation(async (_v, _t, onChordStart) => {
      onChordStart(0)
    })
    const { core } = makeCore()
    await core.play()
    expect(core.playback.currentChordIndex).toBe(0)
  })

  it('AUDIO_FINISHED dispatch returns currentChordIndex to null', async () => {
    mockSampler.playProgression.mockImplementation(async (_v, _t, onChordStart) => {
      onChordStart(0)
      onChordStart(1)
    })
    const { core } = makeCore()
    await core.play()
    expect(core.playback.currentChordIndex).toBe(1)
    fireScheduledAudioFinished()
    expect(core.playback.currentChordIndex).toBeNull()
  })
})

describe('guess() — no timer, auto-advance', () => {
  it('guess(WRONG) just dispatches GUESS — slot fills with the wrong chord and advances', () => {
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ, IV_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.guess(VI_MIN) // wrong
    expect(core.state.slots[0].userGuess).toEqual(VI_MIN)
    expect(core.state.currentSlot).toBe(1)
    expect(core.state.phase).toBe('guessing')
  })

  it('guess() does NOT use timers (fake timer advance has no effect on slot state)', () => {
    vi.useFakeTimers()
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ, IV_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.guess(VI_MIN)
    const before = core.state
    vi.advanceTimersByTime(5000)
    expect(core.state).toBe(before)
  })

  it('back-to-back guesses fill consecutive slots without retry', () => {
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ, IV_MAJ, V_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.guess(VI_MIN) // wrong, slot 0
    core.guess(IV_MAJ) // correct, slot 1
    core.guess(V_MAJ) // correct, slot 2 — round complete
    expect(core.state.phase).toBe('revealed')
    expect(core.state.slots[0].userGuess).toEqual(VI_MIN)
    expect(core.state.slots[1].userGuess).toEqual(IV_MAJ)
    expect(core.state.slots[2].userGuess).toEqual(V_MAJ)
    expect(core.state.sessionStats).toEqual({ correct: 2, total: 3 })
  })
})

describe('next() commits stats', () => {
  it('records correct/incorrect per slot via recordOutcome, then save, then dispatch NEXT', () => {
    const initial = defaults()
    initial.prefs.enabledChords = [I_MAJ, V_MAJ, IV_MAJ]
    initial.prefs.length = 3
    const storage = stubStorage(initial)
    const { core } = makeCore({ storage })

    const round = { key: 'C', chords: [I_MAJ, V_MAJ, IV_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.dispatch({ type: 'GUESS', chord: I_MAJ }) // slot 0 correct
    core.dispatch({ type: 'GUESS', chord: I_MAJ }) // slot 1 wrong (target V_MAJ)
    core.dispatch({ type: 'GUESS', chord: IV_MAJ }) // slot 2 correct → revealed
    expect(core.state.phase).toBe('revealed')

    const recordOutcomeSpy = vi.spyOn(statsModule, 'recordOutcome')
    core.next()
    expect(recordOutcomeSpy).toHaveBeenCalledTimes(3)
    expect(recordOutcomeSpy.mock.calls[0][1]).toEqual(I_MAJ)
    expect(recordOutcomeSpy.mock.calls[0][2]).toBe(true)
    expect(recordOutcomeSpy.mock.calls[1][1]).toEqual(V_MAJ)
    expect(recordOutcomeSpy.mock.calls[1][2]).toBe(false)
    expect(recordOutcomeSpy.mock.calls[2][1]).toEqual(IV_MAJ)
    expect(recordOutcomeSpy.mock.calls[2][2]).toBe(true)

    expect(storage.save).toHaveBeenCalledTimes(1)
    // After NEXT we are back in idle but sessionStats persists
    expect(core.state.phase).toBe('idle')
    expect(core.state.sessionStats).toEqual({ correct: 2, total: 3 })
    recordOutcomeSpy.mockRestore()
  })

  it('next() with state.round === null is a safe no-op for stats', () => {
    const storage = stubStorage()
    const { core } = makeCore({ storage })
    const recordOutcomeSpy = vi.spyOn(statsModule, 'recordOutcome')
    expect(core.state.round).toBeNull()
    core.next()
    expect(recordOutcomeSpy).not.toHaveBeenCalled()
    expect(storage.save).not.toHaveBeenCalled()
    recordOutcomeSpy.mockRestore()
  })

  it('next() during playing: stops playback, dispatches NEXT, does NOT commit stats', async () => {
    const storage = stubStorage()
    const { core } = makeCore({ storage })
    await core.play()
    expect(core.state.phase).toBe('playing')

    const transport = (await import('tone')).getTransport()
    const stopMock = transport.stop as ReturnType<typeof vi.fn>
    const cancelMock = transport.cancel as ReturnType<typeof vi.fn>
    stopMock.mockClear()
    cancelMock.mockClear()
    mockSampler.releaseAll.mockClear()

    const recordOutcomeSpy = vi.spyOn(statsModule, 'recordOutcome')
    storage.save.mockClear()
    core.next()

    expect(stopMock).toHaveBeenCalledTimes(1)
    expect(cancelMock).toHaveBeenCalledTimes(1)
    expect(mockSampler.releaseAll).toHaveBeenCalledTimes(1)
    expect(recordOutcomeSpy).not.toHaveBeenCalled()
    expect(storage.save).not.toHaveBeenCalled()
    expect(core.state.phase).toBe('idle')
    recordOutcomeSpy.mockRestore()
  })

  it('next() during guessing (mid-round bail): stops playback, dispatches NEXT, does NOT commit stats', () => {
    const storage = stubStorage()
    const { core } = makeCore({ storage })
    const round = { key: 'C', chords: [I_MAJ, V_MAJ, IV_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.dispatch({ type: 'GUESS', chord: I_MAJ }) // slot 0 filled, still guessing
    expect(core.state.phase).toBe('guessing')

    const recordOutcomeSpy = vi.spyOn(statsModule, 'recordOutcome')
    storage.save.mockClear()
    mockSampler.releaseAll.mockClear()
    core.next()

    expect(mockSampler.releaseAll).toHaveBeenCalledTimes(1)
    expect(recordOutcomeSpy).not.toHaveBeenCalled()
    expect(storage.save).not.toHaveBeenCalled()
    expect(core.state.phase).toBe('idle')
    recordOutcomeSpy.mockRestore()
  })

  it('next() during revealed: stops playback AND commits per-slot stats (existing behavior)', async () => {
    const initial = defaults()
    initial.prefs.enabledChords = [I_MAJ, V_MAJ]
    initial.prefs.length = 2
    const storage = stubStorage(initial)
    const { core } = makeCore({ storage })

    const round = { key: 'C', chords: [I_MAJ, V_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.dispatch({ type: 'GUESS', chord: I_MAJ })
    core.dispatch({ type: 'GUESS', chord: V_MAJ })
    expect(core.state.phase).toBe('revealed')

    const transport = (await import('tone')).getTransport()
    const stopMock = transport.stop as ReturnType<typeof vi.fn>
    stopMock.mockClear()
    mockSampler.releaseAll.mockClear()

    const recordOutcomeSpy = vi.spyOn(statsModule, 'recordOutcome')
    storage.save.mockClear()
    core.next()

    expect(stopMock).toHaveBeenCalledTimes(1)
    expect(mockSampler.releaseAll).toHaveBeenCalledTimes(1)
    expect(recordOutcomeSpy).toHaveBeenCalledTimes(2)
    expect(storage.save).toHaveBeenCalledTimes(1)
    recordOutcomeSpy.mockRestore()
  })
})

describe('sessionStats persistence across rounds', () => {
  it('round 1 (1 of 2 correct) + round 2 (2 of 2 correct) → sessionStats = { 3, 4 }', () => {
    const initial = defaults()
    initial.prefs.enabledChords = [I_MAJ, V_MAJ]
    initial.prefs.length = 2
    const { core } = makeCore({ initial })

    // Round 1
    const r1 = { key: 'C', chords: [I_MAJ, V_MAJ] }
    core.dispatch({ type: 'PLAY', round: r1 })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.dispatch({ type: 'GUESS', chord: I_MAJ }) // correct
    core.dispatch({ type: 'GUESS', chord: I_MAJ }) // wrong → revealed
    expect(core.state.sessionStats).toEqual({ correct: 1, total: 2 })
    core.next()
    expect(core.state.phase).toBe('idle')
    expect(core.state.sessionStats).toEqual({ correct: 1, total: 2 })

    // Round 2
    const r2 = { key: 'C', chords: [I_MAJ, V_MAJ] }
    core.dispatch({ type: 'PLAY', round: r2 })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.dispatch({ type: 'GUESS', chord: I_MAJ }) // correct
    core.dispatch({ type: 'GUESS', chord: V_MAJ }) // correct → revealed
    expect(core.state.sessionStats).toEqual({ correct: 3, total: 4 })
  })
})

describe('playSingleChord', () => {
  it('awaits Tone.start, then calls sampler.playChord with voiced notes', async () => {
    const { core } = makeCore()
    await core.playSingleChord(I_MAJ, 'C')
    expect(toneStartMock).toHaveBeenCalled()
    expect(mockSampler.playChord).toHaveBeenCalledTimes(1)
    const args = mockSampler.playChord.mock.calls[0]
    expect(Array.isArray(args[0])).toBe(true)
    expect(args[0].length).toBeGreaterThan(0)
    expect(args[1]).toBe(1)
  })

  it('uses round.key when current round exists and no key is passed', async () => {
    const { core } = makeCore()
    // Drive into a round with a known key
    const round = { key: 'G', chords: [I_MAJ, V_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    const voiceSpy = vi.spyOn(voicingsModule, 'voiceChord')
    await core.playSingleChord(I_MAJ)
    expect(voiceSpy).toHaveBeenCalledWith(I_MAJ, 'G', core.prefs.instrument, core.prefs.baseOctave)
    voiceSpy.mockRestore()
  })

  it('falls back to prefs.fixedKey when no round and no key is passed', async () => {
    const initial = defaults()
    initial.prefs.fixedKey = 'D#'
    const { core } = makeCore({ initial })
    const voiceSpy = vi.spyOn(voicingsModule, 'voiceChord')
    await core.playSingleChord(I_MAJ)
    expect(voiceSpy).toHaveBeenCalledWith(I_MAJ, 'D#', core.prefs.instrument, core.prefs.baseOctave)
    voiceSpy.mockRestore()
  })

  it('explicit key parameter overrides round.key + prefs', async () => {
    const { core } = makeCore()
    const round = { key: 'G', chords: [I_MAJ, V_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    const voiceSpy = vi.spyOn(voicingsModule, 'voiceChord')
    await core.playSingleChord(I_MAJ, 'F')
    expect(voiceSpy).toHaveBeenCalledWith(I_MAJ, 'F', core.prefs.instrument, core.prefs.baseOctave)
    voiceSpy.mockRestore()
  })

  it('returns without playing if sampler is not ready (and not idle)', async () => {
    mockSampler.status = 'loading'
    const { core } = makeCore()
    await core.playSingleChord(I_MAJ, 'C')
    expect(mockSampler.playChord).not.toHaveBeenCalled()
  })
})

describe('dispose', () => {
  it('invokes onChange one final time', () => {
    const onChange = vi.fn()
    const { core } = makeCore({ onChange })
    onChange.mockClear()
    core.dispose()
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})
