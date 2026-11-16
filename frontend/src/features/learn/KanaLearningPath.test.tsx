import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { KanaLearningPath } from './KanaLearningPath'
import type { KanaItem } from './types'

const kana: KanaItem = {
  id: 'k1', alphabet_type: 'Hiragana', character: 'あ', romaji: 'a',
  category: 'Âm cơ bản', subcategory: 'nguyên âm', mnemonic_tip: 'A',
}

describe('KanaLearningPath', () => {
  beforeEach(() => localStorage.clear())

  it('shows an empty state when no Kana data exists', () => {
    render(<KanaLearningPath items={[]} alphabetType="Hiragana" />)
    expect(screen.getByText(/kana/i)).toBeInTheDocument()
  })

  it('renders roadmap and allows switching between lesson stages', () => {
    render(<KanaLearningPath items={[kana]} alphabetType="Hiragana" />)
    expect(screen.getByText('Hiragana')).toBeInTheDocument()
    expect(screen.getByText('あ')).toBeInTheDocument()
    const stageNav = screen.getByRole('navigation', { name: /trạm học/i })
    fireEvent.click(stageNav.querySelectorAll('button')[1])
    expect(screen.getByRole('navigation', { name: /trò chơi kana/i })).toBeInTheDocument()
    fireEvent.click(stageNav.querySelectorAll('button')[2])
    expect(screen.getByText(/kiểm tra gồm/i)).toBeInTheDocument()
  })
})
