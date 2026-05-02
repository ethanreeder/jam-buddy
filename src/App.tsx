import { useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { ChordPlayer } from './components/ChordPlayer'
import { ChordTrainer } from './components/ChordTrainer'
import { Metronome } from './components/Metronome'
import { ScaleExplorer } from './components/ScaleExplorer'
import type { Mode } from './types'
import './index.css'

function renderMode(mode: Mode) {
  switch (mode) {
    case 'chord-player': return <ChordPlayer />
    case 'metronome': return <Metronome />
    case 'scale-explorer': return <ScaleExplorer />
    case 'chord-trainer': return <ChordTrainer />
  }
}

export default function App() {
  const [mode, setMode] = useState<Mode>('chord-trainer')

  return (
    <div className="flex h-screen bg-zinc-950 overflow-hidden">
      <Sidebar activeMode={mode} onModeChange={setMode} />
      <main className="flex-1 overflow-y-auto">
        {renderMode(mode)}
      </main>
    </div>
  )
}
