import { useMemo, useState } from 'react'
import type { CurriculumItem } from '../learn/types'
import { AudioButton } from '../../shared/AudioButton'
import { LessonResultScreen, type LessonResult } from './LessonShell'

type FlashcardItem = CurriculumItem & { word: string; furigana: string; meaning_vi: string }
type FinishResult = LessonResult & { rememberedItemIds: string[] }

export function FlashcardGame({ items, onFinish }: {
  items: CurriculumItem[]
  onFinish: (result: FinishResult) => void
}) {
  const cards = useMemo(() => items.filter((item): item is FlashcardItem =>
    Boolean(item.id && item.word?.trim() && item.furigana?.trim() && item.meaning_vi?.trim()),
  ), [items])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [showHiragana, setShowHiragana] = useState(true)
  const [remembered, setRemembered] = useState<string[]>([])
  const [wrong, setWrong] = useState<string[]>([])
  const [result, setResult] = useState<FinishResult | null>(null)
  const card = cards[index]

  const retry = () => {
    setIndex(0)
    setFlipped(false)
    setRemembered([])
    setWrong([])
    setResult(null)
  }

  const rate = (didRemember: boolean) => {
    if (!card) return
    const nextRemembered = didRemember ? [...remembered, card.id] : remembered
    const nextWrong = didRemember ? wrong : [...wrong, card.id]
    if (index === cards.length - 1) {
      const correct = nextRemembered.length
      const stars = correct / cards.length >= .9 ? 3 : correct / cards.length >= .65 ? 2 : 1
      const finalResult: FinishResult = {
        correct,
        total: cards.length,
        stars,
        wrongItemIds: nextWrong,
        rememberedItemIds: nextRemembered,
      }
      setResult(finalResult)
      onFinish(finalResult)
      return
    }
    setRemembered(nextRemembered)
    setWrong(nextWrong)
    setIndex(index + 1)
    setFlipped(false)
  }

  if (result) return <LessonResultScreen result={result} onRetry={retry} />
  if (!card) return <div className="learn-empty-state">Chưa có đủ dữ liệu để mở flashcard.</div>

  return (
    <section className="flashcard-game" aria-label="Flashcard lật thẻ">
      <p className="flashcard-instruction">Tự nhớ nghĩa rồi lật thẻ để kiểm tra. Chọn “Nhớ” hoặc “Chưa nhớ” để sang từ tiếp theo.</p>
      <div className="flashcard-progress"><span>{index + 1} / {cards.length}</span><progress value={index + 1} max={cards.length} aria-label="Tiến độ flashcard" /></div>
      <button className={`flashcard-face ${flipped ? 'is-flipped' : ''}`} type="button" aria-expanded={flipped} onClick={() => setFlipped(!flipped)}>
        {!flipped ? <>
          <span className="flashcard-kicker">TỪ VỰNG</span>
          <strong className="flashcard-word learn-japanese">{card.word}</strong>
          {showHiragana && <span className="flashcard-reading">{card.furigana}</span>}
          <span className="flashcard-turn-hint">Chạm để lật thẻ</span>
        </> : <>
          <span className="flashcard-kicker">NGHĨA</span>
          <strong className="flashcard-meaning">{card.meaning_vi}</strong>
          <span className="flashcard-answer-word learn-japanese">{card.word}{showHiragana ? ` · ${card.furigana}` : ''}</span>
        </>}
      </button>
      <div className="flashcard-tools">
        <a className="learn-action-button bauhaus-focus" href={`/lookup?q=${encodeURIComponent(card.word)}`}>Tra cứu</a>
        <AudioButton id={card.id} text={card.furigana} kind="vocab" audioUrl={card.audio_url} />
        <button
          type="button"
          className="learn-action-button bauhaus-focus"
          aria-pressed={!showHiragana}
          onClick={() => setShowHiragana((visible) => !visible)}
        >
          {showHiragana ? 'Ẩn hiragana' : 'Hiện hiragana'}
        </button>
      </div>
      {flipped && <div className="flashcard-rating" aria-label="Đánh giá mức độ ghi nhớ">
        <button type="button" className="flashcard-rate flashcard-rate-no bauhaus-focus" onClick={() => rate(false)}>Chưa nhớ</button>
        <button type="button" className="flashcard-rate flashcard-rate-yes bauhaus-focus" onClick={() => rate(true)}>Nhớ</button>
      </div>}
    </section>
  )
}
