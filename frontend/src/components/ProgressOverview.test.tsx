import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'

import ProgressOverview from './ProgressOverview'
import { apiClient } from '../lib/apiClient'

vi.mock('../lib/apiClient', () => ({ apiClient: { get: vi.fn() } }))
const mockedGet = vi.mocked(apiClient.get)

function renderProgress() {
  return render(<QueryClientProvider client={new QueryClient()}><ProgressOverview /></QueryClientProvider>)
}

describe('ProgressOverview', () => {
  beforeEach(() => mockedGet.mockReset())

  it('shows real scores and an explicit empty state for missing skills', async () => {
    mockedGet.mockImplementation((url) => {
      if (url === '/api/progress/skill-breakdown') return Promise.resolve({ data: [
        { id: 'vocab', label: 'Từ vựng', value: 72, color: 'green' },
        { id: 'kanji', label: 'Hán tự', value: null, color: 'yellow' },
      ] }) as never
      if (url === '/api/progress/roadmap') return Promise.resolve({ data: [] }) as never
      if (url === '/api/user/activity-matrix') return Promise.resolve({ data: [] }) as never
      return Promise.resolve({ data: [] }) as never
    })

    renderProgress()

    expect(await screen.findByText('72%')).toBeInTheDocument()
    expect(screen.getByText('Chưa làm bài')).toBeInTheDocument()
    expect(screen.queryByText('Chưa có dữ liệu bài làm để tính năng lực.')).not.toBeInTheDocument()
  })

  it('keeps other panels available when one endpoint fails', async () => {
    mockedGet.mockImplementation((url) => {
      if (url === '/api/progress/skill-breakdown') return Promise.resolve({ data: [{ id: 'vocab', label: 'Từ vựng', value: 80, color: 'green' }] }) as never
      if (url === '/api/progress/roadmap') return Promise.resolve({ data: [{ id: 'foundation', title: 'Tuần 1 - 3', description: 'Nền tảng', status: 'current', week_start: 1, week_end: 3 }] }) as never
      if (url === '/api/user/activity-matrix') return Promise.reject(new Error('activity unavailable')) as never
      return Promise.resolve({ data: [{ id: 'first_test', name: 'Thi thử đầu tiên', kanji: '試', unlocked: true }] }) as never
    })

    renderProgress()

    expect(await screen.findByText('80%')).toBeInTheDocument()
    expect(await screen.findByText('Tuần 1 - 3')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Không tải được hoạt động.'))
  })
})
