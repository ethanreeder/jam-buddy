import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SessionStatsBar } from './SessionStatsBar'

describe('SessionStatsBar', () => {
  it('renders 0 / 0 / 0% on a fresh session', () => {
    render(<SessionStatsBar sessionStats={{ correct: 0, total: 0 }} />)
    expect(screen.getByTestId('stat-correct')).toHaveTextContent('0')
    expect(screen.getByTestId('stat-total')).toHaveTextContent('0')
    expect(screen.getByTestId('stat-accuracy')).toHaveTextContent('0%')
  })

  it('renders 1 / 4 / 25% accurately', () => {
    render(<SessionStatsBar sessionStats={{ correct: 1, total: 4 }} />)
    expect(screen.getByTestId('stat-correct')).toHaveTextContent('1')
    expect(screen.getByTestId('stat-total')).toHaveTextContent('4')
    expect(screen.getByTestId('stat-accuracy')).toHaveTextContent('25%')
  })

  it('rounds accuracy to nearest integer percent (3/8 = 37.5 → 38)', () => {
    render(<SessionStatsBar sessionStats={{ correct: 3, total: 8 }} />)
    expect(screen.getByTestId('stat-accuracy')).toHaveTextContent('38%')
  })

  it('renders 100% when all correct', () => {
    render(<SessionStatsBar sessionStats={{ correct: 4, total: 4 }} />)
    expect(screen.getByTestId('stat-accuracy')).toHaveTextContent('100%')
  })

  it('renders the uppercase labels CORRECT, TOTAL, ACCURACY', () => {
    render(<SessionStatsBar sessionStats={{ correct: 0, total: 0 }} />)
    expect(screen.getByText(/correct/i)).toBeInTheDocument()
    expect(screen.getByText(/total/i)).toBeInTheDocument()
    expect(screen.getByText(/accuracy/i)).toBeInTheDocument()
  })
})
