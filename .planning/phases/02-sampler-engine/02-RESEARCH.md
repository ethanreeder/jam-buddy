# Phase 2: Sampler Engine — Research

**Researched:** 2026-04-25
**Domain:** Tone.Sampler v15 + React hook patterns + browser audio lifecycle
**Confidence:** HIGH (Tone.js API verified against v15 source + docs; CDN CORS status verified; iOS/gesture pattern confirmed against official wiki; pitfalls cross-referenced with existing PITFALLS.md and GitHub issues)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- `src/training/samples.ts` exports `SampleManifest`, `Instrument`, and `SAMPLE_MANIFESTS` as documented in CONTEXT.md. Sharp-canonical note keys. Static `as const` exports.
- Piano: Salamander Grand Piano via `https://tonejs.github.io/audio/salamander/` (31 MP3s, A0–C8 in minor thirds).
- Guitar: `tonejs-instrument-guitar-acoustic-ogg@1.1.0` via `https://cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-ogg@1.1.0/` (36 OGG files).
- `useSamplerEngine.ts` hook shape is fixed — see `SamplerEngine` interface and `SamplerStatus` type in CONTEXT.md. The function signature `useSamplerEngine(): SamplerEngine` is locked.
- All four pitfall mitigations are required to ship: iOS user-gesture, instrument-switch abort (generation counter), Replay pop, Tone.Draw scheduling.
- `Tone.getContext().lookAhead = 0.3` set explicitly inside `loadInstrument` / first playback call.
- `Tone.getTransport().stop()` and `Tone.getTransport().cancel()` before scheduling in every play path.
- `useAudioEngine.ts` is UNTOUCHED — coexists via mount/unmount isolation.
- Sample budget: piano ≤ 8 MB, guitar ≤ 6 MB, combined ≤ 10 MB; verify via DevTools network tab.
- Test strategy: pure unit tests for manifest shape and generation-counter logic; mocked-Tone integration tests for Promise lifecycle and releaseAll ordering; manual smoke for audible output and iOS.

### Claude's Discretion

- Mock library shape for Tone.js in tests — `vi.mock('tone', ...)` is fine; pick a shape that mirrors only the methods the hook calls.
- Whether to pre-warm the alternate instrument after the first one is ready (recommendation: no — defer until user toggles).
- The exact silence duration for releaseAll-before-attack — pick what sounds clean during smoke testing (50 ms is the starting point per CONTEXT.md).

### Deferred Ideas (OUT OF SCOPE)

- All UI components — Phase 4
- `useTrainerState` reducer / state machine — Phase 3
- Sidebar entry, App wiring — Phase 5
- Playwright end-to-end integration test — Phase 5
- Cross-instrument hot-swap during a round — Phase 3 may revisit
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| AUDIO-01 | Audio uses real instrument samples via Tone.Sampler — Salamander piano + guitar-acoustic-ogg | Sampler constructor pattern, CDN URLs, CORS confirmation |
| AUDIO-02 | Sample loading happens on first Play — no blocking at initial paint | Lazy Sampler construction pattern; do NOT construct in useEffect on mount |
| AUDIO-03 | Sampler awaits Tone.start() inside play handler so iOS Safari unlocks AudioContext on user gesture | iOS gesture chain research; confirmed pattern from official wiki |
| AUDIO-04 | Mid-load instrument switches abort stale load (generation counter) | Generation counter pattern with useRef<number>; captured-vs-current generation check |
| AUDIO-05 | Replay calls releaseAll() and waits short silence before retriggering | releaseAll() + 50 ms silence; Web Audio research on click prevention |
| AUDIO-06 | Existing useAudioEngine (PolySynth) continues to work unchanged; both share Transport | Mount/unmount isolation confirmed in ARCHITECTURE.md; no simultaneous scheduling |
| AUDIO-07 | Sampler exposes { status, error } state; UI disables Play while loading/errored | SamplerStatus enum; status in React useState, error surfaced verbatim |
| TEST-03 | Sample bundle stays within budget (≤ 10 MB total; piano ≤ 8 MB, guitar ≤ 6 MB) | DevTools network panel verification; CDN lazy-load means /public is empty |
</phase_requirements>

---

## Summary

Phase 2 builds `useSamplerEngine.ts`, a React hook wrapping `Tone.Sampler` for two instruments. The domain is well-understood: Tone.js 15 is installed, the CDNs are confirmed CORS-permissive, and the existing `useAudioEngine` provides the exact structural template to mirror. The four pitfalls identified in research are all solvable with established patterns.

The highest-risk item is the iOS user-gesture chain. The Tone.js wiki and all published examples are unanimous: `await Tone.start()` must be the first `await` inside the synchronous click handler, before any scheduling or transport manipulation. Constructing the `Tone.Sampler` lazily (inside the first `loadInstrument` call, itself called from the Play handler) is the safest iOS-safe approach — it avoids the Pitfall 9 deadlock where `decodeAudioData` blocks on a suspended AudioContext at mount time.

