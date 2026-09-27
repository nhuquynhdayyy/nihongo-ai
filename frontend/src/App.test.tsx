import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import App from './App'

const renderApp = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <App />
  </QueryClientProvider>,
)

describe('App routes', () => {
  afterEach(() => window.history.replaceState({}, '', '/practice'))

  it('opens the route that matches the current URL after refresh', () => {
    window.history.replaceState({}, '', '/reading')
    renderApp()

    expect(screen.getByRole('button', { name: 'Đọc hiểu' })).toHaveClass('bg-bauhaus-blue')
    expect(screen.getByRole('heading', { name: /Đọc Hiểu/i })).toBeInTheDocument()
  })

  it('updates the URL when switching screens', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(screen.getByRole('button', { name: 'Dịch câu' }))

    expect(window.location.pathname).toBe('/translation')
    expect(screen.getByRole('heading', { name: /Luyện Dịch Câu/i })).toBeInTheDocument()
  })
})
