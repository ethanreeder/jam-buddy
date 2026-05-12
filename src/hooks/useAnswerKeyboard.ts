// src/hooks/useAnswerKeyboard.ts — Plan 06-4 Item 3 + Item 4.
//
// Purpose-built keyboard handler for the chord trainer's answer phase.
// Replaces the generic `useKeyboardShortcuts` for AnswerGrid because we need
// a small state machine for the 'b' prefix and we want to bind by `e.code`
// (so `Shift+1` on US/macOS produces `Digit1` regardless of the layout's
// shifted symbol — `e.key` would be '!').
//
// Mapping (Plan 06-4 Item 3):
//   1..7              → I, ii, iii, IV, V, vi, vii°          (major-key diatonic)
//   Shift+1..7        → i, II, III, iv, v, VI, VII          (inverse quality)
//   'b' then 2/3/6/7  → bII, bIII, bVI, bVII (1500ms window)
//   'b' then anything else → buffer resets, normal handling resumes
//
//   r / R             → onReplay (always when hook is mounted)
//   n / N / Enter     → onNext (only when revealed)
//
// Form-element guard: ignores keydowns when target is INPUT / TEXTAREA / SELECT
// or contenteditable, matching the existing useKeyboardShortcuts convention.

import { useEffect, useRef } from 'react'
import type { Chord, DegreeSymbol } from '../training/chordVocab'
import { resolveDegreeToChord } from '../training/chordVocab'

// ─── Degree maps (digit 1..7 → DegreeSymbol) ──────────────────────────────────

/** Plain digit → major-key diatonic degree. */
const PLAIN_DEGREES: Record<number, DegreeSymbol> = {
  1: 'I',
  2: 'ii',
  3: 'iii',
  4: 'IV',
  5: 'V',
  6: 'vi',
  7: 'vii°',
}

/** Shift+digit → inverse-quality variant of the same degree-root. */
const SHIFT_DEGREES: Record<number, DegreeSymbol> = {
  1: 'i',
  2: 'II',
  3: 'III',
  4: 'iv',
  5: 'v',
  6: 'VI',
  7: 'VII',
}

/** 'b' prefix + digit → borrowed flat degree (only 2/3/6/7 are valid). */
const FLAT_DEGREES: Partial<Record<number, DegreeSymbol>> = {
  2: 'bII',
  3: 'bIII',
  6: 'bVI',
  7: 'bVII',
}

const FLAT_PREFIX_WINDOW_MS = 1500

// ─── Hook surface ─────────────────────────────────────────────────────────────

export interface UseAnswerKeyboardArgs {
  /** Toggled chord set (sorted or unsorted — resolver doesn't care). */
  toggled: readonly Chord[]
  /** Trainer phase — gates guessing-only keys (1..7) and revealed-only keys (n/Enter). */
  phase: 'idle' | 'playing' | 'guessing' | 'revealed'
  onGuess: (chord: Chord) => void
  onReplay: () => void
  onNext: () => void
  /**
   * Mirror for the "♭ armed" UI hint. Called whenever the internal flatArmed
   * flag flips on/off. Optional; if omitted the hook still works silently.
   */
  onFlatArmedChange?: (armed: boolean) => void
}

/** Minimal keystroke shape consumed by `resolveKeystrokeToDegree`. */
export interface KeystrokeShape {
  /** DOM `KeyboardEvent.code` (e.g. "Digit1", "KeyR"). Layout-independent. */
  code: string
  /** DOM `KeyboardEvent.shiftKey`. */
  shiftKey: boolean
}

/**
 * Returns the DegreeSymbol that a keydown should submit, or null if the event
 * is not a chord keystroke. Exposed for unit testing the mapping in isolation.
 *
 * The `flatArmed` parameter represents whether the previous keystroke was a 'b'
 * within the 1500ms window. When true, only digits 2/3/6/7 produce a degree;
 * anything else resolves to null (caller clears the flag).
 */
