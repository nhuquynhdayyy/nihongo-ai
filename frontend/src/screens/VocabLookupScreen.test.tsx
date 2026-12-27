import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import VocabLookupScreen from './VocabLookupScreen'
import { apiClient } from '../lib/apiClient'

vi.mock('../lib/apiClient', () => ({ apiClient: { get: vi.fn() } }))
const mockedGet = vi.mocked(apiClient.get)
const item = { id: 'vocab-1', word: '表記', furigana: 'ひょうき', romaji: 'hyouki', meaning: 'cách ghi', meaning_vi: 'cách ghi', jlpt_level: 'N2', examples: [] }

beforeEach(() => mockedGet.mockReset())

function renderScreen() {
  return render(<QueryClientProvider client={new QueryClient()}><VocabLookupScreen /></QueryClientProvider>)
}

describe('VocabLookupScreen', () => {
  it('searches the dictionary and displays the selected word', async () => {
    mockedGet.mockResolvedValueOnce({ data: [item] } as never)
    const user = userEvent.setup()
    renderScreen()
    await user.type(screen.getByRole('textbox', { name: 'Tìm từ vựng' }), '表記')
    await waitFor(() => expect(mockedGet).toHaveBeenCalledWith('/api/lookup/words', { params: { q: '表記', limit: 20 } }))
    await user.click(await screen.findByRole('button', { name: /表記/ }))
    expect(screen.getByRole('heading', { name: '表記' })).toBeInTheDocument()
  })

  it('shows an empty state when the dictionary has no matching word', async () => {
    mockedGet.mockResolvedValueOnce({ data: [] } as never)
    const user = userEvent.setup()
    renderScreen()
    await user.type(screen.getByRole('textbox', { name: 'Tìm từ vựng' }), 'không-có')
    expect(await screen.findByText('Không tìm thấy từ này trong từ điển.')).toBeInTheDocument()
  })
})
