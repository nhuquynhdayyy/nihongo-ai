import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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
})
