import { useJapaneseAudio, type JapaneseAudioKind } from '../features/learn/useJapaneseAudio'

interface AudioButtonProps {
  id: string
  text: string
  kind: JapaneseAudioKind
  audioUrl?: string
  className?: string
  compact?: boolean
}

/** Shared vocabulary/kana audio control; pass furigana as text for vocabulary. */
export function AudioButton({ id, text, kind, audioUrl, className = '', compact = false }: AudioButtonProps) {
  const audio = useJapaneseAudio({ id, text, kind, audioUrl })
  if (!audio.canPlay) return null
  return <button
    className={`audio-button ${compact ? 'audio-button-compact' : ''} ${className}`}
    type="button"
    aria-label={audio.isPlaying ? 'Đang phát âm thanh' : 'Nghe phát âm'}
    aria-pressed={audio.isPlaying}
    onClick={() => void audio.play()}
  >{compact ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" /><path d="M16 9a5 5 0 0 1 0 6M18.5 6.5a9 9 0 0 1 0 11" /></svg> : audio.isPlaying ? '▶ Đang phát' : '🔊 Nghe'}</button>
}
