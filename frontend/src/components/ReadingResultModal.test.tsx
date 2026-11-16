import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ReadingResultModal from './ReadingResultModal'

const result = {
  total: 2,
  correct: 1,
  percentage: 50,
  duration_seconds: 42,
  results: [
    { question_id: 'q1', is_correct: true, selected_option: 'A', correct_option: 'A', explanation: 'Correct' },
    { question_id: 'q2', is_correct: false, selected_option: 'B', correct_option: 'C' },
  ],
}
const questions = [{ id: 'q1', question_text: 'Q1', options: [{ option_key: 'A', option_text: 'Answer A' }] }, { id: 'q2', question_text: 'Q2', options: [{ option_key: 'B', option_text: 'Answer B' }, { option_key: 'C', option_text: 'Answer C' }] }] as never

describe('ReadingResultModal', () => {
  it('does not render while closed or without result', () => {
    const { rerender } = render(<ReadingResultModal isOpen={false} result={result} onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    rerender(<ReadingResultModal isOpen result={null} onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders score, duration and answer review and closes', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<ReadingResultModal isOpen result={result} questions={questions} onClose={onClose} />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(screen.getByText(/42s/)).toBeInTheDocument()
    expect(screen.getByText('Correct')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Đóng/i }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
