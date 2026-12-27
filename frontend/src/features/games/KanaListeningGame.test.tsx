import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { KanaItem } from '../learn/types'
import { KanaListeningGame } from './KanaListeningGame'

vi.mock('../learn/useKanaAudio', () => ({
  useKanaAudio: () => ({ canPlay: false, play: vi.fn() }),
}))

const items: KanaItem[] = [
  { id: 'ka', character: 'か', romaji: 'ka', alphabet_type: 'Hiragana', category: 'basic', subcategory: 'k', mnemonic_tip: '' },
  { id: 'ki', character: 'き', romaji: 'ki', alphabet_type: 'Hiragana', category: 'basic', subcategory: 'k', mnemonic_tip: '' },
  { id: 'ku', character: 'く', romaji: 'ku', alphabet_type: 'Hiragana', category: 'basic', subcategory: 'k', mnemonic_tip: '' },
  { id: 'ke', character: 'け', romaji: 'ke', alphabet_type: 'Hiragana', category: 'basic', subcategory: 'k', mnemonic_tip: '' },
  { id: 'ko', character: 'こ', romaji: 'ko', alphabet_type: 'Hiragana', category: 'basic', subcategory: 'k', mnemonic_tip: '' },
]

describe('KanaListeningGame', () => {
  afterEach(() => vi.restoreAllMocks())

  it('falls back to visible kana when audio is unavailable and advances after an answer', () => {
    const onFinish = vi.fn()
    render(<KanaListeningGame items={items} onFinish={onFinish} />)
    expect(screen.getByText(/không có âm thanh/i)).toBeInTheDocument()
    const switchButtons = screen.getByRole('group').querySelectorAll('button')
    fireEvent.click(switchButtons[1])

    expect(screen.getAllByRole('button', { name: /^[a-z]+$/ })).toHaveLength(4)
    fireEvent.click(screen.getAllByRole('button', { name: /^[a-z]+$/ })[0])
    expect(screen.getByText(/2\/5/)).toBeInTheDocument()
    expect(onFinish).not.toHaveBeenCalled()
  })

  it('includes exactly one correct choice on every randomized round', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.37)
    const onFinish = vi.fn()
    render(<KanaListeningGame items={items} onFinish={onFinish} />)
    fireEvent.click(screen.getByRole('button', { name: /chữ → romaji/i }))

    for (let round = 0; round < items.length; round += 1) {
      const questionCharacter = screen.getByRole('region').querySelector('.kana-question-card strong')?.textContent
      const correct = items.find((item) => item.character === questionCharacter)
      expect(correct).toBeDefined()

      const optionButtons = [...screen.getByRole('region').querySelectorAll('.kana-options button')]
      const labels = optionButtons.map((button) => button.textContent)
      expect(new Set(labels).size).toBe(labels.length)
      expect(labels).toContain(correct!.romaji)
      fireEvent.click(screen.getByRole('button', { name: correct!.romaji }))
    }

    expect(onFinish).toHaveBeenCalledOnce()
    expect(onFinish).toHaveBeenCalledWith({ stars: 3, wrongItemIds: [] })
  })
})
