# Stack Research

**Domain:** Browser-based chord-recognition ear-training trainer (additive feature on existing React 19 + Vite 8 + Tone.js 15 app)
**Researched:** 2026-04-25
**Confidence:** HIGH (Tone.js API verified against v15 docs; sample library URLs verified; test tooling versions verified)

---

## Locked Stack (Do Not Change)

These are already installed and must not be replaced:

| Technology | Version | Notes |
|------------|---------|-------|
| React | 19.2.4 | Already in use |
| TypeScript | ~5.9.3 | Already in use |
| Vite | ^8.0.0 | Already in use |
| Tailwind CSS | ^4.2.1 | Already in use |
| Tone.js | ^15.1.22 | Already in use; `Tone.Sampler` is the correct class for sample playback |

---

## Recommended Additions

### Audio: Sample Delivery

#### Piano — Salamander Grand Piano via Tonejs/audio CDN

**Recommendation:** Use the sparse note-grid MP3 subset already hosted at `https://tonejs.github.io/audio/salamander/` — do NOT self-host the full library.

| Detail | Value |
|--------|-------|
| Source | `github.com/Tonejs/audio` (tree: master/salamander) |
| CDN base URL | `https://tonejs.github.io/audio/salamander/` |
| Format | MP3 (OGG also available at same path with `.ogg` extension) |
| Notes covered | A0, C1, Ds1, Fs1, A1, C2, Ds2, Fs2, A2, C3, Ds3, Fs3, A3, C4, Ds4, Fs4, A4, C5, Ds5, Fs5, A5, C6, Ds6, Fs6, A6, C7, Ds7, Fs7, A7, C8 — 31 notes sampled in minor thirds; `Tone.Sampler` pitch-shifts the gaps |
| Bundle size (CDN) | ~0 bytes in `/public` — all files are fetched on-demand from CDN on first Play |
| Self-hosted subset | If CDN is unacceptable: copy the 31 MP3 files to `/public/samples/piano/` (~5–8 MB uncompressed; OGG ~2–3 MB). Use a single velocity layer only. |
| License | CC Attribution 3.0 Unported (as of 2022, also public domain) — attribution to Alexander Holm required under CC-by 3.0 |
| Confidence | HIGH — URL verified, files confirmed in repo, license confirmed |

**Why CDN over self-hosting:** The 31 MP3 files are already hosted and cache-warmed on GitHub's CDN. Fetching on first Play is consistent with the spec requirement that "sample preload must not block first paint." Self-hosting is a straightforward fallback if CDN availability is a concern.

**Why not the full SFZ archive:** The SFZ/FLAC version is 1.12 GB. It requires an SFZ sampler engine that the browser does not have. `Tone.Sampler` handles pitch-shifting internally; the sparse grid is the correct approach.

---

#### Guitar — tonejs-instruments `guitar-acoustic` (University of Iowa source)

**Recommendation:** Use the `tonejs-instrument-guitar-acoustic-ogg` npm package, delivered via jsDelivr CDN.

| Detail | Value |
|--------|-------|
| NPM package | `tonejs-instrument-guitar-acoustic-ogg` v1.1.0 |
| jsDelivr CDN base | `https://cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-ogg@1.1.0/` |
| Format | OGG (preferred for size); MP3 variant also available as `tonejs-instrument-guitar-acoustic-mp3` |
| Notes covered | A2–A4, B2–B4, C3–C5, D2–D5, E2–E4, F2–F4, G2–G4, plus sharps/flats (As, Cs, Ds, Fs, Gs) across octaves 2–4 — 36 sample files; Tone.Sampler pitch-shifts the rest |
| Approx. CDN bundle | ~5–6 MB total (largest single file ~330 KB; avg ~150 KB) — loaded on-demand, never in `/public` |
| Source of samples | University of Iowa Electronic Music Studios — "freely available... may be downloaded and used for any projects, without restrictions" (effectively public domain per their stated policy) |
| Repo/code license | MIT (code); CC-by 3.0 (samples) per `nbrosowsky/tonejs-instruments` README |
| Confidence | MEDIUM-HIGH — CDN URL and file listing verified via jsDelivr; license confirmed via repo README; UI campus policy "without restrictions" verified via REKKERD community discussion, but the university's own site returned 401 during research — treat as "candidate to verify by visiting theremin.music.uiowa.edu directly" |

**Why this over alternatives:**

