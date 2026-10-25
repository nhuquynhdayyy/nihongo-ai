import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AudioButton } from './AudioButton'

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('AudioButton', () => {
  it('hides when no MP3 and the browser has no Japanese speech voice', () => {
    vi.stubGlobal('speechSynthesis', undefined)
    render(<AudioButton id="word-1" text="ふち" kind="vocab" />)
    expect(screen.queryByRole('button', { name: /nghe phát âm/i })).toBeNull()
  })

  it('shows an MP3 control without speech synthesis and only plays after click', () => {
    vi.stubGlobal('speechSynthesis', undefined)
    const playMock = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('Audio', class {
      addEventListener = vi.fn()
      play = playMock
    })
    render(<AudioButton id="word-1" text="ふち" kind="vocab" audioUrl="/sample.mp3" />)
    fireEvent.click(screen.getByRole('button', { name: /nghe phát âm/i }))
    expect(playMock).toHaveBeenCalledTimes(1)
  })
})
