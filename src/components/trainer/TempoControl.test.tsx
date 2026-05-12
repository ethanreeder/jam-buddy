// src/components/trainer/TempoControl.test.tsx — Plan 06-4 Item 5.

import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { TempoControl } from './TempoControl'

describe('TempoControl', () => {
  it('renders the current tempo value with "BPM" suffix', () => {
    render(<TempoControl value={88} onChange={vi.fn()} />)
    expect(screen.getByText(/88 BPM/)).toBeInTheDocument()
  })

  it('range slider min=40 max=160 step=1', () => {
    render(<TempoControl value={90} onChange={vi.fn()} />)
    const slider = screen.getByLabelText(/tempo/i) as HTMLInputElement
    expect(slider.type).toBe('range')
    expect(slider.min).toBe('40')
    expect(slider.max).toBe('160')
    expect(slider.step).toBe('1')
  })

  it('changing the slider invokes onChange with the new numeric value', () => {
    const onChange = vi.fn()
    render(<TempoControl value={90} onChange={onChange} />)
    const slider = screen.getByLabelText(/tempo/i) as HTMLInputElement
    fireEvent.change(slider, { target: { value: '120' } })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(120)
  })
})
