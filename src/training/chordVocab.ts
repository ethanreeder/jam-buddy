// src/training/chordVocab.ts — Full implementation (plan 01-02)
// Single source of truth for the trainer subsystem. Independent of nashville.ts (per VOCAB-01).

// ─── Chromatic / key constants ────────────────────────────────────────────────

/** Sharp-canonical chromatic scale. Locked: sample libraries key on these spellings. */
export const CHROMATIC_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

export const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

// ─── Value types ─────────────────────────────────────────────────────────────

export type DegreeSymbol =
  | 'I' | 'ii' | 'iii' | 'IV' | 'V' | 'vi' | 'vii°'
  | 'i' | 'ii°' | 'II' | 'III' | 'iv' | 'v' | 'VI' | 'VII'
  | 'bII' | 'bIII' | 'bVI' | 'bVII'
  | '#iv°'
  | 'V/ii' | 'V/iii' | 'V/IV' | 'V/V' | 'V/vi'

export type Quality =
  | 'maj' | 'min' | 'dim' | 'aug'
  | 'maj7' | 'min7' | 'dom7' | 'm7b5' | 'dim7'
  | 'maj9' | 'min9' | 'dom9' | 'dom13'
  | 'sus2' | 'sus4' | 'add9' | 'dom7sus4'

export type Inversion = 0 | 1 | 2 | 3

export interface Chord {
  degree: DegreeSymbol
  quality: Quality
  inversion: Inversion
}

// ─── Interval tables ──────────────────────────────────────────────────────────

/** Semitone offsets from root, ascending, root-position only. */
export const INTERVALS_BY_QUALITY: Record<Quality, readonly number[]> = {
  maj:       [0, 4, 7],
  min:       [0, 3, 7],
  dim:       [0, 3, 6],
  aug:       [0, 4, 8],
  sus2:      [0, 2, 7],
  sus4:      [0, 5, 7],
  add9:      [0, 4, 7, 14],
  maj7:      [0, 4, 7, 11],
  min7:      [0, 3, 7, 10],
  dom7:      [0, 4, 7, 10],
  m7b5:      [0, 3, 6, 10],
  dim7:      [0, 3, 6, 9],
  dom7sus4:  [0, 5, 7, 10],
  maj9:      [0, 4, 7, 11, 14],
  min9:      [0, 3, 7, 10, 14],
  dom9:      [0, 4, 7, 10, 14],
  dom13:     [0, 4, 7, 10, 14, 21],
}

/**
 * Maximum allowed inversion per quality.
 * Triads (3 notes): max 2. Tetrads (4+ notes): max 3.
 * Exception: add9 has 4 notes but placing the 9th (14 semitones) in the bass
 * is musically incoherent — capped at 2 (research §Open Q #2).
 */
export const MAX_INVERSION: Record<Quality, 0 | 1 | 2 | 3> = {
  maj: 2, min: 2, dim: 2, aug: 2, sus2: 2, sus4: 2,
  add9: 2,
  maj7: 3, min7: 3, dom7: 3, m7b5: 3, dim7: 3, dom7sus4: 3,
  maj9: 3, min9: 3, dom9: 3, dom13: 3,
}

// ─── Degree → semitone offset ─────────────────────────────────────────────────

/**
 * Semitone offsets from the tonic root for each DegreeSymbol.
 *
 * Major diatonic:       I=0, ii=2, iii=4, IV=5, V=7, vi=9, vii°=11
 * Minor diatonic:       i=0, ii°=2, III=3, iv=5, v=7, VI=8, VII=10
 *   (minor-diatonic entries coexist in this map — the degree symbol itself
 *   carries the modal context; chordRootPitch does a single lookup)
 * Borrowed (parallel minor): bII=1, bIII=3, bVI=8, bVII=10
 * Sharp diminished:     #iv°=6
 * Secondary dominants — V of target → target_root + 7 (mod 12):
 *   V/ii  = 2  + 7 = 9   (A in C major)
 *   V/iii = 4  + 7 = 11  (B in C major)
 *   V/IV  = 5  + 7 = 12 → 0  (C in C major — same pitch class as I, functionally distinct)
 *   V/V   = 7  + 7 = 14 → 2  (D in C major)
 *   V/vi  = 9  + 7 = 16 → 4  (E in C major)
 */
export const DEGREE_SEMITONES_MAJOR: Record<DegreeSymbol, number> = {
  // Major diatonic
  I: 0, ii: 2, iii: 4, IV: 5, V: 7, vi: 9, 'vii°': 11,
  // Minor diatonic (share map; modal context carried by symbol casing)
  i: 0, 'ii°': 2, III: 3, iv: 5, v: 7, VI: 8, VII: 10,
  // Plan 06-4 Item 3: II major (Shift+2 keyboard shortcut). Same pitch class
  // as ii (2 semitones above tonic); the symbol's uppercase carries the
  // major-quality modal flavor — distinct from the functional V/V analysis.
  II: 2,
  // Borrowed / chromatic mediants
  bII: 1, bIII: 3, bVI: 8, bVII: 10,
  // Sharp passing diminished
  '#iv°': 6,
  // Secondary dominants
  'V/ii': 9, 'V/iii': 11, 'V/IV': 0, 'V/V': 2, 'V/vi': 4,
}

