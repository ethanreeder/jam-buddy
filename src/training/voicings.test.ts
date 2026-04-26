import { describe, it, expect } from 'vitest'
import { voicePianoChord } from './voicings'

describe('voicings (scaffold)', () => {
  it.todo('full voicings suite lands in plan 01-03')

  it('placeholder fails until plan 01-03 implements logic', () => {
    expect(() => voicePianoChord({ degree: 'I', quality: 'maj', inversion: 0 }, 'C', 3)).not.toThrow()
  })
})
