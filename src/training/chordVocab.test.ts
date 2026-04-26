import { describe, it, expect } from 'vitest'
import { CHROMATIC_NOTES, validateChord } from './chordVocab'

describe('chordVocab (scaffold)', () => {
  it('CHROMATIC_NOTES is sharp-canonical', () => {
    expect(CHROMATIC_NOTES).toEqual(['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'])
  })

  it.todo('full chordVocab suite lands in plan 01-02')

  it('placeholder fails until plan 01-02 implements logic', () => {
    expect(() => validateChord({ degree: 'I', quality: 'maj', inversion: 0 })).not.toThrow()
  })
})
