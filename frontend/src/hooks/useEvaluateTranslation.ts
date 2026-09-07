import { useMutation } from '@tanstack/react-query'

import { apiClient } from '../lib/apiClient'
import type { TranslationGradeRequest, TranslationGradeResponse } from '../types/translation'

export function useEvaluateTranslation() {
  return useMutation({
    mutationFn: async (payload: TranslationGradeRequest) => {
      const { data } = await apiClient.post<TranslationGradeResponse>('/api/translation/grade', payload)
      return data
    },
  })
}
