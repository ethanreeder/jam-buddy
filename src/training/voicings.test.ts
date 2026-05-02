// src/training/voicings.test.ts — TC-VOICE-01..09
// Plan 01-03: Voicings suite with strictly-ascending-MIDI invariant

import { describe, it, expect } from 'vitest'
import { MAX_INVERSION } from './chordVocab'
import type { Quality, Inversion } from './chordVocab'
import {
  voiceChord,
  voicePianoChord,
  voiceGuitarChord,
  pitchToMidi,
  midiToPitch,
  fitToKeyboard,
  PIANO_RANGE,
} from './voicings'

// ─── Build parameterized quality × inversion pairs ────────────────────────────

type QIPair = { quality: Quality; inversion: Inversion }

/**
 * Map each quality to a compatible degree for use in parameterized tests.
 * Must be a degree that DEGREE_ALLOWED_QUALITIES accepts for this quality.
 */
const QUALITY_TEST_DEGREE: Record<Quality, string> = {
  // Major-context qualities → degree I
  maj:        'I',
  maj7:       'I',
  dom7:       'V',
  dom7sus4:   'I',
  sus2:       'I',
  sus4:       'I',
  add9:       'I',
  maj9:       'I',
  dom9:       'V',
  dom13:      'V',
  aug:        'I',
  // Minor-context qualities → degree ii
  min:        'ii',
  min7:       'ii',
  m7b5:       'ii',
  min9:       'ii',
  // Diminished qualities → degree vii°
  dim:        'vii°',
  dim7:       'vii°',
}

const QUALITY_INVERSION_PAIRS: QIPair[] = []
for (const q of Object.keys(MAX_INVERSION) as Quality[]) {
  const maxInv = MAX_INVERSION[q]
  for (let inv = 0; inv <= maxInv; inv++) {
    QUALITY_INVERSION_PAIRS.push({ quality: q, inversion: inv as Inversion })
  }
}

// ─── Helper: assert strictly ascending MIDI ───────────────────────────────────

function assertStrictlyAscending(pitches: string[], label: string): void {
  const midis = pitches.map(pitchToMidi)
  for (let i = 1; i < midis.length; i++) {
    expect(midis[i], `${label}: midi[${i}]=${midis[i]} should be > midi[${i-1}]=${midis[i-1]}`).toBeGreaterThan(midis[i - 1])
  }
}

// ─── TC-VOICE-01: Piano strictly-ascending-MIDI invariant (all quality × inversion) ─

describe('TC-VOICE-01: voicePianoChord is strictly ascending in MIDI for all quality × inversion', () => {
  it.each(QUALITY_INVERSION_PAIRS)(
    'piano quality=$quality inversion=$inversion',
    ({ quality, inversion }) => {
      const degree = QUALITY_TEST_DEGREE[quality] as Parameters<typeof voicePianoChord>[0]['degree']
      const pitches = voicePianoChord({ degree, quality, inversion }, 'C', 3)
      assertStrictlyAscending(pitches, `piano C key quality=${quality} inv=${inversion}`)
    }
  )
})

// ─── TC-VOICE-02: C major root position exact pitches ─────────────────────────

describe('TC-VOICE-02: C major root position', () => {
  it('voicePianoChord I maj inv=0 in C key baseOctave=3 → [C3,E3,G3]', () => {
    expect(voicePianoChord({ degree: 'I', quality: 'maj', inversion: 0 }, 'C', 3)).toEqual(['C3', 'E3', 'G3'])
  })
})

// ─── TC-VOICE-03: G7 all 4 inversions in C key baseOctave=3 ──────────────────

describe('TC-VOICE-03: G7 (V dom7) all inversions in C key', () => {
  it('inv 0 → [G3,B3,D4,F4]', () => {
    expect(voicePianoChord({ degree: 'V', quality: 'dom7', inversion: 0 }, 'C', 3)).toEqual(['G3', 'B3', 'D4', 'F4'])
  })
  it('inv 1 → [B3,D4,F4,G4]', () => {
    expect(voicePianoChord({ degree: 'V', quality: 'dom7', inversion: 1 }, 'C', 3)).toEqual(['B3', 'D4', 'F4', 'G4'])
  })
  it('inv 2 → [D3,F3,G3,B3]', () => {
    expect(voicePianoChord({ degree: 'V', quality: 'dom7', inversion: 2 }, 'C', 3)).toEqual(['D3', 'F3', 'G3', 'B3'])
  })
  it('inv 3 → [F3,G3,B3,D4]', () => {
    expect(voicePianoChord({ degree: 'V', quality: 'dom7', inversion: 3 }, 'C', 3)).toEqual(['F3', 'G3', 'B3', 'D4'])
  })
})

// ─── TC-VOICE-04: Dm7b5 all 4 inversions in C key — sharp spelling only ──────