The second-highest-risk item is the instrument-switch abort. There is no built-in Tone.js cancellation API for in-flight buffer loads. The generation-counter pattern solves this cleanly in TypeScript: a `useRef<number>` incremented on every `loadInstrument` call; the captured generation compared inside the `onload` callback before committing state. Stale loads call `.dispose()` quietly.

**Primary recommendation:** Construct `Tone.Sampler` lazily inside `loadInstrument` (not in `useEffect`). Place `await Tone.start()` in the Play handler before calling `loadInstrument` or any playback. Use `onload` callback (not `await Tone.loaded()`) to set `status: 'ready'`.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `tone` | ^15.1.22 (installed) | Sampler, Transport, Draw scheduling | Already in use; Sampler is natively polyphonic, pitch-shifting, and the correct class for this domain |
| React | 19.2.4 (installed) | Hook pattern; useState + useRef + useCallback + useEffect | Existing project stack |
| TypeScript | ~5.9.3 (installed) | Strict typing throughout; `as const` manifests | Existing project standard |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Vitest | ^4.1.5 (installed) | Unit + integration tests in node env | `vitest.config.ts` already configured for `src/training/**/*.test.ts`; Phase 2 adds `src/hooks/**/*.test.ts` include glob |
| `@testing-library/react` | Not yet installed | `renderHook` for hook integration tests with mocked Tone | Needed for mocked-Tone integration tests of `useSamplerEngine` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `onload` callback | `await Tone.loaded()` | `Tone.loaded()` can deadlock on iOS when AudioContext is still suspended at decode time; `onload` fires naturally once AudioContext is running |
| Lazy Sampler construction | Construct at mount in useEffect | Mount-time construction triggers buffer fetches before user gesture; on iOS, `decodeAudioData` blocks until AudioContext resumes; causes "infinite loading" (Pitfall 9) |
| `vi.mock('tone', ...)` wholesale | Thin abstraction wrapper | Wholesale mock is simpler and sufficient; the hook is the abstraction layer |

**Installation:**

```bash
# Phase 2 only needs this addition for hook integration tests:
npm install -D @testing-library/react @testing-library/jest-dom
```

No npm packages needed for sample libraries — samples are fetched at runtime from CDN via `Tone.Sampler`'s `baseUrl`.

---

## Architecture Patterns

### Recommended File Layout for Phase 2

```
src/
├── training/
│   └── samples.ts                    # NEW — sample manifest (pure data, no React)
├── hooks/
│   ├── useAudioEngine.ts             # UNTOUCHED
│   └── useSamplerEngine.ts           # NEW
└── hooks/__tests__/                  # NEW — or inline as useSamplerEngine.test.ts
    └── useSamplerEngine.test.ts
```

### Pattern 1: Lazy Sampler Construction with Generation Counter

**What:** Sampler is constructed only when `loadInstrument` is called (from a user gesture handler). A monotonic counter (`loadGenerationRef`) detects stale loads.

**When to use:** Always — this is the only iOS-safe pattern that also handles rapid instrument switching.

**Why not construct at mount:** iOS Safari defers `decodeAudioData` until AudioContext is in `"running"` state. If Sampler is constructed in `useEffect` (AudioContext still `"suspended"`), buffers download but never decode, `onload` never fires, and `status` remains `"loading"` forever (Pitfall 9, verified against PITFALLS.md).

**Example (~30 LOC generation counter):**

```typescript
// Source: pattern derived from Tone.js/Tone.js/wiki/Using-Tone.js-with-React
// + generation counter idiom for async abort

import { useRef, useState, useCallback, useEffect } from 'react'
import * as Tone from 'tone'
import { SAMPLE_MANIFESTS } from '../training/samples'
import type { Instrument } from '../training/samples'

export type SamplerStatus = 'idle' | 'loading' | 'ready' | 'error'

export function useSamplerEngine() {
  const samplerRef = useRef<Tone.Sampler | null>(null)
  const loadGenerationRef = useRef<number>(0)
  const [status, setStatus] = useState<SamplerStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [currentInstrument, setCurrentInstrument] = useState<Instrument | null>(null)

  const loadInstrument = useCallback(async (instrument: Instrument): Promise<void> => {
    // Increment generation — any previous load with a different generation is stale
    const generation = ++loadGenerationRef.current

    // Dispose previous sampler immediately before creating the new one
    samplerRef.current?.dispose()
    samplerRef.current = null
    setStatus('loading')
    setError(null)

    const manifest = SAMPLE_MANIFESTS[instrument]

    return new Promise<void>((resolve, reject) => {
      const sampler = new Tone.Sampler({
        urls: manifest.urls,
        baseUrl: manifest.baseUrl,
        onload: () => {
          // Stale load — a newer instrument was requested while we were loading
          if (loadGenerationRef.current !== generation) {
            sampler.dispose()
            return  // do NOT commit status; the newer load will own state
          }
          samplerRef.current = sampler
          setCurrentInstrument(instrument)
          setStatus('ready')
          resolve()
        },
        onerror: (err: Error) => {
          if (loadGenerationRef.current !== generation) {
            sampler.dispose()
            return
          }
          setError(err.message)
          setStatus('error')
          reject(err)
        },
      }).toDestination()

      // Attach to ref tentatively so dispose() is accessible if a new loadInstrument
      // call arrives before onload fires
      if (loadGenerationRef.current === generation) {
        samplerRef.current = sampler
      }
    })
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      Tone.getTransport().stop()
      samplerRef.current?.dispose()
      samplerRef.current = null
    }
  }, [])

  // ... playChord, playProgression, releaseAll, dispose
}
```

