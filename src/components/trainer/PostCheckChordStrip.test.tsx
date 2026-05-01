import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PostCheckChordStrip } from './PostCheckChordStrip'
import { compareChords, chordLabel, type Chord } from '../../training/chordVocab'

const I_MAJ: Chord = { degree: 'I', quality: 'maj', inversion: 0 }
const IV_MAJ: Chord = { degree: 'IV', quality: 'maj', inversion: 0 }
const V_MAJ: Chord = { degree: 'V', quality: 'maj', inversion: 0 }
const VI_MIN: Chord = { degree: 'vi', quality: 'min', inversion: 0 }

describe('PostCheckChordStrip', () => {
  it('returns null when toggled is empty', () => {
    const { container } = render(
      <PostCheckChordStrip
        toggled={[]}
        roundKey="C"
        instrument="piano"
        onPlayChord={vi.fn()}
      />
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders one button per toggled chord, sorted by compareChords', () => {
    const toggled = [V_MAJ, I_MAJ, VI_MIN, IV_MAJ]
    render(
      <PostCheckChordStrip
        toggled={toggled}
        roundKey="C"
        instrument="piano"
        onPlayChord={vi.fn()}
      />
    )
    const expected = [...toggled].sort(compareChords).map(chordLabel)
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(toggled.length)
    for (let i = 0; i < expected.length; i++) {
      expect(buttons[i].textContent).toContain(expected[i])
    }
  })

  it('clicking a card calls onPlayChord with the matching chord', async () => {
    const onPlayChord = vi.fn()
    const user = userEvent.setup()
    render(
      <PostCheckChordStrip
        toggled={[I_MAJ, V_MAJ]}
        roundKey="C"
        instrument="piano"
        onPlayChord={onPlayChord}
      />
    )
    await user.click(screen.getByTestId('chord-strip-V-maj-0'))
    expect(onPlayChord).toHaveBeenCalledTimes(1)
    expect(onPlayChord).toHaveBeenCalledWith(V_MAJ)
  })

  it('shows the bass pitch (e.g. "C3" / "G3") for each chord in piano voicing', () => {
    render(
      <PostCheckChordStrip
        toggled={[I_MAJ, V_MAJ]}
        roundKey="C"
        instrument="piano"
        onPlayChord={vi.fn()}
      />
    )
    // I in C piano root position → bass C3
    expect(screen.getByTestId('chord-strip-I-maj-0')).toHaveTextContent('C3')
    // V in C piano root position → bass G3
    expect(screen.getByTestId('chord-strip-V-maj-0')).toHaveTextContent('G3')
  })
})
