/**
 * Manifest module — pure data, no Tone.js import, no React import.
 * baseUrl + urls feed into Tone.Sampler in useSamplerEngine.ts.
 *
 * Keys in `urls` use standard pitch strings (sharp-canonical):
 *   'C#3', 'D#4', 'F#2', 'G#3', 'A#4'
 * Values are CDN filenames verbatim:
 *   'Cs3.ogg', 'Ds4.ogg', 'Fs2.ogg', 'Gs3.ogg', 'As4.ogg'
 * baseUrl MUST end with '/'.
 *
 * Plan 05-02 DP-2: GUITAR_MP3_MANIFEST + pickInstrumentManifest selector
 * provide a Safari/WebKit MP3 fallback (Vorbis OGG cannot be decoded by Safari).
 */

import { isSafari } from '../utils/browser'

export type Instrument = 'piano' | 'guitar'

export interface SampleManifest {
  instrument: Instrument
  baseUrl: string                      // MUST end with '/'
  urls: Record<string, string>         // sharp-canonical pitch key → relative filename
  licenseNote: string
}

export const SAMPLE_MANIFESTS: Record<Instrument, SampleManifest> = {
  piano: {
    instrument: 'piano',
    baseUrl: 'https://tonejs.github.io/audio/salamander/',
    urls: {
      // 31 notes — Salamander Grand Piano minor-third grid, A0..C8
      // Keys: standard pitch strings. Values: Salamander CDN filenames.
      // Salamander uses Ds/Fs/As prefix for sharp notes (D#/F#/A# keys).
      'A0': 'A0.mp3',
      'C1': 'C1.mp3',
      'D#1': 'Ds1.mp3',
      'F#1': 'Fs1.mp3',
      'A1': 'A1.mp3',
      'C2': 'C2.mp3',
      'D#2': 'Ds2.mp3',
      'F#2': 'Fs2.mp3',
      'A2': 'A2.mp3',
      'C3': 'C3.mp3',
      'D#3': 'Ds3.mp3',
      'F#3': 'Fs3.mp3',
      'A3': 'A3.mp3',
      'C4': 'C4.mp3',
      'D#4': 'Ds4.mp3',
      'F#4': 'Fs4.mp3',
      'A4': 'A4.mp3',
      'C5': 'C5.mp3',
      'D#5': 'Ds5.mp3',
      'F#5': 'Fs5.mp3',
      'A5': 'A5.mp3',
      'C6': 'C6.mp3',
      'D#6': 'Ds6.mp3',
      'F#6': 'Fs6.mp3',
      'A6': 'A6.mp3',
      'C7': 'C7.mp3',
      'D#7': 'Ds7.mp3',
      'F#7': 'Fs7.mp3',
      'A7': 'A7.mp3',
      'C8': 'C8.mp3',
      // Note: Salamander grid covers A0, then minor-third steps (C, D#, F#, A) per octave
      // through C8 — 31 samples total
    },
    licenseNote: 'Salamander Grand Piano by Alexander Holm — CC BY 3.0 / public domain 2022',
  },
  guitar: {
    instrument: 'guitar',
    baseUrl: 'https://cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-ogg@1.1.0/',
    urls: {
      // 37 OGG files from tonejs-instrument-guitar-acoustic-ogg@1.1.0
      // Verified against jsDelivr file listing 2026-04-25.
      // Keys: standard sharp-canonical pitch strings.
      // Values: package filenames (As=A#, Cs=C#, Ds=D#, Fs=F#, Gs=G#).
      'A2': 'A2.ogg',
      'A#2': 'As2.ogg',
      'B2': 'B2.ogg',
      'C3': 'C3.ogg',
      'C#3': 'Cs3.ogg',
      'D2': 'D2.ogg',
      'D#2': 'Ds2.ogg',
      'E2': 'E2.ogg',
      'F2': 'F2.ogg',
      'F#2': 'Fs2.ogg',
      'G2': 'G2.ogg',
      'G#2': 'Gs2.ogg',
      'A3': 'A3.ogg',
      'A#3': 'As3.ogg',
      'B3': 'B3.ogg',
      'C4': 'C4.ogg',
      'C#4': 'Cs4.ogg',
      'D3': 'D3.ogg',
      'D#3': 'Ds3.ogg',
      'E3': 'E3.ogg',
      'F3': 'F3.ogg',
      'F#3': 'Fs3.ogg',
      'G3': 'G3.ogg',
      'G#3': 'Gs3.ogg',
      'A4': 'A4.ogg',
      'A#4': 'As4.ogg',
      'B4': 'B4.ogg',
      'C5': 'C5.ogg',
      'C#5': 'Cs5.ogg',
      'D4': 'D4.ogg',
      'D#4': 'Ds4.ogg',
      'E4': 'E4.ogg',
      'F4': 'F4.ogg',
      'F#4': 'Fs4.ogg',
      'G4': 'G4.ogg',
      'G#4': 'Gs4.ogg',
      'D5': 'D5.ogg',
    },
    licenseNote: 'tonejs-instrument-guitar-acoustic-ogg — MIT/CC BY 3.0; U of Iowa samples (public domain)',
  },
} as const