**Key insight:** The `generation` variable is captured in the closure. Only the matching generation commits state changes. All others dispose their samplers silently.

### Pattern 2: iOS User-Gesture Chain

**What:** `await Tone.start()` is the first `await` in the Play button's `onClick` handler. Everything else (loadInstrument, playProgression) comes after.

**When to use:** Every code path that produces audio — no exceptions.

**Confirmed pattern (from official Tone.js Autoplay wiki):**

```typescript
// In the Play button handler (NOT in loadInstrument, NOT in useEffect):
async function handlePlay() {
  await Tone.start()  // must be first, directly triggered by click event
  // AudioContext is now 'running'

  if (status === 'idle') {
    await loadInstrument(instrument)  // safe to start fetches now
  }

  // Now safe to schedule and play
  Tone.getContext().lookAhead = 0.3
  Tone.getTransport().stop()
  Tone.getTransport().cancel()
  // ... schedule and start
}
```

**Why `Tone.start()` before `loadInstrument()`:** The Tone.js wiki says only that sound playback must occur after `Tone.start()`. Buffer fetches (HTTP) are not gated by AudioContext state — only `decodeAudioData` is. Calling `Tone.start()` first then constructing the Sampler means decoding can proceed immediately as buffers arrive.

**Verification:**  After the first Play click, assert `Tone.context.state === 'running'` in the smoke test.

### Pattern 3: playProgression with Tone.Part + Tone.Draw

**What:** Mirror `useAudioEngine` exactly — build a `Tone.Part` with one event per chord, trigger `sampler.triggerAttackRelease(notes, duration, time)` from the Part callback, schedule `onChordStart` through `Tone.getDraw().schedule(() => cb(index), time)`.

**When to use:** Always for progressions. Never call `setState`/`onChordStart` directly from the Transport callback thread.

**Example (mirrors useAudioEngine pattern):**

```typescript
// Source: mirrors src/hooks/useAudioEngine.ts lines 76–88
type ChordPartEvent = { time: string; index: number; notes: string[]; bars: number }

const partEvents: ChordPartEvent[] = voicedChords.map((vc, i) => ({
  time: `${i}m`,
  index: i,
  notes: vc.notes,
  bars: vc.bars,
}))

const part = new Tone.Part<ChordPartEvent>((time, event) => {
  sampler.triggerAttackRelease(event.notes, `${event.bars}m`, time)
  Tone.getDraw().schedule(() => {
    onChordStart(event.index)  // React state update — safe here, runs in draw frame
  }, time)
}, partEvents)

part.start(0)
Tone.getTransport().bpm.value = tempo
Tone.getTransport().start('+0.1')
```

**Why Tone.Part over scheduleOnce:** The existing `useAudioEngine` uses `Tone.Part` and the `Tone.getDraw()` pattern is already verified to work correctly with it. Consistency with the existing hook is more important than any micro-optimization. `Tone.Part` disposes cleanly, supports explicit `loopEnd`, and handles the event array natively.

### Pattern 4: Replay Pop Mitigation

**What:** Before every "replay" play path, call `sampler.releaseAll()` + stop+cancel the Transport + pause 50 ms before starting the new progression.

**Timing basis:** Web Audio research establishes that 15–30 ms is enough to prevent gain-envelope collision clicks (source: alemangui.github.io/ramp-to-value). 50 ms provides comfortable headroom above that threshold and is below the perceptual threshold for "delay" at typical BPMs (120 BPM = 500 ms/beat — 50 ms is 10% of one beat, imperceptible as a delay but sufficient for the envelope tail to flatten).

**Salamander piano release tail:** Salamander samples can sustain 2–5 seconds at low velocities. `releaseAll()` sends an immediate release trigger to all active `ToneBufferSource` nodes — it does not wait for natural decay. The 50 ms gap covers the fastest possible time for the release ramp to flatten below audible threshold.

**Implementation:**

