import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { VocabularyQuizGame } from './VocabularyQuizGame'
import type { CurriculumItem } from '../learn/types'

const items: CurriculumItem[] = Array.from({ length: 5 }, (_, index) => ({
  id: `v${index}`, level: 'N5', group_id: 'g1', source: 'test', word: `言葉${index}`,
  furigana: `ことば${index}`, meaning_vi: `Nghĩa ${index}`,
}))

describe('VocabularyQuizGame', () => {
  it('shows empty state when there are not enough valid questions', () => {
    render(<VocabularyQuizGame items={items.slice(0, 2)} onFinish={vi.fn()} />)
    expect(screen.getByText(/chưa có đủ dữ liệu/i)).toBeInTheDocument()
  })

  it('starts a real practice round, shows feedback and supports next question', () => {
    render(<VocabularyQuizGame items={items} onFinish={vi.fn()} />)
    const count = screen.getByLabelText(/số lượng câu/i)
    fireEvent.change(count, { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu' }))
    expect(screen.getByRole('region', { name: /trắc nghiệm/i })).toBeInTheDocument()
    const options = screen.getAllByRole('button', { name: /[1-4]/ })
    fireEvent.click(options[0])
    expect(screen.getByRole('status')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /xem kết quả/i }))
    expect(screen.getByRole('button', { name: /chơi lại/i })).toBeInTheDocument()
  })
})
