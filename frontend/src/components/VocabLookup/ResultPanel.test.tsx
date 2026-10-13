import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import ResultPanel from './ResultPanel'
import { apiClient } from '../../lib/apiClient'

vi.mock('../../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn().mockResolvedValue({ data: { segments: [] } }),
    post: vi.fn(),
  },
}))

const mockedPost = vi.mocked(apiClient.post)

beforeEach(() => {
  mockedPost.mockReset()
  vi.mocked(apiClient.get).mockReset()
  vi.mocked(apiClient.get).mockResolvedValue({ data: [] } as never)
})

function renderPanel() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ResultPanel vocab={{ word: '表記', furigana: 'ひょうき', meaning_vi: 'cách ghi' }} />
    </QueryClientProvider>,
  )
}

describe('ResultPanel Sensei flow', () => {
  it('shows a retryable error when Sensei is unavailable', async () => {
    mockedPost.mockRejectedValueOnce(new Error('Ollama unavailable'))
    renderPanel()

    await userEvent.click(screen.getByRole('button', { name: /Sensei/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Không thể lấy ví dụ từ Sensei')
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  })

  it('renders a successful Sensei example only once', async () => {
    mockedPost.mockResolvedValueOnce({ data: { jp: '商品名を表記する。', vi: 'Ghi tên sản phẩm.' } })
    renderPanel()

    await userEvent.click(screen.getByRole('button', { name: /Sensei/ }))
    await waitFor(() => expect(screen.getByText('Ghi tên sản phẩm.')).toBeInTheDocument())
    expect(screen.getAllByText('Ghi tên sản phẩm.')).toHaveLength(1)
  })
})
