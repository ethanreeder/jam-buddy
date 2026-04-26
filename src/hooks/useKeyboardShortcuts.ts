import { useEffect, useRef } from 'react'

export type ShortcutMap = Record<string, (e: KeyboardEvent) => void>

/**
 * Bind a map of KeyboardEvent.key strings to handler functions.
 *
 * Suppresses when the focused element is INPUT/TEXTAREA/SELECT or
 * contenteditable — matches ChordPlayer.tsx's keyboard convention.
 *
 * Handler-ref pattern: the listener is registered ONCE on mount; the ref
 * is updated every render so the listener always sees the freshest closure
 * without rebinding. Prevents stale-closure shortcut firing.
 */
export function useKeyboardShortcuts(shortcuts: ShortcutMap): void {
  const ref = useRef(shortcuts)
  ref.current = shortcuts

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (target?.isContentEditable) return

      const handler = ref.current[e.key]
      if (handler) {
        e.preventDefault()
        handler(e)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