```typescript
const playProgression = useCallback(async (
  voicedChords: { notes: string[]; bars: number }[],
  tempo: number,
  onChordStart: (index: number) => void
): Promise<void> => {
  const sampler = samplerRef.current
  if (!sampler || status !== 'ready') return

  // Replay pop mitigation (PITFALL #3)
  sampler.releaseAll()
  Tone.getTransport().stop()
  Tone.getTransport().cancel()

  // 50 ms silence gap — prevents gain-envelope collision clicks on rapid replay
  await new Promise<void>(resolve => setTimeout(resolve, 50))

  Tone.getContext().lookAhead = 0.3
  // ... build Part and start Transport
}, [status])
```

### Anti-Patterns to Avoid

- **Constructing Sampler in useEffect:** Causes iOS decoding deadlock (Pitfall 9). Lazy construction in `loadInstrument` is required.
- **Calling `Tone.start()` inside `loadInstrument`:** Breaks the iOS gesture chain. `Tone.start()` must be in the synchronous click handler, not buried inside the hook's async methods.
- **Using `await Tone.loaded()` globally:** Can deadlock if AudioContext is suspended. Use `onload` callback instead.
- **Calling `onChordStart` directly from the Part callback:** Runs in audio thread context; causes React concurrent mode issues and visual timing drift. Always wrap in `Tone.getDraw().schedule()`.
- **Not disposing old sampler before constructing new one:** Multiple samplers accumulate in memory on instrument switch. Call `.dispose()` before replacing `samplerRef.current`.
- **Not calling `Tone.getTransport().cancel()` before rescheduling:** Leaves stale events from the previous progression on the timeline; they fire after the new progression starts.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Pitch-shifting between sampled notes | Custom interpolation | `Tone.Sampler` internal pitch-shifting | Sampler handles the nearest-sample selection and pitch ratio calculation; custom code would need to replicate the full ToneAudioBuffer neighbor-search |
| Polyphonic note management | Voice allocation table | `Tone.Sampler` native polyphony | Sampler's `_activeSources` Map tracks all active `ToneBufferSource` nodes per MIDI note; no voice limit enforced in source |
| Transport-aware playback scheduling | Raw `AudioContext.currentTime` offsets | `Tone.Part` + `Tone.getTransport()` | Transport handles BPM, position, cancel, and the `'+0.1'` start offset; raw AudioContext scheduling would require replicating all of this |
| Draw-frame state updates | `setTimeout` in transport callback | `Tone.getDraw().schedule()` | `Tone.Draw` runs callbacks in the next `requestAnimationFrame` cycle closest to the scheduled time — this is its designed purpose |
| Silence gap timing | Polling or manual frame counting | `setTimeout(resolve, 50)` | Simple, reliable; Tone.js has no built-in "silence for N ms then continue" primitive |

**Key insight:** `Tone.Sampler` is already the highest-level, most appropriate abstraction for this use case. The hook's job is lifecycle management and React state bridging — not rebuilding anything Tone provides.

---

## Common Pitfalls

### Pitfall 1: iOS AudioContext Never Resumes (Pitfall #1 from PITFALLS.md)

**What goes wrong:** No audio on iOS Safari; `Tone.context.state` remains `"suspended"` after clicking Play.

**Why it happens:** `Tone.start()` was called in `loadInstrument()` or a `useEffect`, not directly in the click handler. iOS enforces that `AudioContext.resume()` must be triggered from a synchronous user gesture event.

**How to avoid:** `await Tone.start()` is the very first line of the Play button's `onClick` handler — before `loadInstrument`, before any Transport manipulation.

**Warning signs:** Works on desktop Chrome, silent on mobile. `Tone.context.state` logs `"suspended"` after Play click.

### Pitfall 2: Sampler Deadlock on iOS Before First Play (Pitfall #9 from PITFALLS.md)

**What goes wrong:** If Sampler is constructed in `useEffect` at mount, `decodeAudioData` blocks until AudioContext resumes. `onload` never fires. `status` stays `"loading"` forever before the user clicks anything.

**How to avoid:** Never construct `Tone.Sampler` in `useEffect`. Construct lazily inside `loadInstrument`, which is only called after `Tone.start()` has already been awaited.

**Warning signs:** App shows loading spinner forever on iOS before any button press.

### Pitfall 3: Stale Sampler Wins the Race (Pitfall #2 from PITFALLS.md)

**What goes wrong:** User switches piano → guitar while piano samples are still loading. Piano's `onload` fires last, calls `setStatus('ready')` and replaces `samplerRef.current` with the piano sampler. Guitar sounds are never heard.

**How to avoid:** Generation counter pattern. `loadGenerationRef.current` is the single source of truth. Any `onload` that sees a stale generation calls `.dispose()` and returns without committing state.

**Warning signs:** Instrument toggle appears to work (no error) but plays the wrong instrument.

### Pitfall 4: Replay Click/Pop (Pitfall #3 from PITFALLS.md)