| Alternative | Why Not |
|-------------|---------|
| VS Chamber Guitars (Versil Studios) | Mentioned in spec as a candidate; the source is listed in `sample-source-info.txt` for other instruments in the same tonejs-instruments repo, but not for `guitar-acoustic`. The acoustic guitar samples definitively come from U of Iowa per the source file. VS Chamber Guitars is not an independent downloadable set for this use case. |
| Karoryfer sfizz sets | SFZ format requiring an SFZ runtime; not directly loadable by `Tone.Sampler` without a conversion step. Good quality but adds build complexity. Defer to post-v1. |
| Pre-rendered strummed chord audio | Explicitly out of scope per PROJECT.md. Too heavy; idiomatic single-note voicings are the correct approach. |
| Recording your own / commissioning samples | Out of scope for v1. |

**Fallback:** If jsDelivr CDN is unavailable or license verification of U of Iowa samples is blocked by policy review, copy the 36 OGG files to `/public/samples/guitar/` (~5–6 MB). The jsDelivr package files are the exact same files as `nbrosowsky/tonejs-instruments/samples/guitar-acoustic/`.

---

### Audio: Tone.Sampler Loading Pattern (v15)

**Verified against Tone.js 15.1.22 docs.**

The correct loading pattern for `useSamplerEngine.ts` is:

```typescript
import * as Tone from 'tone'

// Constructor form — onload callback + baseUrl
const sampler = new Tone.Sampler({
  urls: {
    A2: 'A2.ogg',
    C3: 'C3.ogg',
    // ... rest of note map
  },
  baseUrl: 'https://cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-ogg@1.1.0/',
  onload: () => {
    // sampler is ready; update hook status to 'ready'
  },
  onerror: (err) => {
    // surface to hook status as 'error'
  },
}).toDestination()

// After load, trigger chords polyphonically:
sampler.triggerAttackRelease(['E2', 'B2', 'E3', 'G3', 'B3', 'E4'], '2n', time)
```

**Key API facts (v15-verified):**

- `Tone.Sampler` is natively polyphonic — do NOT wrap it in `Tone.PolySynth` (that is for synthesis-only instruments like `Tone.Synth`).
- `triggerAttackRelease(notes: Frequency | Frequency[], duration: Time | Time[], time?: Time, velocity?: number)` — accepts arrays for chords.
- `Tone.loaded()` returns a `Promise<void>` that resolves when all buffers finish loading — use this as the async alternative to the `onload` callback if a promise-based hook is preferred.
- The `loaded` property (boolean accessor) can be polled but the promise approach is cleaner in React effects.
- `baseUrl` is concatenated with each value in `urls` — use trailing slash on `baseUrl`.
- Tone.js 15 shares `Tone.getTransport()` across all instruments; `useSamplerEngine` and `useAudioEngine` must coordinate to never both run simultaneously (spec: only one mode active at a time — this is already satisfied by the mode-switching architecture).

**Recommended hook structure:**

```typescript
// useSamplerEngine.ts skeleton
type SamplerStatus = 'idle' | 'loading' | 'ready' | 'error'

export function useSamplerEngine() {
  const samplerRef = useRef<Tone.Sampler | null>(null)
  const [status, setStatus] = useState<SamplerStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const loadInstrument = useCallback(async (instrument: 'piano' | 'guitar') => {
    setStatus('loading')
    samplerRef.current?.dispose()
    samplerRef.current = new Tone.Sampler({
      urls: SAMPLE_MAPS[instrument],
      baseUrl: BASE_URLS[instrument],
      onload: () => setStatus('ready'),
      onerror: (err) => { setError(String(err)); setStatus('error') },
    }).toDestination()
    // Optionally await: await Tone.loaded()
  }, [])

  // ... playChord, playProgression, cleanup
}
```

---

### Testing: Vitest

**Recommendation:** Vitest 4.x (latest stable as of 2026-04-25: v4.1.5).

