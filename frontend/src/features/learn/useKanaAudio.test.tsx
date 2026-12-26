import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useJapaneseAudio } from './useJapaneseAudio'
import { useKanaAudio } from './useKanaAudio'

vi.mock('./useJapaneseAudio', () => ({ useJapaneseAudio: vi.fn() }))
const mockedAudio = vi.mocked(useJapaneseAudio)

describe('useKanaAudio', () => {
  it('adapts kana identity and audio URL to the shared audio hook', () => {
    mockedAudio.mockReturnValue({ canPlay: true, isPlaying: false, play: vi.fn() })
    const { result } = renderHook(() => useKanaAudio({
      id: 'kana-a', alphabet_type: 'Hiragana', character: 'あ', romaji: 'a', category: 'basic',
      subcategory: '', mnemonic_tip: '', audio_url: '/audio/a.mp3',
    }))

    expect(mockedAudio).toHaveBeenCalledWith({ id: 'kana-a', text: 'あ', kind: 'kana', audioUrl: '/audio/a.mp3' })
    expect(result.current.notice).toBe('')
  })

  it('shows an unavailable notice when neither audio source can play', () => {
    mockedAudio.mockReturnValue({ canPlay: false, isPlaying: false, play: vi.fn() })
    const { result } = renderHook(() => useKanaAudio({
      id: 'kana-i', alphabet_type: 'Hiragana', character: 'い', romaji: 'i', category: 'basic',
      subcategory: '', mnemonic_tip: '',
    }))

    expect(result.current.canPlay).toBe(false)
    expect(result.current.notice).toMatch(/âm thanh/)
  })
})