// ─── Allowed quality per degree ───────────────────────────────────────────────

/**
 * Whitelist of valid qualities per degree.
 * Rejects musically-incoherent combos at construction time (vii°+sus2, I+m7b5, etc.)
 * while allowing all presets in plan 01-04.
 *
 * Groups:
 *   - diminished degrees (vii°, ii°, #iv°): dim, dim7, m7b5 only
 *   - major-context degrees (I, IV, bII, bIII, bVI, bVII, III, VI, VII, V/IV):
 *       maj, maj7, dom7, dom7sus4, sus2, sus4, add9, maj9, dom9, dom13, aug
 *   - dominant degree (V) + secondary dominants (V/ii, V/iii, V/V, V/vi):
 *       dom7, dom9, dom13, dom7sus4, maj (for V), sus4, sus2, aug
 *   - minor-context degrees (ii, iii, vi, i, iv, v): min, min7, m7b5, sus2, sus4,
 *       dom7 (for tonicisation), dom9, min9, add9, dim, dim7
 */
const MAJOR_CONTEXT_QUALITIES = new Set<Quality>([
  'maj', 'maj7', 'dom7', 'dom7sus4', 'sus2', 'sus4', 'add9', 'maj9', 'dom9', 'dom13', 'aug',
])

const MINOR_CONTEXT_QUALITIES = new Set<Quality>([
  'min', 'min7', 'm7b5', 'sus2', 'sus4', 'dom7', 'dom9', 'min9', 'add9', 'dim', 'dim7',
])

const DIMINISHED_QUALITIES = new Set<Quality>(['dim', 'dim7', 'm7b5'])

const DOMINANT_QUALITIES = new Set<Quality>([
  'dom7', 'dom9', 'dom13', 'dom7sus4', 'maj', 'sus4', 'sus2', 'aug',
])

export const DEGREE_ALLOWED_QUALITIES: Record<DegreeSymbol, ReadonlySet<Quality>> = {
  // Major diatonic
  I:      MAJOR_CONTEXT_QUALITIES,
  IV:     MAJOR_CONTEXT_QUALITIES,
  V:      DOMINANT_QUALITIES,
  ii:     MINOR_CONTEXT_QUALITIES,
  iii:    MINOR_CONTEXT_QUALITIES,
  vi:     MINOR_CONTEXT_QUALITIES,
  'vii°': DIMINISHED_QUALITIES,
  // Minor diatonic
  i:      MINOR_CONTEXT_QUALITIES,
  III:    MAJOR_CONTEXT_QUALITIES,
  VI:     MAJOR_CONTEXT_QUALITIES,
  VII:    MAJOR_CONTEXT_QUALITIES,
  iv:     MINOR_CONTEXT_QUALITIES,
  v:      MINOR_CONTEXT_QUALITIES,
  'ii°':  DIMINISHED_QUALITIES,
  // Plan 06-4 Item 3: borrowed major II (Shift+2 shortcut)
  II:     MAJOR_CONTEXT_QUALITIES,
  // Borrowed / chromatic
  bII:    MAJOR_CONTEXT_QUALITIES,
  bIII:   MAJOR_CONTEXT_QUALITIES,
  bVI:    MAJOR_CONTEXT_QUALITIES,
  bVII:   MAJOR_CONTEXT_QUALITIES,
  '#iv°': DIMINISHED_QUALITIES,
  // Secondary dominants
  'V/ii':  DOMINANT_QUALITIES,
  'V/iii': DOMINANT_QUALITIES,
  'V/IV':  DOMINANT_QUALITIES,
  'V/V':   DOMINANT_QUALITIES,
  'V/vi':  DOMINANT_QUALITIES,
}

// ─── Quality suffix for chordLabel ────────────────────────────────────────────

