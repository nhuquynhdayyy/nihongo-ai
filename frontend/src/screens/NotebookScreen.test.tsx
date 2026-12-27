import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import NotebookScreen from './NotebookScreen'
import { apiClient } from '../lib/apiClient'

vi.mock('../lib/apiClient', () => ({ apiClient: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() } }))
const mockedClient = vi.mocked(apiClient)
const item = { id: 'v1', vocab_word: '猫', vocab_reading: 'ねこ', vocab_meaning: 'con mèo; mèo nhà', jlpt_level: 'N5', is_memorized: false, is_hard: false, created_at: '2026-01-01T00:00:00Z' }
const response = { data: { items: [item], total: 1, page: 1, page_size: 100, counts: { all: 1, new: 1, learning: 0, mastered: 0, hard: 0 } } }

beforeEach(() => {
  localStorage.clear()
  mockedClient.get.mockReset()
  mockedClient.patch.mockReset()
  mockedClient.post.mockReset()
  mockedClient.delete.mockReset()
})

describe('NotebookScreen', () => {
  it('asks unauthenticated users to sign in without calling the API', () => {
    render(<NotebookScreen />)
    expect(screen.getByText(/Vui lòng đăng nhập/i)).toBeInTheDocument()
    expect(mockedClient.get).not.toHaveBeenCalled()
  })

  it('loads entries, filters them, expands details and toggles memorized state', async () => {
    localStorage.setItem('access_token', 'token')
    mockedClient.get.mockResolvedValue(response as never)
    mockedClient.patch.mockResolvedValue({ data: { ...item, is_memorized: true } } as never)
    const user = userEvent.setup()
    render(<NotebookScreen />)
    expect(await screen.findByText('con mèo')).toBeInTheDocument()
    await user.type(screen.getByRole('searchbox', { name: 'Tìm trong sổ tay' }), 'không tồn tại')
    expect(screen.getByText('0 từ đang hiển thị')).toBeInTheDocument()
    await user.clear(screen.getByRole('searchbox', { name: 'Tìm trong sổ tay' }))
    await user.click(screen.getByRole('button', { name: /猫/ }))
    expect(screen.getByText(/Lưu ngày/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Đánh dấu thuộc' }))
    await waitFor(() => expect(mockedClient.patch).toHaveBeenCalledWith('/api/notebook/v1/toggle-memorized'))
  })

  it('shows API failure state', async () => {
    localStorage.setItem('access_token', 'token')
    mockedClient.get.mockRejectedValueOnce(new Error('network'))
    render(<NotebookScreen />)
    expect(await screen.findByText(/Không thể tải sổ tay/i)).toBeInTheDocument()
    expect(mockedClient.get).toHaveBeenCalledWith('/api/notebook', expect.anything())
  })
})
