// Nashville Number System utilities

export const CHROMATIC_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export const KEY_DISPLAY: Record<string, string> = {
  'C': 'C', 'C#': 'C#/Db', 'D': 'D', 'D#': 'D#/Eb',
  'E': 'E', 'F': 'F', 'F#': 'F#/Gb', 'G': 'G',
  'G#': 'G#/Ab', 'A': 'A', 'A#': 'A#/Bb', 'B': 'B'
}

// Major scale intervals (semitones from root)
const MAJOR_SCALE_INTERVALS = [0, 2, 4, 5, 7, 9, 11]

// Diatonic triad intervals [root, third, fifth]
const TRIAD_QUALITIES: Record<number, number[]> = {
  1: [0, 4, 7],  // major
  2: [0, 3, 7],  // minor
  3: [0, 3, 7],  // minor
  4: [0, 4, 7],  // major
  5: [0, 4, 7],  // major (dominant)
  6: [0, 3, 7],  // minor
  7: [0, 3, 6],  // diminished
}

// Diatonic seventh chord intervals [root, third, fifth, seventh]
const SEVENTH_QUALITIES: Record<number, number[]> = {
  1: [0, 4, 7, 11], // major 7
  2: [0, 3, 7, 10], // minor 7
  3: [0, 3, 7, 10], // minor 7
  4: [0, 4, 7, 11], // major 7
  5: [0, 4, 7, 10], // dominant 7
  6: [0, 3, 7, 10], // minor 7
  7: [0, 3, 6, 10], // half-diminished (m7b5)
}

const TRIAD_NAMES: Record<number, string> = {
  1: 'maj', 2: 'min', 3: 'min', 4: 'maj', 5: 'maj', 6: 'min', 7: 'dim'
}

const SEVENTH_NAMES: Record<number, string> = {
  1: 'maj7', 2: 'min7', 3: 'min7', 4: 'maj7', 5: 'dom7', 6: 'min7', 7: 'm7b5'
}

export function getScaleDegreeRoot(key: string, degree: number): string {
  const rootIndex = CHROMATIC_NOTES.indexOf(key)
  if (rootIndex === -1) throw new Error(`Invalid key: ${key}`)
  const degreeInterval = MAJOR_SCALE_INTERVALS[degree - 1]
  const noteIndex = (rootIndex + degreeInterval) % 12
  return CHROMATIC_NOTES[noteIndex]
}

export function getChordNotes(
  key: string,
  degree: number,
  octave = 4,
  chordType: 'triad' | 'seventh' = 'triad'
): string[] {
  const rootIndex = CHROMATIC_NOTES.indexOf(key)
  if (rootIndex === -1) throw new Error(`Invalid key: ${key}`)
  const degreeInterval = MAJOR_SCALE_INTERVALS[degree - 1]
  const chordRootIndex = (rootIndex + degreeInterval) % 12
  const intervals = chordType === 'seventh' ? SEVENTH_QUALITIES[degree] : TRIAD_QUALITIES[degree]

  return intervals.map((interval) => {
    const noteIndex = (chordRootIndex + interval) % 12
    // Bump octave if we wrapped around (interval pushed note below root)
    const noteOctave = (chordRootIndex + interval) >= 12 ? octave + 1 : octave
    return `${CHROMATIC_NOTES[noteIndex]}${noteOctave}`
  })
}

export function parseProgression(input: string): number[] {
  const parts = input.trim().split(/[-,\s]+/)
  const degrees: number[] = []
  for (const part of parts) {
    const n = parseInt(part)
    if (!isNaN(n) && n >= 1 && n <= 7) {
      degrees.push(n)
    }
  }
  return degrees
}

export function getChordName(key: string, degree: number, chordType: 'triad' | 'seventh' = 'triad'): string {
  const root = getScaleDegreeRoot(key, degree)
  const quality = chordType === 'seventh' ? SEVENTH_NAMES[degree] : TRIAD_NAMES[degree]
  return `${root} ${quality}`
}

export function getRandomKey(): string {
  return KEYS[Math.floor(Math.random() * KEYS.length)]
}
