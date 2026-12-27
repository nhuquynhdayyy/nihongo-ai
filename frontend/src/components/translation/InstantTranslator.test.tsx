import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InstantTranslator } from './InstantTranslator'

describe('InstantTranslator', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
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

  it('sends the selected language direction and clears stale output when input is cleared', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ translated_text: 'hello back' }), { status: 200 }),
    )
    render(<InstantTranslator />)
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'こんにちは' } })
    await act(async () => { await vi.advanceTimersByTimeAsync(600) })
    await act(async () => { await Promise.resolve() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      text: 'こんにちは', source_lang: 'ja', target_lang: 'vi',
    })
    expect(screen.getByText('hello back')).toBeInTheDocument()

    fireEvent.change(input, { target: { value: '' } })
    await act(async () => { await vi.advanceTimersByTimeAsync(600) })
    expect(screen.getByText(/bản dịch sẽ xuất hiện/i)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
