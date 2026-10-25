import { useJapaneseAudio, type JapaneseAudioKind } from '../features/learn/useJapaneseAudio'

interface AudioButtonProps {
  id: string
  text: string
  kind: JapaneseAudioKind
  audioUrl?: string
  className?: string
}

/** Shared vocabulary/kana audio control; pass furigana as text for vocabulary. */
export function AudioButton({ id, text, kind, audioUrl, className = '' }: AudioButtonProps) {
  const audio = useJapaneseAudio({ id, text, kind, audioUrl })
  if (!audio.canPlay) return null
  return <button
    className={`audio-button ${className}`}
    type="button"
    aria-label={audio.isPlaying ? 'Đang phát âm thanh' : 'Nghe phát âm'}
    aria-pressed={audio.isPlaying}
    onClick={() => void audio.play()}
  >{audio.isPlaying ? '▶ Đang phát' : '🔊 Nghe'}</button>
}
