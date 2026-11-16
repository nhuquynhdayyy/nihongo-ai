import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import ResetPasswordScreen from './ResetPasswordScreen'
import { apiClient } from '../lib/apiClient'

vi.mock('../lib/apiClient', () => ({
  apiClient: { post: vi.fn() },
}))

const mockedPost = vi.mocked(apiClient.post)

describe('ResetPasswordScreen', () => {
  beforeEach(() => {
    mockedPost.mockReset()
    window.history.replaceState({}, '', '/')
  })

  it('blocks submission when the reset token is missing', () => {
    render(<ResetPasswordScreen />)

    expect(screen.getByRole('button', { name: /c.p nh.t m.t kh.u/i })).toBeDisabled()
    expect(screen.getByText(/token/i)).toBeInTheDocument()
    expect(mockedPost).not.toHaveBeenCalled()
  })

  it('validates password length and confirmation before calling the API', () => {
    window.history.replaceState({}, '', '/reset-password?token=abc')
    render(<ResetPasswordScreen />)
    const inputs = document.querySelectorAll('input[type="password"]')

    fireEvent.change(inputs[0], { target: { value: 'short' } })
    fireEvent.change(inputs[1], { target: { value: 'short' } })
    fireEvent.submit(screen.getByRole('button', { name: /c.p nh.t m.t kh.u/i }).closest('form')!)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(mockedPost).not.toHaveBeenCalled()

    fireEvent.change(inputs[0], { target: { value: 'longpassword' } })
    fireEvent.change(inputs[1], { target: { value: 'differentpassword' } })
    fireEvent.submit(screen.getByRole('button', { name: /c.p nh.t m.t kh.u/i }).closest('form')!)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(mockedPost).not.toHaveBeenCalled()
  })

  it('submits a valid password, shows success, and supports visibility toggles', async () => {
    window.history.replaceState({}, '', '/reset-password?token=reset-token')
    mockedPost.mockResolvedValue({ data: {} } as never)
    render(<ResetPasswordScreen />)
    const inputs = document.querySelectorAll('input[type="password"]')

    fireEvent.change(inputs[0], { target: { value: 'newpassword' } })
    fireEvent.change(inputs[1], { target: { value: 'newpassword' } })
    fireEvent.keyDown(inputs[0], { key: 'a' })
    fireEvent.click(screen.getByRole('button', { name: /hi.n m.t kh.u m.i/i }))
    expect(inputs[0]).toHaveAttribute('type', 'text')

    fireEvent.click(screen.getByRole('button', { name: /c.p nh.t m.t kh.u/i }))
    await waitFor(() => expect(mockedPost).toHaveBeenCalledWith('/api/auth/reset-password', {
      token: 'reset-token',
      new_password: 'newpassword',
    }))
    expect(screen.getByText(/th.nh c.ng/i)).toBeInTheDocument()
  })

  it('shows the API detail when resetting fails', async () => {
    window.history.replaceState({}, '', '/reset-password?token=expired')
    mockedPost.mockRejectedValue({ response: { data: { detail: 'Token expired' } } })
    render(<ResetPasswordScreen />)
    const inputs = document.querySelectorAll('input[type="password"]')
    fireEvent.change(inputs[0], { target: { value: 'newpassword' } })
    fireEvent.change(inputs[1], { target: { value: 'newpassword' } })
    fireEvent.click(screen.getByRole('button', { name: /c.p nh.t m.t kh.u/i }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Token expired'))
  })
})