/**
 * MP3 guitar fallback for Safari/WebKit (DP-2 — Plan 05-02).
 *
 * Real Safari cannot decode Vorbis OGG, so the OGG package above fails to
 * load on iOS/desktop Safari. The MP3 package `tonejs-instrument-guitar-acoustic-mp3`
 * has the same 37-note coverage. Version 1.1.2 verified on jsDelivr during
 * planning — same Cs/Ds/Fs/Gs/As filename convention as the OGG package.
 */
export const GUITAR_MP3_MANIFEST: SampleManifest = {
  instrument: 'guitar',
  baseUrl: 'https://cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-mp3@1.1.2/',
  urls: {
    'A2': 'A2.mp3',
    'A#2': 'As2.mp3',
    'B2': 'B2.mp3',
    'C3': 'C3.mp3',
    'C#3': 'Cs3.mp3',
    'D2': 'D2.mp3',
    'D#2': 'Ds2.mp3',
    'E2': 'E2.mp3',
    'F2': 'F2.mp3',
    'F#2': 'Fs2.mp3',
    'G2': 'G2.mp3',
    'G#2': 'Gs2.mp3',
    'A3': 'A3.mp3',
    'A#3': 'As3.mp3',
    'B3': 'B3.mp3',
    'C4': 'C4.mp3',
    'C#4': 'Cs4.mp3',
    'D3': 'D3.mp3',
    'D#3': 'Ds3.mp3',
    'E3': 'E3.mp3',
    'F3': 'F3.mp3',
    'F#3': 'Fs3.mp3',
    'G3': 'G3.mp3',
    'G#3': 'Gs3.mp3',
    'A4': 'A4.mp3',
    'A#4': 'As4.mp3',
    'B4': 'B4.mp3',
    'C5': 'C5.mp3',
    'C#5': 'Cs5.mp3',
    'D4': 'D4.mp3',
    'D#4': 'Ds4.mp3',
    'E4': 'E4.mp3',
    'F4': 'F4.mp3',
    'F#4': 'Fs4.mp3',
    'G4': 'G4.mp3',
    'G#4': 'Gs4.mp3',
    'D5': 'D5.mp3',
  },
  licenseNote:
    'tonejs-instrument-guitar-acoustic-mp3 — MIT/CC BY 3.0; U of Iowa samples (public domain)',
} as const

/**
 * Selects the right manifest for the current browser.
 *
 *   - Piano is unaffected (already MP3 — Salamander).
 *   - Guitar on Safari/WebKit returns the MP3 manifest (Vorbis OGG fails to decode).
 *   - Guitar elsewhere returns the OGG manifest (smaller, identical key coverage).
 *
 * `ua` defaults to `navigator.userAgent` when available; in non-browser
 * environments (e.g. Vitest's node project) it defaults to the empty string,
 * which `isSafari` treats as "not Safari" — so OGG is selected.
 */
export function pickInstrumentManifest(
  instrument: Instrument,
  ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : '',
): SampleManifest {
  if (instrument === 'guitar' && isSafari(ua)) return GUITAR_MP3_MANIFEST
  return SAMPLE_MANIFESTS[instrument]
}
