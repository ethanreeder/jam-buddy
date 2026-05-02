import { vi, describe, it, expect, beforeEach } from 'vitest'
import * as Tone from 'tone'

// ---------------------------------------------------------------------------
// Tone.js mock — mirrors useSamplerEngine.test.ts.
// ---------------------------------------------------------------------------

const {
  samplerInstances,
  onloadCallbacks,
  onerrorCallbacks,
  partCallbackStore,
  partMock,
  transportMock,
  drawMock,
  contextMock,
} = vi.hoisted(() => {
  type SamplerInst = {
    triggerAttackRelease: ReturnType<typeof vi.fn>
    releaseAll: ReturnType<typeof vi.fn>
    dispose: ReturnType<typeof vi.fn>
    toDestination: ReturnType<typeof vi.fn>
    volume: { value: number }
  }
  const samplerInstances: SamplerInst[] = []
  const onloadCallbacks: ((() => void) | null)[] = []
  const onerrorCallbacks: (((e: Error) => void) | null)[] = []
  const partCallbackStore: { fn: ((time: unknown, evt: unknown) => void) | null } = { fn: null }

  const partMock = {
    start: vi.fn(),
    stop: vi.fn(),
    dispose: vi.fn(),
    loop: false,
    loopEnd: '',
  }
  const transportMock = {
    stop: vi.fn(),
    cancel: vi.fn(),
    start: vi.fn(),
    bpm: { value: 120 },
    timeSignature: 4,
  }
  const drawMock = { schedule: vi.fn() }
  const contextMock = { lookAhead: 0, state: 'running' }

  return {
    samplerInstances,
    onloadCallbacks,
    onerrorCallbacks,
    partCallbackStore,
    partMock,
    transportMock,
    drawMock,
    contextMock,
  }
})

vi.mock('tone', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function SamplerCtor(this: any, opts: { onload?: () => void; onerror?: (e: Error) => void }) {
    const inst = {
      triggerAttackRelease: vi.fn(),
      releaseAll: vi.fn(),
      dispose: vi.fn(),
      toDestination: vi.fn(),
      volume: { value: 0 },
    }
    inst.toDestination.mockReturnValue(inst)
    samplerInstances.push(inst)
    onloadCallbacks.push(opts.onload ?? null)
    onerrorCallbacks.push(opts.onerror ?? null)
    Object.assign(this, inst)
    return inst
  }
  const Sampler = vi.fn().mockImplementation(SamplerCtor)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function PartCtor(this: any, cb: (time: unknown, evt: unknown) => void) {
    partCallbackStore.fn = cb
    Object.assign(this, partMock)
    return partMock
  }

  return {
    Sampler,
    Part: vi.fn().mockImplementation(PartCtor),
    start: vi.fn().mockResolvedValue(undefined),
    getTransport: vi.fn().mockReturnValue(transportMock),
    getContext: vi.fn().mockReturnValue(contextMock),
    getDraw: vi.fn().mockReturnValue(drawMock),
    gainToDb: vi.fn().mockImplementation((g: number) => 20 * Math.log10(Math.max(g, 1e-6))),
    loaded: vi.fn().mockResolvedValue(undefined),
  }
})

beforeEach(() => {
  vi.clearAllMocks()

  samplerInstances.length = 0
  onloadCallbacks.length = 0
  onerrorCallbacks.length = 0
  partCallbackStore.fn = null

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vi.mocked(Tone.Sampler).mockImplementation(function (this: any, opts: { onload?: () => void; onerror?: (e: Error) => void }) {
    const inst = {
      triggerAttackRelease: vi.fn(),
      releaseAll: vi.fn(),
      dispose: vi.fn(),
      toDestination: vi.fn(),
      volume: { value: 0 },
    }
    inst.toDestination.mockReturnValue(inst)
    samplerInstances.push(inst)
    onloadCallbacks.push(opts.onload ?? null)
    onerrorCallbacks.push(opts.onerror ?? null)
    Object.assign(this, inst)
    return inst
  } as never)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vi.mocked(Tone.Part).mockImplementation(function (this: any, cb: (time: unknown, evt: unknown) => void) {
    partCallbackStore.fn = cb
    Object.assign(this, partMock)
    return partMock
  } as never)

  vi.mocked(Tone.getTransport).mockReturnValue(transportMock as unknown as ReturnType<typeof Tone.getTransport>)
  vi.mocked(Tone.getContext).mockReturnValue(contextMock as unknown as ReturnType<typeof Tone.getContext>)
  vi.mocked(Tone.getDraw).mockReturnValue(drawMock as unknown as ReturnType<typeof Tone.getDraw>)
  vi.mocked(Tone.start).mockResolvedValue(undefined)
  vi.mocked(Tone.gainToDb).mockImplementation((g: number) => 20 * Math.log10(Math.max(g, 1e-6)))
})