describe('TC-VOICE-04: Dm7b5 (ii m7b5) all inversions in C key — sharp only, never Ab', () => {
  it('inv 0 → [D3,F3,G#3,C4]', () => {
    expect(voicePianoChord({ degree: 'ii', quality: 'm7b5', inversion: 0 }, 'C', 3)).toEqual(['D3', 'F3', 'G#3', 'C4'])
  })
  it('inv 1 → [F3,G#3,C4,D4]', () => {
    expect(voicePianoChord({ degree: 'ii', quality: 'm7b5', inversion: 1 }, 'C', 3)).toEqual(['F3', 'G#3', 'C4', 'D4'])
  })
  it('inv 2 → [G#3,C4,D4,F4]', () => {
    expect(voicePianoChord({ degree: 'ii', quality: 'm7b5', inversion: 2 }, 'C', 3)).toEqual(['G#3', 'C4', 'D4', 'F4'])
  })
  it('inv 3 → [C3,D3,F3,G#3]', () => {
    expect(voicePianoChord({ degree: 'ii', quality: 'm7b5', inversion: 3 }, 'C', 3)).toEqual(['C3', 'D3', 'F3', 'G#3'])
  })
  it('no Ab in any inversion', () => {
    for (let inv = 0; inv <= 3; inv++) {
      const pitches = voicePianoChord({ degree: 'ii', quality: 'm7b5', inversion: inv as Inversion }, 'C', 3)
      expect(pitches.some(p => p.startsWith('Ab'))).toBe(false)
    }
  })
})

// ─── TC-VOICE-05: Guitar strictly-ascending-MIDI invariant (all quality × inversion × keys) ─

const GUITAR_TEST_KEYS = ['C', 'F', 'A#', 'G#'] as const

describe('TC-VOICE-05: voiceGuitarChord is strictly ascending in MIDI for all quality × inversion × keys', () => {
  it.each(QUALITY_INVERSION_PAIRS)(
    'guitar quality=$quality inversion=$inversion',
    ({ quality, inversion }) => {
      const degree = QUALITY_TEST_DEGREE[quality] as Parameters<typeof voiceGuitarChord>[0]['degree']
      for (const key of GUITAR_TEST_KEYS) {
        const pitches = voiceGuitarChord({ degree, quality, inversion }, key)
        assertStrictlyAscending(pitches, `guitar key=${key} quality=${quality} inv=${inversion}`)
      }
    }
  )
})

// ─── TC-VOICE-06: Guitar stays within GUITAR_RANGE [E2..A4] (MIDI 40..69) ────

describe('TC-VOICE-06: voiceGuitarChord MIDI values stay within [40..69]', () => {
  it.each(QUALITY_INVERSION_PAIRS)(
    'guitar range quality=$quality inversion=$inversion',
    ({ quality, inversion }) => {
      const degree = QUALITY_TEST_DEGREE[quality] as Parameters<typeof voiceGuitarChord>[0]['degree']
      for (const key of GUITAR_TEST_KEYS) {
        const pitches = voiceGuitarChord({ degree, quality, inversion }, key)
        const midis = pitches.map(pitchToMidi)
        expect(Math.min(...midis), `key=${key} quality=${quality} inv=${inversion}: min midi`).toBeGreaterThanOrEqual(40)
        expect(Math.max(...midis), `key=${key} quality=${quality} inv=${inversion}: max midi`).toBeLessThanOrEqual(69)
      }
    }
  )
})

// ─── TC-VOICE-07: C major root guitar voicing — open-C 6-voice shape ─────────

describe('TC-VOICE-07: C major root guitar voicing is idiomatic open-C shape', () => {
  it('voiceGuitarChord I maj inv=0 in C key → [E2,C3,E3,G3,C4,E4]', () => {
    expect(voiceGuitarChord({ degree: 'I', quality: 'maj', inversion: 0 }, 'C')).toEqual(['E2', 'C3', 'E3', 'G3', 'C4', 'E4'])
  })
})

// ─── TC-VOICE-08: voiceChord dispatches to piano/guitar correctly ─────────────

describe('TC-VOICE-08: voiceChord dispatches to piano/guitar based on instrument', () => {
  it('instrument=piano matches voicePianoChord', () => {
    const chord = { degree: 'I' as const, quality: 'maj' as const, inversion: 0 as const }
    expect(voiceChord(chord, 'C', 'piano', 3)).toEqual(voicePianoChord(chord, 'C', 3))
  })
  it('instrument=guitar matches voiceGuitarChord', () => {
    const chord = { degree: 'I' as const, quality: 'maj' as const, inversion: 0 as const }
    expect(voiceChord(chord, 'C', 'guitar', 3)).toEqual(voiceGuitarChord(chord, 'C'))
  })
  it('unknown instrument throws', () => {
    const chord = { degree: 'I' as const, quality: 'maj' as const, inversion: 0 as const }
    expect(() => voiceChord(chord, 'C', 'banjo' as never, 3)).toThrow('Unsupported instrument')
  })
})

// ─── TC-VOICE-09: voicePianoChord propagates errors from chordIntervalsFromRoot ─

describe('TC-VOICE-09: voicePianoChord propagates invalid inversion error', () => {
  it('inversion 3 on triad (maj) throws', () => {
    expect(() => voicePianoChord({ degree: 'I', quality: 'maj', inversion: 3 }, 'C', 3)).toThrow()
  })
})

