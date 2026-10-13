import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import DailyDashboardScreen from './DailyDashboardScreen'
import { apiClient } from '../lib/apiClient'

vi.mock('../lib/apiClient', () => ({ apiClient: { get: vi.fn() } }))
const mockedGet = vi.mocked(apiClient.get)

beforeEach(() => {
  mockedGet.mockReset()
})

function renderDashboard(onNavigate = vi.fn()) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <DailyDashboardScreen onNavigate={onNavigate} />
    </QueryClientProvider>,
  )
}

const dashboard = {
  display_name: 'Nguyên', exam_label: 'JLPT 12/2026', exam_date: '2026-12-06',
  days_remaining: 54, streak_count: 5, mission_total: 3, mission_completed: 1,
  recent_days: [false, false, true, true, true, true, true],
}

describe('DailyDashboardScreen', () => {
  it('navigates to the first unfinished task, not task index zero', async () => {
    mockedGet.mockImplementation((url) => {
      if (url === '/api/user/daily-dashboard') return Promise.resolve({ data: dashboard }) as never
      if (url === '/api/user/daily-tasks') return Promise.resolve({ data: [
        { task_id: 'practice', name: 'Làm một bài luyện ngắn', target: 1, current: 1, is_done: true, route: '/practice' },
        { task_id: 'review', name: 'Ôn lại từ trong sổ tay', target: 5, current: 0, is_done: false, route: '/notebook' },
      ] }) as never
      return Promise.resolve({ data: [] }) as never
    })
    const onNavigate = vi.fn()
    renderDashboard(onNavigate)

    await userEvent.click(await screen.findByRole('button', { name: /Bắt đầu nhiệm vụ/ }))
    expect(onNavigate).toHaveBeenCalledWith('/notebook')
  })

  it('shows a server error separately from the login state', async () => {
    mockedGet.mockRejectedValue({ isAxiosError: true, response: { status: 500 } })
    renderDashboard()

    expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được dashboard')
    expect(screen.queryByText(/Đăng nhập để xem/)).not.toBeInTheDocument()
  })
})
