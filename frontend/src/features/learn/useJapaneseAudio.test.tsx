import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useJapaneseAudio } from './useJapaneseAudio'

describe('useJapaneseAudio', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { getVoices: () => [{ lang: 'ja-JP' }], addEventListener: vi.fn(), removeEventListener: vi.fn(), cancel: vi.fn(), speak: vi.fn() },
    })
    vi.stubGlobal('SpeechSynthesisUtterance', class { lang = ''; voice: unknown = null; onend = () => undefined; onerror = () => undefined; constructor(public text: string) {} })
  })

  it('detects Japanese speech support and starts speech synthesis', async () => {
    const { result } = renderHook(() => useJapaneseAudio({ id: 'k1', text: 'あ', kind: 'kana' }))
    expect(result.current.canPlay).toBe(true)
    await act(async () => { await result.current.play() })
    expect(window.speechSynthesis.speak).toHaveBeenCalled()
  })

  it('uses an audio URL when available and clears playing state on end', async () => {
    const listeners: Record<string, () => void> = {}
    const audio = { addEventListener: (name: string, listener: () => void) => { listeners[name] = listener }, play: vi.fn().mockResolvedValue(undefined) }
    vi.stubGlobal('Audio', function MockAudio() { return audio })
    const { result } = renderHook(() => useJapaneseAudio({ id: 'w1', text: '言葉', kind: 'vocab', audioUrl: '/audio.mp3' }))
    await act(async () => { await result.current.play() })
    expect(audio.play).toHaveBeenCalled()
    expect(result.current.isPlaying).toBe(true)
    act(() => listeners.ended())
    expect(result.current.isPlaying).toBe(false)
  })
})