// ─── TC-VOICE-10: fitToKeyboard (Plan 06-2 Item 4) ────────────────────────────

describe('TC-VOICE-10: fitToKeyboard 88-key range coercion', () => {
  it('PIANO_RANGE constants are A0..C8 (MIDI 21..108)', () => {
    expect(PIANO_RANGE.min).toBe(21)
    expect(PIANO_RANGE.max).toBe(108)
  })

  it('throws on empty input', () => {
    expect(() => fitToKeyboard([])).toThrow(/empty input/i)
  })

  it('passes through unchanged when all pitches are within range', () => {
    const inRange = ['C3', 'E3', 'G3'] // MIDI [48,52,55]
    expect(fitToKeyboard(inRange)).toEqual(inRange)
  })

  it('passes through unchanged when max is exactly C8 (MIDI 108)', () => {
    // C8 = MIDI 108; lower notes derived ≤ 108
    const atMax = ['C5', 'E5', 'C8'] // MIDI [72,76,108]
    expect(fitToKeyboard(atMax)).toEqual(atMax)
  })

  it('transposes down once when max is C#8 (MIDI 109)', () => {
    // [97,101,109] → [85,89,97] = [C#6,F6,C#7]
    const oneOver = [midiToPitch(97), midiToPitch(101), midiToPitch(109)]
    const fitted = fitToKeyboard(oneOver)
    expect(fitted.map(pitchToMidi)).toEqual([85, 89, 97])
  })

  it('transposes down multiple times when far above C8', () => {
    // Start at [120, 124, 127] (way above C8) → after one shift [108,112,115] still over (115>108)
    // → after second shift [96,100,103] all <=108 ✓
    const farOver = [midiToPitch(120), midiToPitch(124), midiToPitch(127)]
    const fitted = fitToKeyboard(farOver)
    const midis = fitted.map(pitchToMidi)
    expect(Math.max(...midis)).toBeLessThanOrEqual(108)
    expect(midis).toEqual([96, 100, 103])
  })

  it('preserves intervallic shape (relative semitone differences) across the transpose', () => {
    const original = [midiToPitch(110), midiToPitch(114), midiToPitch(120)]
    const origMidis = original.map(pitchToMidi)
    const fitted = fitToKeyboard(original)
    const fittedMidis = fitted.map(pitchToMidi)
    // Each adjacent diff is preserved
    for (let i = 1; i < origMidis.length; i++) {
      expect(fittedMidis[i] - fittedMidis[i - 1]).toBe(origMidis[i] - origMidis[i - 1])
    }
  })

  it('preserves strictly-ascending invariant after fitting', () => {
    const original = [midiToPitch(100), midiToPitch(104), midiToPitch(110)]
    const fitted = fitToKeyboard(original)
    const midis = fitted.map(pitchToMidi)
    for (let i = 1; i < midis.length; i++) {
      expect(midis[i]).toBeGreaterThan(midis[i - 1])
    }
  })

  it('throws explicitly when fitted result would fall below A0 (chord span > 88 semitones)', () => {
    // 21 + 12 = 33 = A1, top at 33 + 88 = 121. Chord [33, 121] spans 88 semitones,
    // so high note 121 > 108 → shift down 12 → [21, 109], still over → shift again → [9, 97],
    // now min=9 < 21 → throw.
    expect(() => fitToKeyboard([midiToPitch(33), midiToPitch(121)])).toThrow(/below A0/i)
  })
})

// ─── TC-VOICE-11: voiceChord applies fitToKeyboard for piano (Plan 06-2 Item 4) ─

describe('TC-VOICE-11: voiceChord wraps voicings with fitToKeyboard', () => {
  it('high baseOctave that produces in-range output is unaffected', () => {
    // baseOctave=5, C maj inv 0 → [C5,E5,G5] = [72,76,79], all within [21..108]
    const result = voiceChord({ degree: 'I', quality: 'maj', inversion: 0 }, 'C', 'piano', 5)
    expect(result.map(pitchToMidi).every(m => m <= 108 && m >= 21)).toBe(true)
  })

  it('extreme baseOctave that pushes above C8 gets coerced down to fit', () => {
    // baseOctave=8, C maj inv 0 root @ MIDI 108 (C8). Triad → [108, 112, 115] — 115 > 108
    // → fitToKeyboard transposes down 12 → [96, 100, 103] = [C7, E7, G7]
    const result = voiceChord({ degree: 'I', quality: 'maj', inversion: 0 }, 'C', 'piano', 8)
    const midis = result.map(pitchToMidi)
    expect(Math.max(...midis)).toBeLessThanOrEqual(108)
    expect(Math.min(...midis)).toBeGreaterThanOrEqual(21)
  })

  it('guitar voicings remain within E2..A4 (fitToKeyboard is no-op for guitar)', () => {
    // Guitar's clamp range [40..69] is well below C8, so fitToKeyboard never fires.
    const chord = { degree: 'I' as const, quality: 'maj' as const, inversion: 0 as const }
    const result = voiceChord(chord, 'C', 'guitar', 4)
    expect(result).toEqual(['E2', 'C3', 'E3', 'G3', 'C4', 'E4'])
  })
})
