import { vi, describe, it, expect, beforeEach } from 'vitest'

// ---------------------------------------------------------------------------
// Tone.js mock — hoisted by vi.mock, runs before all imports
// Captures onload/onerror callbacks so tests can trigger them programmatically.
// ---------------------------------------------------------------------------

const onloadStore: { fn: (() => void) | null } = { fn: null }
const onerrorStore: { fn: ((e: Error) => void) | null } = { fn: null }

const samplerInstance = {
  triggerAttackRelease: vi.fn(),
  releaseAll: vi.fn(),
  dispose: vi.fn(),
  toDestination: vi.fn(),
}
samplerInstance.toDestination.mockReturnValue(samplerInstance)

vi.mock('tone', () => {
  const Sampler = vi.fn().mockImplementation(
    (opts: { onload?: () => void; onerror?: (e: Error) => void }) => {
      onloadStore.fn = opts.onload ?? null
      onerrorStore.fn = opts.onerror ?? null
      return samplerInstance
    }
  )

  const transportMock = {
    stop: vi.fn(),
    cancel: vi.fn(),
    start: vi.fn(),
    bpm: { value: 120 },
  }
  const drawMock = { schedule: vi.fn() }
  const contextMock = { lookAhead: 0, state: 'running' }
  const partMock = {
    start: vi.fn(),
    stop: vi.fn(),
    dispose: vi.fn(),
    loop: false,
    loopEnd: '',
  }

  return {
    Sampler,
    Part: vi.fn().mockImplementation(() => partMock),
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
  onloadStore.fn = null
  onerrorStore.fn = null
  samplerInstance.toDestination.mockReturnValue(samplerInstance)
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
    // Types are compile-time only; we can only verify the exported function exists at runtime.
    expect(mod.useSamplerEngine).toBeDefined()
  })
})

// ---------------------------------------------------------------------------
// AUDIO-02: lazy initialization
// ---------------------------------------------------------------------------

describe('AUDIO-02: lazy initialization', () => {
  it.skip('initializes with status idle and no sampler constructed')
  it.skip('does not call new Tone.Sampler() until loadInstrument is invoked')
})

// ---------------------------------------------------------------------------
// AUDIO-03: Tone.start() ordering
// ---------------------------------------------------------------------------

describe('AUDIO-03: Tone.start() ordering', () => {
  it.skip('does not call Tone.Sampler triggerAttackRelease before Tone.start() resolves')
})

// ---------------------------------------------------------------------------
// AUDIO-04: generation counter abort
// ---------------------------------------------------------------------------

describe('AUDIO-04: generation counter abort', () => {
  it.skip('mid-load instrument switch: stale onload disposes the stale sampler and does not commit ready')
  it.skip('only the latest loadInstrument call commits status to ready')
})

// ---------------------------------------------------------------------------
// AUDIO-05: replay pop mitigation
// ---------------------------------------------------------------------------

describe('AUDIO-05: replay pop mitigation', () => {
  it.skip('playProgression calls releaseAll before any triggerAttackRelease on a replay path')
  it.skip('playProgression awaits ~50 ms gap before scheduling new events on a replay')
})

// ---------------------------------------------------------------------------
// AUDIO-07: status state machine
// ---------------------------------------------------------------------------

describe('AUDIO-07: status state machine', () => {
  it.skip('status transitions idle → loading on loadInstrument call')
  it.skip('status transitions loading → ready when onload fires for current generation')
  it.skip('status transitions loading → error when onerror fires; error field carries Error.message verbatim')
})

// ---------------------------------------------------------------------------
// Tone.Draw guard
// ---------------------------------------------------------------------------

describe('Tone.Draw guard', () => {
  it.skip('onChordStart is invoked through Tone.getDraw().schedule, not directly from Part callback')
})
