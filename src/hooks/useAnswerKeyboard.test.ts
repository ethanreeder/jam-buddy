// src/hooks/useAnswerKeyboard.test.ts — Plan 06-4 Item 3.
//
// Unit-tests the pure mapping helper `resolveKeystrokeToDegree`.
// Component-level integration (form-guard, 'b' prefix state machine, Enter,
// resolution to Chord, no-op when not toggled) is exercised in
// src/components/trainer/AnswerGrid.test.tsx — this file just nails down the
// pure mapping table.

import { describe, it, expect } from 'vitest'
import { resolveKeystrokeToDegree } from './useAnswerKeyboard'

// Use a plain object (KeystrokeShape) rather than a real KeyboardEvent — this
// test file runs under the `unit` project (Node environment) where the DOM
// KeyboardEvent constructor is not available.
function ev(opts: { code?: string; shiftKey?: boolean } = {}): { code: string; shiftKey: boolean } {
  return {
    code: opts.code ?? '',
    shiftKey: opts.shiftKey === true,
  }
}

describe('resolveKeystrokeToDegree (plain digits)', () => {
  it('maps Digit1..Digit7 → major-key diatonic degrees', () => {
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit1' }), false)).toBe('I')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit2' }), false)).toBe('ii')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit3' }), false)).toBe('iii')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit4' }), false)).toBe('IV')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit5' }), false)).toBe('V')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit6' }), false)).toBe('vi')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit7' }), false)).toBe('vii°')
  })

  it('ignores Digit0/Digit8/Digit9', () => {
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit0' }), false)).toBeNull()
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit8' }), false)).toBeNull()
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit9' }), false)).toBeNull()
  })

  it('ignores non-digit codes', () => {
    expect(resolveKeystrokeToDegree(ev({ code: 'KeyR' }), false)).toBeNull()
    expect(resolveKeystrokeToDegree(ev({ code: 'Enter' }), false)).toBeNull()
  })
})

describe('resolveKeystrokeToDegree (Shift + digits)', () => {
  it('maps Shift+Digit1..7 → inverse-quality degrees', () => {
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit1', shiftKey: true }), false)).toBe('i')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit2', shiftKey: true }), false)).toBe('II')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit3', shiftKey: true }), false)).toBe('III')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit4', shiftKey: true }), false)).toBe('iv')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit5', shiftKey: true }), false)).toBe('v')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit6', shiftKey: true }), false)).toBe('VI')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit7', shiftKey: true }), false)).toBe('VII')
  })
})

describe('resolveKeystrokeToDegree (flat prefix armed)', () => {
  it('Digit2/3/6/7 → bII / bIII / bVI / bVII when flatArmed', () => {
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit2' }), true)).toBe('bII')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit3' }), true)).toBe('bIII')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit6' }), true)).toBe('bVI')
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit7' }), true)).toBe('bVII')
  })

  it('Digit1/4/5 → null when flatArmed (no flat degree exists)', () => {
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit1' }), true)).toBeNull()
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit4' }), true)).toBeNull()
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit5' }), true)).toBeNull()
  })

  it('flatArmed ignores Shift modifier (flat-bVII is unaffected by shift)', () => {
    expect(resolveKeystrokeToDegree(ev({ code: 'Digit7', shiftKey: true }), true)).toBe('bVII')
  })
})
