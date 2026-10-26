import type { KanaItem } from './types'
import { useJapaneseAudio } from './useJapaneseAudio'

/** Backwards-compatible adapter for existing kana callers. */
export function useKanaAudio(item: KanaItem) {
  const audio = useJapaneseAudio({ id: item.id, text: item.character, kind: 'kana', audioUrl: item.audio_url })
  return { ...audio, notice: audio.canPlay ? '' : 'Chưa có âm thanh cho chữ này' }
}
