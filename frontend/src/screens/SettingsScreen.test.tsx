import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import SettingsScreen from './SettingsScreen'
import { apiClient } from '../lib/apiClient'

const user = { id: 'user-1', email: 'mai@example.com', full_name: 'Mai Nguyễn', role: 'user', target_level: 'N3' }

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('SettingsScreen', () => {
  it('validates password confirmation before calling the API', async () => {
    const post = vi.spyOn(apiClient, 'post')
    const screenUser = userEvent.setup()
    render(<SettingsScreen currentUser={user} onProfileUpdated={vi.fn()} />)
    await screenUser.type(screen.getByLabelText('Mật khẩu hiện tại'), 'old-password')
    await screenUser.type(screen.getByLabelText('Mật khẩu mới'), 'new-password')
    await screenUser.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'different-password')
    await screenUser.click(screen.getByRole('button', { name: 'Cập nhật mật khẩu' }))

    expect(post).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Mật khẩu xác nhận chưa khớp.')
  })

  it('toggles password visibility and submits a valid password change', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({ data: {} } as never)
    const screenUser = userEvent.setup()
    render(<SettingsScreen currentUser={user} onProfileUpdated={vi.fn()} />)
    const current = screen.getByLabelText('Mật khẩu hiện tại')
    const toggle = screen.getByRole('button', { name: 'Hiện Mật khẩu hiện tại' })
    expect(current).toHaveAttribute('type', 'password')
    await screenUser.click(toggle)
    expect(current).toHaveAttribute('type', 'text')
    expect(toggle).toHaveAttribute('aria-pressed', 'true')

    await screenUser.type(current, 'old-password')
    await screenUser.type(screen.getByLabelText('Mật khẩu mới'), 'new-password')
    await screenUser.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'new-password')
    await screenUser.click(screen.getByRole('button', { name: 'Cập nhật mật khẩu' }))

    expect(apiClient.post).toHaveBeenCalledWith('/api/auth/change-password', { current_password: 'old-password', new_password: 'new-password' })
    expect(await screen.findByRole('status')).toHaveTextContent('Đổi mật khẩu thành công.')
  })

  it('saves the selected learning goal through the existing API', async () => {
    vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: { ...user, target_level: 'N1' } } as never)
    const onProfileUpdated = vi.fn()
    const screenUser = userEvent.setup()
    render(<SettingsScreen currentUser={user} onProfileUpdated={onProfileUpdated} />)
    await screenUser.selectOptions(screen.getByLabelText('Cấp độ mục tiêu'), 'N1')
    await screenUser.click(screen.getByRole('button', { name: 'Lưu mục tiêu' }))

    expect(apiClient.patch).toHaveBeenCalledWith('/api/auth/profile', { target_level: 'N1' })
    expect(onProfileUpdated).toHaveBeenCalledWith(expect.objectContaining({ target_level: 'N1' }))
  })
})