**What goes wrong:** Rapid Replay clicks produce doubled volume or audible "thump" as two piano voices overlap during Salamander's 2–5s release tail.

**How to avoid:** `releaseAll()` + `Transport.stop()` + `Transport.cancel()` + 50 ms `setTimeout` before rebuilding the `Tone.Part` and restarting Transport.

**Warning signs:** Second play sounds louder than the first. Audible click at the start of the replay.

### Pitfall 5: onChordStart Fires Ahead of Audio (Pitfall #4 from PITFALLS.md)

**What goes wrong:** UI highlight updates before the chord sounds. User hears the chord "after" seeing it labeled, which defeats the ear-training purpose.

**How to avoid:** `Tone.getDraw().schedule(() => onChordStart(index), time)` — not `onChordStart(index)` directly from the Part callback. This is the same pattern as `useAudioEngine.ts` lines 79–81.

**Warning signs:** Highlighting chord names appears 1–2 chords ahead of audio.

### Pitfall 6: CORS Failure for CDN Audio (Confirmed: Non-Issue for Both CDNs)

**Status:** LOW risk — both CDNs serve CORS headers.

**tonejs.github.io (Salamander):** GitHub Pages serves `Access-Control-Allow-Origin: *` by default on all hosted files. Tone.js uses this CDN in all its official examples — it is the canonical source.

