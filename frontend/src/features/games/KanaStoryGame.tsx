import { useEffect, useState } from 'react'
import type { KanaItem } from '../learn/types'
import { useKanaAudio } from '../learn/useKanaAudio'
import { LessonResultScreen } from './LessonShell'
import { KanaArt, hasKanaArt } from '../learn/KanaArt'

type Result = { stars: 1 | 2 | 3; wrongItemIds: string[]; rememberedItemIds: string[] }

function StoryCard({ item, flipped, onFlip, remembered, onRemember }: {
  item: KanaItem
  flipped: boolean
  onFlip: () => void
  remembered: boolean
  onRemember: (value: boolean) => void
}) {
  const audio = useKanaAudio(item)
  return <article className={`kana-story-card ${flipped ? 'is-flipped' : ''}`}>
    <button type="button" className="kana-story-face" onClick={onFlip} aria-label={flipped ? 'Hiện mặt chữ' : 'Lật thẻ'}>
      <span className="kana-story-character">{flipped ? item.romaji : item.character}</span>
      <span className="kana-story-label">{flipped ? item.character : item.romaji}</span>
      {flipped && <p>{item.mnemonic_tip || 'Chữ này chưa có câu chuyện nhớ chữ.'}</p>}
      {flipped && hasKanaArt(item.character, item.category, item.subcategory) && <span className="kana-illustration-slot"><KanaArt character={item.character} category={item.category} subcategory={item.subcategory} size="md" /></span>}
    </button>
    {audio.canPlay && <button type="button" className="learn-action-button" onClick={() => void audio.play()}>🔊 Nghe</button>}
    <button type="button" className={`learn-action-button ${remembered ? 'is-active' : ''}`} onClick={() => onRemember(!remembered)}>
      {remembered ? '✓ Nhớ' : 'Nhớ / Chưa nhớ'}
    </button>
  </article>
}

export function KanaStoryGame({ items, onFinish }: { items: KanaItem[]; onFinish: (result: Result) => void }) {
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [remembered, setRemembered] = useState<Set<string>>(new Set())
  const [result, setResult] = useState<Result | null>(null)
  const item = items[index]
  const rememberedCount = remembered.size
  const stars: 1 | 2 | 3 = rememberedCount === items.length ? 3 : rememberedCount >= Math.ceil(items.length / 2) ? 2 : 1
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement) && !(event.target instanceof HTMLInputElement)) {
        event.preventDefault()
        setFlipped((value) => !value)
      }
      if (event.key === 'ArrowLeft' && index > 0) {
        event.preventDefault()
        setIndex((value) => value - 1)
        setFlipped(false)
      }
      if (event.key === 'ArrowRight' && index < items.length - 1) {
        event.preventDefault()
        setIndex((value) => value + 1)
        setFlipped(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [index, items.length])
  const finish = () => {
    const finalResult = { stars, wrongItemIds: items.filter((entry) => !remembered.has(entry.id)).map((entry) => entry.id), rememberedItemIds: [...remembered] }
    setResult(finalResult)
    onFinish(finalResult)
  }
  if (result) return <LessonResultScreen result={{ correct: rememberedCount, total: items.length, stars: result.stars, wrongItemIds: result.wrongItemIds }} onRetry={() => { setResult(null); setIndex(0); setFlipped(false) }} />
  if (!item) return null
  return <section className="kana-game" aria-label="Game 17: Thẻ chuyện nhớ chữ">
    <p className="learn-game-instruction">Lật từng thẻ, đọc to chữ và đánh dấu Nhớ khi bạn đã nhận ra.</p>
    <p className="kana-game-progress">{index + 1}/{items.length}</p>
    <StoryCard item={item} flipped={flipped} onFlip={() => setFlipped((value) => !value)} remembered={remembered.has(item.id)} onRemember={(value) => setRemembered((current) => { const next = new Set(current); value ? next.add(item.id) : next.delete(item.id); return next })} />
    <div className="kana-game-actions">
      <button type="button" className="learn-action-button" disabled={index === 0} onClick={() => { setIndex((value) => Math.max(0, value - 1)); setFlipped(false) }}>Thẻ trước</button>
      {index < items.length - 1 ? <button type="button" className="learn-action-button" onClick={() => { setIndex((value) => value + 1); setFlipped(false) }}>Thẻ tiếp theo</button> : <button type="button" className="learn-action-button" onClick={finish}>Xem kết quả</button>}
    </div>
  </section>
}

