import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from '../lib/apiClient'
import { useGenerateQuestions } from './useGenerateQuestions'

const makeWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

const questions = Array.from({ length: 3 }, (_, index) => ({
  id: String(index),
  question_text: `Question ${index}`,
  question_type: 'GRAMMAR_CHOICE',
  options: [
    { option_key: 'A' as const, option_text: 'は' },
    { option_key: 'B' as const, option_text: 'を' },
    { option_key: 'C' as const, option_text: 'に' },
    { option_key: 'D' as const, option_text: 'で' },
  ],
}))

describe('useGenerateQuestions', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('stores returned questions after mutate succeeds', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: questions })
    const { result } = renderHook(
      () => useGenerateQuestions('/api/grammar/generate-questions', { level: 'N5', count: 3 }),
      { wrapper: makeWrapper() },
    )

    act(() => result.current.mutate())

    await waitFor(() => expect(result.current.data).toHaveLength(3))
  })

  it('sets error state when api rejects', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValueOnce(new Error('server failed'))
    const { result } = renderHook(
      () => useGenerateQuestions('/api/grammar/generate-questions', { level: 'N5', count: 3 }),
      { wrapper: makeWrapper() },
    )

    act(() => result.current.mutate())

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toEqual(expect.objectContaining({ message: 'server failed' }))
  })

  it('exposes pending state while request is in flight', async () => {
    let resolveRequest: (value: { data: typeof questions }) => void = () => {}
    vi.spyOn(apiClient, 'post').mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve
      }),
    )
    const { result } = renderHook(
      () => useGenerateQuestions('/api/grammar/generate-questions', { level: 'N5', count: 3 }),
      { wrapper: makeWrapper() },
    )

    act(() => result.current.mutate())

    await waitFor(() => expect(result.current.isPending).toBe(true))
    act(() => resolveRequest({ data: questions }))
    await waitFor(() => expect(result.current.isPending).toBe(false))
  })
})
