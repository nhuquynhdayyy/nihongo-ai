import { useCallback, useEffect, useState } from 'react'

export type JapaneseAudioKind = 'kana' | 'vocab'
export interface JapaneseAudioInput {
  id: string
  text: string
  kind: JapaneseAudioKind
  audioUrl?: string
}

function japaneseVoiceAvailable() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window &&
    Boolean(window.speechSynthesis) &&
    typeof window.speechSynthesis.getVoices === 'function' &&
    window.speechSynthesis.getVoices().some((voice) => voice.lang.toLowerCase().startsWith('ja'))
}

export function useJapaneseAudio({ id, text, kind, audioUrl }: JapaneseAudioInput) {
  const [hasSpeech, setHasSpeech] = useState(japaneseVoiceAvailable)
  const [isPlaying, setIsPlaying] = useState(false)
  const canPlay = Boolean(audioUrl) || hasSpeech

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !window.speechSynthesis) return
    const refresh = () => setHasSpeech(japaneseVoiceAvailable())
    window.speechSynthesis.addEventListener('voiceschanged', refresh)
    refresh()
    return () => window.speechSynthesis.removeEventListener('voiceschanged', refresh)
  }, [])

  const play = useCallback(async () => {
    if (audioUrl) {
      try {
        const audio = new Audio(audioUrl)
        setIsPlaying(true)
        audio.addEventListener('ended', () => setIsPlaying(false), { once: true })
        audio.addEventListener('error', () => setIsPlaying(false), { once: true })
        await audio.play()
        return
      } catch { setIsPlaying(false) /* Fall back to a Japanese system voice. */ }
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !window.speechSynthesis) return
    const voice = window.speechSynthesis.getVoices().find((candidate) => candidate.lang.toLowerCase().startsWith('ja'))
    if (!voice || !text) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'ja-JP'
    utterance.voice = voice
    utterance.onend = () => setIsPlaying(false)
    utterance.onerror = () => setIsPlaying(false)
    setIsPlaying(true)
    window.speechSynthesis.speak(utterance)
  }, [audioUrl, id, kind, text])

  return { canPlay, isPlaying, play }
}