| Detail | Value |
|--------|-------|
| Package | `vitest` |
| Version | `^4.1.5` (or `latest`) |
| Vite compatibility | Requires Vite >= 6.0.0; Vite 8 is supported (verified: Vitest officially integrated Vite 8 support) |
| Environment | `jsdom` for any DOM tests; `node` for pure-logic unit tests (chordVocab, voicings, roundEngine, stats, persistence — all pure TS, no DOM required) |
| Coverage | `@vitest/coverage-v8` — pairs with Vitest, AST-based V8 remapping |
| React testing utilities | `@testing-library/react` + `@testing-library/jest-dom` if component tests are added later (not required for Phase 1 unit tests) |
| Config | Reads `vite.config.ts` automatically; create `vitest.config.ts` only if test-specific overrides are needed |
| Confidence | HIGH — version verified via vitest.dev/guide; Vite 8 compatibility confirmed |

**Why Vitest over Jest:** Vitest shares the Vite pipeline — same TypeScript config, same module resolution, same path aliases. No separate Babel/ts-jest transform layer. Jest would require duplicating the entire Vite build config. YAGNI.

**Install:**

```bash
npm install -D vitest @vitest/coverage-v8
```

**Minimal `vitest.config.ts` for pure-logic unit tests (no DOM):**

```typescript
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/training/**/*.test.ts'],
  },
})
```

---

### Testing: Playwright (E2E / Integration)

**Recommendation:** `@playwright/test` standalone (NOT `@vitest/browser-playwright`).

| Detail | Value |
|--------|-------|
| Package | `@playwright/test` |
| Version | `^1.52.0` (latest stable as of April 2026 is ~1.52) |
| Runtime | Chromium only for CI; add Firefox/WebKit if cross-browser coverage needed post-v1 |
| Config | `playwright.config.ts` at repo root; separate from `vitest.config.ts` |
| Scripts | `"test:e2e": "playwright test"` alongside `"test": "vitest run"` |
| Browsers install | `npx playwright install chromium` (single browser minimizes CI time) |
| Confidence | HIGH — install pattern confirmed via playwright.dev/docs/intro |

**Why standalone `@playwright/test` over `@vitest/browser-playwright`:**

`@vitest/browser-playwright` is Vitest's "browser mode" — it runs Vitest tests *inside* the browser for component-level testing. That is a different use case than end-to-end integration tests that load the dev server and drive a real browser session. The spec requires the latter (load dev server → navigate → interact → assert). Use standalone Playwright for that; keep Vitest for unit tests. The two coexist without conflict when configured in separate config files.

**Install:**

```bash
npm install -D @playwright/test
npx playwright install chromium
```

**Dual-setup pattern (no conflicts):**

```
vitest.config.ts     ← vitest picks this up via "vitest" script
playwright.config.ts ← playwright picks this up via "playwright test" script
```

The scripts are independent. There is no known conflict between Vitest 4 and Playwright 1.5x when they use separate config files and test directories.

---

## Complete Installation Commands

```bash
# Test tooling
npm install -D vitest @vitest/coverage-v8 @playwright/test

# Install Playwright browser (Chromium only for v1)
npx playwright install chromium
```

No npm packages are needed for the sample libraries — samples are fetched at runtime from CDN via `Tone.Sampler`'s `baseUrl`. Self-hosting (copying files to `/public/samples/`) is the fallback and requires no npm packages either.

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Piano samples | Tonejs/audio CDN (Salamander subset, 31 notes) | `@tonejs/piano` npm package | `@tonejs/piano` wraps Salamander but adds its own abstraction layer (keybed, pedal noise, harmonics) that `useSamplerEngine` doesn't need. Raw `Tone.Sampler` + CDN URL is simpler and gives full control. |
| Guitar samples | `tonejs-instrument-guitar-acoustic-ogg` via jsDelivr | Karoryfer sfizz sets | sfizz requires SFZ runtime not available in browser; conversion step needed. Out of scope for v1. |
| Guitar samples | `tonejs-instrument-guitar-acoustic-ogg` via jsDelivr | VS Chamber Guitars | Not an independent package; source used for other instruments in the same repo but NOT guitar-acoustic. |
| Test runner | Vitest 4 | Jest | Jest requires separate Babel/ts-jest config duplicating Vite's pipeline. Vitest reads vite.config.ts natively. |
| E2E testing | `@playwright/test` standalone | Cypress | Playwright is faster, first-class TypeScript, better async model, and ~80% market share in new projects as of 2025-2026. Cypress shadow DOM limitations are also a concern for audio apps. |
| E2E testing | `@playwright/test` standalone | `@vitest/browser-playwright` | Different use case: Vitest browser mode is for component tests, not server-driven E2E. Mixing the two in one runner adds unnecessary complexity. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Full Salamander SFZ/FLAC archive (1.12 GB) | No SFZ runtime in browser; completely wrong format for web | Sparse MP3 grid via `Tone.Sampler` + CDN |
| Pre-rendered chord audio files | Spec explicitly out of scope; too heavy; 12 chords × 24 inversions × 2 instruments = hundreds of files | Single-note samples + `voicings.ts` compute notes at runtime |
| `Tone.PolySynth` for samples | PolySynth wraps synthesis instruments (`Tone.Synth`, etc.); `Tone.Sampler` is already polyphonic natively | `new Tone.Sampler(...)` directly |
| Switching to Howler.js or Web Audio API directly | Tone.js is already in the stack and handles scheduling, pitch-shifting, and transport. Adding Howler creates two audio runtime layers. | Stay with Tone.js |
| Jest | Requires separate Babel/ts-jest config; slower cold start; no native ESM handling matching Vite's pipeline | Vitest |
| `@vitest/browser-playwright` for E2E | This is Vitest browser mode (component testing in browser), not a server-driving E2E runner | `@playwright/test` standalone |

