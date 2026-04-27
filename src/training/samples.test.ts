import { describe, it, expect } from 'vitest'
import {
  SAMPLE_MANIFESTS,
  GUITAR_MP3_MANIFEST,
  pickInstrumentManifest,
} from './samples'
import type { Instrument } from './samples'

describe('SAMPLE_MANIFESTS — manifest existence', () => {
  it('has piano and guitar entries', () => {
    expect(SAMPLE_MANIFESTS.piano).toBeDefined()
    expect(SAMPLE_MANIFESTS.guitar).toBeDefined()
  })

  it('each manifest has the correct instrument field', () => {
    expect(SAMPLE_MANIFESTS.piano.instrument).toBe('piano')
    expect(SAMPLE_MANIFESTS.guitar.instrument).toBe('guitar')
  })
})

describe('SAMPLE_MANIFESTS — baseUrl shape', () => {
  const instruments: Instrument[] = ['piano', 'guitar']

  it.each(instruments)('%s baseUrl is non-empty and ends with "/"', (instrument) => {
    const { baseUrl } = SAMPLE_MANIFESTS[instrument]
    expect(baseUrl).toBeTruthy()
    expect(baseUrl.endsWith('/')).toBe(true)
  })
})

describe('SAMPLE_MANIFESTS — url count', () => {
  it('piano has exactly 30 entries (Salamander minor-third grid A0..C8, verified 2026-04-25)', () => {
    expect(Object.keys(SAMPLE_MANIFESTS.piano.urls).length).toBe(30)
  })

  it('guitar has exactly 37 entries (verified jsDelivr listing 2026-04-25)', () => {
    expect(Object.keys(SAMPLE_MANIFESTS.guitar.urls).length).toBe(37)
  })
})

describe('SAMPLE_MANIFESTS — key format (sharp-canonical pitch strings)', () => {
  const sharpCanonicalKey = /^[A-G]#?\d$/

  it('all piano keys match sharp-canonical regex', () => {
    for (const key of Object.keys(SAMPLE_MANIFESTS.piano.urls)) {
      expect(key, `piano key "${key}" should match ${sharpCanonicalKey}`).toMatch(sharpCanonicalKey)
    }
  })

  it('all guitar keys match sharp-canonical regex', () => {
    for (const key of Object.keys(SAMPLE_MANIFESTS.guitar.urls)) {
      expect(key, `guitar key "${key}" should match ${sharpCanonicalKey}`).toMatch(sharpCanonicalKey)
    }
  })
})

