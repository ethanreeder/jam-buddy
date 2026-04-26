import { describe, it, expect } from 'vitest'
import { SAMPLE_MANIFESTS } from './samples'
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
