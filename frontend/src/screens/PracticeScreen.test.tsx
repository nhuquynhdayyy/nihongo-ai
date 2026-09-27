import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useGenerateQuestions } from '../hooks/useGenerateQuestions'
import { useCheckGrammarAnswer } from '../hooks/useCheckGrammarAnswer'
import PracticeScreen from './PracticeScreen'

vi.mock('../hooks/useGenerateQuestions')
vi.mock('../hooks/useCheckGrammarAnswer')
const mockedUseGenerateQuestions = vi.mocked(useGenerateQuestions)
const mockedUseCheckGrammarAnswer = vi.mocked(useCheckGrammarAnswer)

const makeMutation = (overrides = {}) => ({
  mutate: vi.fn(),
  reset: vi.fn(),
  data: undefined,
  isPending: false,
  isError: false,
  error: null,
  ...overrides,
})
const questions = Array.from({ length: 3 }, (_, index) => ({
  id: String(index),
  question_text: `Question ${index}`,
  question_type: 'GRAMMAR_CHOICE',
  options: [],
}))

describe('PracticeScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedUseGenerateQuestions.mockReturnValue(makeMutation() as unknown as ReturnType<typeof useGenerateQuestions>)
    mockedUseCheckGrammarAnswer.mockReturnValue({ mutateAsync: vi.fn(), reset: vi.fn() } as unknown as ReturnType<typeof useCheckGrammarAnswer>)
  })

  it('renders controls and mode sub-tabs', () => {
    render(<PracticeScreen />)
    expect(screen.getByLabelText('Cấp độ')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Chế độ Luyện tập/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Chế độ Kiểm tra/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Bắt đầu luyện tập/i })).toBeInTheDocument()
  })

  it('mutates the grammar endpoint with selected options', async () => {
    const mutation = makeMutation()
    mockedUseGenerateQuestions.mockReturnValue(mutation as unknown as ReturnType<typeof useGenerateQuestions>)
    await userEvent.click(render(<PracticeScreen />).getByRole('button', { name: /Bắt đầu luyện tập/i }))
    expect(mockedUseGenerateQuestions).toHaveBeenCalledWith('/api/grammar/generate-questions')
    expect(mockedUseCheckGrammarAnswer).toHaveBeenCalledWith('/api/grammar/check-answer')
    expect(mutation.mutate).toHaveBeenCalledWith({ level: 'N3', count: 5, question_type: 'ALL' })
  })

  it('switches to Test Mode and supports custom timer input', async () => {
    const user = userEvent.setup()
    render(<PracticeScreen />)
    await user.click(screen.getByRole('button', { name: /Chế độ Kiểm tra/i }))

    expect(screen.getByText('Thời gian làm bài')).toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Thời gian thi' }), 'custom')

    const input = screen.getByLabelText('Số phút tự chọn')
    expect(input).toBeInTheDocument()
    await user.click(input)
    await user.keyboard('{Control>}a{/Control}12')

    expect(screen.getByRole('button', { name: /Bắt đầu thi \(12 phút\)/i })).toBeInTheDocument()
  })

  it('shows loading and error states', () => {
    mockedUseGenerateQuestions.mockReturnValue(makeMutation({ isPending: true }) as unknown as ReturnType<typeof useGenerateQuestions>)
    const { rerender } = render(<PracticeScreen />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    mockedUseGenerateQuestions.mockReturnValue(makeMutation({ isError: true }) as unknown as ReturnType<typeof useGenerateQuestions>)
    rerender(<PracticeScreen />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('renders returned questions in Practice Mode with QuestionSidebar', () => {
    mockedUseGenerateQuestions.mockReturnValue(makeMutation({ data: questions }) as unknown as ReturnType<typeof useGenerateQuestions>)
    render(<PracticeScreen />)
    expect(screen.getAllByTestId('question-card')).toHaveLength(3)
    expect(screen.getByRole('complementary', { name: 'Bảng câu hỏi' })).toBeInTheDocument()
  })

  it('sends the selected vocabulary question type', async () => {
    const mutation = makeMutation()
    mockedUseGenerateQuestions.mockReturnValue(mutation as unknown as ReturnType<typeof useGenerateQuestions>)
    const view = render(<PracticeScreen />)

    await userEvent.click(view.getByRole('button', { name: 'Từ vựng' }))
    await userEvent.selectOptions(view.getByRole('combobox', { name: 'Dạng từ vựng' }), 'KANJI_IDENTIFY')
    await userEvent.click(view.getByRole('button', { name: /Bắt đầu luyện tập/i }))

    expect(mutation.mutate).toHaveBeenCalledWith({ level: 'N3', count: 5, question_type: 'KANJI_IDENTIFY' })
    expect(mockedUseCheckGrammarAnswer).toHaveBeenCalledWith('/api/vocab/check-answer')
  })
})
