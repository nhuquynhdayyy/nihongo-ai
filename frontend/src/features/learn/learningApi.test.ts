import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '../../lib/apiClient'
import { fetchLearningProgress, newLearningClientKey, saveMnemonic, startLearningSession, submitLearningAnswer, submitSession } from './learningApi'

vi.mock('../../lib/apiClient', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }))
const get = vi.mocked(apiClient.get)
const post = vi.mocked(apiClient.post)

describe('learningApi', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates a client key and starts a learning session', async () => {
    const session = { id: 's1', level: 'N5', lesson_id: 'l1' }
    post.mockResolvedValue({ data: session } as never)
    expect(newLearningClientKey()).toEqual(expect.any(String))
    await expect(startLearningSession('N5', 'l1', 'client-1')).resolves.toEqual(session)
    expect(post).toHaveBeenCalledWith('/api/learning/sessions', expect.objectContaining({ level: 'N5', lesson_id: 'l1', batch_size: 8 }))
  })

  it('loads progress and submits answers and mnemonics', async () => {
    get.mockResolvedValue({ data: [{ lesson_id: 'l1', status: 'current' }] } as never)
    post.mockResolvedValue({ data: { correct: true } } as never)
    await expect(fetchLearningProgress('N5')).resolves.toEqual([{ lesson_id: 'l1', status: 'current' }])
    const payload = { session_item_id: 'si1', stage: 'mcq' as const, action: 'answer' as const, answer: 'A', client_event_id: 'e1' }
    await expect(submitLearningAnswer('s1', payload)).resolves.toEqual({ correct: true })
    await expect(submitSession('s1', payload)).resolves.toEqual({ correct: true })
    await expect(saveMnemonic('N5', 'l1', 'w1', 'memory tip')).resolves.toEqual({ correct: true })
    expect(post).toHaveBeenCalledTimes(3)
  })

  it('propagates API failures and preserves request payloads for session and mnemonic actions', async () => {
    post.mockRejectedValueOnce(new Error('offline'))
    await expect(startLearningSession('N4', 'lesson-x', 'stable-key')).rejects.toThrow('offline')
    post.mockResolvedValue({ data: { saved: true } } as never)
    await expect(saveMnemonic('N3', 'lesson-y', 'word-z', 'hint')).resolves.toEqual({ saved: true })
    expect(post).toHaveBeenLastCalledWith('/api/learning/mnemonics', {
      level: 'N3', lesson_id: 'lesson-y', word_id: 'word-z', mnemonic: 'hint',
    })
  })
})
