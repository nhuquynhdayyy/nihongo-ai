import { beforeEach, describe, expect, it, vi } from 'vitest'
import { evaluateCustomQuiz, extractPassageFromFile, generateCustomQuiz } from './readingApi'

describe('readingApi', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('generates a quiz with the requested level', async () => {
    const response = { passage: '本文', jlpt_level: 'N3', question_text: '問題', options: [], correct_option: 'A' }
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(response), { status: 200 }))
    await expect(generateCustomQuiz('本文', 'N3')).resolves.toEqual(response)
    expect(fetch).toHaveBeenCalledWith('/api/reading/custom/generate-quiz', expect.objectContaining({ method: 'POST' }))
  })

  it('throws API details for quiz generation and evaluation failures', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ detail: 'bad request' }), { status: 400 }))
    await expect(generateCustomQuiz('x')).rejects.toThrow('bad request')
    await expect(evaluateCustomQuiz({ passage: 'x', question_text: 'q', options: [], correct_option: 'A', user_choice: 'B' })).rejects.toThrow('bad request')
  })

  it('evaluates a quiz and extracts uploaded passage text', async () => {
    const evaluate = { is_correct: true, user_choice: 'A', correct_option: 'A', evidence_quote: 'x', evidence_vi: 'y', explanation: 'z' }
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify(evaluate), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ passage: '抽出された本文' }), { status: 200 }))
    await expect(evaluateCustomQuiz({ passage: 'x', question_text: 'q', options: [], correct_option: 'A', user_choice: 'A' })).resolves.toEqual(evaluate)
    await expect(extractPassageFromFile(new File(['本文'], 'passage.txt'))).resolves.toBe('抽出された本文')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('uses fallback error messages when an error response has no detail', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('not-json', { status: 500 }))
    await expect(extractPassageFromFile(new File(['x'], 'x.txt'))).rejects.toThrow()
  })
})