// ---------------------------------------------------------------------------
// Compilation smoke
// ---------------------------------------------------------------------------

describe('module load', () => {
  it('imports useAudioEngine without throwing', async () => {
    const mod = await import('./useAudioEngine')
    expect(mod.useAudioEngine).toBeDefined()
    expect(typeof mod.useAudioEngine).toBe('function')
    expect(mod.AudioEngineCore).toBeDefined()
    expect(mod.buildPartEventsFromSections).toBeDefined()
  })
})

// ---------------------------------------------------------------------------
// buildPartEventsFromSections — pure helper
// ---------------------------------------------------------------------------

describe('buildPartEventsFromSections', () => {
  it('flattens a single section with default bar counts', async () => {
    const { buildPartEventsFromSections } = await import('./useAudioEngine')
    const { events, totalMeasures } = buildPartEventsFromSections([
      { id: 's1', name: 'A', progression: '1-4-6-5', barCounts: [1, 1, 1, 1], repeats: 1 },
    ])
    expect(events).toEqual([
      { time: '0m', si: 0, ci: 0, degree: 1, bars: 1 },
      { time: '1m', si: 0, ci: 1, degree: 4, bars: 1 },
      { time: '2m', si: 0, ci: 2, degree: 6, bars: 1 },
      { time: '3m', si: 0, ci: 3, degree: 5, bars: 1 },
    ])
    expect(totalMeasures).toBe(4)
  })

  it('honors per-chord bar counts', async () => {
    const { buildPartEventsFromSections } = await import('./useAudioEngine')
    const { events, totalMeasures } = buildPartEventsFromSections([
      { id: 's1', name: 'A', progression: '1-4', barCounts: [2, 3], repeats: 1 },
    ])
    expect(events.map(e => e.time)).toEqual(['0m', '2m'])
    expect(totalMeasures).toBe(5)
  })

  it('repeats sections N times', async () => {
    const { buildPartEventsFromSections } = await import('./useAudioEngine')
    const { events, totalMeasures } = buildPartEventsFromSections([
      { id: 's1', name: 'A', progression: '1-5', barCounts: [1, 1], repeats: 3 },
    ])
    expect(events.length).toBe(6)
    expect(events.map(e => e.time)).toEqual(['0m', '1m', '2m', '3m', '4m', '5m'])
    expect(totalMeasures).toBe(6)
  })

  it('flattens multiple sections in order', async () => {
    const { buildPartEventsFromSections } = await import('./useAudioEngine')
    const { events, totalMeasures } = buildPartEventsFromSections([
      { id: 'a', name: 'A', progression: '1-4', barCounts: [1, 1], repeats: 2 },
      { id: 'b', name: 'B', progression: '6-5', barCounts: [1, 1], repeats: 1 },
    ])
    expect(events.map(e => e.si)).toEqual([0, 0, 0, 0, 1, 1])
    expect(events.map(e => e.degree)).toEqual([1, 4, 1, 4, 6, 5])
    expect(totalMeasures).toBe(6)
  })

  it('skips empty/unparseable sections without advancing the offset', async () => {
    const { buildPartEventsFromSections } = await import('./useAudioEngine')
    const { events, totalMeasures } = buildPartEventsFromSections([
      { id: 'a', name: 'Empty', progression: '', barCounts: [], repeats: 1 },
      { id: 'b', name: 'B', progression: '1-5', barCounts: [1, 1], repeats: 1 },
    ])
    expect(events.length).toBe(2)
    expect(events.map(e => e.time)).toEqual(['0m', '1m'])
    expect(totalMeasures).toBe(2)
  })

  it('treats repeats < 1 as 1 (Math.max guard)', async () => {
    const { buildPartEventsFromSections } = await import('./useAudioEngine')
    const { events } = buildPartEventsFromSections([
      { id: 'a', name: 'A', progression: '1', barCounts: [1], repeats: 0 },
    ])
    expect(events.length).toBe(1)
  })

  it('defaults missing barCounts entries to 1', async () => {
    const { buildPartEventsFromSections } = await import('./useAudioEngine')
    const { events, totalMeasures } = buildPartEventsFromSections([
      { id: 'a', name: 'A', progression: '1-4-5', barCounts: [2], repeats: 1 },
    ])
    // First chord = 2 bars from explicit, others fall back to 1
    expect(events.map(e => e.bars)).toEqual([2, 1, 1])
    expect(totalMeasures).toBe(4)
  })
})

