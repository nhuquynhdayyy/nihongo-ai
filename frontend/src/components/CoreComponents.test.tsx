import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Badge from './Badge'
import Button from './Button'
import Card from './Card'
import CountdownTimer from './CountdownTimer'
import ModeSelector from './ModeSelector'
import ProgressSegmented from './ProgressSegmented'
import ScoreBadge from './ScoreBadge'
import Toast from './Toast'

afterEach(() => { vi.useRealTimers() })

describe('core presentational components', () => {
  it('renders all Badge color variants', () => {
    const { rerender } = render(<Badge>JLPT</Badge>)
    expect(screen.getByText('JLPT')).toHaveClass('bg-bauhaus-yellow')
    for (const color of ['red', 'blue', 'muted'] as const) {
      rerender(<Badge color={color}>JLPT</Badge>)
      expect(screen.getByText('JLPT')).toBeInTheDocument()
    }
  })

  it('forwards button props and fires click', () => {
    const onClick = vi.fn()
    render(<Button variant="danger" aria-label="submit" onClick={onClick}>Submit</Button>)
    fireEvent.click(screen.getByRole('button', { name: 'submit' }))
    expect(onClick).toHaveBeenCalledOnce()
    expect(screen.getByRole('button')).toHaveClass('bg-bauhaus-red')
  })

  it('renders Card as a section and preserves custom class', () => {
    render(<Card aria-label="card" className="custom-card">Content</Card>)
    expect(screen.getByRole('region', { name: 'card' })).toHaveClass('custom-card')
  })

  it('changes mode and respects disabled state', () => {
    const onChange = vi.fn()
    const { rerender } = render(<ModeSelector mode="practice" onChange={onChange} />)
    const buttons = screen.getAllByRole('button')
    fireEvent.click(buttons[1])
    expect(onChange).toHaveBeenCalledWith('test')
    rerender(<ModeSelector mode="test" onChange={onChange} disabled />)
    expect(screen.getAllByRole('button').every((button) => (button as HTMLButtonElement).disabled)).toBe(true)
  })

  it('renders segmented progress with accessible summary', () => {
    render(<ProgressSegmented total={4} completed={2} label="Progress" />)
    expect(screen.getByLabelText('Progress: 2/4')).toBeInTheDocument()
    expect(screen.getByLabelText('Progress: 2/4').children).toHaveLength(4)
  })

  it('uses score color thresholds', () => {
    const { rerender } = render(<ScoreBadge score={90} />)
    expect(screen.getByText(/90/).closest('div')).toHaveClass('bg-bauhaus-blue')
    rerender(<ScoreBadge score={60} suffix=" điểm" />)
    expect(screen.getByText(/60/).closest('div')).toHaveClass('bg-bauhaus-yellow')
    rerender(<ScoreBadge score={20} />)
    expect(screen.getByText(/20/).closest('div')).toHaveClass('bg-bauhaus-red')
  })

  it('closes Toast after its duration', async () => {
    vi.useFakeTimers()
    const onClose = vi.fn()
    render(<Toast message="Saved" onClose={onClose} duration={1000} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Saved')
    await act(async () => { vi.advanceTimersByTime(1000) })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('counts down and calls onTimeUp', async () => {
    vi.useFakeTimers()
    const onTimeUp = vi.fn()
    render(<CountdownTimer initialSeconds={2} onTimeUp={onTimeUp} />)
    expect(screen.getByRole('timer')).toHaveTextContent('00:02')
    await act(async () => { vi.advanceTimersByTime(1000) })
    expect(screen.getByRole('timer')).toHaveTextContent('00:01')
    await act(async () => { vi.advanceTimersByTime(1000) })
    expect(onTimeUp).toHaveBeenCalledOnce()
    expect(screen.getByRole('timer')).toHaveTextContent('00:00')
  })

  it('does not count down while paused', async () => {
    vi.useFakeTimers()
    const onTimeUp = vi.fn()
    render(<CountdownTimer initialSeconds={5} onTimeUp={onTimeUp} isPaused />)
    vi.advanceTimersByTime(5000)
    expect(onTimeUp).not.toHaveBeenCalled()
    expect(screen.getByRole('timer')).toHaveTextContent('00:05')
  })
})
