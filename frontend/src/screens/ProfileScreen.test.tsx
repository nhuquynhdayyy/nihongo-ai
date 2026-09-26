import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ProfileScreen from './ProfileScreen'
import { apiClient } from '../lib/apiClient'

const user = {
  id: 'user-1',
  email: 'mai@example.com',
  full_name: 'Mai Nguyễn',
  role: 'user',
  target_level: 'N3',
}

const profile = {
  ...user,
  submissions: [{
    id: 'submission-1',
    exam_type: 'reading' as const,
    total_questions: 10,
    correct_count: 8,
    score: 80,
    duration_seconds: 125,
    submitted_at: '2026-09-26T08:00:00Z',
  }],
}

afterEach(() => vi.restoreAllMocks())

describe('ProfileScreen', () => {
  it('loads account information and exam submission history', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: profile } as never)

    render(<ProfileScreen currentUser={user} onProfileUpdated={vi.fn()} />)

    expect(await screen.findByText('Mai Nguyễn')).toBeInTheDocument()
    expect(screen.getByText('mai@example.com')).toBeInTheDocument()
    expect(screen.getByText('Đọc hiểu')).toBeInTheDocument()
    expect(screen.getByText('8/10 câu đúng')).toBeInTheDocument()
    expect(screen.getByText('80%')).toBeInTheDocument()
  })

  it('saves the target level and updates the local profile', async () => {
    const update = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: { ...user, target_level: 'N1' } } as never)
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: profile } as never)
    const onProfileUpdated = vi.fn()
    const screenUser = userEvent.setup()

    render(<ProfileScreen currentUser={user} onProfileUpdated={onProfileUpdated} />)
    await screen.findByText('Mai Nguyễn')
    await screenUser.selectOptions(screen.getByLabelText('Cấp độ mục tiêu'), 'N1')
    await screenUser.click(screen.getByRole('button', { name: 'Lưu mục tiêu' }))

    expect(update).toHaveBeenCalledWith('/api/auth/profile', { target_level: 'N1' })
    expect(onProfileUpdated).toHaveBeenCalledWith(expect.objectContaining({ target_level: 'N1' }))
  })

  it('does not call the API when password confirmation does not match', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: profile } as never)
    const changePassword = vi.spyOn(apiClient, 'post')
    const screenUser = userEvent.setup()

    render(<ProfileScreen currentUser={user} onProfileUpdated={vi.fn()} />)
    await screen.findByText('Mai Nguyễn')
    await screenUser.type(screen.getByLabelText('Mật khẩu hiện tại'), 'old-password')
    await screenUser.type(screen.getByLabelText('Mật khẩu mới'), 'new-password')
    await screenUser.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'different-password')
    await screenUser.click(screen.getByRole('button', { name: 'Xác nhận đổi mật khẩu' }))

    expect(changePassword).not.toHaveBeenCalled()
    expect(screen.getByText('Mật khẩu xác nhận chưa khớp.')).toBeInTheDocument()
  })
})
