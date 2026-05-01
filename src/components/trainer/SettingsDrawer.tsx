// src/components/trainer/SettingsDrawer.tsx — Phase 06 polish.
//
// Slide-in drawer from the right edge. Contains the chord matrix, the round
// controls, and the stats view. Triggered by a gear button rendered in the
// trainer's main view (caller wires open/setOpen).
//
// Behavior:
//   - ESC key closes the drawer when open.
//   - Clicking the dimmed backdrop closes the drawer.
//   - Children slide in via translate-x; backdrop fades in via opacity.
//
// Pure-prop component. State (`open`) is owned by the caller.

import { useEffect, type ReactNode } from 'react'

interface SettingsDrawerProps {
  open: boolean
  onClose: () => void
  children: ReactNode
}

const BACKDROP_OPEN = 'fixed inset-0 bg-black/60 z-40 transition-opacity duration-200 opacity-100'
const BACKDROP_CLOSED = 'fixed inset-0 bg-black/60 z-40 transition-opacity duration-200 opacity-0 pointer-events-none'
const PANEL_BASE =
  'fixed top-0 right-0 h-full w-full sm:w-[480px] bg-zinc-900 z-50 ' +
  'transition-transform duration-200 ease-out shadow-2xl overflow-y-auto'
const PANEL_OPEN = `${PANEL_BASE} translate-x-0`
const PANEL_CLOSED = `${PANEL_BASE} translate-x-full`

export function SettingsDrawer({ open, onClose, children }: SettingsDrawerProps) {
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  return (
    <>
      <div
        data-testid="settings-drawer-backdrop"
        className={open ? BACKDROP_OPEN : BACKDROP_CLOSED}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        data-testid="settings-drawer"
        className={open ? PANEL_OPEN : PANEL_CLOSED}
        aria-hidden={!open}
      >
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-zinc-100">Settings</h2>
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              aria-label="Close settings"
            >
              ✕
            </button>
          </div>
          {children}
        </div>
      </aside>
    </>
  )
}
