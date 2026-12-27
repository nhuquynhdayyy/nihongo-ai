import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../lib/apiClient'
import { useCheckGrammarAnswer } from './useCheckGrammarAnswer'
import { useEvaluateTranslation } from './useEvaluateTranslation'
import { useGenerateQuestions } from './useGenerateQuestions'
import { useSubmitReadingExam } from './useSubmitReadingExam'

vi.mock('../lib/apiClient', () => ({ apiClient: { post: vi.fn() } }))
const post = vi.mocked(apiClient.post)

function wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{children}</QueryClientProvider>
}

describe('learning mutation hooks', () => {
  beforeEach(() => vi.clearAllMocks())

  it('posts grammar answers and exposes the response', async () => {
    post.mockResolvedValue({ data: { is_correct: true, correct_option: 'A' } } as never)
    const { result } = renderHook(() => useCheckGrammarAnswer(), { wrapper })
    result.current.mutate({ question_id: 'q1', selected_option: 'A' })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({ is_correct: true, correct_option: 'A' })
  })

  it('supports custom question endpoints and default params', async () => {
    post.mockResolvedValue({ data: [{ id: 'q1' }] } as never)
    const { result } = renderHook(() => useGenerateQuestions('/api/questions', { level: 'N5' }), { wrapper })
    result.current.mutate()
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(post).toHaveBeenCalledWith('/api/questions', { level: 'N5' })
  })

  it('covers translation and reading submission success and failure', async () => {
    post.mockResolvedValueOnce({ data: { score: 90 } } as never).mockRejectedValueOnce(new Error('offline'))
    const translation = renderHook(() => useEvaluateTranslation(), { wrapper })
    translation.result.current.mutate({ source_text: 'こんにちは', user_translation: 'Xin chào' } as never)
    await waitFor(() => expect(translation.result.current.isSuccess).toBe(true))
    const reading = renderHook(() => useSubmitReadingExam(), { wrapper })
    reading.result.current.mutate({ exam_id: 'e1', exam_type: 'reading', answers: [] })
    await waitFor(() => expect(reading.result.current.isError).toBe(true))
  })
})
