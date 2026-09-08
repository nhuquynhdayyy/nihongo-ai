import { useMutation } from '@tanstack/react-query'

import { apiClient } from '../lib/apiClient'
import type { GrammarAnswerResult } from '../types/question'

interface GrammarAnswerParams {
  question_id: string
  selected_option: 'A' | 'B' | 'C' | 'D'
}

export function useCheckGrammarAnswer() {
  return useMutation({
    mutationFn: async (params: GrammarAnswerParams) => {
      const { data } = await apiClient.post<GrammarAnswerResult>('/api/grammar/check-answer', params)
      return data
    },
  })
}
