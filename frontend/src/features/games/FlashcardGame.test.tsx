import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FlashcardGame } from './FlashcardGame'
import type { CurriculumItem } from '../learn/types'

vi.mock('../../shared/progressStore', () => ({
  useLearnedWords: () => ({ setMany: vi.fn() }),
}))

const items: CurriculumItem[] = [
  { id: 'w1', level: 'N5', group_id: 'g1', source: 'test', word: '猫', furigana: 'ねこ', meaning_vi: 'mèo' },
  { id: 'w2', level: 'N5', group_id: 'g1', source: 'test', word: '犬', furigana: 'いぬ', meaning_vi: 'chó' },
]

describe('FlashcardGame', () => {
  it('flips cards, records remembered and missed words, then offers retry', () => {
    const onFinish = vi.fn()
    render(<FlashcardGame items={items} level="N5" groupId="g1" onFinish={onFinish} />)

    expect(screen.getByText('猫')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /chạm để lật thẻ/i }))
    expect(screen.getByText('mèo')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ' }))
    fireEvent.click(screen.getByRole('button', { name: /chạm để lật thẻ/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Chưa nhớ' }))

    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 1, total: 2, wrongItemIds: ['w2'] }))
    expect(screen.getByRole('region', { name: /kết quả flashcard/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /chơi lại/i }))
    expect(screen.getByRole('region', { name: /flashcard lật thẻ/i })).toBeInTheDocument()
  })
})
