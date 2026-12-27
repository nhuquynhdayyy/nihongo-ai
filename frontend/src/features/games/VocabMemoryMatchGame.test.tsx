import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CurriculumItem } from '../learn/types'
import { hasVocabMemoryData, VocabMemoryMatchGame } from './VocabMemoryMatchGame'

const items: CurriculumItem[] = Array.from({ length: 4 }, (_, index) => ({
  id: `v${index}`, level: 'N5', group_id: 'g1', source: 'test',
  word: `語${index}`, furigana: `ご${index}`, meaning_vi: `Nghĩa ${index}`,
}))

describe('VocabMemoryMatchGame', () => {
  afterEach(() => vi.useRealTimers())

  it('requires four distinct vocabulary pairs before starting', () => {
    expect(hasVocabMemoryData(items.slice(0, 3))).toBe(false)
    expect(hasVocabMemoryData(items)).toBe(true)
    render(<VocabMemoryMatchGame items={items.slice(0, 3)} onFinish={vi.fn()} />)
    expect(screen.getByText(/chưa đủ 4 cặp phân biệt/i)).toBeInTheDocument()
  })

  it('locks a mismatched pair, unlocks after feedback and reports timeout', async () => {
    vi.useFakeTimers()
    const onFinish = vi.fn()
    render(<VocabMemoryMatchGame items={items} onFinish={onFinish} />)
    fireEvent.click(screen.getByRole('button', { name: /語0/ }))
    fireEvent.click(screen.getByRole('button', { name: /Nghĩa 1/ }))
    expect(screen.getByRole('button', { name: /語2/ })).toBeDisabled()

    await act(async () => { await vi.advanceTimersByTimeAsync(700) })
    expect(screen.getByRole('button', { name: /語2/ })).toBeEnabled()
    await act(async () => { await vi.advanceTimersByTimeAsync(25_000) })
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 0, stars: 1, wrongItemIds: expect.arrayContaining(['v0', 'v1']) }))
    expect(screen.getByRole('button', { name: /chơi lại/i })).toBeInTheDocument()
  })
})
