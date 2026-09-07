import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from '../lib/apiClient'
import TranslationPracticeScreen from './TranslationPracticeScreen'

const rubric = {
  grammar_score: 4,
  vocab_score: 5,
  meaning_score: 4.5,
  naturalness_score: 4,
  error_analysis: 'Câu dịch khá tự nhiên.',
  suggested_sentence: '今日は図書館で日本語を勉強しました。',
  total_score: 8.7,
}

describe('TranslationPracticeScreen', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('does not call API when text is empty', async () => {
    const user = userEvent.setup()
    const spy = vi.spyOn(apiClient, 'post')
    render(<TranslationPracticeScreen />)

    expect(screen.getByRole('button', { name: 'Chấm điểm' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Chấm điểm' }))

    expect(spy).not.toHaveBeenCalled()
  })

  it('calls grade API with entered text', async () => {
    const user = userEvent.setup()
    const spy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: rubric })
    render(<TranslationPracticeScreen />)

    await user.type(screen.getByLabelText('Bài dịch của bạn'), '今日は図書館で勉強しました。')
    await user.click(screen.getByRole('button', { name: 'Chấm điểm' }))

    await waitFor(() => expect(spy).toHaveBeenCalled())
    expect(spy).toHaveBeenCalledWith(
      '/api/translation/grade',
      expect.objectContaining({
        user_translation: '今日は図書館で勉強しました。',
        direction: 'vi_to_ja',
      }),
    )
  })

  it('shows loading state and disables submit while grading', async () => {
    const user = userEvent.setup()
    let resolveRequest: (value: { data: typeof rubric }) => void = () => {}
    vi.spyOn(apiClient, 'post').mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve
      }),
    )
    render(<TranslationPracticeScreen />)

    await user.type(screen.getByLabelText('Bài dịch của bạn'), '今日は図書館で勉強しました。')
    await user.click(screen.getByRole('button', { name: 'Chấm điểm' }))

    expect(screen.getByRole('button', { name: 'Đang chấm...' })).toBeDisabled()
    resolveRequest({ data: rubric })
  })

  it('opens modal with rubric result after successful API response', async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: rubric })
    render(<TranslationPracticeScreen />)

    await user.type(screen.getByLabelText('Bài dịch của bạn'), '今日は図書館で勉強しました。')
    await user.click(screen.getByRole('button', { name: 'Chấm điểm' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Ngữ pháp 35%')).toBeInTheDocument()
    expect(screen.getByText('Từ vựng/Kanji 25%')).toBeInTheDocument()
    expect(screen.getByText('Ngữ nghĩa 25%')).toBeInTheDocument()
    expect(screen.getByText('Độ tự nhiên 15%')).toBeInTheDocument()
    expect(screen.getByText('Tổng điểm: 8.7/10')).toBeInTheDocument()
    expect(screen.getByText(rubric.suggested_sentence)).toBeInTheDocument()
  })

  it('closes modal without clearing textarea', async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: rubric })
    render(<TranslationPracticeScreen />)

    const textarea = screen.getByLabelText('Bài dịch của bạn')
    await user.type(textarea, '今日は図書館で勉強しました。')
    await user.click(screen.getByRole('button', { name: 'Chấm điểm' }))
    await screen.findByRole('dialog')
    await user.click(screen.getByRole('button', { name: 'Đóng' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(textarea).toHaveValue('今日は図書館で勉強しました。')
  })

  it('shows error and does not open modal when API fails', async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, 'post').mockRejectedValueOnce(new Error('timeout'))
    render(<TranslationPracticeScreen />)

    await user.type(screen.getByLabelText('Bài dịch của bạn'), '今日は図書館で勉強しました。')
    await user.click(screen.getByRole('button', { name: 'Chấm điểm' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('timeout')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