const QUALITY_SUFFIX: Record<Quality, string> = {
  maj:       '',
  min:       '',
  dim:       '°',
  aug:       '+',
  maj7:      'maj7',
  min7:      'm7',
  dom7:      '7',
  m7b5:      'm7b5',
  dim7:      '°7',
  maj9:      'maj9',
  min9:      'm9',
  dom9:      '9',
  dom13:     '13',
  sus2:      'sus2',
  sus4:      'sus4',
  add9:      'add9',
  dom7sus4:  '7sus4',
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Validates a Chord for:
 * (a) inversion within range for the given quality
 * (b) quality compatible with degree (structural whitelist)
 * Throws with an explicit, actionable message on failure.
 */
export function validateChord(c: Chord): void {
  const maxInv = MAX_INVERSION[c.quality]
  if (c.inversion > maxInv) {
    throw new Error(
      `Invalid inversion ${c.inversion} for quality "${c.quality}" (max ${maxInv}). ` +
      `Chord: ${c.degree} ${c.quality}/${c.inversion}`
    )
  }

  const allowed = DEGREE_ALLOWED_QUALITIES[c.degree]
  if (!allowed.has(c.quality)) {
    throw new Error(
      `Quality "${c.quality}" is structurally incompatible with degree "${c.degree}". ` +
      `Allowed qualities for ${c.degree}: ${[...allowed].join(', ')}`
    )
  }
}

/**
 * Returns a stable, opaque string key for a Chord (e.g. "V:dom7:1").
 * Safe for secondary dominants: degree may contain "/" (e.g. "V/V:dom7:0").
 * Splitting on ":" is safe because qualities and inversions never contain ":".
 */
export function chordKey(c: Chord): string {
  return `${c.degree}:${c.quality}:${c.inversion}`
}

/**
 * Inverse of chordKey. Validates the reconstructed Chord before returning.
 * Throws on malformed input or invalid chord construction.
 */
export function parseChordKey(s: string): Chord {
  const parts = s.split(':')
  if (parts.length !== 3) {
    throw new Error(`Invalid chordKey: "${s}". Expected format "degree:quality:inversion"`)
  }
  const inv = Number(parts[2])
  if (![0, 1, 2, 3].includes(inv)) {
    throw new Error(`Invalid inversion in chordKey: "${s}". Must be 0, 1, 2, or 3`)
  }
  const c: Chord = {
    degree: parts[0] as DegreeSymbol,
    quality: parts[1] as Quality,
    inversion: inv as Inversion,
  }
  validateChord(c)
  return c
}

/**
 * Returns the canonical UI label for a chord.
 *
 * Convention for secondary dominants with inversion:
 *   - Non-inverted: "${baseDegree}${qualitySuffix}/${target}"  e.g. "V/V7"
 *   - Inverted: "${baseDegree}${qualitySuffix}/${target}/${inversion}"  e.g. "V/V7/1"
 *   This avoids ambiguity between the slash-chord notation and the inversion marker.
 *
 * For plain degrees:
 *   - Inversion 0: "${degree}${qualitySuffix}"
 *   - Inversion > 0: "${degree}${qualitySuffix}/${inversion}"
 *
 * Note: vii° and ii° already contain "°" in the degree symbol; QUALITY_SUFFIX for dim is
 * also "°". To avoid doubling (vii°°), we suppress the suffix when the degree ends in "°"
 * and quality is dim.
 */
export function chordLabel(c: Chord): string {
  let suffix = QUALITY_SUFFIX[c.quality]

  // Suppress double-° for diminished degrees where "°" is already in the symbol
  if (suffix === '°' && c.degree.endsWith('°')) {
    suffix = ''
  }

  // Secondary dominant degree: contains "/" (e.g. "V/V", "V/ii")
  // Convention: quality suffix appended after the full secondary-dominant symbol.
  //   V/V + dom7 + inv 0 → "V/V7"
  //   V/V + dom7 + inv 1 → "V/V7/1"
  // This keeps the slash-chord notation intact and appends quality+inversion.
  const isSecondary = c.degree.includes('/')
  if (isSecondary) {
    const base = `${c.degree}${suffix}`                  // e.g. "V/V7"
    return c.inversion === 0 ? base : `${base}/${c.inversion}`
  }

  const base = `${c.degree}${suffix}`
  return c.inversion === 0 ? base : `${base}/${c.inversion}`
}

/**
 * Returns the root pitch (sharp-canonical) for a degree in the given key.
 * The returned note is always in CHROMATIC_NOTES (never Bb, Eb, Ab, Db, Gb).
 * Also returns octaveOffset (0 = same octave as key root, 1 = one octave up).
 *
 * Throws on unrecognized key.
 */
export function chordRootPitch(key: string, degree: DegreeSymbol): { note: string; octaveOffset: number } {
  const keyIndex = CHROMATIC_NOTES.indexOf(key as typeof CHROMATIC_NOTES[number])
  if (keyIndex === -1) {
    throw new Error(`Invalid key "${key}". Must be one of: ${CHROMATIC_NOTES.join(', ')}`)
  }
  const degreeOffset = DEGREE_SEMITONES_MAJOR[degree]
  const rawIndex = keyIndex + degreeOffset
  const noteIndex = ((rawIndex % 12) + 12) % 12
  const octaveOffset = Math.floor(rawIndex / 12)
  return { note: CHROMATIC_NOTES[noteIndex], octaveOffset }
}

/**
 * Returns chord intervals as semitone offsets from the BASS pitch (not root).
 * The result starts at 0 and is strictly ascending.
 *
 * Algorithm:
 * 1. Get root-position intervals from INTERVALS_BY_QUALITY.
 * 2. Validate inversion ≤ MAX_INVERSION[quality].
 * 3. Reorder: starting from the chord-tone at index `inversion`, wrap around,
 *    adding 12 per wrap so the sequence is strictly ascending.
 * 4. Subtract the bass interval so the array starts at 0.
 *
 * Voicings.ts consumes this array directly — every entry is relative to the bass pitch.
 */
export function chordIntervalsFromRoot(quality: Quality, inversion: Inversion): number[] {
  if (inversion > MAX_INVERSION[quality]) {
    throw new Error(
      `Invalid inversion ${inversion} for quality "${quality}" (max ${MAX_INVERSION[quality]})`
    )
  }
  const root = INTERVALS_BY_QUALITY[quality]
  const count = root.length
  const ascending: number[] = []
  for (let i = 0; i < count; i++) {
    const idx = (inversion + i) % count
    const wraps = Math.floor((inversion + i) / count)
    ascending.push(root[idx] + wraps * 12)
  }
  const bass = ascending[0]
  return ascending.map(v => v - bass)
}

// ─── Stable runtime ordering (plan 04-03) ─────────────────────────────────────

/**
 * Stable runtime order of DegreeSymbol values, matching the union declaration
 * in this file. AnswerGrid + ChordSetPanel use this as the canonical sort
 * precedence for chord rendering. MUST stay in lockstep with the DegreeSymbol
 * union order above.
 */
export const DEGREE_ORDER: readonly DegreeSymbol[] = [
  'I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°',
  'i', 'ii°', 'II', 'III', 'iv', 'v', 'VI', 'VII',
  'bII', 'bIII', 'bVI', 'bVII',
  '#iv°',
  'V/ii', 'V/iii', 'V/IV', 'V/V', 'V/vi',
] as const

/**
 * Stable runtime order of Quality values, matching the union declaration.
 * Used by compareChords as the secondary sort key.
 */
export const QUALITY_ORDER: readonly Quality[] = [
  'maj', 'min', 'dim', 'aug',
  'maj7', 'min7', 'dom7', 'm7b5', 'dim7',
  'maj9', 'min9', 'dom9', 'dom13',
  'sus2', 'sus4', 'add9', 'dom7sus4',
] as const

/**
 * Strict-weak ordering on chords:
 *   degree precedence → quality precedence → inversion ascending.
 *
 * Returns 0 only when a and b are identical by (degree, quality, inversion).
 * Used by AnswerGrid to render chord buttons in stable, predictable order.
 */
export function compareChords(a: Chord, b: Chord): number {
  const dA = DEGREE_ORDER.indexOf(a.degree)
  const dB = DEGREE_ORDER.indexOf(b.degree)
  if (dA !== dB) return dA - dB
  const qA = QUALITY_ORDER.indexOf(a.quality)
  const qB = QUALITY_ORDER.indexOf(b.quality)
  if (qA !== qB) return qA - qB
  return a.inversion - b.inversion
}

// ─── Triad-quality detection (Plan 06-4 Item 3 keyboard resolver) ────────────

/**
 * Triad qualities — 3-note "default" chord families used by the answer-grid
 * keyboard resolver to prefer plain triads over 7th/9th/sus variants when
 * multiple chords on the same degree are toggled on.
 */
const TRIAD_QUALITIES: ReadonlySet<Quality> = new Set<Quality>(['maj', 'min', 'dim', 'aug'])

/**
 * Resolve a DegreeSymbol against the toggled chord set, returning the best
 * "default" Chord to submit as a guess. Preference order (Plan 06-4 Item 3):
 *
 *   1. Triad (maj/min/dim/aug) at root inversion
 *   2. Any triad (any inversion)
 *   3. Any matching chord (lowest-inversion first via compareChords)
 *
 * Returns null when no toggled chord matches the degree — the keypress is a
 * no-op in that case (don't surprise the user with an unexpected submission).
 */
export function resolveDegreeToChord(degree: DegreeSymbol, toggled: readonly Chord[]): Chord | null {
  const matches = toggled.filter(c => c.degree === degree)
  if (matches.length === 0) return null

  // 1. Triad at root inversion
  const triadRoot = matches.find(c => TRIAD_QUALITIES.has(c.quality) && c.inversion === 0)
  if (triadRoot !== undefined) return triadRoot

  // 2. Any triad
  const anyTriad = matches.find(c => TRIAD_QUALITIES.has(c.quality))
  if (anyTriad !== undefined) return anyTriad

  // 3. Any chord (stable order via compareChords)
  return [...matches].sort(compareChords)[0]
}