export function resolveKeystrokeToDegree(
  e: KeystrokeShape,
  flatArmed: boolean,
): DegreeSymbol | null {
  // Digit handling: bind on `e.code` so Shift+1 (which yields e.key='!') still
  // resolves to Digit1 on US layouts.
  const codeMatch = /^Digit([1-7])$/.exec(e.code)
  if (codeMatch !== null) {
    const digit = Number(codeMatch[1])
    if (flatArmed) {
      // Only 2/3/6/7 are valid flat targets — others fall through and the
      // caller resets the flag.
      return FLAT_DEGREES[digit] ?? null
    }
    if (e.shiftKey) return SHIFT_DEGREES[digit]
    return PLAIN_DEGREES[digit]
  }
  return null
}

/**
 * Bind the answer-grid keyboard handler.
 *
 * Single window-level `keydown` listener. Uses the handler-ref pattern from
 * useKeyboardShortcuts so callers can pass fresh closures every render without
 * rebinding the event listener.
 */
export function useAnswerKeyboard(args: UseAnswerKeyboardArgs): void {
  const argsRef = useRef(args)
  argsRef.current = args

  // Internal state machine. Refs because they survive across keydown handlers
  // without forcing a re-render.
  const flatArmedRef = useRef(false)
  const flatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const clearFlat = (): void => {
      if (flatTimerRef.current !== null) {
        clearTimeout(flatTimerRef.current)
        flatTimerRef.current = null
      }
      if (flatArmedRef.current) {
        flatArmedRef.current = false
        argsRef.current.onFlatArmedChange?.(false)
      }
    }

    const onKey = (e: KeyboardEvent): void => {
      // Form-element guard — matches useKeyboardShortcuts convention.
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (target?.isContentEditable) return

      // Skip modifier-only keystrokes (Shift / Meta / Ctrl / Alt alone produce
      // a keydown with e.key === 'Shift' etc. — don't reset the flat buffer).
      if (e.key === 'Shift' || e.key === 'Meta' || e.key === 'Control' || e.key === 'Alt') return

      const { phase, toggled, onGuess, onReplay, onNext, onFlatArmedChange } = argsRef.current

      // ── 'r' / 'R' → onReplay (no preventDefault needed; idempotent action). ──
      if (e.key === 'r' || e.key === 'R') {
        clearFlat()
        e.preventDefault()
        onReplay()
        return
      }

      // ── 'n' / 'N' / Enter → onNext (revealed only). ──
      if (e.key === 'n' || e.key === 'N' || e.key === 'Enter') {
        clearFlat()
        if (phase === 'revealed') {
          e.preventDefault()
          onNext()
        }
        return
      }

      // ── 'b' prefix arms / re-arms the flat buffer (guessing only). ──
      if (e.key === 'b' || e.key === 'B') {
        if (phase !== 'guessing') return
        e.preventDefault()
        if (!flatArmedRef.current) {
          flatArmedRef.current = true
          onFlatArmedChange?.(true)
        }
        // Reset timer window
        if (flatTimerRef.current !== null) clearTimeout(flatTimerRef.current)
        flatTimerRef.current = setTimeout(clearFlat, FLAT_PREFIX_WINDOW_MS)
        return
      }

      // ── Digit handling (guessing only). ──
      if (phase !== 'guessing') {
        // A non-digit key in non-guessing phase still clears any armed buffer
        // (defensive; flat should never be armed outside guessing).
        clearFlat()
        return
      }

      const armed = flatArmedRef.current
      const degree = resolveKeystrokeToDegree(e, armed)

      // Any keystroke during guessing resets the flat buffer once consumed
      // (whether it landed a valid degree or not).
      if (armed) clearFlat()

      if (degree === null) {
        // Non-mapped key while guessing — silent no-op.
        return
      }

      e.preventDefault()
      const chord = resolveDegreeToChord(degree, toggled)
      if (chord !== null) onGuess(chord)
      // If resolveDegreeToChord returned null, the degree isn't toggled on —
      // silent no-op (don't surprise the user with an unexpected submission).
    }

    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (flatTimerRef.current !== null) clearTimeout(flatTimerRef.current)
    }
  }, [])
}