// ---------------------------------------------------------------------------
// AudioEngineCore — lazy initialization
// ---------------------------------------------------------------------------

describe('AudioEngineCore: lazy initialization', () => {
  it('starts idle with no sampler constructed', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    expect(core.status).toBe('idle')
    expect(core.error).toBeNull()
    expect(core.currentInstrument).toBeNull()
    expect(vi.mocked(Tone.Sampler).mock.calls.length).toBe(0)
  })

  it('does not construct a Sampler until loadInstrument is called', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    expect(vi.mocked(Tone.Sampler).mock.calls.length).toBe(0)
    const p = core.loadInstrument('piano')
    expect(vi.mocked(Tone.Sampler).mock.calls.length).toBe(1)
    onloadCallbacks[0]?.()
    await p
  })
})

// ---------------------------------------------------------------------------
// Status state machine
// ---------------------------------------------------------------------------

describe('AudioEngineCore: status state machine', () => {
  it('idle → loading on loadInstrument', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    let renders = 0
    const core = new AudioEngineCore(() => { renders++ })
    const p = core.loadInstrument('piano')
    expect(core.status).toBe('loading')
    expect(renders).toBeGreaterThanOrEqual(1)
    onloadCallbacks[0]?.()
    await p
  })

  it('loading → ready when onload fires', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const p = core.loadInstrument('piano')
    onloadCallbacks[0]?.()
    await p
    expect(core.status).toBe('ready')
    expect(core.currentInstrument).toBe('piano')
    expect(core.error).toBeNull()
  })

  it('loading → error when onerror fires; error.message preserved verbatim', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const p = core.loadInstrument('piano')
    const err = new Error('CDN 404 piano')
    onerrorCallbacks[0]?.(err)
    await expect(p).rejects.toThrow('CDN 404 piano')
    expect(core.status).toBe('error')
    expect(core.error).toBe('CDN 404 piano')
  })

  it('reuses existing sampler when same instrument is requested again', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const p1 = core.loadInstrument('piano')
    onloadCallbacks[0]?.()
    await p1
    expect(vi.mocked(Tone.Sampler).mock.calls.length).toBe(1)

    // Second call for the same instrument is a no-op
    await core.loadInstrument('piano')
    expect(vi.mocked(Tone.Sampler).mock.calls.length).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// Generation counter (mid-load instrument switch)
// ---------------------------------------------------------------------------

describe('AudioEngineCore: generation counter', () => {
  it('stale onload from superseded load disposes its sampler and does not commit ready', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})

    const pianoP = core.loadInstrument('piano')
    expect(core.status).toBe('loading')
    const pianoOnload = onloadCallbacks[0]

    const guitarP = core.loadInstrument('guitar')
    const guitarOnload = onloadCallbacks[1]

    pianoOnload?.()
    expect(samplerInstances[0].dispose.mock.calls.length).toBeGreaterThanOrEqual(1)
    expect(core.status).toBe('loading')

    guitarOnload?.()
    await guitarP
    expect(core.status).toBe('ready')
    expect(core.currentInstrument).toBe('guitar')

    void pianoP
  })
})

// ---------------------------------------------------------------------------
// start(): wires Tone.Part with correct events + loop end
// ---------------------------------------------------------------------------

