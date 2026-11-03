import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ProfileScreen from './ProfileScreen'
import { apiClient } from '../lib/apiClient'

const user = { id: 'user-1', email: 'mai@example.com', full_name: 'Mai Nguyễn', role: 'user', target_level: 'N3' }
const profile = {
  ...user,
  submissions: [
    { id: 'submission-1', exam_type: 'reading' as const, total_questions: 10, correct_count: 8, score: 80, duration_seconds: 125, submitted_at: '2026-09-26T08:00:00Z' },
    { id: 'submission-2', exam_type: 'vocab' as const, total_questions: 10, correct_count: 6, score: 60, duration_seconds: 90, submitted_at: '2026-09-25T08:00:00Z' },
  ],
}

afterEach(() => vi.restoreAllMocks())

describe('ProfileScreen', () => {
  it('loads read-only profile information and exam history', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: profile } as never)
    render(<ProfileScreen currentUser={user} />)

    expect(await screen.findByRole('heading', { name: 'Xin chào, Mai Nguyễn' })).toBeInTheDocument()
    expect(screen.getByText('Mục tiêu N3')).toBeInTheDocument()
    expect(screen.getByText('Lịch sử làm bài')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Đọc hiểu')).toBeInTheDocument()
    expect(screen.getByText('8/10 câu đúng')).toBeInTheDocument()
    expect(screen.getByText('70', { exact: true })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Thời gian' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Thời lượng' })).toBeInTheDocument()
  })

  it('filters the history by skill', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: profile } as never)
    const screenUser = userEvent.setup()
    render(<ProfileScreen currentUser={user} />)
    await screen.findByRole('heading', { name: 'Xin chào, Mai Nguyễn' })
    await screenUser.selectOptions(screen.getByLabelText('Lọc theo kỹ năng'), 'vocab')

    const table = within(screen.getByRole('table'))
    expect(table.getByText('Từ vựng')).toBeInTheDocument()
    expect(table.queryByText('Đọc hiểu')).not.toBeInTheDocument()
    expect(table.getByText('6/10 câu đúng')).toBeInTheDocument()
  })
})
