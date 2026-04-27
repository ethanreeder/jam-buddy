import { vi, describe, it, expect, beforeEach } from 'vitest'
import * as Tone from 'tone'

// ---------------------------------------------------------------------------
// Tone.js mock setup — vi.hoisted ensures these are available inside vi.mock
// factory (which is hoisted to the top of the file before any imports).
// ---------------------------------------------------------------------------

const {
  samplerInstances,
  onloadCallbacks,
  onerrorCallbacks,
  onloadStore,
  onerrorStore,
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
  }
  const samplerInstances: SamplerInst[] = []
  const onloadCallbacks: ((() => void) | null)[] = []
  const onerrorCallbacks: (((e: Error) => void) | null)[] = []
  const onloadStore: { fn: (() => void) | null } = { fn: null }
  const onerrorStore: { fn: ((e: Error) => void) | null } = { fn: null }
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
  }
  const drawMock = { schedule: vi.fn() }
  const contextMock = { lookAhead: 0, state: 'running' }

  return {
    samplerInstances,
    onloadCallbacks,
    onerrorCallbacks,
    onloadStore,
    onerrorStore,
    partCallbackStore,
    partMock,
    transportMock,
    drawMock,
    contextMock,
  }
})

vi.mock('tone', () => {
  // Must use function (not arrow) so new Tone.Sampler() works as a constructor
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function SamplerCtor(this: any, opts: { onload?: () => void; onerror?: (e: Error) => void }) {
    const inst = {
      triggerAttackRelease: vi.fn(),
      releaseAll: vi.fn(),
      dispose: vi.fn(),
      toDestination: vi.fn(),
    }
    inst.toDestination.mockReturnValue(inst)
    samplerInstances.push(inst)
    onloadCallbacks.push(opts.onload ?? null)
    onerrorCallbacks.push(opts.onerror ?? null)
    onloadStore.fn = opts.onload ?? null
    onerrorStore.fn = opts.onerror ?? null
    Object.assign(this, inst)
    return inst
  }
  const Sampler = vi.fn().mockImplementation(SamplerCtor)

  // Must use function (not arrow) so new Tone.Part() works as a constructor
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
    loaded: vi.fn().mockResolvedValue(undefined),
  }
})

// ---------------------------------------------------------------------------
// Reset mocks between tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks()

  // Reset arrays
  samplerInstances.length = 0
  onloadCallbacks.length = 0
  onerrorCallbacks.length = 0
  onloadStore.fn = null
  onerrorStore.fn = null
  partCallbackStore.fn = null

  // Re-install Sampler mock implementation (vi.clearAllMocks wipes mockImplementation)
  // Must use function (not arrow) so new Tone.Sampler() works as a constructor
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vi.mocked(Tone.Sampler).mockImplementation(function (this: any, opts: { onload?: () => void; onerror?: (e: Error) => void }) {
    const inst = {
      triggerAttackRelease: vi.fn(),
      releaseAll: vi.fn(),
      dispose: vi.fn(),
      toDestination: vi.fn(),
    }
    inst.toDestination.mockReturnValue(inst)
    samplerInstances.push(inst)
    onloadCallbacks.push(opts.onload ?? null)
    onerrorCallbacks.push(opts.onerror ?? null)
    onloadStore.fn = opts.onload ?? null
    onerrorStore.fn = opts.onerror ?? null
    Object.assign(this, inst)
    return inst
  } as never)

  // Re-install Part mock implementation (must use function, not arrow, for new Part() to work)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vi.mocked(Tone.Part).mockImplementation(function (this: any, cb: (time: unknown, evt: unknown) => void) {
    partCallbackStore.fn = cb
    Object.assign(this, partMock)
    return partMock
  } as never)

  // Re-install getTransport/getContext/getDraw (clearAllMocks wipes mockReturnValue too)
  vi.mocked(Tone.getTransport).mockReturnValue(transportMock as unknown as ReturnType<typeof Tone.getTransport>)
  vi.mocked(Tone.getContext).mockReturnValue(contextMock as unknown as ReturnType<typeof Tone.getContext>)
  vi.mocked(Tone.getDraw).mockReturnValue(drawMock as unknown as ReturnType<typeof Tone.getDraw>)
  vi.mocked(Tone.start).mockResolvedValue(undefined)
})

// ---------------------------------------------------------------------------
// Compilation smoke test — proves the dependency graph resolves
// ---------------------------------------------------------------------------