describe('AudioEngineCore.start', () => {
  const baseSection = {
    id: 's1',
    name: 'A',
    progression: '1-4-6-5',
    barCounts: [1, 1, 1, 1],
    repeats: 1,
  }
  const baseParams = {
    sections: [baseSection],
    key: 'C',
    tempo: 100,
    timeSignature: '4/4',
    volume: 80,
    octave: 4,
    chordType: 'triad' as const,
    instrument: 'piano' as const,
    onChordChange: () => {},
  }

  it('loads the requested instrument when not yet loaded', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const startP = core.start(baseParams)
    onloadCallbacks[0]?.()
    await startP
    expect(core.currentInstrument).toBe('piano')
    expect(core.status).toBe('ready')
    expect(vi.mocked(Tone.Part).mock.calls.length).toBe(1)
  })

  it('passes flattened events to Tone.Part with correct timestamps', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const startP = core.start(baseParams)
    onloadCallbacks[0]?.()
    await startP

    const partCallArgs = vi.mocked(Tone.Part).mock.calls[0] as unknown as [unknown, { time: string; degree: number }[]]
    const events = partCallArgs[1]
    expect(events.map(e => e.time)).toEqual(['0m', '1m', '2m', '3m'])
    expect(events.map(e => e.degree)).toEqual([1, 4, 6, 5])
  })

  it('sets transport tempo and time-signature beats', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const startP = core.start({ ...baseParams, tempo: 144, timeSignature: '3/4' })
    onloadCallbacks[0]?.()
    await startP
    expect(transportMock.bpm.value).toBe(144)
    expect(transportMock.timeSignature).toBe(3)
  })

  it('routes onChordChange through Tone.getDraw().schedule', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const onChordChange = vi.fn()
    const core = new AudioEngineCore(() => {})
    const startP = core.start({ ...baseParams, onChordChange })
    onloadCallbacks[0]?.()
    await startP

    expect(partCallbackStore.fn).not.toBeNull()
    // Synthetically invoke a Part event
    partCallbackStore.fn!(0.5, { time: '0m', si: 0, ci: 2, degree: 6, bars: 1 })

    // Direct call must NOT happen
    expect(onChordChange).not.toHaveBeenCalled()
    expect(drawMock.schedule).toHaveBeenCalled()
    const [scheduleCb, scheduleTime] = drawMock.schedule.mock.calls[0]
    expect(scheduleTime).toBe(0.5)

    scheduleCb()
    expect(onChordChange).toHaveBeenCalledWith(0, 2)
  })

  it('triggers sampler with chord notes from getChordNotes', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const startP = core.start(baseParams)
    onloadCallbacks[0]?.()
    await startP

    expect(partCallbackStore.fn).not.toBeNull()
    partCallbackStore.fn!(0.5, { time: '0m', si: 0, ci: 0, degree: 1, bars: 1 })

    const inst = samplerInstances[0]
    expect(inst.triggerAttackRelease).toHaveBeenCalled()
    const [notes, dur, time] = inst.triggerAttackRelease.mock.calls[0]
    // Key C, degree 1, octave 4, triad → C4 E4 G4
    expect(notes).toEqual(['C4', 'E4', 'G4'])
    expect(dur).toBe('1m')
    expect(time).toBe(0.5)
  })

  it('sets sampler volume via gainToDb conversion', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const startP = core.start({ ...baseParams, volume: 50 })
    onloadCallbacks[0]?.()
    await startP

    expect(vi.mocked(Tone.gainToDb)).toHaveBeenCalledWith(0.5)
    // gainToDb(0.5) ≈ -6.02
    expect(samplerInstances[0].volume.value).toBeCloseTo(20 * Math.log10(0.5), 1)
  })

  it('returns early without scheduling when all sections have empty progressions', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const startP = core.start({
      ...baseParams,
      sections: [{ id: 'x', name: 'X', progression: '', barCounts: [], repeats: 1 }],
    })
    onloadCallbacks[0]?.()
    await startP

    expect(vi.mocked(Tone.Part).mock.calls.length).toBe(0)
    // Transport.start was not called (no events)
    expect(transportMock.start).not.toHaveBeenCalled()
  })

  it('sets lookAhead to 0.3', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const startP = core.start(baseParams)
    onloadCallbacks[0]?.()
    await startP
    expect(contextMock.lookAhead).toBe(0.3)
  })
})

// ---------------------------------------------------------------------------
// Replay-pop mitigation
// ---------------------------------------------------------------------------

