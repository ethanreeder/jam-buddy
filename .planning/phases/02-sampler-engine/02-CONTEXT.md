# Phase 2: Sampler Engine — Context

**Gathered:** 2026-04-26
**Status:** Ready for planning
**Source:** Derived from `docs/superpowers/specs/2026-04-25-chord-recognition-trainer-design.md` (approved), `.planning/research/SUMMARY.md`, and Phase 1 outcomes

<domain>
## Phase Boundary

Build `useSamplerEngine.ts` — the React hook that owns a `Tone.Sampler` per instrument and exposes the audio primitives later phases need. Both Salamander piano and `tonejs-instrument-guitar-acoustic-ogg` guitar samples load from CDN on first Play (not on app start). All four Tone.js pitfalls identified in research (iOS user-gesture, mid-load instrument-switch abort, Replay pop sequence, Tone.Draw scheduling) are explicitly handled. The hook is verified manually on Chrome and Safari/iOS before phase exits.

**In scope:**
- `src/training/samples.ts` — sample manifest (per-instrument: baseUrl, urls map, license note)
- `src/hooks/useSamplerEngine.ts` — Tone.Sampler hook with `loadInstrument`, `playChord`, `playProgression`, `releaseAll`, and `{ status, error }` state
- Vitest unit tests where pure (manifest shape, generation-counter logic if extractable)
- Manual smoke test plan + record of Chrome + Safari/iOS results
- Sample budget verification (piano ≤ 8 MB, guitar ≤ 6 MB, combined ≤ 10 MB) via DevTools network tab

**Out of phase (later):**
- `useTrainerState` reducer / state machine — Phase 3
- React components and any UI — Phase 4
- Sidebar/App wiring — Phase 5
- Playwright integration test — Phase 5

**Coexistence with existing audio:**
- The existing `src/hooks/useAudioEngine.ts` (PolySynth) is **untouched**. Both engines share `Tone.getTransport()` but only one mode is active at a time (modes unmount on switch — verified in research/ARCHITECTURE.md).
- `useSamplerEngine` must explicitly set `Tone.getContext().lookAhead = 0.3` per call rather than inheriting the global mutation made by `useAudioEngine`.

</domain>

<decisions>
## Implementation Decisions (locked)

### Sample manifest (`samples.ts`)

```ts
export type Instrument = 'piano' | 'guitar'

export interface SampleManifest {
  instrument: Instrument
  baseUrl: string
  // Note name → relative URL within baseUrl
  urls: Record<string, string>
  // Human-readable license trace
  licenseNote: string
}

export const SAMPLE_MANIFESTS: Record<Instrument, SampleManifest>
```

- **Piano:** Salamander Grand Piano via `https://tonejs.github.io/audio/salamander/` — the sparse note grid (31 MP3s, A0..C8 in minor thirds). License: CC-by 3.0 / public domain.
- **Guitar:** `tonejs-instrument-guitar-acoustic-ogg@1.1.0` via `https://cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-ogg@1.1.0/` — 36 OGG files E2..Gs4. License: MIT/CC-by 3.0 (from npm package metadata; per locked PROJECT.md decision).
- All note keys use **sharp-canonical spelling** (matches the keys the libraries publish).
- Manifests are static `const` exports with `as const` typing — fully tree-shakable, zero runtime cost.

### `useSamplerEngine.ts` shape

```ts
export type SamplerStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface SamplerEngine {
  status: SamplerStatus
  error: string | null
  currentInstrument: Instrument | null
  loadInstrument(instrument: Instrument): Promise<void>
  playChord(notes: string[], durationBars: number, time?: Tone.Unit.Time): void
  playProgression(
    voicedChords: { notes: string[]; bars: number }[],
    tempo: number,
    onChordStart: (index: number) => void
  ): Promise<void>
  releaseAll(): void
  dispose(): void
}

export function useSamplerEngine(): SamplerEngine
```

### Pitfall handling — REQUIRED to ship

