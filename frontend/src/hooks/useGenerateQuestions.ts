import { useMutation } from '@tanstack/react-query'

import { apiClient } from '../lib/apiClient'
import type { Question } from '../types/question'

export type GenerateQuestionsParams = Record<string, unknown>

export function useGenerateQuestions<T = Question[]>(endpoint: string, defaultParams?: GenerateQuestionsParams) {
  return useMutation({
    mutationFn: async (params?: GenerateQuestionsParams) => {
      const { data } = await apiClient.post<T>(endpoint, params ?? defaultParams)
      return data
    },
  })
}
