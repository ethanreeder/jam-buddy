// src/components/trainer/PostCheckChordStrip.tsx — Phase 06 polish.
//
// Renders cards for each chord in the toggled set, sorted with compareChords.
// Each card shows the chord label + the BASS pitch of the voiced chord (e.g.
// "C3", "E3"). Clicking a card calls onPlayChord(chord).
//
// Mounted only in 'revealed' phase. Pure-prop component.

import { useMemo } from 'react'
import { chordLabel, compareChords, type Chord } from '../../training/chordVocab'
import { voiceChord, type Instrument } from '../../training/voicings'

interface PostCheckChordStripProps {
  toggled: Chord[]
  /** The current round's key — used for voicing the bass-pitch annotation. */
  roundKey: string
  /** Same instrument the trainer is using; bass pitch is voicing-dependent. */
  instrument: Instrument
  onPlayChord: (chord: Chord) => void
}

const CARD_BASE = 'flex flex-col items-center justify-center min-w-16 min-h-16 px-3 py-2 ' +
  'rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer transition-colors'

/** Voicings throw on unsupported chords; that should never happen for toggled
 *  chords (validated by ChordSetPanel) but we guard so a single bad chord can't
 *  blow up the entire strip. */
function safeBassPitch(chord: Chord, key: string, instrument: Instrument): string | null {
  try {
    const voiced = voiceChord(chord, key, instrument, 3)
    return voiced[0] ?? null
  } catch {
    return null
  }
}

export function PostCheckChordStrip({
  toggled,
  roundKey,
  instrument,
  onPlayChord,
}: PostCheckChordStripProps) {
  const sorted = useMemo(() => [...toggled].sort(compareChords), [toggled])

  if (sorted.length === 0) return null

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[10px] uppercase tracking-widest text-zinc-500 px-2">
        Tap to preview any chord
      </span>
      <div
        className="flex gap-2 flex-wrap justify-center"
        data-testid="post-check-chord-strip"
      >
        {sorted.map(chord => {
          const bass = safeBassPitch(chord, roundKey, instrument)
          return (
            <button
              key={`${chord.degree}-${chord.quality}-${chord.inversion}`}
              onClick={() => onPlayChord(chord)}
              className={CARD_BASE}
              data-testid={`chord-strip-${chord.degree}-${chord.quality}-${chord.inversion}`}
            >
              <span className="text-base font-medium text-zinc-200">
                {chordLabel(chord)}
              </span>
              {bass !== null && (
                <span className="text-[10px] text-zinc-500 font-mono mt-0.5">
                  {bass}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
