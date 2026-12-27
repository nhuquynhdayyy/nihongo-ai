import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CurriculumItem } from '../learn/types'
import { buildBlankQuestions, hasVocabBlankData, romajiToKana, VocabBlankGame } from './VocabBlankGame'

const items: CurriculumItem[] = Array.from({ length: 5 }, (_, index) => ({
  id: `v${index}`, level: 'N5', group_id: 'g1', source: 'test', blank_ok: true,
  word: `単語${index}`, furigana: `たんご${index}`, meaning_vi: `Nghĩa ${index}`,
}))

describe('VocabBlankGame', () => {
  it('validates eligible items and converts romaji with syllable and nasal boundaries', () => {
    expect(buildBlankQuestions(items)).toHaveLength(5)
    expect(hasVocabBlankData(items.slice(0, 4))).toBe(false)
    expect(hasVocabBlankData(items)).toBe(true)
    expect(romajiToKana('kya')).toBe('きゃ')
    expect(romajiToKana('konnichiha', true)).toBe('こんにちは')
    expect(romajiToKana('n')).toBe('n')
  })

  it('blocks identical prompt and answer fields, then scores a correct response', () => {
    const onFinish = vi.fn()
    render(<VocabBlankGame items={items} onFinish={onFinish} />)
    fireEvent.change(screen.getByLabelText(/cần trả lời bằng/i), { target: { value: 'meaning_vi' } })
    expect(screen.getByRole('button', { name: /bắt đầu/i })).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/cần trả lời bằng/i), { target: { value: 'word' } })
    fireEvent.change(screen.getByLabelText(/số lượng câu/i), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: /bắt đầu/i }))
    const prompt = screen.getByText(/^Nghĩa \d$/).textContent
    const target = items.find((item) => item.meaning_vi === prompt)!
    fireEvent.change(screen.getByLabelText(/nhập từ/i), { target: { value: target.word } })
    fireEvent.click(screen.getByRole('button', { name: /kiểm tra/i }))
    expect(screen.getByRole('status')).toHaveTextContent(/đúng rồi/i)
    fireEvent.click(screen.getByRole('button', { name: /xem kết quả/i }))
    expect(onFinish).toHaveBeenCalledWith({ correct: 1, total: 1, stars: 3, wrongItemIds: [] })
  })
})
