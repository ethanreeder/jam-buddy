// src/hooks/useTrainer.test.ts — Mocked-engine integration tests for TrainerCore (plan 03-02).
//
// Test strategy: every CTRL-* (01..07) and PLAYER-01/02/04/05 covered via direct
// instantiation of TrainerCore with vi.mock'd useSamplerEngine + tone.
// PLAYER-03 is covered by the reducer suite in useTrainerState.test.ts (Plan 03-01).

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
// vi.hoisted mock harness — must come BEFORE the imports that reference the
// mocked modules ('./useSamplerEngine' and 'tone'). vi.mock factories are
// hoisted above all imports; vi.hoisted lets us declare module-level mock
// state that those factories can reach.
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

// Imports under test must come AFTER vi.mock declarations.
// eslint-disable-next-line import/first
import { TrainerCore, type TrainerCoreDeps } from './useTrainer'

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const IV_MAJ: Chord = { degree: 'IV', quality: 'maj', inversion: 0 }
const V_MAJ: Chord = { degree: 'V', quality: 'maj', inversion: 0 }
const VI_MIN: Chord = { degree: 'vi', quality: 'min', inversion: 0 }

/** Default initial for non-preview tests — disables tonic preview to avoid the 2.67s
 *  wallclock setTimeout that play() awaits when tonicMode !== 'off'. Tests that exercise
 *  the tonic preview branch override this explicitly with their own `initial`. */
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

