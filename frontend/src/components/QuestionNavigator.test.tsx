import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import QuestionNavigator from './QuestionNavigator'

describe('QuestionNavigator', () => {
  it('marks current and answered questions', () => {
    render(<QuestionNavigator total={3} currentIndex={2} answeredIndexes={[0, 1]} onNavigate={() => {}} />)
    expect(screen.getByRole('button', { name: 'Câu 1' })).toHaveTextContent('✓')
    expect(screen.getByRole('button', { name: 'Câu 3' })).toHaveAttribute('aria-current', 'step')
  })

  it('navigates to a selected question', async () => {
    const onNavigate = vi.fn()
    render(<QuestionNavigator total={3} currentIndex={0} answeredIndexes={[]} onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('button', { name: 'Câu 3' }))
    expect(onNavigate).toHaveBeenCalledWith(2)
  })
})
