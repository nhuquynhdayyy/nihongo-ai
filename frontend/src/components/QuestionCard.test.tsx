import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import QuestionCard from './QuestionCard'

const question = {
  id: 'q1',
  question_text: '私は水（　）飲みます。',
  question_type: 'GRAMMAR_CHOICE',
  correct_option: 'B' as const,
  explanation: '飲みます nhận tân ngữ với を.',
  options: [
    { option_key: 'A' as const, option_text: 'は' },
    { option_key: 'B' as const, option_text: 'を' },
    { option_key: 'C' as const, option_text: 'に' },
    { option_key: 'D' as const, option_text: 'で' },
  ],
}

describe('QuestionCard', () => {
  it('renders question text and four options', () => {
    render(<QuestionCard question={question} />)

    expect(screen.getByText(/私は水/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /A は/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /B を/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /C に/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /D で/ })).toBeInTheDocument()
  })

  it('shows correct state and calls onAnswer true', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn()
    render(<QuestionCard question={question} onAnswer={onAnswer} />)

    await user.click(screen.getByRole('button', { name: /B を/ }))

    expect(screen.getByText('Đúng')).toBeInTheDocument()
    expect(onAnswer).toHaveBeenCalledWith(true)
  })

  it('shows wrong state, explanation, and calls onAnswer false', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn()
    render(<QuestionCard question={question} onAnswer={onAnswer} />)

    await user.click(screen.getByRole('button', { name: /A は/ }))

    expect(screen.getByText('Sai')).toBeInTheDocument()
    expect(screen.getByText(question.explanation)).toBeInTheDocument()
    expect(onAnswer).toHaveBeenCalledWith(false)
  })

  it('does not allow changing answer after first selection', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn()
    render(<QuestionCard question={question} onAnswer={onAnswer} />)

    await user.click(screen.getByRole('button', { name: /A は/ }))
    await user.click(screen.getByRole('button', { name: /B を/ }))

    expect(onAnswer).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('button')).toHaveLength(4)
    expect(screen.getByRole('button', { name: /B を/ })).toBeDisabled()
  })
})
