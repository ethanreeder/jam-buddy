import { useState, useCallback, useEffect, useRef } from 'react'
import { useAudioEngine } from '../hooks/useAudioEngine'
import { useMetronome } from '../hooks/useMetronome'
import { usePatterns, genId } from '../hooks/usePatterns'
import { parseProgression, getChordName, getRandomKey, KEYS, KEY_DISPLAY } from '../utils/nashville'
import { METRONOME_SOUNDS } from '../types'
import type { Section, MetronomeSound, PatternState, Instrument } from '../types'

// ─── small shared primitives ────────────────────────────────────────────────

const TIME_SIGNATURES = ['4/4', '3/4', '6/8', '2/4']

function StepButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="w-6 h-6 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-zinc-700 transition-colors text-sm font-bold leading-none"
    >{children}</button>
  )
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="bg-zinc-800 border border-zinc-600 rounded px-1.5 py-0.5 text-[10px] font-mono text-zinc-400 leading-none">
      {children}
    </kbd>
  )
}

function MetronomeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M7 21 L17 21 L14 4 L10 4 Z" />
      <line x1="5.5" y1="21" x2="18.5" y2="21" />
      <line x1="12" y1="19" x2="16.5" y2="8.5" />
      <circle cx="16.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

function NumberStepper({ label, value, min, max, step = 1, unit, onChange }: {
  label: string; value: number; min: number; max: number
  step?: number; unit: string; onChange: (v: number) => void
}) {
  const clamp = (v: number) => Math.max(min, Math.min(max, v))
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[10px] font-medium text-zinc-500 uppercase tracking-wider">{label}</span>
      <div className="flex items-center gap-1">
        <button onClick={() => onChange(clamp(value - step))}
          className="w-7 h-7 flex items-center justify-center rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white font-bold text-base transition-colors">−</button>
        <input type="number" value={value} min={min} max={max}
          onChange={e => onChange(clamp(Number(e.target.value)))}
          className="w-14 text-center bg-zinc-800 border border-zinc-700 text-white font-mono font-bold text-sm rounded py-1 focus:border-indigo-500 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button onClick={() => onChange(clamp(value + step))}
          className="w-7 h-7 flex items-center justify-center rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white font-bold text-base transition-colors">+</button>
      </div>
      <span className="text-[10px] text-zinc-600 text-center">{unit}</span>
    </div>
  )
}

function Divider() {
  return <div className="w-full h-px bg-zinc-800" />
}

// ─── SectionCard ─────────────────────────────────────────────────────────────

interface ActiveChord { si: number; ci: number }

