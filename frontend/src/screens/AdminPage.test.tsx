import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminPage from './AdminPage'
import { apiClient } from '../lib/apiClient'

vi.mock('../lib/apiClient', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

const get = vi.mocked(apiClient.get)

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

  it('shows an API error when loading the user tab fails', async () => {
    get.mockImplementation(async (url) => {
      if (String(url) === '/api/admin/users') throw new Error('offline')
      return { data: {} } as never
    })
    renderAdmin('/admin/users')
    expect(await screen.findByText(/không thể tải danh sách người dùng/i)).toBeInTheDocument()
    expect(screen.getByText(/chưa có người dùng nào/i)).toBeInTheDocument()
  })
})