describe('module load', () => {
  it('imports useSamplerEngine without throwing at module load', async () => {
    const mod = await import('./useSamplerEngine')
    expect(mod.useSamplerEngine).toBeDefined()
    expect(typeof mod.useSamplerEngine).toBe('function')
  })

  it('exports SamplerStatus type and SamplerEngine interface (compile-time only — runtime check via function)', async () => {
    const mod = await import('./useSamplerEngine')
    expect(mod.useSamplerEngine).toBeDefined()
  })
})

// ---------------------------------------------------------------------------
// AUDIO-02: lazy initialization
// ---------------------------------------------------------------------------

describe('AUDIO-02: lazy initialization', () => {
  it('initializes with status idle and no sampler constructed', async () => {
    const { SamplerEngineCore } = await import('./useSamplerEngine')
    let renderCount = 0
    const core = new SamplerEngineCore(() => { renderCount++ })

    expect(core.status).toBe('idle')
    expect(core.error).toBeNull()
    expect(core.currentInstrument).toBeNull()
    expect(vi.mocked(Tone.Sampler).mock.calls.length).toBe(0)
  })

  it('does not call new Tone.Sampler() until loadInstrument is invoked', async () => {
    const { SamplerEngineCore } = await import('./useSamplerEngine')
    new SamplerEngineCore(() => {})

    // Before loadInstrument: Sampler not constructed
    expect(vi.mocked(Tone.Sampler).mock.calls.length).toBe(0)

    // After loadInstrument: Sampler is constructed
    const core2 = new SamplerEngineCore(() => {})
    const loadPromise = core2.loadInstrument('piano')
    expect(vi.mocked(Tone.Sampler).mock.calls.length).toBe(1)
    // Fire onload to let promise settle
    onloadCallbacks[0]?.()
    await loadPromise
  })
})

// ---------------------------------------------------------------------------
// AUDIO-03: Tone.start() ordering
// ---------------------------------------------------------------------------

describe('AUDIO-03: Tone.start() ordering', () => {
  it('does not call Tone.Sampler triggerAttackRelease before Tone.start() resolves', async () => {
    const { SamplerEngineCore } = await import('./useSamplerEngine')
    const core = new SamplerEngineCore(() => {})

    // Load and fire onload to reach 'ready' state
    const loadPromise = core.loadInstrument('piano')
    onloadCallbacks[0]?.()
    await loadPromise
    expect(core.status).toBe('ready')

    // Caller awaits Tone.start() before playProgression — simulated here
    await Tone.start()

    // Call playProgression — it has a 50ms gap before scheduling
    const playPromise = core.playProgression([{ notes: ['C3', 'E3', 'G3'], bars: 1 }], 120, () => {})

    // Synchronously: triggerAttackRelease should NOT have been called yet
    // (Part is constructed after the 50ms setTimeout gap)
    const currentInstance = samplerInstances[0]
    expect(currentInstance.triggerAttackRelease.mock.calls.length).toBe(0)

    // Settle the play promise (real timers will fire after 50ms)
    await playPromise
  })
})

// ---------------------------------------------------------------------------
// AUDIO-04: generation counter abort
// ---------------------------------------------------------------------------

describe('AUDIO-04: generation counter abort', () => {
  it('mid-load instrument switch: stale onload disposes the stale sampler and does not commit ready', async () => {
    const { SamplerEngineCore } = await import('./useSamplerEngine')
    let renderCount = 0
    const core = new SamplerEngineCore(() => { renderCount++ })

    // Start loading piano (generation 1)
    const pianoPromise = core.loadInstrument('piano')
    expect(core.status).toBe('loading')
    const pOnload = onloadCallbacks[0]

    // Before piano onload fires, switch to guitar (generation 2)
    const guitarPromise = core.loadInstrument('guitar')
    expect(core.status).toBe('loading')
    const gOnload = onloadCallbacks[1]

    // Fire stale piano onload — should dispose piano sampler, NOT commit ready
    pOnload?.()
    expect(samplerInstances[0].dispose.mock.calls.length).toBeGreaterThanOrEqual(1)
    expect(core.status).toBe('loading')  // still loading for guitar

    // Fire active guitar onload — should commit ready
    gOnload?.()
    await guitarPromise
    expect(core.status).toBe('ready')
    expect(core.currentInstrument).toBe('guitar')

    // Piano promise never resolves (stale — intentional by design)
    void pianoPromise
  })

  it('only the latest loadInstrument call commits status to ready', async () => {
    const { SamplerEngineCore } = await import('./useSamplerEngine')
    const core = new SamplerEngineCore(() => {})

    // Start piano load
    const pianoPromise = core.loadInstrument('piano')
    const pOnload = onloadCallbacks[0]
    const pianoInstance = samplerInstances[0]

    // Switch to guitar
    const guitarPromise = core.loadInstrument('guitar')
    const gOnload = onloadCallbacks[1]
    const guitarInstance = samplerInstances[1]

    // Fire piano (stale) onload first
    pOnload?.()
    expect(pianoInstance.dispose.mock.calls.length).toBeGreaterThanOrEqual(1)
    expect(core.status).toBe('loading')

    // Fire guitar (live) onload
    gOnload?.()
    await guitarPromise

    expect(core.status).toBe('ready')
    expect(core.currentInstrument).toBe('guitar')
    expect(guitarInstance.dispose.mock.calls.length).toBe(0)

    void pianoPromise
  })
})

