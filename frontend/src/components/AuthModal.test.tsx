import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AuthModal from './AuthModal'
import { apiClient } from '../lib/apiClient'

vi.mock('../lib/apiClient', () => ({ apiClient: { post: vi.fn() } }))
const post = vi.mocked(apiClient.post)

function renderModal(onAuthSuccess = vi.fn()) {
  const onClose = vi.fn()
  render(<AuthModal isOpen onClose={onClose} onAuthSuccess={onAuthSuccess} />)
  return { onClose, onAuthSuccess }
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('AuthModal', () => {
  it('rejects invalid credentials locally and exposes password visibility', () => {
    renderModal()
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'bad-email' } })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'secret' } })
    fireEvent.submit(screen.getByRole('button', { name: /đăng nhập/i }).closest('form')!)
    expect(screen.getByText(/email không đúng định dạng/i)).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'learner@example.test' } })
    fireEvent.click(screen.getByRole('button', { name: /hiện mật khẩu/i }))
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('type', 'text')
  })

  it('submits login as form data and routes an admin to the admin area', async () => {
    const profile = { id: 'u1', email: 'admin@example.test', full_name: 'Admin', role: 'admin' }
    post.mockResolvedValue({ data: { access_token: 'test-token', user: profile } } as never)
    const { onAuthSuccess, onClose } = renderModal()
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: profile.email } })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'strong-pass' } })
    fireEvent.click(screen.getByRole('button', { name: /đăng nhập/i }))

    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/auth/login', expect.any(URLSearchParams), expect.anything()))
    expect(onAuthSuccess).toHaveBeenCalledWith(profile, '/admin')
    expect(onClose).toHaveBeenCalledOnce()
    expect(localStorage.getItem('access_token')).toBe('test-token')
  })

  it('sends a password reset request only after valid email entry', async () => {
    post.mockResolvedValue({ data: { message: 'ok' } } as never)
    renderModal()
    fireEvent.click(screen.getByRole('button', { name: /quên mật khẩu/i }))
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'learner@example.test' } })
    fireEvent.click(screen.getByRole('button', { name: /gửi liên kết xác nhận/i }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/auth/forgot-password', { email: 'learner@example.test' }))
    expect(screen.getByText(/đã gửi hướng dẫn đặt lại mật khẩu/i)).toBeInTheDocument()
  })
})
