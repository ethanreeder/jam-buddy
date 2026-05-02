// src/training/voicings.ts — Piano and guitar voicings (plan 01-03)
// Pure functions over the chord vocabulary. No audio dependencies.
//
// GUITAR_RANGE is locked to E2..A4 (MIDI 40..69) to match the actual OGG sample
// manifest. REQUIREMENTS.md VOICE-03 says "A2-A4" but the spec example for C
// major root position is [E2,C3,E3,G3,C4,E4] — reconciling REQUIREMENTS.md
// wording is a Phase-2 concern.

import {
  CHROMATIC_NOTES,
  INTERVALS_BY_QUALITY,
  chordRootPitch,
  chordIntervalsFromRoot,
  validateChord,
} from './chordVocab'
import type { Chord, Quality, Inversion } from './chordVocab'

// ─── Instrument type ──────────────────────────────────────────────────────────

export type Instrument = 'piano' | 'guitar'

// ─── MIDI helpers (the ONLY place MIDI math lives) ────────────────────────────

/**
 * Convert a MIDI number to a sharp-canonical pitch string.
 * MIDI 48 = C3, MIDI 60 = C4, MIDI 69 = A4.
 */
export function midiToPitch(midi: number): string {
  const octave = Math.floor(midi / 12) - 1
  const noteIndex = midi % 12
  return `${CHROMATIC_NOTES[noteIndex]}${octave}`
}

/**
 * Convert a sharp-canonical pitch string to a MIDI number.
 * Throws on invalid format or unknown note name.
 */