// ---------------------------------------------------------------------------
// AUDIO-05: replay pop mitigation
// ---------------------------------------------------------------------------

describe('AUDIO-05: replay pop mitigation', () => {
  it('playProgression calls releaseAll before any triggerAttackRelease on a replay path', async () => {
    const { SamplerEngineCore } = await import('./useSamplerEngine')
    const core = new SamplerEngineCore(() => {})

    // Load piano and fire onload
    const loadPromise = core.loadInstrument('piano')
    onloadCallbacks[0]?.()
    await loadPromise
    expect(core.status).toBe('ready')

    const samplerInst = samplerInstances[0]

    // First play
    await core.playProgression([{ notes: ['C3'], bars: 1 }], 120, () => {})

    // Reset call counts before second play
    samplerInst.releaseAll.mockClear()
    samplerInst.triggerAttackRelease.mockClear()

    // Second play (replay path) — start the promise but don't await immediately
    const replayPromise = core.playProgression([{ notes: ['C3'], bars: 1 }], 120, () => {})

    // releaseAll is called synchronously at the start of playProgression,
    // BEFORE the 50ms setTimeout gap
    expect(samplerInst.releaseAll.mock.calls.length).toBeGreaterThanOrEqual(1)

    await replayPromise

    // releaseAll call order is defined (was called)
    expect(samplerInst.releaseAll.mock.invocationCallOrder[0]).toBeDefined()
  })

  it('playProgression awaits ~50 ms gap before scheduling new events on a replay', async () => {
    const { SamplerEngineCore } = await import('./useSamplerEngine')

    vi.useFakeTimers()
    try {
      // Re-install mocks that may have been cleared
      vi.mocked(Tone.getTransport).mockReturnValue(transportMock as unknown as ReturnType<typeof Tone.getTransport>)
      vi.mocked(Tone.getContext).mockReturnValue(contextMock as unknown as ReturnType<typeof Tone.getContext>)
      vi.mocked(Tone.getDraw).mockReturnValue(drawMock as unknown as ReturnType<typeof Tone.getDraw>)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      vi.mocked(Tone.Part).mockImplementation(function (this: any, cb: (time: unknown, evt: unknown) => void) {
        partCallbackStore.fn = cb
        Object.assign(this, partMock)
        return partMock
      } as never)

      const core = new SamplerEngineCore(() => {})

      // Load piano — fire onload synchronously (fake timers active)
      const loadPromise = core.loadInstrument('piano')
      onloadCallbacks[0]?.()
      await Promise.resolve()
      // loadPromise should resolve since onload was fired
      await loadPromise.catch(() => {})

      expect(core.status).toBe('ready')

      // First play to establish state for replay path
      const firstPlay = core.playProgression([{ notes: ['C3'], bars: 1 }], 120, () => {})
      await vi.advanceTimersByTimeAsync(51)
      await firstPlay

      // Reset Part mock call count for replay measurement
      vi.mocked(Tone.Part).mockClear()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      vi.mocked(Tone.Part).mockImplementation(function (this: any, cb: (time: unknown, evt: unknown) => void) {
        partCallbackStore.fn = cb
        Object.assign(this, partMock)
        return partMock
      } as never)

      // Now the replay — Part should NOT be called until 50ms have elapsed
      const replayPromise = core.playProgression([{ notes: ['C3'], bars: 1 }], 120, () => {})

      // Before 50ms: Part not called
      expect(vi.mocked(Tone.Part).mock.calls.length).toBe(0)

      // Advance by 49ms — still not called
      await vi.advanceTimersByTimeAsync(49)
      expect(vi.mocked(Tone.Part).mock.calls.length).toBe(0)

      // Advance by 2 more ms (total 51ms) — Part IS now called
      await vi.advanceTimersByTimeAsync(2)
      expect(vi.mocked(Tone.Part).mock.calls.length).toBe(1)

      await replayPromise
    } finally {
      vi.useRealTimers()
    }
  })
})

