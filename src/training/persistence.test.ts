import { describe, it, expect } from 'vitest'
import { STORAGE_KEY, CURRENT_VERSION } from './persistence'

describe('persistence (scaffold)', () => {
  it('STORAGE_KEY is the stable key (no version in key name)', () => {
    expect(STORAGE_KEY).toBe('jam-buddy.trainer')
  })

  it('CURRENT_VERSION is 1', () => {
    expect(CURRENT_VERSION).toBe(1)
  })

  it.todo('full persistence suite lands in plan 01-06')
})
