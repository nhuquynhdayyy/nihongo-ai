import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { KanaItem } from '../learn/types'
import { KanaMatchGame } from './KanaMatchGame'

const items: KanaItem[] = [
  { id: 'a', character: 'あ', romaji: 'a', alphabet_type: 'Hiragana', category: 'basic', subcategory: 'vowel', mnemonic_tip: '' },
  { id: 'i', character: 'い', romaji: 'i', alphabet_type: 'Hiragana', category: 'basic', subcategory: 'vowel', mnemonic_tip: '' },
]

describe('KanaMatchGame', () => {
  it('matches kana with romaji and completes with a perfect result', () => {
    const onFinish = vi.fn()
    render(<KanaMatchGame items={items} onFinish={onFinish} />)
    for (const item of items) {
      fireEvent.click(screen.getByRole('button', { name: item.character }))
      fireEvent.click(screen.getByRole('button', { name: item.romaji }))
    }
    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(onFinish).toHaveBeenCalledWith({ stars: 3, wrongItemIds: [] })
    expect(screen.getByText(/2\/2/)).toBeInTheDocument()
  })
})
