import { describe, it, expect } from 'vitest'
import { generateRound } from './roundEngine'

describe('roundEngine (scaffold)', () => {
  it.todo('full roundEngine suite lands in plan 01-07')

  it('placeholder fails until plan 01-07 implements logic', () => {
    expect(() =>
      generateRound(
        {
          toggledChords: [{ degree: 'I', quality: 'maj', inversion: 0 }],
          length: 1,
          keyMode: 'fixed',
          fixedKey: 'C',
          adaptiveWeighting: false,
          allowRepeats: true,
          startOnTonic: false,
        },
        [],
        () => 0,
      ),
    ).not.toThrow()
  })
})
