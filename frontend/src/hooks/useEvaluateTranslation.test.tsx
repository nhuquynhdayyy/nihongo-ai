import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { apiClient } from '../lib/apiClient'
import { useEvaluateTranslation } from './useEvaluateTranslation'

const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>

describe('useEvaluateTranslation', () => {
  it('posts the translation grade payload', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: { total_score: 8 } })
    const { result } = renderHook(() => useEvaluateTranslation(), { wrapper })
    act(() => result.current.mutate({ original_sentence: 'Source', user_translation: 'Translation', direction: 'vi_to_ja', jlpt_level: 'N4' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/translation/grade', expect.any(Object)))
  })

  it('exposes API errors', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValueOnce(new Error('failed'))
    const { result } = renderHook(() => useEvaluateTranslation(), { wrapper })
    act(() => result.current.mutate({ original_sentence: 'Source', user_translation: 'Translation', direction: 'vi_to_ja', jlpt_level: 'N4' }))
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})