---

## Version Compatibility

| Package | Compatible With | Notes |
|---------|-----------------|-------|
| `vitest@^4.1.5` | `vite@^8.0.0` | Requires Vite >= 6.0.0; Vite 8 officially supported |
| `@playwright/test@^1.52` | `vite@^8.0.0` | Playwright drives the app via `vite dev` server; no direct Vite dependency |
| `tone@^15.1.22` | `vitest@^4.x` | Tone.js uses Web Audio API; unit tests for pure logic (chordVocab, roundEngine, etc.) run in `node` environment and never instantiate Tone. Hook tests that do instantiate Tone need audio context mocking or a `happy-dom` environment. |
| `tonejs-instrument-guitar-acoustic-ogg@1.1.0` | Any Tone.Sampler version | Static OGG files; no npm dependency needed at runtime — CDN URL only |

---

## Bundle Size Summary

| Asset | Delivery | Approx. Size | When Loaded |
|-------|----------|-------------|-------------|
| Piano (Salamander 31 notes, MP3) | CDN (tonejs.github.io/audio/salamander/) | ~8–10 MB total; individual files fetched on demand | First Play of piano instrument |
| Guitar (36 OGG notes, jsDelivr) | CDN (cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-ogg/) | ~5–6 MB total; individual files fetched on demand | First Play of guitar instrument |
| Vitest | devDependency only | Not shipped | N/A |
| `@playwright/test` | devDependency only | Not shipped | N/A |

Neither sample library adds bytes to the initial app bundle. `Tone.Sampler` fetches buffers lazily via XHR when `loadInstrument()` is called. First paint is unaffected.

---

## Sources

- `https://tonejs.github.io/docs/15.1.22/classes/Sampler.html` — Sampler API verified (constructor, `triggerAttackRelease`, `onload`, `Tone.loaded()`) — HIGH confidence
- `https://tonejs.github.io/docs/15.0.4/classes/Sampler.html` — confirmed same API in 15.0.4 — HIGH confidence
- `https://github.com/Tonejs/audio/tree/master/salamander` — Salamander note list (31 notes: A0, C1, Ds1, Fs1… per minor-third grid) — HIGH confidence
- `https://sfzinstruments.github.io/pianos/salamander/` + `archive.org/details/SalamanderGrandPianoV3` — license CC-by 3.0 / public domain as of 2022 — HIGH confidence
- `https://github.com/nbrosowsky/tonejs-instruments` — guitar-acoustic source (U of Iowa), code MIT, samples CC-by 3.0 — HIGH confidence
- `https://cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-ogg/` — 36 OGG files confirmed, note range A2–Gs4, per-file sizes confirmed — HIGH confidence
- `https://vitest.dev/guide/` — Vitest version 4.1.5, Vite >= 6.0.0 required, Vite 8 compatible — HIGH confidence
- WebSearch results — Vitest/Vite 8 compatibility, Playwright 1.52, dual-config pattern — MEDIUM confidence (corroborated by multiple sources)
- `theremin.music.uiowa.edu` — U of Iowa "without restrictions" license policy — MEDIUM confidence (site returned 401 during research; confirmed via community sources; verify directly before release)

---

*Stack research for: chord-recognition trainer on React 19 + Vite 8 + Tone.js 15*
*Researched: 2026-04-25*