// Drive the captured scheduleOnce + draw schedule callback chain so tests can
// "fast-forward" the AUDIO_FINISHED dispatch.
function fireScheduledAudioFinished() {
  expect(capturedScheduleOnceFns.length).toBeGreaterThan(0)
  // Fire all pending scheduleOnce callbacks (typically 1 per play())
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
  it('calls storage.load() exactly once and assigns prefs/stats from its return value', () => {
    const storage = stubStorage()
    const { core } = makeCore({ storage })
    expect(storage.load).toHaveBeenCalledTimes(1)
    expect(core.prefs).toEqual(storage.initial.prefs)
    expect(core.stats).toEqual(storage.initial.stats)
  })

  it('initial state === initialTrainerState (Plan 03-01 import)', () => {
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
})

describe('setPrefs (CTRL-01..07 persistence)', () => {
  it('replaces prefs with updater(prefs); subsequent core.prefs reads return the new prefs', () => {
    const { core } = makeCore()
    core.setPrefs(p => ({ ...p, length: 6 }))
    expect(core.prefs.length).toBe(6)
  })

  it('calls storage.save with { prefs: nextPrefs, stats: this.stats } exactly once per call', () => {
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

  it('multi-field updater results in ONE save call, not three (no debounce, but batched per call)', () => {
    const storage = stubStorage()
    const { core } = makeCore({ storage })
    core.setPrefs(p => ({ ...p, length: 6, tempo: 110, adaptiveWeighting: true }))
    expect(storage.save).toHaveBeenCalledTimes(1)
    expect(core.prefs.length).toBe(6)
    expect(core.prefs.tempo).toBe(110)
    expect(core.prefs.adaptiveWeighting).toBe(true)
  })
})

describe('play() orchestration (PLAYER-01)', () => {
  it('awaits Tone.start() before any sampler invocation (call order)', async () => {
    const { core } = makeCore()
    await core.play()
    // Tone.start invocation order must precede playProgression
    const startOrder = toneStartMock.mock.invocationCallOrder[0]
    const progOrder = mockSampler.playProgression.mock.invocationCallOrder[0]
    expect(startOrder).toBeDefined()
    expect(progOrder).toBeDefined()
    expect(startOrder).toBeLessThan(progOrder)
  })

  it('returns early if state.phase !== "idle" — second play() short-circuits', async () => {
    const { core } = makeCore()
    await core.play()
    // After first play, phase should be 'playing'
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

  it('calls weakChords with the current stats AT play time (not snapshot)', async () => {
    const spy = vi.spyOn(statsModule, 'weakChords')
    const { core } = makeCore()
    await core.play()
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0][0]).toBe(core.stats)
    spy.mockRestore()
  })

  it('calls voiceChord for each chord in the generated round with (chord, key, instrument, baseOctave=3)', async () => {
    const spy = vi.spyOn(voicingsModule, 'voiceChord')
    const initial = defaults()
    initial.prefs.tonicMode = 'off' // isolate progression voicings (no preview voicing)
    const { core } = makeCore({ initial })
    await core.play()
    // generateRound returns prefs.length chords (default 4); voiceChord called once per chord
    expect(spy).toHaveBeenCalledTimes(core.state.round!.chords.length)
    for (const call of spy.mock.calls) {
      expect(call[1]).toBe(core.state.round!.key) // round key
      expect(call[2]).toBe(core.prefs.instrument) // instrument
      expect(call[3]).toBe(3) // BASE_OCTAVE
    }
    spy.mockRestore()
  })

  it('calls sampler.playProgression with the voiced array AND prefs.tempo (CTRL-04)', async () => {
    const { core } = makeCore()
    await core.play()
    expect(mockSampler.playProgression).toHaveBeenCalledTimes(1)
    const args = mockSampler.playProgression.mock.calls[0]
    expect(Array.isArray(args[0])).toBe(true)
    expect(args[1]).toBe(core.prefs.tempo)
    expect(typeof args[2]).toBe('function')
  })

  it('dispatches PLAY — state.phase === "playing" and state.round populated', async () => {
    const { core } = makeCore()
    await core.play()
    expect(core.state.phase).toBe('playing')
    expect(core.state.round).not.toBeNull()
    expect(core.state.round!.chords.length).toBe(core.prefs.length)
  })

  it('captures Tone.getTransport().scheduleOnce once per play with totalBars in transport-time-string form', async () => {
    const { core } = makeCore()
    await core.play()
    expect(capturedScheduleOnceFns.length).toBe(1)
    // The second arg of scheduleOnce ('${totalBars}m') is asserted via a mock call arg.
    // We can introspect via the underlying mock: getTransport.scheduleOnce
    const transport = (await import('tone')).getTransport()
    const scheduleOnceMock = transport.scheduleOnce as ReturnType<typeof vi.fn>
    expect(scheduleOnceMock).toHaveBeenCalledTimes(1)
    const totalBars = core.state.round!.chords.length // each chord is 1 bar
    expect(scheduleOnceMock.mock.calls[0][1]).toBe(`${totalBars}m`)
  })

  it('firing the captured scheduleOnce + draw schedule chain dispatches AUDIO_FINISHED', async () => {
    const { core } = makeCore()
    await core.play()
    expect(core.state.phase).toBe('playing')
    fireScheduledAudioFinished()
    expect(core.state.phase).toBe('guessing')
    expect(core.playback.currentChordIndex).toBeNull()
    expect(core.playback.isPlaying).toBe(false)
  })
})

describe('lazy instrument load (CTRL-05 + AUDIO-02)', () => {
  it('when sampler.status === "idle" at first play, awaits sampler.loadInstrument(prefs.instrument)', async () => {
    mockSampler.status = 'idle'
    mockSampler.loadInstrument.mockImplementation(async () => {
      mockSampler.status = 'ready'
    })
    const { core } = makeCore()
    await core.play()
    expect(mockSampler.loadInstrument).toHaveBeenCalledTimes(1)
    expect(mockSampler.loadInstrument).toHaveBeenCalledWith(core.prefs.instrument)
    // loadInstrument fired BEFORE playProgression
    const loadOrder = mockSampler.loadInstrument.mock.invocationCallOrder[0]
    const progOrder = mockSampler.playProgression.mock.invocationCallOrder[0]
    expect(loadOrder).toBeLessThan(progOrder)
  })

  it('when sampler.status === "ready" at first play, loadInstrument is NOT called', async () => {
    mockSampler.status = 'ready'
    const { core } = makeCore()
    await core.play()
    expect(mockSampler.loadInstrument).not.toHaveBeenCalled()
  })
})

describe('tonic preview (CTRL-01)', () => {
  it('prefs.tonicMode === "off" → sampler.playChord is NEVER called by play()', async () => {
    const initial = defaults()
    initial.prefs.tonicMode = 'off'
    const { core } = makeCore({ initial })
    await core.play()
    expect(mockSampler.playChord).not.toHaveBeenCalled()
    expect(mockSampler.playProgression).toHaveBeenCalledTimes(1)
  })

  it('prefs.tonicMode === "root" → sampler.playChord IS called once before playProgression with a single-element notes array', async () => {
    vi.useFakeTimers()
    const initial = defaults()
    initial.prefs.tonicMode = 'root'
    const { core } = makeCore({ initial })
    const playPromise = core.play()
    // Allow the synchronous portion (before setTimeout) to run
    await Promise.resolve()
    await Promise.resolve()
    expect(mockSampler.playChord).toHaveBeenCalledTimes(1)
    const args = mockSampler.playChord.mock.calls[0]
    expect(Array.isArray(args[0])).toBe(true)
    expect(args[0].length).toBe(1)
    // Advance the wallclock past the preview bar and let the promise complete
    await vi.advanceTimersByTimeAsync((60 / core.prefs.tempo) * 4 * 1000)
    await playPromise
    expect(mockSampler.playProgression).toHaveBeenCalledTimes(1)
    // playChord should have fired BEFORE playProgression
    expect(mockSampler.playChord.mock.invocationCallOrder[0]).toBeLessThan(
      mockSampler.playProgression.mock.invocationCallOrder[0],
    )
  })

  it('prefs.tonicMode === "chord" → sampler.playChord IS called once before playProgression with a 4-element notes array', async () => {
    vi.useFakeTimers()
    const initial = defaults()
    initial.prefs.tonicMode = 'chord'
    initial.prefs.fixedKey = 'C'
    const { core } = makeCore({ initial })
    const playPromise = core.play()
    await Promise.resolve()
    await Promise.resolve()
    expect(mockSampler.playChord).toHaveBeenCalledTimes(1)
    const args = mockSampler.playChord.mock.calls[0]
    expect(args[0].length).toBe(4)
    await vi.advanceTimersByTimeAsync((60 / core.prefs.tempo) * 4 * 1000)
    await playPromise
  })

  it('during preview, core.playback.currentChordIndex === -1; after preview, advances via onChordStart(0)', async () => {
    vi.useFakeTimers()
    const initial = defaults()
    initial.prefs.tonicMode = 'chord'
    // Override playProgression to fire onChordStart(0) when invoked
    mockSampler.playProgression.mockImplementation(async (_v, _t, onChordStart) => {
      onChordStart(0)
    })
    const { core } = makeCore({ initial })
    const playPromise = core.play()
    await Promise.resolve()
    await Promise.resolve()
    // Right after playChord and BEFORE the wallclock setTimeout completes:
    expect(core.playback.currentChordIndex).toBe(-1)
    // Advance past the preview bar
    await vi.advanceTimersByTimeAsync((60 / core.prefs.tempo) * 4 * 1000)
    await playPromise
    // After playProgression fired onChordStart(0):
    expect(core.playback.currentChordIndex).toBe(0)
  })
})

describe('replay (PLAYER-02)', () => {
  it('cannot run from "idle" — returns early with no sampler call', async () => {
    const { core } = makeCore()
    expect(core.state.phase).toBe('idle')
    await core.replay()
    expect(mockSampler.playProgression).not.toHaveBeenCalled()
  })

  it('from non-idle phases: calls sampler.playProgression with current round.chords re-voiced + prefs.tempo', async () => {
    const { core } = makeCore()
    await core.play()
    mockSampler.playProgression.mockClear()
    await core.replay()
    expect(mockSampler.playProgression).toHaveBeenCalledTimes(1)
    const args = mockSampler.playProgression.mock.calls[0]
    // Same number of voiced events as round.chords
    expect(args[0].length).toBe(core.state.round!.chords.length)
    expect(args[1]).toBe(core.prefs.tempo)
  })

  it('FSM is unchanged across replay — state reference identity preserved on phase/round/currentSlot/slots/showAnswerUsed', async () => {
    const { core } = makeCore()
    await core.play()
    fireScheduledAudioFinished() // enter 'guessing' phase
    const before = core.state
    await core.replay()
    expect(core.state).toBe(before)
    expect(core.state.phase).toBe(before.phase)
    expect(core.state.round).toBe(before.round)
    expect(core.state.currentSlot).toBe(before.currentSlot)
    expect(core.state.slots).toBe(before.slots)
    expect(core.state.showAnswerUsed).toBe(before.showAnswerUsed)
  })

  it('replay awaits Tone.start at top of method (call order)', async () => {
    const { core } = makeCore()
    await core.play()
    toneStartMock.mockClear()
    mockSampler.playProgression.mockClear()
    await core.replay()
    expect(toneStartMock).toHaveBeenCalled()
    const startOrder = toneStartMock.mock.invocationCallOrder[0]
    const progOrder = mockSampler.playProgression.mock.invocationCallOrder[0]
    expect(startOrder).toBeLessThan(progOrder)
  })

  it('multiple replay()s in sequence — playProgression called N times, no resource leak', async () => {
    const { core } = makeCore()
    await core.play()
    mockSampler.playProgression.mockClear()
    await core.replay()
    await core.replay()
    await core.replay()
    expect(mockSampler.playProgression).toHaveBeenCalledTimes(3)
  })
})

describe('now-playing highlight (PLAYER-05)', () => {
  it('mocked playProgression invoking onChordStart(0) sets core.playback.currentChordIndex === 0', async () => {
    mockSampler.playProgression.mockImplementation(async (_v, _t, onChordStart) => {
      onChordStart(0)
    })
    const { core } = makeCore()
    await core.play()
    expect(core.playback.currentChordIndex).toBe(0)
  })

  it('subsequent onChordStart(1) updates currentChordIndex to 1', async () => {
    mockSampler.playProgression.mockImplementation(async (_v, _t, onChordStart) => {
      onChordStart(0)
      onChordStart(1)
    })
    const { core } = makeCore()
    await core.play()
    expect(core.playback.currentChordIndex).toBe(1)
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

describe('next() commits stats (PLAYER-04)', () => {
  it('from "revealed" with mixed slots: recordOutcome 3x in order (locked-correct=true, revealed-only=false, locked-correct=true), then save, then dispatch NEXT', async () => {
    // Seed a round and force phase to 'revealed' with mixed slot statuses.
    // Easier to drive the reducer directly via dispatch for this test.
    const initial = defaults()
    initial.prefs.enabledChords = [I_MAJ, V_MAJ, IV_MAJ]
    initial.prefs.length = 3
    initial.prefs.startOnTonic = true
    const storage = stubStorage(initial)
    const { core } = makeCore({ storage })

    // Drive into revealed via dispatch chain — bypass play() audio plumbing
    // by directly dispatching PLAY with a hand-crafted round.
    const round = { key: 'C', chords: [I_MAJ, V_MAJ, IV_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.dispatch({ type: 'GUESS', chord: I_MAJ }) // slot 0: locked-correct
    // Slot 1: leave open then SHOW_ANSWER will mark it revealed-only
    core.dispatch({ type: 'SHOW_ANSWER' })
    // After SHOW_ANSWER, slot 1 + slot 2 are revealed-only.
    // Patch slot 2 manually to locked-correct so we can assert mixed pattern.
    core.state = {
      ...core.state,
      slots: [
        core.state.slots[0], // locked-correct (I_MAJ)
        core.state.slots[1], // revealed-only (V_MAJ)
        { guess: IV_MAJ, status: 'locked-correct' as const }, // locked-correct (IV_MAJ)
      ],
    }

    const recordOutcomeSpy = vi.spyOn(statsModule, 'recordOutcome')

    core.next()

    // Three recordOutcome calls in order
    expect(recordOutcomeSpy).toHaveBeenCalledTimes(3)
    expect(recordOutcomeSpy.mock.calls[0][1]).toEqual(I_MAJ)
    expect(recordOutcomeSpy.mock.calls[0][2]).toBe(true)
    expect(recordOutcomeSpy.mock.calls[1][1]).toEqual(V_MAJ)
    expect(recordOutcomeSpy.mock.calls[1][2]).toBe(false)
    expect(recordOutcomeSpy.mock.calls[2][1]).toEqual(IV_MAJ)
    expect(recordOutcomeSpy.mock.calls[2][2]).toBe(true)

    // Storage.save called once with final stats
    expect(storage.save).toHaveBeenCalledTimes(1)
    expect(storage.save.mock.calls[0][0].stats).toBe(core.stats)

    // State reset to initial after dispatch
    expect(core.state).toBe(initialTrainerState)

    // Ordering: every recordOutcome call before storage.save
    for (let i = 0; i < 3; i++) {
      expect(recordOutcomeSpy.mock.invocationCallOrder[i]).toBeLessThan(
        storage.save.mock.invocationCallOrder[0],
      )
    }
    recordOutcomeSpy.mockRestore()
  })

  it('next() called with state.round === null is a safe no-op for stats (no recordOutcome / no save)', () => {
    const storage = stubStorage()
    const { core } = makeCore({ storage })
    const recordOutcomeSpy = vi.spyOn(statsModule, 'recordOutcome')
    expect(core.state.round).toBeNull()
    core.next()
    expect(recordOutcomeSpy).not.toHaveBeenCalled()
    expect(storage.save).not.toHaveBeenCalled()
    recordOutcomeSpy.mockRestore()
  })
})

describe('guess() + wrong-attempt timer (Pitfall 3)', () => {
  it('guess(WRONG_CHORD) in "guessing" phase → slot status === "wrong-attempted" immediately', () => {
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ, IV_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.guess(VI_MIN) // wrong (target was I_MAJ)
    expect(core.state.slots[0].status).toBe('wrong-attempted')
  })

  it('after vi.advanceTimersByTime(1499), slot is still "wrong-attempted"; after 1500ms total, slot reverts to "open"', () => {
    vi.useFakeTimers()
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ, IV_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.guess(VI_MIN)
    expect(core.state.slots[0].status).toBe('wrong-attempted')
    vi.advanceTimersByTime(1499)
    expect(core.state.slots[0].status).toBe('wrong-attempted')
    vi.advanceTimersByTime(1)
    expect(core.state.slots[0].status).toBe('open')
  })

  it('calling guess() again partway through clears the previous timer (no stale CLEAR_WRONG)', () => {
    vi.useFakeTimers()
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ, IV_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.guess(VI_MIN)
    vi.advanceTimersByTime(800)
    expect(core.state.slots[0].status).toBe('wrong-attempted')
    // Second wrong guess — restarts timer
    core.guess(V_MAJ)
    expect(core.state.slots[0].status).toBe('wrong-attempted')
    // Advance another 1499ms — should still be wrong-attempted
    vi.advanceTimersByTime(1499)
    expect(core.state.slots[0].status).toBe('wrong-attempted')
    // Advance final ms — clears now (1500 since the SECOND guess)
    vi.advanceTimersByTime(1)
    expect(core.state.slots[0].status).toBe('open')
  })

  it('calling next() while a wrong-timer is pending clears the timer (no stale CLEAR_WRONG against fresh idle state)', () => {
    vi.useFakeTimers()
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    // Force-correct then enter revealed for next()
    core.dispatch({ type: 'GUESS', chord: I_MAJ }) // slot 0 locked-correct → reveals
    expect(core.state.phase).toBe('revealed')
    // Now schedule a phantom wrong-timer by reaching back into guessing... easier: just call core.guess on a wrong chord while in revealed (no-op reducer-wise),
    // and confirm next() doesn't blow up.
    // Actually clearer: just dispatch a fresh round and wrong-guess in 'guessing' before next.
    core.dispatch({ type: 'NEXT' }) // back to idle
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.guess(VI_MIN) // wrong → timer pending
    expect(core.state.slots[0].status).toBe('wrong-attempted')
    // Force revealed via SHOW_ANSWER then call next()
    core.dispatch({ type: 'SHOW_ANSWER' })
    core.next()
    expect(core.state).toBe(initialTrainerState)
    // Advance 1500ms — no extra dispatch should occur (state stays initial)
    vi.advanceTimersByTime(1500)
    expect(core.state).toBe(initialTrainerState)
  })

  it('calling dispose() while a wrong-timer is pending clears the timer (no errors after advance)', () => {
    vi.useFakeTimers()
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.guess(VI_MIN)
    expect(core.state.slots[0].status).toBe('wrong-attempted')
    core.dispose()
    // No error when timer would have fired
    expect(() => vi.advanceTimersByTime(1500)).not.toThrow()
  })
})

describe('showAnswer (delegates to reducer)', () => {
  it('in "guessing", showAnswer() dispatches SHOW_ANSWER → phase === "revealed"', () => {
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ, IV_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.showAnswer()
    expect(core.state.phase).toBe('revealed')
    expect(core.state.showAnswerUsed).toBe(true)
  })

  it('locked-correct slots are preserved by reference (PLAYER-03 reducer invariant — Plan 03-01 lock)', () => {
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ, IV_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.dispatch({ type: 'GUESS', chord: I_MAJ }) // slot 0 locked-correct
    const lockedSlot = core.state.slots[0]
    core.showAnswer()
    expect(core.state.slots[0]).toBe(lockedSlot)
    expect(core.state.slots[1].status).toBe('revealed-only')
  })
})

describe('dispose', () => {
  it('dispose() invokes onChange one final time after teardown (sentinel)', () => {
    const onChange = vi.fn()
    const { core } = makeCore({ onChange })
    onChange.mockClear()
    core.dispose()
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('dispose() clears any pending wrongTimer (no errors when timer would have fired)', () => {
    vi.useFakeTimers()
    const { core } = makeCore()
    const round = { key: 'C', chords: [I_MAJ] }
    core.dispatch({ type: 'PLAY', round })
    core.dispatch({ type: 'AUDIO_FINISHED' })
    core.guess(VI_MIN)
    core.dispose()
    expect(() => vi.advanceTimersByTime(1500)).not.toThrow()
  })
})

// ---------------------------------------------------------------------------
// DP-1 race-simulation — Plan 05-02
//
// Real bug: in headless mode, TrainerCore.play() awaits loadInstrument() and
// then reads `this.sampler.status`. Before this plan, useSamplerEngine returned
// a wrapper whose `.status` was a frozen snapshot of core.status at render time.
// On real hardware loadInstrument was slow enough that React committed a fresh
// wrapper before play() resumed; in headless the resume happened first, the
// wrapper was stale ('loading'), and play() early-returned.
//
// The fix: useSamplerEngine returns a wrapper that exposes .status via a getter
// (`get status() { return core.status }`). The tests below verify TrainerCore
// behaves correctly when given a getter-backed live status — the integration
// guarantee provided by the wrapper change.
// ---------------------------------------------------------------------------

describe('DP-1 race-simulation: TrainerCore reads live sampler status', () => {
  /** Build a sampler whose `.status` is a getter backed by a closed-over
   *  mutable variable — mirrors the post-fix `useSamplerEngine` wrapper shape. */
  function makeLiveStatusSampler(initial: 'idle' | 'loading' | 'ready' | 'error' = 'idle') {
    let liveStatus: 'idle' | 'loading' | 'ready' | 'error' = initial
    let liveCurrent: 'piano' | 'guitar' | null = null
    let resolveLoad: (() => void) | null = null
    let rejectLoad: ((err: Error) => void) | null = null

    const sampler = {
      get status() {
        return liveStatus
      },
      set status(v: 'idle' | 'loading' | 'ready' | 'error') {
        liveStatus = v
      },
      error: null as string | null,
      get currentInstrument() {
        return liveCurrent
      },
      set currentInstrument(v: 'piano' | 'guitar' | null) {
        liveCurrent = v
      },
      loadInstrument: vi.fn((instrument: 'piano' | 'guitar') => {
        liveStatus = 'loading'
        return new Promise<void>((resolve, reject) => {
          resolveLoad = () => {
            liveStatus = 'ready'
            liveCurrent = instrument
            resolve()
          }
          rejectLoad = (err: Error) => {
            liveStatus = 'error'
            reject(err)
          }
        })
      }),
      playChord: vi.fn(),
      playProgression: vi.fn().mockResolvedValue(undefined),
      releaseAll: vi.fn(),
      dispose: vi.fn(),
    }
    return {
      sampler,
      finishLoad: () => resolveLoad?.(),
      failLoad: (err: Error) => rejectLoad?.(err),
      getStatus: () => liveStatus,
    }
  }

  function makeCoreWithSampler(sampler: ReturnType<typeof makeLiveStatusSampler>['sampler']) {
    const initial = noPreviewDefaults()
    // Ensure the round can generate (≥2 enabled chords; length=2; tonicMode='off').
    initial.prefs.length = 2
    const storage = stubStorage(initial)
    const onChange = vi.fn()
    const deps: TrainerCoreDeps = {
      sampler: sampler as unknown as TrainerCoreDeps['sampler'],
      storage: { load: storage.load, save: storage.save },
      onChange,
    }
    return new TrainerCore(deps)
  }

  it('Test 1 (race): loadInstrument resolves while play() is awaiting — playProgression IS called', async () => {
    const { sampler, finishLoad } = makeLiveStatusSampler('idle')
    const core = makeCoreWithSampler(sampler)

    const playPromise = core.play()
    // Yield twice to let play() reach `await this.sampler.loadInstrument(...)`.
    // (1st yield: resolves `await Tone.start()`; 2nd: reaches `await loadInstrument`.)
    await Promise.resolve()
    await Promise.resolve()

    // While play() is suspended on loadInstrument's pending promise, simulate
    // the load completing — getter flips status to 'ready'.
    finishLoad()

    await playPromise

    expect(sampler.loadInstrument).toHaveBeenCalledTimes(1)
    expect(sampler.playProgression).toHaveBeenCalledTimes(1)
  })

  it('Test 2 (regression): if status stays "loading", playProgression is NOT called (early-return preserved)', async () => {
    const { sampler } = makeLiveStatusSampler('idle')
    // Override loadInstrument so it resolves but leaves status stuck at 'loading'.
    sampler.loadInstrument.mockImplementation(() => {
      sampler.status = 'loading'
      return Promise.resolve()
    })
    const core = makeCoreWithSampler(sampler)

    await core.play()

    expect(sampler.loadInstrument).toHaveBeenCalledTimes(1)
    expect(sampler.playProgression).not.toHaveBeenCalled()
  })

  it('Test 3 (live currentInstrument): status === "ready" + currentInstrument reflects loaded instrument after resolve', async () => {
    const { sampler, finishLoad } = makeLiveStatusSampler('idle')
    const core = makeCoreWithSampler(sampler)

    const playPromise = core.play()
    await Promise.resolve()
    await Promise.resolve()

    // Pre-resolve: still loading
    expect(sampler.status).toBe('loading')
    expect(sampler.currentInstrument).toBeNull()

    finishLoad()
    await playPromise

    // Post-resolve: live getter sees ready + currentInstrument set
    expect(sampler.status).toBe('ready')
    expect(sampler.currentInstrument).toBe('piano')
    expect(core.samplerStatus.status).toBe('ready')
  })
})
