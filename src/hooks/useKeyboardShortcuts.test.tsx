import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useKeyboardShortcuts } from './useKeyboardShortcuts'

afterEach(() => {
  // Defensive: clear any focus side-effects between tests
  if (document.activeElement && document.activeElement !== document.body) {
    ;(document.activeElement as HTMLElement).blur()
  }
})

function dispatchKeydownOn(target: EventTarget, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

describe('useKeyboardShortcuts', () => {
  it('invokes the matching handler when window receives a keydown', () => {
    const handler = vi.fn()
    renderHook(() => useKeyboardShortcuts({ '1': handler }))

    dispatchKeydownOn(window, '1')

    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('suppresses the handler when keydown target is an INPUT element', () => {
    const handler = vi.fn()
    const input = document.createElement('input')
    document.body.appendChild(input)

    renderHook(() => useKeyboardShortcuts({ '1': handler }))

    dispatchKeydownOn(input, '1')

    expect(handler).not.toHaveBeenCalled()
    input.remove()
  })

  it('suppresses the handler when keydown target is a TEXTAREA element', () => {
    const handler = vi.fn()
    const textarea = document.createElement('textarea')
    document.body.appendChild(textarea)

    renderHook(() => useKeyboardShortcuts({ '1': handler }))

    dispatchKeydownOn(textarea, '1')

    expect(handler).not.toHaveBeenCalled()
    textarea.remove()
  })

  it('suppresses the handler when keydown target is contenteditable', () => {
    const handler = vi.fn()
    const div = document.createElement('div')
    Object.defineProperty(div, 'isContentEditable', { value: true, configurable: true })
    document.body.appendChild(div)

    renderHook(() => useKeyboardShortcuts({ '1': handler }))

    dispatchKeydownOn(div, '1')

    expect(handler).not.toHaveBeenCalled()
    div.remove()
  })

  it('removes the keydown listener on unmount', () => {
    const handler = vi.fn()
    const { unmount } = renderHook(() => useKeyboardShortcuts({ '1': handler }))

    unmount()
    dispatchKeydownOn(window, '1')

    expect(handler).not.toHaveBeenCalled()
  })

  it('uses the freshest handler after rerender (handler-ref pattern, no stale closure)', () => {
    const original = vi.fn()
    const replacement = vi.fn()
    const { rerender } = renderHook(
      ({ shortcuts }: { shortcuts: Record<string, () => void> }) => useKeyboardShortcuts(shortcuts),
      { initialProps: { shortcuts: { '1': original } } }
    )

    rerender({ shortcuts: { '1': replacement } })
    dispatchKeydownOn(window, '1')

    expect(original).not.toHaveBeenCalled()
    expect(replacement).toHaveBeenCalledTimes(1)
  })
})
