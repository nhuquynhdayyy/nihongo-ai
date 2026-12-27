import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LearnScreen from './LearnScreen'
import { fetchCurriculumGames, fetchCurriculumItems, fetchKana } from './curriculumApi'
import { useLesson } from './useLesson'

vi.mock('./curriculumApi', () => ({
  fetchCurriculumGames: vi.fn(),
  fetchCurriculumItems: vi.fn(),
  fetchCurriculumGroups: vi.fn(),
  fetchKana: vi.fn(),
}))
vi.mock('./learningApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('./learningApi')>(),
  fetchLearningProgress: vi.fn().mockResolvedValue([]),
}))
vi.mock('./useLesson', () => ({ useLesson: vi.fn() }))
vi.mock('./KanaLearningPath', () => ({ KanaLearningPath: ({ alphabetType }: { alphabetType: string }) => <div data-testid="kana-path">Kana path: {alphabetType}</div> }))
vi.mock('../../shared/progressStore', () => ({
  getProgress: vi.fn((_key: string, fallback: unknown) => fallback),
  setProgress: vi.fn(),
  useLearnedWords: vi.fn(() => ({ learnedIds: [], isLearned: () => false, toggle: vi.fn(), setMany: vi.fn(), count: 0, total: 0 })),
}))

const mockedUseLesson = vi.mocked(useLesson)
const mockedKana = vi.mocked(fetchKana)
const mockedGames = vi.mocked(fetchCurriculumGames)
const mockedItems = vi.mocked(fetchCurriculumItems)

function wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
}

const group = { id: 'g1', title: 'Bài 1', source: 'test', lesson_number: 1, count: 1 }
const item = { id: 'w1', level: 'N5' as const, group_id: 'g1', source: 'test', word: '猫', furigana: 'ねこ', meaning_vi: 'Con mèo' }

describe('LearnScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedKana.mockResolvedValue([{ id: 'k1', alphabet_type: 'Hiragana', character: 'あ', romaji: 'a', category: 'basic', subcategory: '', mnemonic_tip: '' }])
    mockedGames.mockResolvedValue([])
    mockedItems.mockResolvedValue([item] as never)
    mockedUseLesson.mockReturnValue({
      groups: { data: [], isLoading: false, isError: false, isSuccess: true, refetch: vi.fn() } as never,
      items: { data: [], isLoading: false, isError: false, isSuccess: true, refetch: vi.fn() } as never,
    })
  })

  it('renders beginner Kana content and changes alphabet', async () => {
    render(<LearnScreen section="beginner" />, { wrapper })
    expect(screen.getByRole('heading', { name: /học từng bước/i })).toBeInTheDocument()
    expect(await screen.findByTestId('kana-path')).toHaveTextContent('Hiragana')
    fireEvent.click(screen.getByRole('button', { name: 'Katakana' }))
    await waitFor(() => expect(screen.getByTestId('kana-path')).toHaveTextContent('Katakana'))
    expect(mockedKana).toHaveBeenCalled()
  })

  it('loads JLPT groups, selects content type and filters groups', async () => {
    mockedUseLesson.mockReturnValue({
      groups: { data: [group], isLoading: false, isError: false, isSuccess: true, refetch: vi.fn() } as never,
      items: { data: [item], isLoading: false, isError: false, isSuccess: true, refetch: vi.fn() } as never,
    })
    render(<LearnScreen section="jlpt" isLoggedIn />, { wrapper })
    expect((await screen.findAllByText('Bài 1')).length).toBeGreaterThan(0)
    const search = screen.getByPlaceholderText(/tìm bài/i)
    fireEvent.change(search, { target: { value: 'không tồn tại' } })
    expect(screen.getByText(/không tìm thấy bài phù hợp/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /ngữ pháp/i }))
    expect(screen.getByRole('group', { name: /loại nội dung/i })).toBeInTheDocument()
  })

  it('shows a recoverable error and retries the JLPT catalog request', async () => {
    const refetch = vi.fn()
    mockedUseLesson.mockReturnValue({
      groups: { data: undefined, isLoading: false, isError: true, isSuccess: false, refetch } as never,
      items: { data: [], isLoading: false, isError: false, isSuccess: true, refetch: vi.fn() } as never,
    })
    render(<LearnScreen section="jlpt" isLoggedIn />, { wrapper })

    expect(screen.getByRole('alert')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /thử lại|tải lại/i }))
    expect(refetch).toHaveBeenCalled()
  })

  it('changes JLPT level and reloads the curriculum hook for that level', () => {
    render(<LearnScreen section="jlpt" isLoggedIn />, { wrapper })
    fireEvent.click(screen.getByRole('button', { name: 'N4' }))
    expect(mockedUseLesson).toHaveBeenCalledWith('N4', 'vocab', '', true)
  })

  it('shows the guest sign-in boundary and returns to the lesson list', () => {
    mockedUseLesson.mockReturnValue({
      groups: { data: [group], isLoading: false, isError: false, isSuccess: true, refetch: vi.fn() } as never,
      items: { data: [item], isLoading: false, isError: false, isSuccess: true, refetch: vi.fn() } as never,
    })
    render(<LearnScreen section="jlpt" />, { wrapper })
    fireEvent.click(screen.getByRole('button', { name: 'Học' }))
    expect(screen.getByRole('heading', { name: /đăng nhập để lưu tiến độ/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /về danh sách/i }))
    expect(screen.getByRole('group', { name: /lọc từ vựng/i })).toBeInTheDocument()
  })

  it('shows a kana loading error and requests a retry', async () => {
    mockedKana.mockRejectedValue(new Error('kana offline'))
    render(<LearnScreen section="beginner" />, { wrapper })
    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toBeInTheDocument()
    const callsBeforeRetry = mockedKana.mock.calls.length
    fireEvent.click(screen.getByRole('button', { name: /thử lại|tải lại/i }))
    await waitFor(() => expect(mockedKana.mock.calls.length).toBeGreaterThan(callsBeforeRetry))
  })
})
