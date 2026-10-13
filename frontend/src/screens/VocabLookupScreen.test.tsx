import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import VocabLookupScreen from './VocabLookupScreen'
import { apiClient } from '../lib/apiClient'

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
  },
}))

const mockedGet = vi.mocked(apiClient.get)

beforeEach(() => {
  mockedGet.mockReset()
})

function renderScreen() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <VocabLookupScreen />
    </QueryClientProvider>,
  )
}

describe('VocabLookupScreen', () => {
  it('loads study vocabulary with level and lesson_id, then selects the first word', async () => {
    mockedGet.mockResolvedValueOnce({
      data: [
        {
          id: 'vocab-1', word: '表記', furigana: 'ひょうき', romaji: 'hyouki',
          meaning: 'cách ghi', meaning_vi: 'cách ghi', jlpt_level: 'N2', examples: [],
        },
        {
          id: 'vocab-2', word: '承認', furigana: 'しょうにん', romaji: 'shounin',
          meaning: 'phê duyệt', meaning_vi: 'phê duyệt', jlpt_level: 'N2', examples: [],
        },
      ],
    } as never)

    renderScreen()

    await waitFor(() => expect(mockedGet).toHaveBeenCalledWith('/api/study/vocab', {
      params: { level: 'N2', lesson_id: '1' },
    }))
    expect(await screen.findByRole('button', { name: '表記' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '表記' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '承認' })).toBeInTheDocument()
  })

  it('shows a retryable error when the lesson vocabulary request fails', async () => {
    mockedGet.mockRejectedValueOnce(new Error('network'))
    renderScreen()

    expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được danh sách từ')
    mockedGet.mockResolvedValueOnce({ data: [] } as never)
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(2))
    expect(screen.getByText('Chưa có từ trong bài học này.')).toBeInTheDocument()
  })
})
