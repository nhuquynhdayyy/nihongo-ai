import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { apiClient } from '../lib/apiClient'
import TranslationPracticeScreen from './TranslationPracticeScreen'

const result = {
  grammar_score: 4, vocab_score: 4, meaning_score: 4, naturalness_score: 4,
  error_analysis: 'Good.', suggested_sentence: 'Suggested.', total_score: 8,
}

const renderWithQueryClient = (ui: ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>)

describe('TranslationPracticeScreen', () => {
  it('keeps submit disabled until source and translation are entered', () => {
    renderWithQueryClient(<TranslationPracticeScreen />)
    expect(screen.getByRole('button', { name: 'Nộp bài' })).toBeDisabled()
  })

  it('posts the real translation contract and opens the result modal', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: result })
    const user = userEvent.setup()
    renderWithQueryClient(<TranslationPracticeScreen />)
    await user.type(screen.getByLabelText('Câu gốc'), '今日は勉強します。')
    await user.type(screen.getByLabelText('Bài dịch của bạn'), 'Hôm nay tôi học.')
    await user.click(screen.getByRole('button', { name: 'Nộp bài' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/translation/grade', expect.objectContaining({ user_translation: 'Hôm nay tôi học.' })))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('shows an error and no modal when grading fails', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValueOnce(new Error('timeout'))
    const user = userEvent.setup()
    renderWithQueryClient(<TranslationPracticeScreen />)
    await user.type(screen.getByLabelText('Câu gốc'), 'Source')
    await user.type(screen.getByLabelText('Bài dịch của bạn'), 'Translation')
    await user.click(screen.getByRole('button', { name: 'Nộp bài' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