**1. iOS user-gesture (PITFALLS #1)**
- Every code path that produces audio first awaits `Tone.start()`.
- `loadInstrument()` is called from inside the Play handler (not from `useEffect`/mount).
- Test: a Safari/iOS smoke check confirms `Tone.context.state === 'running'` immediately after the first Play click.

**2. Mid-load instrument-switch abort (PITFALLS #2)**
- A monotonic `loadGeneration` counter increments on every `loadInstrument` call.
- The Promise resolved by the active sampler's `onload` callback only commits state if its captured generation matches the current generation. Stale loads dispose their sampler quietly.
- Test: switching piano → guitar mid-load resolves to the guitar sampler with no piano voices remaining.

**3. Replay pop / polyphony collision (PITFALLS #3)**
- Before every `playChord` / `playProgression` triggered as a "replay" (i.e. while a previous progression's tail may still be sounding), call `sampler.releaseAll()` and wait ~50 ms before the new `triggerAttackRelease`.
- The hook's `playProgression` exposes a "replay" code path that bakes this in; consumers don't have to remember.
- Test: 5 rapid-fire replay clicks produce no perceived doubled volume or click. (Manual ear test; the unit test asserts `releaseAll()` was called before the first `triggerAttack`.)

**4. Tone.Draw vs setState (PITFALLS #4)**
- `playProgression`'s `onChordStart` callback is scheduled via `Tone.getDraw().schedule(() => cb(index), time)` — never invoked from the raw transport callback.
- Test: an integration/smoke check verifies the highlight callback fires at audio-aligned times rather than ahead of audio.

### AudioContext lookAhead

- Inside `loadInstrument` / first `playChord`, set `Tone.getContext().lookAhead = 0.3` explicitly.
- Document the reason in a 1-line comment (matches the existing `useAudioEngine` pattern).

### Sample bytes budget

- Piano ≤ 8 MB, guitar ≤ 6 MB, combined ≤ 10 MB on initial fetch.
- Verification: DevTools network panel after first Play — record bytes, attach screenshot or copy-paste to plan SUMMARY.

### Coexistence guards

- `useSamplerEngine`'s play paths call `Tone.getTransport().stop()` and `Tone.getTransport().cancel()` before scheduling, in case the chord-player mode left the transport mid-progression. This matches the pattern in `src/hooks/useAudioEngine.ts`.
- The hook never schedules events without a fresh transport state.

### Test strategy for an audio-heavy module

Vitest cannot exercise Web Audio in node. We split testable concerns:

- **Pure logic, unit-tested:**
  - Sample manifest shape (every Instrument has baseUrl + urls; URL strings are well-formed)
  - `loadGeneration` race-abort logic (extracted into a pure helper if possible)
  - `playProgression` event-array construction (pure mapping from `(voicedChords, tempo) → Tone.Part events`)
- **Mocked-Tone, integration-tested:**
  - `loadInstrument` Promise resolves to `status: 'ready'` on success, rejects to `'error'` on failure
  - `releaseAll` is called before the first attack of a "replay" call path
  - `onChordStart` is wired through `Tone.getDraw().schedule`, not raw setState
- **Manual, smoke-tested in the Playwright browser:**
  - Audible chord on Chrome
  - Audible chord on Safari/iOS (first user gesture)
  - 5 rapid replays sound clean
  - Network panel: bytes per instrument

### Claude's Discretion

- Mock library for Tone.js in tests — `vi.mock('tone', ...)` is fine; pick a shape that mirrors the methods we actually call.
- Whether to pre-warm the alternate instrument after the first one is ready (likely no — defer until user toggles).
- The exact 50ms (or other duration) for releaseAll-before-attack — pick what sounds clean during smoke testing.

</decisions>

<specifics>
## Specific References

- **Spec:** `docs/superpowers/specs/2026-04-25-chord-recognition-trainer-design.md` §4 (audio path), §7 (error handling)
- **Project research:** `.planning/research/STACK.md` (CDN URLs, license, bundle sizes), `.planning/research/PITFALLS.md` (Tone.js + sample audio failure modes #1–4, #7, #8)
- **Phase 1 outputs to import from:**
  - `src/training/voicings.ts` — `voiceChord(chord, key, instrument, baseOctave)` returns the absolute pitch arrays this hook plays
  - `src/training/chordVocab.ts` — sharp-canonical pitches; `Chord` type
- **Existing pattern to mirror (DO NOT modify):** `src/hooks/useAudioEngine.ts` — `lookAhead = 0.3`, `Tone.getDraw().schedule`, transport stop/cancel before scheduling

## Phase exit criteria

1. `useSamplerEngine` lives in `src/hooks/useSamplerEngine.ts` and is importable.
2. Both samplers play audible chords on Chrome and Safari (manual smoke recorded).
3. All four pitfalls have explicit handling AND a unit/integration test or manual smoke entry.
4. Sample bytes within budget (recorded DevTools number).
5. Vitest suite still green (309+ tests, no regressions).
6. No modifications to `src/utils/nashville.ts`, `src/hooks/useAudioEngine.ts`, or any existing component.

</specifics>

<deferred>
## Deferred to later phases

- All UI components (Phase 4)
- Round state machine / `useTrainerState` (Phase 3)
- Sidebar entry, App wiring (Phase 5)
- Playwright end-to-end integration test (Phase 5)
- Cross-instrument hot-swap during a round — Phase 3 may revisit; Phase 2 supports `loadInstrument` calls but doesn't orchestrate during-round swaps

</deferred>

---

*Phase: 02-sampler-engine*
*Context gathered: 2026-04-26 from approved spec + research + Phase 1 locked decisions*