describe('AudioEngineCore: replay-pop mitigation', () => {
  const params = {
    sections: [{ id: 's', name: 'A', progression: '1-5', barCounts: [1, 1], repeats: 1 }],
    key: 'C',
    tempo: 100,
    timeSignature: '4/4',
    volume: 80,
    octave: 4,
    chordType: 'triad' as const,
    instrument: 'piano' as const,
    onChordChange: () => {},
  }

  it('calls releaseAll on the sampler when start() is invoked while already playing', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})

    // First start
    const first = core.start(params)
    onloadCallbacks[0]?.()
    await first

    const inst = samplerInstances[0]
    inst.releaseAll.mockClear()

    // Second start while playing — should release voices first
    const second = core.start(params)
    expect(inst.releaseAll).toHaveBeenCalled()
    await second
  })

  it('waits ~50 ms before scheduling new events on a replay', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')

    vi.useFakeTimers()
    try {
      // Re-install mocks after fake timers swap.
      vi.mocked(Tone.getTransport).mockReturnValue(transportMock as unknown as ReturnType<typeof Tone.getTransport>)
      vi.mocked(Tone.getContext).mockReturnValue(contextMock as unknown as ReturnType<typeof Tone.getContext>)
      vi.mocked(Tone.getDraw).mockReturnValue(drawMock as unknown as ReturnType<typeof Tone.getDraw>)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      vi.mocked(Tone.Part).mockImplementation(function (this: any, cb: (time: unknown, evt: unknown) => void) {
        partCallbackStore.fn = cb
        Object.assign(this, partMock)
        return partMock
      } as never)

      const core = new AudioEngineCore(() => {})
      const first = core.start(params)
      onloadCallbacks[0]?.()
      await first  // first start: no replay gap

      // Reset Part counters
      vi.mocked(Tone.Part).mockClear()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      vi.mocked(Tone.Part).mockImplementation(function (this: any, cb: (time: unknown, evt: unknown) => void) {
        partCallbackStore.fn = cb
        Object.assign(this, partMock)
        return partMock
      } as never)

      // Replay
      const replay = core.start(params)
      expect(vi.mocked(Tone.Part).mock.calls.length).toBe(0)
      await vi.advanceTimersByTimeAsync(49)
      expect(vi.mocked(Tone.Part).mock.calls.length).toBe(0)
      await vi.advanceTimersByTimeAsync(2)
      expect(vi.mocked(Tone.Part).mock.calls.length).toBe(1)
      await replay
    } finally {
      vi.useRealTimers()
    }
  })

  it('does NOT wait 50ms on first start once instrument is loaded', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})

    // Pre-load the instrument so first start() skips the load path entirely.
    const loadP = core.loadInstrument('piano')
    onloadCallbacks[0]?.()
    await loadP

    vi.useFakeTimers()
    try {
      vi.mocked(Tone.getTransport).mockReturnValue(transportMock as unknown as ReturnType<typeof Tone.getTransport>)
      vi.mocked(Tone.getContext).mockReturnValue(contextMock as unknown as ReturnType<typeof Tone.getContext>)
      vi.mocked(Tone.getDraw).mockReturnValue(drawMock as unknown as ReturnType<typeof Tone.getDraw>)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      vi.mocked(Tone.Part).mockImplementation(function (this: any, cb: (time: unknown, evt: unknown) => void) {
        partCallbackStore.fn = cb
        Object.assign(this, partMock)
        return partMock
      } as never)
      vi.mocked(Tone.Part).mockClear()

      const first = core.start(params)
      // Drain microtasks (no setTimeout in this path).
      await Promise.resolve()
      await Promise.resolve()
      expect(vi.mocked(Tone.Part).mock.calls.length).toBe(1)
      await first
    } finally {
      vi.useRealTimers()
    }
  })
})

// ---------------------------------------------------------------------------
// stop / setVolume / setTempo / dispose
// ---------------------------------------------------------------------------

describe('AudioEngineCore: stop/setVolume/setTempo/dispose', () => {
  const params = {
    sections: [{ id: 's', name: 'A', progression: '1', barCounts: [1], repeats: 1 }],
    key: 'C',
    tempo: 100,
    timeSignature: '4/4',
    volume: 80,
    octave: 4,
    chordType: 'triad' as const,
    instrument: 'piano' as const,
    onChordChange: () => {},
  }

  it('stop() halts transport, disposes part, releases voices', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const startP = core.start(params)
    onloadCallbacks[0]?.()
    await startP

    transportMock.stop.mockClear()
    samplerInstances[0].releaseAll.mockClear()

    core.stop()
    expect(transportMock.stop).toHaveBeenCalled()
    expect(partMock.dispose).toHaveBeenCalled()
    expect(samplerInstances[0].releaseAll).toHaveBeenCalled()
  })

  it('setVolume converts 0..100 → dB via gainToDb', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const p = core.loadInstrument('piano')
    onloadCallbacks[0]?.()
    await p

    vi.mocked(Tone.gainToDb).mockClear()
    core.setVolume(40)
    expect(vi.mocked(Tone.gainToDb)).toHaveBeenCalledWith(0.4)
  })

  it('setVolume is a no-op when no sampler loaded', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    // Should not throw
    expect(() => core.setVolume(50)).not.toThrow()
  })

  it('setTempo updates transport bpm', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    core.setTempo(180)
    expect(transportMock.bpm.value).toBe(180)
  })

  it('dispose tears down sampler and resets state', async () => {
    const { AudioEngineCore } = await import('./useAudioEngine')
    const core = new AudioEngineCore(() => {})
    const p = core.loadInstrument('piano')
    onloadCallbacks[0]?.()
    await p

    core.dispose()
    expect(core.status).toBe('idle')
    expect(core.currentInstrument).toBeNull()
    expect(samplerInstances[0].dispose).toHaveBeenCalled()
  })
})
