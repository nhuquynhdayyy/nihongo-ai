import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { apiClient } from '../lib/apiClient'
import TranslationPracticeScreen from './TranslationPracticeScreen'

const challengeData = {
  original_sentence: '今日は勉強します。',
  target_grammar_point: 'N3',
  hint: 'study',
  jlpt_level: 'N3',
  direction: 'vi_to_ja',
}

const result = {
  grammar_score: 4, vocab_score: 4, meaning_score: 4, naturalness_score: 4,
  error_analysis: 'Good.', suggested_sentence: 'Suggested.', total_score: 8,
}

const renderWithQueryClient = (ui: ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>)

describe('TranslationPracticeScreen', () => {
  it('keeps submit disabled until translation is entered', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: challengeData })
    renderWithQueryClient(<TranslationPracticeScreen />)
    expect(screen.getByRole('button', { name: 'Nộp bài dịch' })).toBeDisabled()
  })

  it('posts the real translation contract and opens the result modal', async () => {
    vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ data: challengeData })
      .mockResolvedValueOnce({ data: result })
    const user = userEvent.setup()
    renderWithQueryClient(<TranslationPracticeScreen />)

    await screen.findByText('今日は勉強します。')
    await user.type(screen.getByLabelText('Bài dịch của bạn'), 'Hôm nay tôi học.')
    await user.click(screen.getByRole('button', { name: 'Nộp bài dịch' }))
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/api/translation/grade', expect.objectContaining({ user_translation: 'Hôm nay tôi học.' })))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })
})
