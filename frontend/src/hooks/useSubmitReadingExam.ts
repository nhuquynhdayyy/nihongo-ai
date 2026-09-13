import { useMutation } from '@tanstack/react-query'

import { apiClient } from '../lib/apiClient'
import type { ReadingSubmitRequest, ReadingSubmitResponse } from '../types/reading'

export function useSubmitReadingExam() {
  return useMutation({
    mutationFn: async (payload: ReadingSubmitRequest) => {
      const { data } = await apiClient.post<ReadingSubmitResponse>('/api/reading/submit', payload)
      return data
    },
  })
}