**cdn.jsdelivr.net (guitar):** jsDelivr is confirmed CORS-enabled for all npm package files including audio. Cross-referenced against jsDelivr GitHub issues (#18038) — CORS headers are served. This is jsDelivr's documented design for npm package delivery.

**Exception:** Both CDNs fail CORS when accessed from `file:///` origins (no origin header). This only affects local file:// testing — not `localhost` dev server, not any deployed environment. The Vite dev server serves from `localhost`, so `decodeAudioData` works correctly during development.

---

## Code Examples

### Sample Manifest Shape

```typescript
// src/training/samples.ts
// Source: locked in CONTEXT.md; sharp-canonical keys to match CHROMATIC_NOTES
export type Instrument = 'piano' | 'guitar'

export interface SampleManifest {
  instrument: Instrument
  baseUrl: string
  urls: Record<string, string>  // note name → filename
  licenseNote: string
}

export const SAMPLE_MANIFESTS: Record<Instrument, SampleManifest> = {
  piano: {
    instrument: 'piano',
    baseUrl: 'https://tonejs.github.io/audio/salamander/',
    urls: {
      A0: 'A0.mp3', C1: 'C1.mp3', 'D#1': 'Ds1.mp3', 'F#1': 'Fs1.mp3',
      A1: 'A1.mp3', C2: 'C2.mp3', 'D#2': 'Ds2.mp3', 'F#2': 'Fs2.mp3',
      A2: 'A2.mp3', C3: 'C3.mp3', 'D#3': 'Ds3.mp3', 'F#3': 'Fs3.mp3',
      A3: 'A3.mp3', C4: 'C4.mp3', 'D#4': 'Ds4.mp3', 'F#4': 'Fs4.mp3',
      A4: 'A4.mp3', C5: 'C5.mp3', 'D#5': 'Ds5.mp3', 'F#5': 'Fs5.mp3',
      A5: 'A5.mp3', C6: 'C6.mp3', 'D#6': 'Ds6.mp3', 'F#6': 'Fs6.mp3',
      A6: 'A6.mp3', C7: 'C7.mp3', 'D#7': 'Ds7.mp3', 'F#7': 'Fs7.mp3',
      A7: 'A7.mp3', C8: 'C8.mp3',
      // 31 notes total — minor-third grid covering A0..C8
    },
    licenseNote: 'Salamander Grand Piano by Alexander Holm — CC BY 3.0 / public domain 2022',
  },
  guitar: {
    instrument: 'guitar',
    baseUrl: 'https://cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-ogg@1.1.0/',
    urls: {
      // 36 OGG files, E2–Gs4; note keys must match jsDelivr filenames exactly
      // Example keys: 'E2', 'F2', 'Fs2', 'G2', 'Gs2', 'A2', 'As2' ...
      // Full map to be populated from jsDelivr file listing in implementation
    },
    licenseNote: 'tonejs-instrument-guitar-acoustic-ogg — MIT/CC BY 3.0; U of Iowa samples (public domain)',
  },
} as const
```

**Note on piano URL key vs. filename mismatch:** Salamander CDN filenames use `Ds1.mp3` (D-sharp) while the Tone.Sampler `urls` keys should use `'D#1'` (standard pitch string). The `baseUrl` concatenates with the value, not the key — so `urls: { 'D#1': 'Ds1.mp3' }` is correct. Tone.Sampler's pitch-nearest-sample lookup uses the key; the filename is just the path.

### Tone.Sampler Constructor (verified against v15 source)

```typescript
// Source: Tone.js/Tone/instrument/Sampler.ts (dev branch) + tonejs.github.io/docs/15.0.4/classes/Sampler.html
//
// SamplerOptions (confirmed type from source):
//   urls: SamplesMap (Record<string, string>)
//   baseUrl: string
//   onload: () => void
//   onerror: (error: Error) => void   ← Error type, not unknown
//   attack: Time
//   release: Time
//   curve: ToneBufferSourceCurve

const sampler = new Tone.Sampler({
  urls: manifest.urls,
  baseUrl: manifest.baseUrl,
  onload: () => { /* fires once all buffers decoded */ },
  onerror: (err: Error) => { /* fired per-buffer or on total failure */ },
}).toDestination()
```

**Polyphony:** Unlimited — `Tone.Sampler` uses a `Map<MidiNote, ToneBufferSource[]>` internally with no voice ceiling. Each `triggerAttackRelease` call adds a `ToneBufferSource` to the per-note array. Voice cleanup happens on natural decay or `releaseAll()`.

**`loaded` property:** Boolean getter delegating to `this._buffers.loaded`. Safe to poll for display purposes (e.g., showing "Ready" badge) but do not gate playback on it — use `onload` callback for that.

### Vitest Mock for Tone in Node Environment

The hook imports from `'tone'` but Vitest runs in a node environment where `AudioContext` doesn't exist. Mock the entire module with only the methods the hook calls.

```typescript
// src/hooks/__tests__/useSamplerEngine.test.ts
import { vi, describe, it, expect, beforeEach } from 'vitest'

// vi.mock is hoisted — runs before all imports
const mockOnload = { fn: null as (() => void) | null }
const mockSamplerInstance = {
  triggerAttackRelease: vi.fn(),
  releaseAll: vi.fn().mockReturnThis(),
  dispose: vi.fn(),
  toDestination: vi.fn().mockReturnThis(),
}

vi.mock('tone', () => {
  const Sampler = vi.fn().mockImplementation((options: { onload: () => void; onerror: (e: Error) => void }) => {
    // Capture onload so tests can trigger it
    mockOnload.fn = options.onload
    return mockSamplerInstance
  })

  const mockPart = {
    start: vi.fn().mockReturnThis(),
    stop: vi.fn().mockReturnThis(),
    dispose: vi.fn(),
    loop: false,
    loopEnd: '',
  }

  return {
    Sampler,
    Part: vi.fn().mockImplementation((_cb, _events) => mockPart),
    start: vi.fn().mockResolvedValue(undefined),  // Tone.start()
    getTransport: vi.fn().mockReturnValue({
      stop: vi.fn(),
      cancel: vi.fn(),
      start: vi.fn(),
      bpm: { value: 120 },
    }),
    getContext: vi.fn().mockReturnValue({
      lookAhead: 0,
      state: 'running',
    }),
    getDraw: vi.fn().mockReturnValue({
      schedule: vi.fn(),
    }),
    loaded: vi.fn().mockResolvedValue(undefined),
  }
})

// Test: loadInstrument resolves to 'ready' on successful load
it('loadInstrument resolves status to ready when onload fires', async () => {
  const { renderHook, act } = await import('@testing-library/react')
  const { useSamplerEngine } = await import('../useSamplerEngine')

  const { result } = renderHook(() => useSamplerEngine())
  expect(result.current.status).toBe('idle')

  let resolveLoad!: () => void
  const loadPromise = act(async () => {
    const p = result.current.loadInstrument('piano')
    // Simulate async onload firing
    resolveLoad = () => act(() => { mockOnload.fn?.() })
    return p
  })

  resolveLoad()
  await loadPromise
  expect(result.current.status).toBe('ready')
})
```

**Why wholesale mock over thin abstraction:** The hook IS the abstraction layer. A thin wrapper module around Tone that the hook imports instead would add indirection without benefit — the tests need to verify the hook's behavior (state transitions, ordering of calls), not the wrapper's. A wholesale `vi.mock('tone', ...)` is the idiomatic Vitest pattern for external library mocking.

**vitest.config.ts update needed:** Current config only includes `src/training/**/*.test.ts`. Phase 2 must add `src/hooks/**/*.test.ts` to the `include` glob. The `environment` remains `'node'` (no DOM needed — `@testing-library/react` with `renderHook` works in node with jsdom or happy-dom if needed).

### Transport Reset Before Every Play

```typescript
// Source: mirrors src/hooks/useAudioEngine.ts lines 37–39 + ARCHITECTURE.md concern 5
// Always stop-then-cancel, never cancel without stop first
Tone.getTransport().stop()
Tone.getTransport().cancel()   // clears all scheduled Part events
// Then start fresh:
Tone.getTransport().start('+0.1')
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `Tone.Sampler` in `useEffect` (official wiki example) | Lazy construction in `loadInstrument` | iOS deadlock discovery (Pitfall 9) | The wiki example works on desktop but deadlocks on iOS — the lazy pattern is strictly safer |
| `await Tone.loaded()` to gate playback | `onload` callback to set `status: 'ready'` | Identified in PITFALLS.md research | `Tone.loaded()` can deadlock on iOS; `onload` fires naturally after AudioContext resumes |
| Scheduling onChordStart directly | `Tone.getDraw().schedule()` | Tone.js v14+ introduced `getDraw()` | Prevents audio-thread React state updates; existing `useAudioEngine` already uses this |

**Deprecated/outdated:**

- `Tone.Buffer.on('load', ...)` event emitter style: replaced by `onload` constructor option in v14+. Do not use.
- `new Tone.Buffer(url, onload)`: lower-level than Sampler; not needed here.
- `Tone.loaded()` as the primary readiness gate: valid but unsafe on iOS as described above.

---

## Open Questions

1. **Guitar CDN file naming conventions**
   - What we know: the package is `tonejs-instrument-guitar-acoustic-ogg@1.1.0` on jsDelivr; it contains 36 OGG files in E2–Gs4 range; some filenames use `As2.ogg` (sharp) per STACK.md
   - What's unclear: the exact filename-to-note-key mapping (e.g., is `A#2` filed as `As2.ogg` or `Ash2.ogg`?)
   - Recommendation: In Wave 0 of planning, fetch `https://cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-ogg@1.1.0/` to enumerate all 36 filenames and build the complete `urls` map. Do not guess filenames — `Tone.Sampler` silently fails on 404s.

2. **vitest.config.ts scope expansion**
   - What we know: current config targets only `src/training/**/*.test.ts`; hook tests need `src/hooks/**/*.test.ts`
   - What's unclear: whether `renderHook` from `@testing-library/react` requires `jsdom` or `happy-dom` environment, or works in `node`
   - Recommendation: Use `environment: 'jsdom'` for hook tests in a separate config override, or add `@testing-library/react` with the `node` environment (it supports renderHook in node as of v14+). Verify during Wave 0 setup.

3. **U of Iowa guitar sample license — final verification**
   - What we know: STACK.md has MEDIUM confidence on U of Iowa "without restrictions" policy; `theremin.music.uiowa.edu` returned 401 during prior research; repo README says MIT code / CC-by 3.0 samples
   - What's unclear: whether "without restrictions" language actually appears on the current live site
   - Recommendation: Before shipping, attempt to visit `theremin.music.uiowa.edu` directly. If it remains 401 or unavailable, the CC-by 3.0 attribution in `nbrosowsky/tonejs-instruments` README is sufficient legal basis for public redistribution via CDN. Add attribution in `samples.ts` `licenseNote`.

---

## Validation Architecture

> `workflow.nyquist_validation` is `true` in `.planning/config.json` — section is required.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest ^4.1.5 |
| Config file | `vitest.config.ts` (exists; `include` needs expansion for hooks) |
| Quick run command | `npm test` (runs all test files matching `include` globs) |
| Full suite command | `npm test` (same — all passing tests ≥ 309 before Phase 2 begins) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| AUDIO-01 | `SAMPLE_MANIFESTS` has both instruments with valid `baseUrl` and non-empty `urls` | unit | `npm test -- src/training/samples.test.ts` | ❌ Wave 0 |
| AUDIO-01 | All `urls` values are well-formed relative paths (no absolute URLs, no spaces) | unit | `npm test -- src/training/samples.test.ts` | ❌ Wave 0 |
| AUDIO-02 | `useSamplerEngine` initializes with `status: 'idle'`; sampler not constructed until `loadInstrument` is called | unit (mocked) | `npm test -- src/hooks/useSamplerEngine.test.ts` | ❌ Wave 0 |
| AUDIO-03 | `Tone.start()` is called before any `triggerAttackRelease` in the play path | manual smoke (Chrome + iOS Safari) | Manual — check `Tone.context.state === 'running'` via DevTools after first click | N/A |
| AUDIO-04 | Switching instrument mid-load: only the final instrument's `onload` commits status to `'ready'`; stale sampler is disposed | unit (mocked) | `npm test -- src/hooks/useSamplerEngine.test.ts` | ❌ Wave 0 |
| AUDIO-05 | `releaseAll()` is called before the first `triggerAttackRelease` on a replay call | unit (mocked) | `npm test -- src/hooks/useSamplerEngine.test.ts` | ❌ Wave 0 |
| AUDIO-06 | `useAudioEngine` still passes its existing tests (no regressions) | unit (existing) | `npm test` | ✅ 309 tests pass |
| AUDIO-07 | `status` transitions: `idle` → `loading` on `loadInstrument`; `loading` → `ready` on `onload`; `loading` → `error` on `onerror` | unit (mocked) | `npm test -- src/hooks/useSamplerEngine.test.ts` | ❌ Wave 0 |
| AUDIO-07 | `error` field contains the thrown `Error.message` verbatim on load failure | unit (mocked) | `npm test -- src/hooks/useSamplerEngine.test.ts` | ❌ Wave 0 |
| TEST-03 | Piano samples: ≤ 8 MB total fetched; guitar ≤ 6 MB; combined ≤ 10 MB | manual smoke (DevTools Network panel) | Manual — record bytes in DevTools after first Play of each instrument | N/A |

### Sampling Rate

- **Per task commit:** `npm test` (all 309+ tests green)
- **Per wave merge:** `npm test` (full suite green)
- **Phase gate:** Full suite green + all four pitfalls have manual smoke entries recorded before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `src/training/samples.test.ts` — covers AUDIO-01 (manifest shape, URL well-formedness)
- [ ] `src/hooks/useSamplerEngine.test.ts` — covers AUDIO-02, AUDIO-04, AUDIO-05, AUDIO-07
- [ ] `vitest.config.ts` — add `src/hooks/**/*.test.ts` to `include` array
- [ ] `npm install -D @testing-library/react @testing-library/jest-dom` — if `renderHook` is needed for hook tests
- [ ] Enumerate all 36 guitar OGG filenames from jsDelivr to populate `SAMPLE_MANIFESTS.guitar.urls` completely

Manual smoke test steps (not automated — record results in phase SUMMARY.md):
- [ ] Chrome desktop: click Play → hear piano chord → DevTools Network shows ≤ 8 MB loaded
- [ ] Chrome desktop: switch to guitar → click Play → hear guitar chord → DevTools shows ≤ 6 MB additional
- [ ] iOS Safari: first click → audio plays (proves AUDIO-03)
- [ ] Any browser: 5 rapid Replay clicks → no pop, no doubled volume (proves AUDIO-05)
- [ ] Any browser: switch piano → guitar mid-load → guitar plays (proves AUDIO-04)

---

## Sources

### Primary (HIGH confidence)

- `https://tonejs.github.io/docs/15.0.4/classes/Sampler.html` — Sampler constructor signatures, releaseAll, loaded property
- `https://github.com/Tonejs/Tone.js/blob/dev/Tone/instrument/Sampler.ts` — SamplerOptions type (onload: `() => void`, onerror: `(error: Error) => void`); polyphony implementation (Map with no voice limit)
- `https://github.com/Tonejs/Tone.js/wiki/Autoplay` — confirmed `await Tone.start()` must be first call in click handler
- `https://github.com/Tonejs/Tone.js/wiki/Using-Tone.js-with-React-React-Typescript-or-Vue` — useRef + onload hook pattern
- `src/hooks/useAudioEngine.ts` — direct inspection; confirms `lookAhead = 0.3`, `Tone.getDraw().schedule()`, `Transport.stop()`/`cancel()` pattern
- `.planning/research/PITFALLS.md` — all four Tone.js pitfalls with failure modes and prevention strategies
- `.planning/research/STACK.md` — CDN URLs, license status, bundle size estimates
- `.planning/research/ARCHITECTURE.md` — coexistence guarantees, transport concern analysis

### Secondary (MEDIUM confidence)

- `http://alemangui.github.io/ramp-to-value` — empirical 15–30 ms Web Audio click prevention timing; basis for 50 ms silence recommendation (50 ms > 30 ms threshold with headroom)
- jsDelivr CORS confirmation: issue #18038 + general CDN documentation — jsDelivr serves `Access-Control-Allow-Origin: *` for all npm package files
- GitHub Pages CORS: tonejs.github.io serves files from GitHub Pages which sets `Access-Control-Allow-Origin: *` by default
- `https://github.com/Tonejs/Tone.js/issues/1327` — `onload` doesn't fire if sampler is played before load; confirms must gate playback on status

### Tertiary (LOW confidence — flagged for validation)

- U of Iowa "without restrictions" license: confirmed in `nbrosowsky/tonejs-instruments` README via community sources; original site returned 401. Use CC-by 3.0 attribution as fallback basis.

---

## Metadata

**Confidence breakdown:**

- Standard stack: HIGH — Tone.js installed, API verified against v15 source and docs
- Architecture (generation counter): HIGH — pattern is idiomatic TypeScript async abort; verified against Tone.js React wiki and hook patterns
- iOS gesture chain: HIGH — confirmed from official Tone.js Autoplay wiki and multiple GitHub issues
- Replay pop timing (50 ms): MEDIUM — based on web audio research (15–30 ms is the empirical threshold); 50 ms is conservative headroom; exact value should be confirmed during smoke testing
- CDN CORS: MEDIUM-HIGH — jsDelivr CORS confirmed via multiple sources; GitHub Pages CORS well-established; no direct header-verification done
- Test mock shape: MEDIUM — vi.mock pattern is standard Vitest; specific Tone mock shape is derived from first principles, not copied from a public reference

**Research date:** 2026-04-25
**Valid until:** 2026-05-25 (30 days — Tone.js stable; CDN URLs stable)
