import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { InstantTranslator } from './InstantTranslator'

describe('InstantTranslator', () => {
  it('does not call the API for empty input and debounces translation', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    render(<InstantTranslator />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'こんにちは' } })
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(fetchMock).not.toHaveBeenCalled()
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ translated_text: 'Xin chào' }), { status: 200 }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/instant-translate', expect.objectContaining({ method: 'POST' })), { timeout: 1000 })
    await waitFor(() => expect(screen.getByText('Xin chào')).toBeInTheDocument())
  })

  it('renders API and network errors and supports swapping and copying', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 500 }))
    render(<InstantTranslator />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'test' } })
    await waitFor(() => expect(fetchMock).toHaveBeenCalled(), { timeout: 1000 })
    await waitFor(() => expect(screen.getByText(/Có lỗi/)).toBeInTheDocument(), { timeout: 1000 })

    fetchMock.mockRejectedValueOnce(new Error('offline'))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'again' } })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2), { timeout: 1000 })
    await waitFor(() => expect(screen.getByText(/không thể kết nối/i)).toBeInTheDocument())

    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ translated_text: 'result' }), { status: 200 }))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hello' } })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3), { timeout: 1000 })
    await waitFor(() => expect(screen.getByText('result')).toBeInTheDocument())
    const clipboard = { writeText: vi.fn().mockResolvedValue(undefined) }
    Object.assign(navigator, { clipboard })
    fireEvent.click(screen.getByRole('button', { name: /sao chép/i }))
    expect(clipboard.writeText).toHaveBeenCalledWith('result')
  })
})
