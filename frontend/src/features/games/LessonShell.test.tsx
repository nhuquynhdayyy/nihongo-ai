import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LessonShell } from './LessonShell'

describe('LessonShell', () => {
  it('renders the lesson shell and stations', () => {
    render(<LessonShell title="Vocabulary"><p>Content</p></LessonShell>)
    expect(screen.getByRole('region', { name: 'Vocabulary' })).toBeInTheDocument()
    expect(screen.getByText('Content')).toBeInTheDocument()
    expect(screen.getByLabelText(/3/)).toBeInTheDocument()
  })

  it('renders a result and retries the lesson', () => {
    const onRetry = vi.fn()
    render(<LessonShell title="Vocabulary" result={{ correct: 2, total: 3, stars: 2, wrongItemIds: ['w1'] }} onRetry={onRetry}><p>Hidden</p></LessonShell>)
    expect(screen.getByText(/2\/3/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button'))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})
