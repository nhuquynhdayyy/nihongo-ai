import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminPage from './AdminPage'
import { apiClient } from '../lib/apiClient'

vi.mock('../lib/apiClient', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const get = vi.mocked(apiClient.get)
const patch = vi.mocked(apiClient.patch)

function renderAdmin(path = '/admin') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AdminPage adminName="Admin" onLogout={vi.fn()} onSwitchToStudent={vi.fn()} />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  get.mockImplementation(async (url) => {
    const endpoint = String(url)
    if (endpoint.endsWith('/stats')) return { data: { total_passages: 2, total_questions: 4, questions_by_type: {}, passages_by_level: {} } } as never
    if (endpoint.endsWith('/users')) return { data: [] } as never
    if (endpoint.includes('/questions')) return { data: { total: 0, items: [] } } as never
    if (endpoint.includes('/passages')) return { data: { total: 0, items: [] } } as never
    return { data: {} } as never
  })
})

describe('AdminPage', () => {
  it('loads the CMS dashboard and displays statistics', async () => {
    renderAdmin()
    expect(screen.getByRole('heading', { name: /khu vực quản trị/i })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('2')).toBeInTheDocument())
    expect(get).toHaveBeenCalledWith('/api/admin/stats')
    expect(get).toHaveBeenCalledWith('/api/admin/passages', expect.anything())
  })

  it('renders the users tab and requests users data', async () => {
    renderAdmin('/admin/users')
    expect(screen.getByRole('heading', { name: /học viên/i })).toBeInTheDocument()
    await waitFor(() => expect(get).toHaveBeenCalledWith('/api/admin/users'))
  })

  it('renders the JSON import tab', async () => {
    renderAdmin('/admin/import')
    expect(screen.getByRole('button', { name: 'Import File JSON' })).toBeInTheDocument()
    expect(screen.getByRole('textbox')).toBeInTheDocument()
    await waitFor(() => expect(get).toHaveBeenCalledWith('/api/admin/passages', expect.anything()))
  })

  it('shows an API error when loading users fails', async () => {
    get.mockImplementation(async (url) => {
      if (String(url) === '/api/admin/users') throw new Error('offline')
      return { data: {} } as never
    })
    renderAdmin('/admin/users')
    expect(await screen.findByText(/không thể tải danh sách người dùng/i)).toBeInTheDocument()
    expect(screen.getByText(/chưa có người dùng nào/i)).toBeInTheDocument()
  })

  it('opens account activity and sends the confirmed role change', async () => {
    const user = { id: 'u1', email: 'learner@example.test', full_name: 'Aki', role: 'user', target_level: 'N4', attempt_count: 1, created_at: '2026-01-02' }
    get.mockImplementation(async (url) => {
      if (String(url) === '/api/admin/users') return { data: [user] } as never
      if (String(url) === '/api/admin/users/u1') return { data: { ...user, submissions: [{ id: 's1', exam_type: 'reading', total_questions: 5, correct_count: 4, score: 80, duration_seconds: 125, submitted_at: '2026-01-03T10:00:00' }] } } as never
      return { data: {} } as never
    })
    patch.mockResolvedValue({ data: {} } as never)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderAdmin('/admin/users')

    fireEvent.click(await screen.findByRole('button', { name: 'Aki' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('4/5 câu đúng')
    expect(screen.getByRole('dialog')).toHaveTextContent('80%')
    fireEvent.click(screen.getByRole('button', { name: /thăng cấp admin/i }))
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/api/admin/users/u1/role?role=admin'))
  })
})
