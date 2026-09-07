import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import PracticeScreen from './PracticeScreen'
import { useGenerateQuestions } from '../hooks/useGenerateQuestions'

vi.mock('../hooks/useGenerateQuestions')

const mockedUseGenerateQuestions = vi.mocked(useGenerateQuestions)

const makeMutation = (overrides = {}) => ({
  mutate: vi.fn(),
  data: undefined,
  isPending: false,
  isError: false,
  error: null,
  ...overrides,
})

const questions = Array.from({ length: 5 }, (_, index) => ({
  id: String(index),
  question_text: `Question ${index + 1}`,
  question_type: 'GRAMMAR_CHOICE',
  options: [
    { option_key: 'A' as const, option_text: 'は' },
    { option_key: 'B' as const, option_text: 'を' },
    { option_key: 'C' as const, option_text: 'に' },
    { option_key: 'D' as const, option_text: 'で' },
  ],
}))

describe('PracticeScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedUseGenerateQuestions.mockReturnValue(makeMutation() as ReturnType<typeof useGenerateQuestions>)
  })

  it('renders initial controls without calling mutate', () => {
    const mutation = makeMutation()
    mockedUseGenerateQuestions.mockReturnValue(mutation as ReturnType<typeof useGenerateQuestions>)

    render(<PracticeScreen />)

    expect(screen.getByLabelText('Cấp độ')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bắt đầu luyện tập' })).toBeInTheDocument()
    expect(mutation.mutate).not.toHaveBeenCalled()
  })

  it('calls grammar endpoint with selected N5 level after start', async () => {
    const user = userEvent.setup()
    const mutation = makeMutation()
    mockedUseGenerateQuestions.mockReturnValue(mutation as ReturnType<typeof useGenerateQuestions>)

    render(<PracticeScreen />)
    await user.click(screen.getByRole('button', { name: 'Bắt đầu luyện tập' }))

    expect(mockedUseGenerateQuestions).toHaveBeenLastCalledWith('/api/grammar/generate-questions', {
      level: 'N5',
      count: 5,
    })
    expect(mutation.mutate).toHaveBeenCalled()
  })

  it('shows loading indicator while waiting for API', () => {
    mockedUseGenerateQuestions.mockReturnValue(makeMutation({ isPending: true }) as ReturnType<typeof useGenerateQuestions>)

    render(<PracticeScreen />)

    expect(screen.getByRole('status')).toHaveTextContent('Đang tải câu hỏi...')
    expect(screen.queryAllByTestId('question-card')).toHaveLength(0)
  })

  it('renders five question cards after API succeeds', () => {
    mockedUseGenerateQuestions.mockReturnValue(makeMutation({ data: questions }) as ReturnType<typeof useGenerateQuestions>)

    render(<PracticeScreen />)

    expect(screen.getAllByTestId('question-card')).toHaveLength(5)
  })

  it('shows friendly error message when API fails', () => {
    mockedUseGenerateQuestions.mockReturnValue(makeMutation({ isError: true }) as ReturnType<typeof useGenerateQuestions>)

    render(<PracticeScreen />)

    expect(screen.getByRole('alert')).toHaveTextContent('Không thể tải câu hỏi')
  })
})