export function pitchToMidi(pitch: string): number {
  const match = pitch.match(/^([A-G]#?)(-?\d+)$/)
  if (!match) {
    throw new Error(`Invalid pitch string: "${pitch}"`)
  }
  const noteName = match[1]
  const octave = parseInt(match[2], 10)
  const noteIndex = CHROMATIC_NOTES.indexOf(noteName as typeof CHROMATIC_NOTES[number])
  if (noteIndex === -1) {
    throw new Error(`Unknown note name: "${noteName}" in pitch "${pitch}"`)
  }
  return (octave + 1) * 12 + noteIndex
}

// ─── Guitar range constant ────────────────────────────────────────────────────

/**
 * Locked sample range for guitar voicings.
 * E2 (MIDI 40) to A4 (MIDI 69) — matches actual OGG manifest.
 * Note: REQUIREMENTS.md VOICE-03 says "A2-A4"; spec open-C example uses E2.
 * This constant locks the implementation to the manifest. Reconcile in Phase 2.
 */
export const GUITAR_RANGE = { min: 40, max: 69 } as const

// ─── 88-key piano range (Plan 06-2 Item 4) ────────────────────────────────────

/**
 * Standard 88-key piano range:
 *   A0 (MIDI 21) … C8 (MIDI 108)
 * Used by `fitToKeyboard` to coerce a piano voicing back into the playable
 * range when a high baseOctave + extension/inversion has pushed it above C8.
 */
export const PIANO_RANGE = { min: 21, max: 108 } as const

// ─── Guitar recipes ───────────────────────────────────────────────────────────

/**
 * GUITAR_RECIPES: semitone offsets from chord root (C-root reference at MIDI 48 = C3).
 * Each recipe is ordered as originally designed; clamping+dedup+sort happens at runtime.
 *
 * Recipe design rules:
 *   1. Offsets are relative to chord root at C3 (MIDI 48).
 *   2. After transposing to any root and clamping to [40..69], sorted dedup must be
 *      strictly ascending (no recipe should collapse to a single pitch).
 *   3. Open-C major root shape is spec-locked: [-8,0,4,7,12,16] = [E2,C3,E3,G3,C4,E4].
 *      For keys beyond F (delta>5), clamping produces dedup, reducing voice count —
 *      this is acceptable; TC-VOICE-07 only asserts the C-key result.
 */
export const GUITAR_RECIPES: Record<Quality, Partial<Record<Inversion, number[]>>> = {
  // ── Triads ──────────────────────────────────────────────────────────────────

  // maj: open-C 6-string shape for inv 0; 4-voice shapes for inv 1/2
  // inv 0: C → [E2,C3,E3,G3,C4,E4]; dedup fires for high keys but stays in range
  maj: {
    0: [-8, 0, 4, 7, 12, 16],   // E2,C3,E3,G3,C4,E4  (open-C shape, spec-locked)
    1: [4, 7, 12, 16, 19],      // E3,G3,C4,E4,G4  (3rd in bass)
    2: [7, 12, 16, 19, 24],     // G3,C4,E4,G4,C5→clamp  (5th in bass)
  },

  // min: minor triad
  min: {
    0: [0, 3, 7, 12, 15],       // C3,D#3,G3,C4,D#4
    1: [3, 7, 12, 15, 19],      // D#3,G3,C4,D#4,G4
    2: [7, 12, 15, 19, 24],     // G3,C4,D#4,G4,C5→clamp
  },

  // dim: diminished triad
  dim: {
    0: [0, 3, 6, 12, 15],       // C3,D#3,F#3,C4,D#4
    1: [3, 6, 12, 15, 18],      // D#3,F#3,C4,D#4,F#4
    2: [6, 12, 15, 18, 21],     // F#3,C4,D#4,F#4,A4
  },

  // aug: augmented triad — symmetric
  aug: {
    0: [0, 4, 8, 12, 16],       // C3,E3,G#3,C4,E4
    1: [4, 8, 12, 16, 20],      // E3,G#3,C4,E4,G#4
    2: [8, 12, 16, 20, 24],     // G#3,C4,E4,G#4,C5→clamp
  },

  // sus2: suspended 2nd
  sus2: {
    0: [0, 2, 7, 12, 14],       // C3,D3,G3,C4,D4
    1: [2, 7, 12, 14, 19],      // D3,G3,C4,D4,G4
    2: [7, 12, 14, 19, 24],     // G3,C4,D4,G4,C5→clamp
  },

  // sus4: suspended 4th
  sus4: {
    0: [0, 5, 7, 12, 17],       // C3,F3,G3,C4,F4
    1: [5, 7, 12, 17, 19],      // F3,G3,C4,F4,G4
    2: [7, 12, 17, 19, 24],     // G3,C4,F4,G4,C5→clamp
  },

  // ── Seventh chords ──────────────────────────────────────────────────────────

  // dom7: dominant 7th
  dom7: {
    0: [0, 4, 7, 10, 16],       // C3,E3,G3,A#3,E4
    1: [4, 7, 10, 16, 19],      // E3,G3,A#3,E4,G4
    2: [7, 10, 16, 19, 22],     // G3,A#3,E4,G4,A#4→clamp
    3: [10, 12, 16, 19, 22],    // A#3,C4,E4,G4,A#4→clamp
  },

  // maj7: major 7th
  maj7: {
    0: [0, 4, 7, 11, 16],       // C3,E3,G3,B3,E4
    1: [4, 7, 11, 16, 19],      // E3,G3,B3,E4,G4
    2: [7, 11, 16, 19, 23],     // G3,B3,E4,G4,B4→clamp
    3: [11, 12, 16, 19, 23],    // B3,C4,E4,G4,B4→clamp
  },

  // min7: minor 7th
  min7: {
    0: [0, 3, 7, 10, 15],       // C3,D#3,G3,A#3,D#4
    1: [3, 7, 10, 15, 19],      // D#3,G3,A#3,D#4,G4
    2: [7, 10, 15, 19, 22],     // G3,A#3,D#4,G4,A#4→clamp
    3: [10, 12, 15, 19, 22],    // A#3,C4,D#4,G4,A#4→clamp
  },

  // m7b5: half-diminished 7th
  m7b5: {
    0: [0, 3, 6, 10, 15],       // C3,D#3,F#3,A#3,D#4
    1: [3, 6, 10, 15, 18],      // D#3,F#3,A#3,D#4,F#4
    2: [6, 10, 15, 18, 21],     // F#3,A#3,D#4,F#4,A4
    3: [10, 12, 15, 18, 21],    // A#3,C4,D#4,F#4,A4
  },

  // dim7: fully diminished 7th — symmetric
  dim7: {
    0: [0, 3, 6, 9, 12],        // C3,D#3,F#3,A3,C4
    1: [3, 6, 9, 12, 15],       // D#3,F#3,A3,C4,D#4
    2: [6, 9, 12, 15, 18],      // F#3,A3,C4,D#4,F#4
    3: [9, 12, 15, 18, 21],     // A3,C4,D#4,F#4,A4
  },

  // dom7sus4: dominant 7 suspended 4th
  dom7sus4: {
    0: [0, 5, 7, 10, 17],       // C3,F3,G3,A#3,F4
    1: [5, 7, 10, 17, 19],      // F3,G3,A#3,F4,G4
    2: [7, 10, 17, 19, 22],     // G3,A#3,F4,G4,A#4→clamp
    3: [10, 12, 17, 19, 22],    // A#3,C4,F4,G4,A#4→clamp
  },

  // ── Extended chords ──────────────────────────────────────────────────────────

  // add9: added 9th — 5-voice
  add9: {
    0: [0, 4, 7, 14, 16],       // C3,E3,G3,D4,E4
    1: [4, 7, 14, 16, 19],      // E3,G3,D4,E4,G4
    2: [7, 14, 16, 19, 24],     // G3,D4,E4,G4,C5→clamp
  },

  // maj9: major 9th — 5-voice
  maj9: {
    0: [0, 4, 7, 11, 14],       // C3,E3,G3,B3,D4
    1: [4, 7, 11, 14, 19],      // E3,G3,B3,D4,G4
    2: [7, 11, 14, 19, 23],     // G3,B3,D4,G4,B4→clamp
    3: [11, 12, 14, 19, 23],    // B3,C4,D4,G4,B4→clamp
  },

  // min9: minor 9th — 5-voice
  min9: {
    0: [0, 3, 7, 10, 14],       // C3,D#3,G3,A#3,D4
    1: [3, 7, 10, 14, 19],      // D#3,G3,A#3,D4,G4
    2: [7, 10, 14, 19, 22],     // G3,A#3,D4,G4,A#4→clamp
    3: [10, 12, 14, 19, 22],    // A#3,C4,D4,G4,A#4→clamp
  },

  // dom9: dominant 9th — 5-voice
  dom9: {
    0: [0, 4, 7, 10, 14],       // C3,E3,G3,A#3,D4
    1: [4, 7, 10, 14, 19],      // E3,G3,A#3,D4,G4
    2: [7, 10, 14, 19, 22],     // G3,A#3,D4,G4,A#4→clamp
    3: [10, 12, 14, 19, 22],    // A#3,C4,D4,G4,A#4→clamp
  },

  // dom13: dominant 13th — 4-voice reduction (root,3rd,b7th,9th; 13th dropped per research)
  dom13: {
    0: [0, 4, 7, 10, 14],       // C3,E3,G3,A#3,D4  (same as dom9 — 13th omitted per research)
    1: [4, 7, 10, 14, 19],      // E3,G3,A#3,D4,G4
    2: [7, 10, 14, 19, 22],     // G3,A#3,D4,G4,A#4→clamp
    3: [10, 12, 14, 19, 22],    // A#3,C4,D4,G4,A#4→clamp
  },
}

// ─── Guitar range helpers ─────────────────────────────────────────────────────

/**
 * Clamp a MIDI pitch into GUITAR_RANGE [40..69] by octave transposition.
 */
function clampToGuitarRange(midi: number): number {
  while (midi > GUITAR_RANGE.max) midi -= 12
  while (midi < GUITAR_RANGE.min) midi += 12
  return midi
}

// ─── Piano voicing ────────────────────────────────────────────────────────────

/**
 * Voice a chord for piano. Returns pitch strings in strictly ascending order.
 *
 * Algorithm (canonical bass-up, never "stack and rotate"):
 *   1. Validate chord — throws on invalid quality/inversion/degree combo.
 *   2. Get root MIDI from key + degree at baseOctave.
 *   3. Compute the bass MIDI: place the bass note at rootMidi + bassInterval;
 *      if that note is at or above (baseOctave+2)*12 (i.e., one octave above root),
 *      drop it by one octave to keep the bass in the voice's natural range.
 *   4. Get intervals from chordIntervalsFromRoot (bass-up from 0), sort them to
 *      handle extended chords where intervals > 12 can produce out-of-order output.
 *   5. Apply sorted intervals to bassMidi to get all voices.
 *
 * Reference values (baseOctave=3 in C):
 *   - C maj inv 0: [C3,E3,G3] = [48,52,55] ✓
 *   - G7 inv 1: [B3,D4,F4,G4] = [59,62,65,67] ✓ (B3 is ABOVE G3; no octave drop)
 *   - G7 inv 2: [D3,F3,G3,B3] = [50,53,55,59] ✓ (D4=62 >= 60=C4; drop to D3)
 *   - Dm7b5 inv 3: [C3,D3,F3,G#3] = [48,50,53,56] ✓ (C4=60 >= 60; drop to C3)
 */
export function voicePianoChord(chord: Chord, key: string, baseOctave: number): string[] {
  validateChord(chord)

  const { note: rootNote, octaveOffset } = chordRootPitch(key, chord.degree)
  const rootIndex = CHROMATIC_NOTES.indexOf(rootNote as typeof CHROMATIC_NOTES[number])
  const rootOctave = baseOctave + octaveOffset
  const rootMidi = (rootOctave + 1) * 12 + rootIndex

  // The upper octave boundary: one octave above baseOctave root (C3 → C4 = 60 for baseOctave=3)
  const upperBoundary = (baseOctave + 2) * 12

  // Bass interval: for root inv = 0; for others = INTERVALS_BY_QUALITY[quality][inversion]
  const bassInterval = chord.inversion === 0 ? 0 : INTERVALS_BY_QUALITY[chord.quality][chord.inversion]
  const rawBass = rootMidi + bassInterval

  // Drop one octave if the raw bass lands at or above the upper boundary
  const bassMidi = rawBass >= upperBoundary ? rawBass - 12 : rawBass

  // Get bass-up intervals from chordVocab. Sort them to guard against extended-chord
  // out-of-order output (e.g. add9 inv 1 produces [0,3,10,8] which is not ascending).
  const bassIntervals = chordIntervalsFromRoot(chord.quality, chord.inversion)
  const sortedIntervals = [...bassIntervals].sort((a, b) => a - b)

  const voices = sortedIntervals.map(offset => bassMidi + offset)
  return voices.map(midiToPitch)
}

// ─── Guitar voicing ───────────────────────────────────────────────────────────

/**
 * Voice a chord for guitar using the GUITAR_RECIPES table.
 *
 * Algorithm:
 *   1. Validate chord (throws on invalid).
 *   2. Look up recipe for (quality, inversion) — throws if none found.
 *   3. Compute root MIDI (C-root reference octave 3 = MIDI 48).
 *   4. Transpose recipe offsets to actual root.
 *   5. Clamp each voice to GUITAR_RANGE with octave shifts.
 *   6. Sort ascending, deduplicate (clamping may collapse octave pairs in some keys).
 *   7. Return as pitch strings.
 *
 * Deduplication is silent — high-key transpositions may reduce voice count.
 * TC-VOICE-07 asserts the full 6-voice C-root shape; other keys may have fewer voices
 * after dedup, but will always be strictly ascending and within range.
 */
export function voiceGuitarChord(chord: Chord, key: string): string[] {
  validateChord(chord)

  const recipe = GUITAR_RECIPES[chord.quality][chord.inversion]
  if (!recipe) {
    throw new Error(
      `No guitar recipe for quality="${chord.quality}" inversion=${chord.inversion}`
    )
  }

  const { note: rootNote, octaveOffset } = chordRootPitch(key, chord.degree)
  const rootIndex = CHROMATIC_NOTES.indexOf(rootNote as typeof CHROMATIC_NOTES[number])
  // C-root reference octave is 3; octaveOffset adjusts for the degree's position in the key
  const rootMidi = (3 + 1 + octaveOffset) * 12 + rootIndex

  // Transpose from C-root reference (MIDI 48) to actual root
  const transposed = recipe.map(offset => rootMidi + offset)

  // Clamp each voice to guitar range by octave shifts
  const clamped = transposed.map(clampToGuitarRange)

  // Sort ascending and remove duplicates (clamping can collapse octave pairs)
  clamped.sort((a, b) => a - b)
  const deduped: number[] = []
  for (let i = 0; i < clamped.length; i++) {
    if (i === 0 || clamped[i] !== clamped[i - 1]) {
      deduped.push(clamped[i])
    }
  }

  // Safety check: result must have at least 3 voices to be a valid voicing
  if (deduped.length < 3) {
    throw new Error(
      `Guitar voicing collapsed to ${deduped.length} voices for ` +
      `quality="${chord.quality}" inversion=${chord.inversion} key="${key}" — recipe needs adjustment`
    )
  }

  return deduped.map(midiToPitch)
}

// ─── 88-key fit-to-keyboard helper (Plan 06-2 Item 4) ────────────────────────

/**
 * Coerce a voicing into the 88-key piano range [A0..C8] (MIDI 21..108).
 *
 * Algorithm:
 *   1. Throw on empty input — never silently return [].
 *   2. While the highest pitch exceeds C8 (MIDI 108), transpose the entire
 *      voicing down by 12 semitones. Preserves intervallic shape exactly.
 *   3. After fitting, if any pitch has fallen below A0 (MIDI 21), throw an
 *      explicit error. This shouldn't happen in practice (a chord that spans
 *      more than 88 semitones would be required), but explicit > silent.
 *
 * The transpose is octave-only, so all intervallic relationships within the
 * voicing are preserved. Strictly-ascending-MIDI invariant is preserved.
 */
export function fitToKeyboard(notes: string[]): string[] {
  if (notes.length === 0) {
    throw new Error('fitToKeyboard: empty input — cannot fit a zero-voice chord')
  }
  let midis = notes.map(pitchToMidi)
  while (Math.max(...midis) > PIANO_RANGE.max) {
    midis = midis.map(m => m - 12)
  }
  const minMidi = Math.min(...midis)
  if (minMidi < PIANO_RANGE.min) {
    throw new Error(
      `fitToKeyboard: voicing falls below A0 after fitting (min MIDI=${minMidi}). ` +
      `Input notes=[${notes.join(', ')}] — chord span exceeds 88 semitones`
    )
  }
  return midis.map(midiToPitch)
}

// ─── Unified voiceChord dispatcher ───────────────────────────────────────────

/**
 * Voice a chord for the given instrument.
 * Dispatches to voicePianoChord or voiceGuitarChord, then applies
 * `fitToKeyboard` so the output never exceeds the 88-key piano range.
 * Throws on unsupported instrument.
 *
 * `fitToKeyboard` is a no-op for guitar (already clamped to E2..A4) and for
 * piano voicings whose top note is at or below C8.
 */
export function voiceChord(
  chord: Chord,
  key: string,
  instrument: Instrument,
  baseOctave: number
): string[] {
  if (instrument === 'piano') {
    return fitToKeyboard(voicePianoChord(chord, key, baseOctave))
  }
  if (instrument === 'guitar') {
    return fitToKeyboard(voiceGuitarChord(chord, key))
  }
  throw new Error(`Unsupported instrument "${instrument as string}"`)
}
