import type { Mode } from '../types'

interface NavItem {
  id: Mode
  label: string
  icon: string
}

const NAV_ITEMS: NavItem[] = [
  { id: 'chord-player', label: 'Chord Player', icon: '🎸' },
  { id: 'metronome', label: 'Metronome', icon: '🥁' },
  { id: 'scale-explorer', label: 'Scale Explorer', icon: '🎹' },
  { id: 'chord-trainer', label: 'Chord Trainer', icon: '🎯' },
]

interface SidebarProps {
  activeMode: Mode
  onModeChange: (mode: Mode) => void
}

export function Sidebar({ activeMode, onModeChange }: SidebarProps) {
  return (
    <aside className="w-56 bg-zinc-900 border-r border-zinc-800 flex flex-col">
      <div className="p-4 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <span className="text-xl">🎵</span>
          <span className="text-white font-bold text-lg">Music Buddy</span>
        </div>
      </div>
      <nav className="flex-1 p-2 flex flex-col gap-1">
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            onClick={() => onModeChange(item.id)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium w-full text-left transition-colors ${
              activeMode === item.id
                ? 'bg-indigo-600 text-white'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </aside>
  )
}
