export type Mode = 'chord-player' | 'metronome' | 'scale-explorer' | 'chord-trainer'

export type TimeSignature = '4/4' | '3/4' | '6/8' | '2/4'

export type MetronomeSound =
  | 'click'
  | 'woodblock'
  | 'kickdrum'
  | 'bassdrum'
  | 'clap'
  | 'hihat'
  | 'cowbell'
  | 'rimshot'

export const METRONOME_SOUNDS: { value: MetronomeSound; label: string }[] = [
  { value: 'click',    label: 'Click'      },
  { value: 'woodblock',label: 'Wood Block' },
  { value: 'kickdrum', label: 'Kick Drum'  },
  { value: 'bassdrum', label: 'Bass Drum'  },
  { value: 'clap',     label: 'Clap'       },
  { value: 'hihat',    label: 'Hi-Hat'     },
  { value: 'cowbell',  label: 'Cowbell'    },
  { value: 'rimshot',  label: 'Rim Shot'   },
]

export interface Section {
  id: string
  name: string
  progression: string
  barCounts: number[]
  repeats: number
}

export type Instrument = 'piano' | 'guitar'

export interface PatternState {
  sections: Section[]
  selectedKey: string
  keyMode: 'specific' | 'random'
  tempo: number
  timeSignature: string
  volume: number
  octave: number
  chordType: 'triad' | 'seventh'
  instrument: Instrument
}

export interface SavedPattern {
  id: string
  name: string
  savedAt: number
  state: PatternState
}
