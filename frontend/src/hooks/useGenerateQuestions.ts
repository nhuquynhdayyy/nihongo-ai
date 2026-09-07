import { useMutation } from '@tanstack/react-query'

import { apiClient } from '../lib/apiClient'
import type { Question } from '../types/question'

interface GenerateQuestionsParams {
  level: string
  count?: number
}

export function useGenerateQuestions(endpoint: string, params: GenerateQuestionsParams) {
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<Question[]>(endpoint, params)
      return data
    },
  })
}
