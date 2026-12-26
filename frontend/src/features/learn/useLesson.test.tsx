import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchCurriculumGroups, fetchCurriculumItems } from './curriculumApi'
import { useLesson } from './useLesson'

vi.mock('./curriculumApi', () => ({
  fetchCurriculumGroups: vi.fn(),
  fetchCurriculumItems: vi.fn(),
}))

const groups = vi.mocked(fetchCurriculumGroups)
const items = vi.mocked(fetchCurriculumItems)

function wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
}

describe('useLesson', () => {
  beforeEach(() => vi.clearAllMocks())

  it('loads groups and items when enabled with a group id', async () => {
    groups.mockResolvedValue([{ id: 'g1', title: 'Lesson 1', source: 'test', lesson_number: 1, count: 2 }])
    items.mockResolvedValue([{ id: 'w1', level: 'N5', group_id: 'g1', source: 'test' }])
    const { result } = renderHook(() => useLesson('N5', 'vocab', 'g1'), { wrapper })
    await waitFor(() => expect(result.current.groups.isSuccess).toBe(true))
    await waitFor(() => expect(result.current.items.isSuccess).toBe(true))
    expect(result.current.groups.data).toHaveLength(1)
    expect(result.current.items.data).toHaveLength(1)
  })

  it('does not request queries when disabled or group id is empty', async () => {
    const { result } = renderHook(() => useLesson('N5', 'grammar', '', false), { wrapper })
    expect(result.current.groups.fetchStatus).toBe('idle')
    expect(result.current.items.fetchStatus).toBe('idle')
    expect(groups).not.toHaveBeenCalled()
    expect(items).not.toHaveBeenCalled()
  })

  it('exposes separate group and item errors without issuing items for a missing group', async () => {
    groups.mockRejectedValue(new Error('catalog offline'))
    const { result } = renderHook(() => useLesson('N2', 'grammar', ''), { wrapper })
    await waitFor(() => expect(result.current.groups.isError).toBe(true), { timeout: 5000 })
    expect(result.current.groups.error).toEqual(expect.objectContaining({ message: 'catalog offline' }))
    expect(result.current.items.fetchStatus).toBe('idle')
    expect(items).not.toHaveBeenCalled()
  })
})
