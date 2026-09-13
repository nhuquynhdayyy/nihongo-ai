import { useMutation } from '@tanstack/react-query'

import { apiClient } from '../lib/apiClient'
import type { GrammarAnswerResult } from '../types/question'

export interface CheckAnswerParams {
  question_id: string
  selected_option: 'A' | 'B' | 'C' | 'D'
}

export function useCheckGrammarAnswer(endpoint = '/api/grammar/check-answer') {
  return useMutation({
    mutationFn: async (params: CheckAnswerParams) => {
      const { data } = await apiClient.post<GrammarAnswerResult>(endpoint, params)
      return data
    },
  })
}
