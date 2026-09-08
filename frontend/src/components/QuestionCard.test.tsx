import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import QuestionCard from './QuestionCard'

const question = {
  id: 'q1',
  question_text: 'Choose the correct particle.',
  question_type: 'GRAMMAR_CHOICE',
  correct_option: 'B' as const,
  explanation: 'B is the correct answer.',
  options: [
    { id: 'a', option_key: 'A' as const, option_text: 'wa' },
    { id: 'b', option_key: 'B' as const, option_text: 'o' },
    { id: 'c', option_key: 'C' as const, option_text: 'ni' },
    { id: 'd', option_key: 'D' as const, option_text: 'de' },
  ],
}

describe('QuestionCard', () => {
  it('renders question text and four options', () => {
    render(<QuestionCard question={question} />)
    expect(screen.getByText(question.question_text)).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(4)
  })

  it('renders underline markup as an underline instead of literal tags', () => {
    render(<QuestionCard question={{ ...question, question_text: '私は<u>本</u>を読みます。' }} />)

    expect(screen.getByText('本').tagName).toBe('U')
    expect(screen.queryByText('<u>')).not.toBeInTheDocument()
  })

  it('sanitizes unsupported markup in question text', () => {
    render(<QuestionCard question={{ ...question, question_text: '<script>alert(1)</script><u>本</u>' }} />)

    expect(screen.queryByText('alert(1)')).not.toBeInTheDocument()
    expect(screen.getByText('本').tagName).toBe('U')
  })

  it('reports a correct answer', async () => {
    const onAnswer = vi.fn()
    render(<QuestionCard question={question} onAnswer={onAnswer} />)
    await userEvent.click(screen.getByRole('button', { name: /^B / }))
    expect(screen.getByText('Đúng')).toBeInTheDocument()
    expect(onAnswer).toHaveBeenCalledWith(true)
  })

  it('reports an incorrect answer and shows explanation', async () => {
    const onAnswer = vi.fn()
    render(<QuestionCard question={question} onAnswer={onAnswer} />)
    await userEvent.click(screen.getByRole('button', { name: /^A / }))
    expect(screen.getByText('Sai')).toBeInTheDocument()
    expect(screen.getByText(question.explanation)).toBeInTheDocument()
    expect(onAnswer).toHaveBeenCalledWith(false)
  })

  it('locks the answer after the first click', async () => {
    render(<QuestionCard question={question} />)
    const first = screen.getByRole('button', { name: /^A / })
    await userEvent.click(first)
    expect(screen.getByRole('button', { name: /^B / })).toBeDisabled()
  })

  it('checks a generated question through the backend and shows the result', async () => {
    const onAnswer = vi.fn()
    const onCheckAnswer = vi.fn().mockResolvedValue({
      is_correct: false,
      correct_option: 'B',
      explanation: 'The B option fits the sentence.',
    })
    const generatedQuestion = { ...question, correct_option: undefined, explanation: undefined }
    render(<QuestionCard question={generatedQuestion} onAnswer={onAnswer} onCheckAnswer={onCheckAnswer} />)

    await userEvent.click(screen.getByRole('button', { name: /^A / }))

    expect(onCheckAnswer).toHaveBeenCalledWith('q1', 'A')
    expect(await screen.findByText('Đáp án đúng: B')).toBeInTheDocument()
    expect(screen.getByText('The B option fits the sentence.')).toBeInTheDocument()
    expect(onAnswer).toHaveBeenCalledWith(false)
  })
})