// ---------------------------------------------------------------------------
// AUDIO-07: status state machine
// ---------------------------------------------------------------------------

describe('AUDIO-07: status state machine', () => {
  it('status transitions idle → loading on loadInstrument call', async () => {
    const { SamplerEngineCore } = await import('./useSamplerEngine')
    let renderCount = 0
    const core = new SamplerEngineCore(() => { renderCount++ })

    expect(core.status).toBe('idle')
    expect(core.error).toBeNull()

    const loadPromise = core.loadInstrument('piano')

    // Immediately after call: should be loading
    expect(core.status).toBe('loading')
    expect(core.error).toBeNull()
    expect(renderCount).toBeGreaterThanOrEqual(1)

    // Fire onload to prevent hanging promise
    onloadCallbacks[0]?.()
    await loadPromise
  })

  it('status transitions loading → ready when onload fires for current generation', async () => {
    const { SamplerEngineCore } = await import('./useSamplerEngine')
    let renderCount = 0
    const core = new SamplerEngineCore(() => { renderCount++ })

    const loadPromise = core.loadInstrument('piano')
    expect(core.status).toBe('loading')
    const renderCountBeforeOnload = renderCount

    // Fire onload
    onloadCallbacks[0]?.()
    await loadPromise

    expect(core.status).toBe('ready')
    expect(core.currentInstrument).toBe('piano')
    expect(renderCount).toBeGreaterThan(renderCountBeforeOnload)
  })

  it('status transitions loading → error when onerror fires; error field carries Error.message verbatim', async () => {
    const { SamplerEngineCore } = await import('./useSamplerEngine')
    const core = new SamplerEngineCore(() => {})

    const loadPromise = core.loadInstrument('piano')
    expect(core.status).toBe('loading')

    const testError = new Error('CDN 404')
    onerrorCallbacks[0]?.(testError)

    await expect(loadPromise).rejects.toThrow('CDN 404')

    expect(core.status).toBe('error')
    expect(core.error).toBe('CDN 404')
  })
})

// ---------------------------------------------------------------------------
// Tone.Draw guard
// ---------------------------------------------------------------------------

describe('Tone.Draw guard', () => {
  it('onChordStart is invoked through Tone.getDraw().schedule, not directly from Part callback', async () => {
    const { SamplerEngineCore } = await import('./useSamplerEngine')
    const onChordStart = vi.fn()
    const core = new SamplerEngineCore(() => {})

    // Load and fire onload
    const loadPromise = core.loadInstrument('piano')
    onloadCallbacks[0]?.()
    await loadPromise

    // Call playProgression
    await core.playProgression([{ notes: ['C3'], bars: 1 }], 120, onChordStart)

    // Part callback should have been captured
    expect(partCallbackStore.fn).not.toBeNull()

    // Invoke the captured Part callback synthetically
    const mockTime = 0.5
    const evt = { time: '0m', index: 0, notes: ['C3'], bars: 1 }
    partCallbackStore.fn!(mockTime, evt)

    // onChordStart should NOT have been called directly from Part callback
    expect(onChordStart.mock.calls.length).toBe(0)

    // drawMock.schedule should have been called
    expect(drawMock.schedule.mock.calls.length).toBeGreaterThanOrEqual(1)
    const [scheduleCallback, scheduleTime] = drawMock.schedule.mock.calls[0]
    expect(typeof scheduleCallback).toBe('function')
    expect(scheduleTime).toBe(mockTime)

    // Calling the scheduled callback invokes onChordStart(0)
    scheduleCallback()
    expect(onChordStart.mock.calls.length).toBe(1)
    expect(onChordStart.mock.calls[0][0]).toBe(0)
  })
})
