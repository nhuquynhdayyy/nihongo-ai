import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../lib/apiClient'
import ClickToLookup from './ClickToLookup'

vi.mock('../../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
  },
}))

describe('ClickToLookup Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders text content correctly when text prop is passed', () => {
    render(<ClickToLookup text="これはテストです。" />)
    expect(screen.getByText('これはテストです。')).toBeInTheDocument()
  })

  it('renders children nodes when children prop is passed', () => {
    render(
      <ClickToLookup>
        <span data-testid="custom-child">Japanese Reading Passage</span>
      </ClickToLookup>
    )
    expect(screen.getByTestId('custom-child')).toBeInTheDocument()
  })

  it('displays "Không tìm thấy nghĩa của từ này" when API returns 404 or empty', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce({
      response: { status: 404 },
    })

    // Mock window.getSelection
    const mockSelection = {
      isCollapsed: false,
      toString: () => '未知語',
      getRangeAt: () => ({
        getBoundingClientRect: () => ({
          left: 100,
          top: 100,
          right: 150,
          bottom: 120,
          width: 50,
          height: 20,
        }),
      }),
      rangeCount: 1,
    }
    vi.spyOn(window, 'getSelection').mockReturnValue(mockSelection as any)

    const { container } = render(<ClickToLookup text="未知語" />)
    const wrapper = container.firstChild as HTMLElement

    fireEvent.mouseUp(wrapper)

    await waitFor(() => {
      expect(screen.getByText('Không tìm thấy nghĩa của từ này')).toBeInTheDocument()
    })
  })

  it('displays word details when API returns lookup results', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [
        {
          word: '日本',
          furigana: 'にほん',
          meaning_vi: 'Nước Nhật, Nhật Bản',
          hanviet: 'NHẬT BẢN',
          jlpt_level: 'N5',
          pos: 'n',
        },
      ],
    })

    const mockSelection = {
      isCollapsed: false,
      toString: () => '日本',
      getRangeAt: () => ({
        getBoundingClientRect: () => ({
          left: 100,
          top: 100,
          right: 150,
          bottom: 120,
          width: 50,
          height: 20,
        }),
      }),
      rangeCount: 1,
    }
    vi.spyOn(window, 'getSelection').mockReturnValue(mockSelection as any)

    const { container } = render(<ClickToLookup text="日本に行きたい" />)
    const wrapper = container.firstChild as HTMLElement

    fireEvent.mouseUp(wrapper)

    await waitFor(() => {
      expect(screen.getAllByText('日本').length).toBeGreaterThan(0)
      expect(screen.getByText('にほん')).toBeInTheDocument()
      expect(screen.getByText('Nước Nhật, Nhật Bản')).toBeInTheDocument()
      expect(screen.getByText('Hán Việt: NHẬT BẢN')).toBeInTheDocument()
      expect(screen.getByText('Danh từ')).toBeInTheDocument()
    })
  })
})
