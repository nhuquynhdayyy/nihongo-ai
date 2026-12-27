import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CurriculumItem } from '../learn/types'
import { VocabRaceGame } from './VocabRaceGame'

const items: CurriculumItem[] = Array.from({ length: 5 }, (_, index) => ({
  id: `v${index}`, level: 'N5', group_id: 'g1', source: 'test',
  word: `単語${index}`, furigana: `たんご${index}`, meaning_vi: `Nghĩa ${index}`,
}))

describe('VocabRaceGame', () => {
  afterEach(() => vi.useRealTimers())

  it('shows a data boundary for an empty lesson', () => {
    render(<VocabRaceGame items={[]} onFinish={vi.fn()} />)
    expect(screen.getByText(/chưa đủ dữ liệu/i)).toBeInTheDocument()
  })

  it('finishes a timed race with the actual score and lets the learner retry', async () => {
    vi.useFakeTimers()
    const onFinish = vi.fn()
    render(<VocabRaceGame items={items} onFinish={onFinish} />)
    fireEvent.click(screen.getByRole('button', { name: /bắt đầu 60 giây/i }))
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
    expect(onFinish).toHaveBeenCalledWith({ correct: 0, total: 0, stars: 1, wrongItemIds: [] })
    fireEvent.click(screen.getByRole('button', { name: /chơi lại/i }))
    expect(screen.getByRole('button', { name: /bắt đầu 60 giây/i })).toBeInTheDocument()
  })
})