describe('SAMPLE_MANIFESTS — value format (relative filenames)', () => {
  it('all piano values are non-empty, spaceless, non-slash-prefixed .mp3 filenames', () => {
    for (const [key, value] of Object.entries(SAMPLE_MANIFESTS.piano.urls)) {
      expect(value, `piano url for "${key}"`).toBeTruthy()
      expect(value, `piano url for "${key}" has no spaces`).not.toContain(' ')
      expect(value, `piano url for "${key}" has no leading slash`).not.toMatch(/^\//)
      expect(value, `piano url for "${key}" has no protocol`).not.toMatch(/^https?:\/\//)
      expect(value, `piano url for "${key}" ends in .mp3`).toMatch(/\.mp3$/)
    }
  })

  it('all guitar values are non-empty, spaceless, non-slash-prefixed .ogg filenames', () => {
    for (const [key, value] of Object.entries(SAMPLE_MANIFESTS.guitar.urls)) {
      expect(value, `guitar url for "${key}"`).toBeTruthy()
      expect(value, `guitar url for "${key}" has no spaces`).not.toContain(' ')
      expect(value, `guitar url for "${key}" has no leading slash`).not.toMatch(/^\//)
      expect(value, `guitar url for "${key}" has no protocol`).not.toMatch(/^https?:\/\//)
      expect(value, `guitar url for "${key}" ends in .ogg`).toMatch(/\.ogg$/)
    }
  })
})

describe('SAMPLE_MANIFESTS — URL syntactic validity', () => {
  it('all piano baseUrl + value forms a parseable URL', () => {
    const { baseUrl, urls } = SAMPLE_MANIFESTS.piano
    for (const [key, value] of Object.entries(urls)) {
      expect(
        () => new URL(value, baseUrl),
        `piano: new URL("${value}", "${baseUrl}") for key "${key}" should not throw`
      ).not.toThrow()
    }
  })

  it('all guitar baseUrl + value forms a parseable URL', () => {
    const { baseUrl, urls } = SAMPLE_MANIFESTS.guitar
    for (const [key, value] of Object.entries(urls)) {
      expect(
        () => new URL(value, baseUrl),
        `guitar: new URL("${value}", "${baseUrl}") for key "${key}" should not throw`
      ).not.toThrow()
    }
  })
})

describe('SAMPLE_MANIFESTS — licenseNote', () => {
  const instruments: Instrument[] = ['piano', 'guitar']

  it.each(instruments)('%s licenseNote is non-empty and mentions a known license term', (instrument) => {
    const { licenseNote } = SAMPLE_MANIFESTS[instrument]
    expect(licenseNote).toBeTruthy()
    const licenseTerms = /CC|public domain|MIT/i
    expect(licenseNote, `${instrument} licenseNote should mention CC, public domain, or MIT`).toMatch(licenseTerms)
  })
})

// ---------------------------------------------------------------------------
// pickInstrumentManifest — DP-2 Safari MP3 fallback selector (Plan 05-02)
//
// Real Safari/WebKit cannot decode Vorbis OGG. The selector returns the MP3
// guitar manifest on Safari user-agents and the OGG manifest everywhere else.
// Piano is unaffected (already MP3 by default).
// ---------------------------------------------------------------------------

const SAFARI_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
const CHROME_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const FIREFOX_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:121.0) Gecko/20100101 Firefox/121.0'
const WEBKIT_PLAYWRIGHT_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'

describe('pickInstrumentManifest', () => {
  it('returns the existing piano manifest unchanged on Safari (piano is already MP3)', () => {
    expect(pickInstrumentManifest('piano', SAFARI_UA)).toBe(SAMPLE_MANIFESTS.piano)
  })

  it('returns the existing piano manifest on Chrome (path-independent)', () => {
    expect(pickInstrumentManifest('piano', CHROME_UA)).toBe(SAMPLE_MANIFESTS.piano)
  })

  it('returns the OGG guitar manifest on Chrome', () => {
    const m = pickInstrumentManifest('guitar', CHROME_UA)
    expect(m.baseUrl).toContain('guitar-acoustic-ogg')
    for (const value of Object.values(m.urls)) {
      expect(value).toMatch(/\.ogg$/)
    }
  })

  it('returns the OGG guitar manifest on Firefox', () => {
    const m = pickInstrumentManifest('guitar', FIREFOX_UA)
    expect(m.baseUrl).toContain('guitar-acoustic-ogg')
    for (const value of Object.values(m.urls)) {
      expect(value).toMatch(/\.ogg$/)
    }
  })

  it('returns the MP3 guitar manifest on Safari', () => {
    const m = pickInstrumentManifest('guitar', SAFARI_UA)
    expect(m.baseUrl).toContain('guitar-acoustic-mp3@1.1.2')
    for (const value of Object.values(m.urls)) {
      expect(value).toMatch(/\.mp3$/)
    }
    expect(Object.keys(m.urls).length).toBe(37)
  })

  it('returns the MP3 guitar manifest on the headless WebKit Playwright UA', () => {
    const m = pickInstrumentManifest('guitar', WEBKIT_PLAYWRIGHT_UA)
    expect(m.baseUrl).toContain('guitar-acoustic-mp3')
    expect(m).toBe(GUITAR_MP3_MANIFEST)
  })

  it('GUITAR_MP3_MANIFEST.urls has the same 37 keys as SAMPLE_MANIFESTS.guitar.urls (no key drift)', () => {
    const oggKeys = new Set(Object.keys(SAMPLE_MANIFESTS.guitar.urls))
    const mp3Keys = new Set(Object.keys(GUITAR_MP3_MANIFEST.urls))
    expect(mp3Keys.size).toBe(37)
    expect(oggKeys.size).toBe(37)
    // Set equality
    for (const k of oggKeys) expect(mp3Keys.has(k)).toBe(true)
    for (const k of mp3Keys) expect(oggKeys.has(k)).toBe(true)
  })

  it('default UA arg (no second argument) returns a guitar manifest with the expected shape', () => {
    // navigator may or may not be defined in vitest's node env; the function
    // must not throw and must return a manifest with the guitar shape.
    const m = pickInstrumentManifest('guitar')
    expect(m.instrument).toBe('guitar')
    expect(m.baseUrl).toMatch(/guitar-acoustic-(ogg|mp3)/)
    expect(Object.keys(m.urls).length).toBe(37)
  })
})
