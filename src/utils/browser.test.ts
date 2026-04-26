import { describe, it, expect, afterEach, vi } from 'vitest'
import { isSafari } from './browser'

const SAFARI_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'
const CHROME_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const EDGE_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0'
const FIREFOX_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:120.0) Gecko/20100101 Firefox/120.0'

describe('isSafari', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns true for a real Safari user-agent string', () => {
    vi.stubGlobal('navigator', { userAgent: SAFARI_UA })
    expect(isSafari()).toBe(true)
  })

  it('returns false for a Chrome user-agent string (UA contains "Safari" but also "Chrome")', () => {
    vi.stubGlobal('navigator', { userAgent: CHROME_UA })
    expect(isSafari()).toBe(false)
  })

  it('returns false for an Edge user-agent string (UA contains "Edg")', () => {
    vi.stubGlobal('navigator', { userAgent: EDGE_UA })
    expect(isSafari()).toBe(false)
  })

  it('returns false for a Firefox user-agent string', () => {
    vi.stubGlobal('navigator', { userAgent: FIREFOX_UA })
    expect(isSafari()).toBe(false)
  })

  it('returns false (does not throw) when navigator is undefined', () => {
    vi.stubGlobal('navigator', undefined)
    expect(isSafari()).toBe(false)
  })
})