function SectionCard({
  section, sectionIdx, resolvedKey, chordType, activeChord, canDelete,
  onNameChange, onProgressionChange, onBarCountChange, onRepeatsChange, onDelete,
}: {
  section: Section; sectionIdx: number; resolvedKey: string
  chordType: 'triad' | 'seventh'; activeChord: ActiveChord | null
  canDelete: boolean
  onNameChange: (v: string) => void
  onProgressionChange: (v: string) => void
  onBarCountChange: (ci: number, delta: number) => void
  onRepeatsChange: (delta: number) => void
  onDelete: () => void
}) {
  const degrees = parseProgression(section.progression)

  return (
    <div className="bg-zinc-900 rounded-xl p-4 flex flex-col gap-3 border border-zinc-700/50">
      {/* Section header */}
      <div className="flex items-center gap-2">
        <input
          value={section.name}
          onChange={e => onNameChange(e.target.value)}
          className="flex-1 bg-transparent text-white font-semibold text-sm focus:outline-none focus:border-b focus:border-indigo-500 min-w-0 truncate"
          placeholder="Section name"
        />
        {/* Repeat count */}
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-zinc-500 text-xs">×</span>
          <StepButton onClick={() => onRepeatsChange(-1)}>−</StepButton>
          <span className="text-white font-mono font-bold text-sm w-4 text-center">
            {section.repeats}
          </span>
          <StepButton onClick={() => onRepeatsChange(+1)}>+</StepButton>
          <span className="text-zinc-500 text-xs">repeat{section.repeats !== 1 ? 's' : ''}</span>
        </div>
        {canDelete && (
          <button onClick={onDelete}
            className="text-zinc-600 hover:text-red-400 transition-colors text-sm ml-1 shrink-0">✕</button>
        )}
      </div>

      {/* Progression input */}
      <input
        type="text"
        value={section.progression}
        onChange={e => onProgressionChange(e.target.value)}
        placeholder="e.g. 1-4-6-5"
        className="bg-zinc-800 text-white text-base font-mono rounded-lg px-3 py-2 border border-zinc-700 focus:border-indigo-500 focus:outline-none"
      />

      {/* Chord cards */}
      <div className="flex gap-2 flex-wrap">
        {degrees.map((deg, ci) => (
          <div key={ci}
            className={`flex flex-col items-center rounded-lg px-3 py-2 min-w-14 transition-all duration-100 ${
              activeChord?.si === sectionIdx && activeChord?.ci === ci
                ? 'bg-indigo-600 scale-105 shadow-lg shadow-indigo-500/30'
                : 'bg-zinc-800'
            }`}
          >
            <span className="text-xl font-bold text-white">{deg}</span>
            <span className="text-[10px] text-zinc-400 mt-0.5">
              {getChordName(resolvedKey, deg, chordType)}
            </span>
            <div className="flex items-center gap-0.5 mt-1.5">
              <StepButton onClick={() => onBarCountChange(ci, -1)}>−</StepButton>
              <span className="text-[11px] font-mono text-zinc-300 w-4 text-center">
                {section.barCounts[ci] ?? 1}
              </span>
              <StepButton onClick={() => onBarCountChange(ci, +1)}>+</StepButton>
            </div>
            <span className="text-[9px] text-zinc-600 mt-0.5">
              {(section.barCounts[ci] ?? 1) === 1 ? '1 bar' : `${section.barCounts[ci]} bars`}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── PatternPanel ─────────────────────────────────────────────────────────────

function PatternPanel({
  patterns, currentId, currentName,
  onNameChange, onLoad, onDelete, onNew,
}: {
  patterns: import('../types').SavedPattern[]
  currentId: string; currentName: string
  onNameChange: (v: string) => void
  onLoad: (p: import('../types').SavedPattern) => void
  onDelete: (id: string) => void
  onNew: () => void
}) {
  const [open, setOpen] = useState(false)

  const fmt = (ms: number) => {
    const d = new Date(ms)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div className="bg-zinc-800 rounded-xl overflow-hidden">
      {/* Header row */}
      <div className="flex items-center gap-2 px-4 py-3">
        <input
          value={currentName}
          onChange={e => onNameChange(e.target.value)}
          className="flex-1 bg-transparent text-white font-semibold focus:outline-none min-w-0"
          placeholder="Pattern name"
        />
        <span className="text-[10px] text-zinc-600 shrink-0">auto-saved</span>
        <button
          onClick={onNew}
          className="text-xs text-zinc-400 hover:text-white bg-zinc-700 hover:bg-zinc-600 rounded px-2 py-1 transition-colors shrink-0"
        >+ New</button>
        <button
          onClick={() => setOpen(o => !o)}
          className={`text-xs rounded px-2 py-1 transition-colors shrink-0 ${
            open ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white bg-zinc-700 hover:bg-zinc-600'
          }`}
        >{open ? 'Hide' : `Patterns (${patterns.length})`}</button>
      </div>

      {/* Pattern list */}
      {open && (
        <div className="border-t border-zinc-700 max-h-52 overflow-y-auto">
          {patterns.length === 0 && (
            <p className="text-zinc-500 text-xs px-4 py-3">No saved patterns yet.</p>
          )}
          {patterns.map(p => (
            <div key={p.id}
              className={`flex items-center gap-2 px-4 py-2.5 cursor-pointer transition-colors ${
                p.id === currentId
                  ? 'bg-indigo-600/20 border-l-2 border-indigo-500'
                  : 'hover:bg-zinc-700 border-l-2 border-transparent'
              }`}
              onClick={() => { onLoad(p); setOpen(false) }}
            >
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-medium truncate">{p.name}</p>
                <p className="text-zinc-500 text-[10px]">{fmt(p.savedAt)}</p>
              </div>
              <button
                onClick={e => { e.stopPropagation(); onDelete(p.id) }}
                className="text-zinc-600 hover:text-red-400 transition-colors text-sm shrink-0"
              >✕</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── default state helpers ───────────────────────────────────────────────────

function makeSection(name: string): Section {
  return { id: genId(), name, progression: '1-4-6-5', barCounts: [1, 1, 1, 1], repeats: 1 }
}

const DEFAULT_SECTIONS: Section[] = [makeSection('Section 1')]

// ─── ChordPlayer ─────────────────────────────────────────────────────────────

export function ChordPlayer() {
  // ── pattern meta
  const currentPatternIdRef = useRef<string>(genId())
  const [patternName, setPatternName] = useState('New Pattern')

  // ── musical state
  const [sections, setSections] = useState<Section[]>(DEFAULT_SECTIONS)
  const [keyMode, setKeyMode] = useState<'specific' | 'random'>('specific')
  const [selectedKey, setSelectedKey] = useState('C')
  const [actualKey, setActualKey] = useState('C')
  const [tempo, setTempoState] = useState(100)
  const [timeSignature, setTimeSignature] = useState('4/4')
  const [volume, setVolumeState] = useState(80)
  const [octave, setOctave] = useState(4)
  const [chordType, setChordType] = useState<'triad' | 'seventh'>('triad')
  const [instrument, setInstrument] = useState<Instrument>('piano')

  // ── playback state
  const [isPlaying, setIsPlaying] = useState(false)
  const [activeChord, setActiveChord] = useState<ActiveChord | null>(null)

  // ── metronome state
  const [metronomeOn, setMetronomeOn] = useState(false)
  const [metronomeSound, setMetronomeSound] = useState<MetronomeSound>('click')

  // ── hooks
  const audio = useAudioEngine()
  const { start, stop, setVolume, setTempo, loadInstrument } = audio
  const { enable: enableMetronome, disable: disableMetronome } = useMetronome()
  const { patterns, upsert, remove, getCurrentId, setCurrentId } = usePatterns()

  const resolvedKey = keyMode === 'random' ? actualKey : selectedKey
  const beatInterval = `${timeSignature.split('/')[1]}n`

  // ── restore last session on mount
  useEffect(() => {
    const lastId = getCurrentId()
    if (!lastId) return
    const stored = JSON.parse(localStorage.getItem('jam-buddy-patterns') ?? '[]') as import('../types').SavedPattern[]
    const found = stored.find(p => p.id === lastId)
    if (!found) return
    currentPatternIdRef.current = found.id
    setPatternName(found.name)
    const s = found.state
    setSections(s.sections)
    setSelectedKey(s.selectedKey)
    setKeyMode(s.keyMode)
    setTempoState(s.tempo)
    setTimeSignature(s.timeSignature)
    setVolumeState(s.volume)
    setOctave(s.octave)
    setChordType(s.chordType)
    // Legacy patterns saved before plan 06-3 may lack `instrument` — default to piano.
    setInstrument(s.instrument ?? 'piano')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── auto-save (debounced 600 ms)
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    clearTimeout(autoSaveTimer.current)
    autoSaveTimer.current = setTimeout(() => {
      const state: PatternState = {
        sections, selectedKey, keyMode, tempo, timeSignature, volume, octave, chordType, instrument,
      }
      upsert(currentPatternIdRef.current, patternName, state)
      setCurrentId(currentPatternIdRef.current)
    }, 600)
    return () => clearTimeout(autoSaveTimer.current)
  }, [sections, selectedKey, keyMode, tempo, timeSignature, volume, octave, chordType, instrument, patternName])

  // ── pattern actions
  const loadPattern = useCallback((p: import('../types').SavedPattern) => {
    currentPatternIdRef.current = p.id
    setPatternName(p.name)
    const s = p.state
    setSections(s.sections)
    setSelectedKey(s.selectedKey)
    setKeyMode(s.keyMode)
    setTempoState(s.tempo)
    setTimeSignature(s.timeSignature)
    setVolumeState(s.volume)
    setOctave(s.octave)
    setChordType(s.chordType)
    setInstrument(s.instrument ?? 'piano')
  }, [])

  const newPattern = useCallback(() => {
    currentPatternIdRef.current = genId()
    setPatternName('New Pattern')
    setSections([makeSection('Section 1')])
    setSelectedKey('C')
    setKeyMode('specific')
    setTempoState(100)
    setTimeSignature('4/4')
    setVolumeState(80)
    setOctave(4)
    setChordType('triad')
    setInstrument('piano')
  }, [])

  // ── section actions
  const addSection = () =>
    setSections(prev => [...prev, makeSection(`Section ${prev.length + 1}`)])

  const deleteSection = (id: string) =>
    setSections(prev => prev.filter(s => s.id !== id))

  const updateSectionName = (id: string, name: string) =>
    setSections(prev => prev.map(s => s.id === id ? { ...s, name } : s))

  const updateSectionProgression = (id: string, progression: string) => {
    const degrees = parseProgression(progression)
    setSections(prev => prev.map(s => {
      if (s.id !== id) return s
      const barCounts = degrees.map((_, i) => s.barCounts[i] ?? 1)
      return { ...s, progression, barCounts }
    }))
  }

  const updateBarCount = (id: string, ci: number, delta: number) =>
    setSections(prev => prev.map(s =>
      s.id !== id ? s : {
        ...s,
        barCounts: s.barCounts.map((b, i) => i === ci ? Math.max(1, Math.min(8, b + delta)) : b),
      }
    ))

  const updateRepeats = (id: string, delta: number) =>
    setSections(prev => prev.map(s =>
      s.id !== id ? s : { ...s, repeats: Math.max(1, Math.min(16, s.repeats + delta)) }
    ))

  // ── playback
  const handlePlay = useCallback(async () => {
    if (isPlaying) {
      stop(); setIsPlaying(false); setActiveChord(null)
      return
    }
    // Block start while samples are still loading — Space shortcut also funnels here.
    if (audio.status === 'loading') return
    const key = keyMode === 'random' ? getRandomKey() : selectedKey
    if (keyMode === 'random') setActualKey(key)
    setIsPlaying(true)
    try {
      await start({
        sections, key, tempo, timeSignature, volume, octave, chordType,
        instrument,
        onChordChange: (si, ci) => setActiveChord({ si, ci }),
      })
    } catch {
      // Sample load failed; the engine surfaces audio.error for display.
      // Roll the play state back so the user can re-arm with a different
      // instrument once they see the error.
      setIsPlaying(false)
      setActiveChord(null)
    }
  }, [isPlaying, audio.status, keyMode, selectedKey, sections, tempo, timeSignature, volume, octave, chordType, instrument, start, stop])

  const handleToggleMetronome = useCallback(() => {
    setMetronomeOn(prev => {
      if (prev) { disableMetronome() }
      else { enableMetronome(beatInterval, metronomeSound) }
      return !prev
    })
  }, [enableMetronome, disableMetronome, beatInterval, metronomeSound])

  // When sound or time sig changes while metronome is on, restart it
  useEffect(() => {
    if (metronomeOn) {
      disableMetronome()
      enableMetronome(beatInterval, metronomeSound)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metronomeSound, timeSignature])

  // ── keyboard shortcuts
  const handlePlayRef = useRef(handlePlay)
  const handleMetroRef = useRef(handleToggleMetronome)
  handlePlayRef.current = handlePlay
  handleMetroRef.current = handleToggleMetronome
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.code === 'Space') { e.preventDefault(); handlePlayRef.current() }
      else if (e.code === 'KeyM') { e.preventDefault(); handleMetroRef.current() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ── live-sync volume + tempo without restart
  useEffect(() => { if (isPlaying) setVolume(volume) }, [volume, isPlaying, setVolume])
  useEffect(() => { if (isPlaying) setTempo(tempo) }, [tempo, isPlaying, setTempo])

  // ── eager instrument preload on toggle (snappy UX — start() won't have to load).
  // Errors are swallowed here on purpose: start() reloads + surfaces the same
  // error through the hook's status/error fields.
  useEffect(() => {
    void loadInstrument(instrument).catch(() => { /* surfaced via status === 'error' */ })
  }, [instrument, loadInstrument])

  // ── render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col gap-6 max-w-2xl mx-auto p-8">

      {/* Pattern panel */}
      <PatternPanel
        patterns={patterns}
        currentId={currentPatternIdRef.current}
        currentName={patternName}
        onNameChange={setPatternName}
        onLoad={loadPattern}
        onDelete={remove}
        onNew={newPattern}
      />

      {/* Sections */}
      <div className="flex flex-col gap-3">
        <label className="text-sm font-medium text-zinc-300 uppercase tracking-wider">Progression</label>
        {sections.map((section, si) => (
          <SectionCard
            key={section.id}
            section={section}
            sectionIdx={si}
            resolvedKey={resolvedKey}
            chordType={chordType}
            activeChord={activeChord}
            canDelete={sections.length > 1}
            onNameChange={v => updateSectionName(section.id, v)}
            onProgressionChange={v => updateSectionProgression(section.id, v)}
            onBarCountChange={(ci, d) => updateBarCount(section.id, ci, d)}
            onRepeatsChange={d => updateRepeats(section.id, d)}
            onDelete={() => deleteSection(section.id)}
          />
        ))}
        <button
          onClick={addSection}
          className="text-sm text-zinc-400 hover:text-white border border-dashed border-zinc-700 hover:border-zinc-500 rounded-xl py-2.5 transition-colors"
        >+ Add Section</button>
      </div>

      {/* Key */}
      <div className="bg-zinc-800 rounded-xl p-6 flex flex-col gap-4">
        <label className="text-sm font-medium text-zinc-300 uppercase tracking-wider">Key</label>
        <div className="flex gap-2">
          {(['specific', 'random'] as const).map(m => (
            <button key={m} onClick={() => setKeyMode(m)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                keyMode === m ? 'bg-indigo-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-white'
              }`}
            >{m.charAt(0).toUpperCase() + m.slice(1)}</button>
          ))}
        </div>
        {keyMode === 'specific' ? (
          <div className="grid grid-cols-6 gap-2">
            {KEYS.map(k => (
              <button key={k} onClick={() => setSelectedKey(k)}
                className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                  selectedKey === k ? 'bg-indigo-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >{KEY_DISPLAY[k]}</button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="bg-zinc-900 rounded-lg px-4 py-2">
              <span className="text-zinc-400 text-sm">Current key: </span>
              <span className="text-white font-bold">{isPlaying ? actualKey : '—'}</span>
            </div>
            <span className="text-zinc-500 text-sm">Randomized on each play</span>
          </div>
        )}
      </div>

      {/* Instrument, Chord Type, Octave, Time Signature */}
      <div className="bg-zinc-800 rounded-xl p-6 flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-zinc-300 uppercase tracking-wider">Instrument</label>
          <div className="flex gap-2" role="group" aria-label="Instrument">
            {(['piano', 'guitar'] as const).map(inst => (
              <button key={inst} onClick={() => setInstrument(inst)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  instrument === inst ? 'bg-indigo-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >{inst === 'piano' ? 'Piano' : 'Guitar'}</button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-zinc-300 uppercase tracking-wider">Chord Type</label>
          <div className="flex gap-2">
            {(['triad', 'seventh'] as const).map(ct => (
              <button key={ct} onClick={() => setChordType(ct)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  chordType === ct ? 'bg-indigo-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >{ct === 'triad' ? 'Triad' : '7th Chord'}</button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-zinc-300 uppercase tracking-wider">Octave</label>
          <div className="flex items-center gap-3">
            <button onClick={() => setOctave(o => Math.max(2, o - 1))}
              className="w-9 h-9 rounded-lg bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-700 font-bold text-lg transition-colors">−</button>
            <span className="text-white font-mono font-bold text-xl w-8 text-center">{octave}</span>
            <button onClick={() => setOctave(o => Math.min(6, o + 1))}
              className="w-9 h-9 rounded-lg bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-700 font-bold text-lg transition-colors">+</button>
            <span className="text-zinc-500 text-sm ml-1">
              {octave <= 2 ? 'very low' : octave === 3 ? 'low' : octave === 4 ? 'mid' : octave === 5 ? 'high' : 'very high'}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-zinc-300 uppercase tracking-wider">Time Signature</label>
          <div className="flex gap-2">
            {TIME_SIGNATURES.map(ts => (
              <button key={ts} onClick={() => setTimeSignature(ts)}
                className={`px-4 py-2 rounded-lg font-mono font-bold transition-colors ${
                  timeSignature === ts ? 'bg-indigo-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >{ts}</button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Floating right-side transport ── */}
      <div className="fixed right-4 top-1/2 -translate-y-1/2 z-50">
        <div className="bg-zinc-900/95 backdrop-blur border border-zinc-700/80 rounded-2xl shadow-2xl shadow-black/40 p-4 flex flex-col gap-4 w-44">

          <div className="flex flex-col items-center gap-2">
            {(() => {
              const hasNoChords = sections.every(s => parseProgression(s.progression).length === 0)
              const isLoading = audio.status === 'loading'
              const disabled = hasNoChords || isLoading
              return (
                <button onClick={handlePlay} disabled={disabled}
                  title={isLoading ? 'Loading samples…' : 'Play / pause'}
                  data-testid="play-button"
                  className={`w-14 h-14 rounded-full font-bold shadow-lg transition-all active:scale-95 flex items-center justify-center text-xl ${
                    disabled
                      ? 'bg-zinc-700 text-zinc-500 cursor-not-allowed'
                      : isPlaying
                      ? 'bg-red-600 hover:bg-red-500 text-white shadow-red-500/20'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/20'
                  }`}
                >{isPlaying ? '⏹' : '▶'}</button>
              )
            })()}
            <Kbd>Space</Kbd>
            {audio.status === 'loading' && (
              <span className="text-[10px] text-zinc-400" data-testid="audio-loading">
                Loading {instrument}…
              </span>
            )}
            {audio.status === 'error' && audio.error && (
              <span
                className="text-[10px] text-red-400 text-center px-1 leading-tight"
                data-testid="audio-error"
                title={audio.error}
              >
                {audio.error}
              </span>
            )}
          </div>

          <Divider />

          <div className="flex flex-col items-center gap-2">
            <button onClick={handleToggleMetronome} title="Toggle metronome"
              className={`w-11 h-11 rounded-full shadow-md transition-all active:scale-95 flex items-center justify-center ${
                metronomeOn
                  ? 'bg-amber-500 hover:bg-amber-400 text-white shadow-amber-500/20'
                  : 'bg-zinc-700 hover:bg-zinc-600 text-zinc-300'
              }`}
            ><MetronomeIcon className="w-5 h-5" /></button>
            <Kbd>M</Kbd>
            {/* Sound selector */}
            <select
              value={metronomeSound}
              onChange={e => setMetronomeSound(e.target.value as MetronomeSound)}
              className="w-full bg-zinc-800 border border-zinc-700 text-zinc-300 text-[11px] rounded-lg px-2 py-1.5 focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              {METRONOME_SOUNDS.map(s => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>

          <Divider />

          <NumberStepper label="Tempo" value={tempo} min={40} max={240} unit="BPM"
            onChange={setTempoState} />

          <Divider />

          <NumberStepper label="Volume" value={volume} min={0} max={100} unit="%"
            onChange={setVolumeState} />

        </div>
      </div>
    </div>
  )
}
