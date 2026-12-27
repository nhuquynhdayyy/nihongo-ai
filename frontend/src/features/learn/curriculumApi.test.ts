import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../lib/apiClient'
import { fetchCurriculumGames, fetchCurriculumGroups, fetchCurriculumItems, fetchKana, fetchChatLineScenario } from './curriculumApi'

vi.mock('../../lib/apiClient', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }))
const get = vi.mocked(apiClient.get)
const post = vi.mocked(apiClient.post)

describe('curriculumApi', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('fetches catalog, items, games and kana with API parameters', async () => {
    get.mockResolvedValue({ data: [] } as never)
    await expect(fetchCurriculumGroups('N5', 'vocab')).resolves.toEqual([])
    await expect(fetchCurriculumItems('N5', 'vocab', 'g1')).resolves.toEqual([])
    await expect(fetchCurriculumGames('N5', 'vocab', 'g1')).resolves.toEqual([])
    get.mockResolvedValue({ data: [{ items: [{ id: 'k1', character: 'あ' }] }] } as never)
    await expect(fetchKana('hiragana')).resolves.toEqual([{ id: 'k1', character: 'あ' }])
    expect(get).toHaveBeenCalled()
  })

  it('rejects invalid response shapes', async () => {
    get.mockResolvedValue({ data: {} } as never)
    await expect(fetchCurriculumGroups('N5', 'vocab')).rejects.toThrow()
    await expect(fetchCurriculumItems('N5', 'vocab')).rejects.toThrow()
    await expect(fetchCurriculumGames('N5', 'vocab', 'g1')).rejects.toThrow()
    await expect(fetchKana('hiragana')).rejects.toThrow()
  })

  it('deduplicates concurrent chat-line requests and validates the response', async () => {
    const scenario = { level: 'N5', group_id: 'g1', turns: [{ target_item_id: 'w1', jp: 'あ', vi: 'a', correct: { jp: 'あ', vi: 'a' }, choices: [{ jp: 'a', vi: 'a' }, { jp: 'b', vi: 'b' }, { jp: 'c', vi: 'c' }], tip: 'tip' }] }
    post.mockResolvedValue({ data: scenario } as never)
    const first = fetchChatLineScenario('N5', 'g1')
    const second = fetchChatLineScenario('N5', 'g1')
    expect(first).toBe(second)
    await expect(first).resolves.toEqual(scenario)
    expect(post).toHaveBeenCalledOnce()
  })
})
