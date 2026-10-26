import { useMemo, useState } from 'react'
import type { CurriculumItem } from '../learn/types'
import { AudioButton } from '../../shared/AudioButton'
import type { LessonResult } from './LessonShell'
import { useLearnedWords } from '../../shared/progressStore'

type FlashcardItem = CurriculumItem & { word: string; furigana: string; meaning_vi: string }
type FinishResult = LessonResult & { rememberedItemIds: string[] }

export function hasFlashcardData(items: CurriculumItem[]) {
  return items.some((item) => Boolean(item.id && item.word?.trim() && item.furigana?.trim() && item.meaning_vi?.trim()))
}

export function FlashcardGame({ items, level, groupId, onFinish }: {
  items: CurriculumItem[]
  level: string
  groupId: string
  onFinish: (result: FinishResult) => void
}) {
  const cards = useMemo(() => items.filter((item): item is FlashcardItem =>
    Boolean(item.id && item.word?.trim() && item.furigana?.trim() && item.meaning_vi?.trim()),
  ), [items])
  const [shuffleVersion, setShuffleVersion] = useState(0)
  const orderedCards = useMemo(() => {
    if (shuffleVersion === 0) return cards
    const shuffled = [...cards]
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1))
      ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
    }
    return shuffled
  }, [cards, shuffleVersion])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [showHiragana, setShowHiragana] = useState(true)
  const [remembered, setRemembered] = useState<string[]>([])
  const [wrong, setWrong] = useState<string[]>([])
  const [result, setResult] = useState<FinishResult | null>(null)
  const learned = useLearnedWords(level, groupId, items.length)
  const card = orderedCards[index]

  const shuffleRound = () => {
    setShuffleVersion((version) => version + 1)
    setIndex(0)
    setFlipped(false)
    setRemembered([])
    setWrong([])
    setResult(null)
  }

  const retry = () => {
    setIndex(0)
    setFlipped(false)
    setRemembered([])
    setWrong([])
    setResult(null)
  }

  const rate = (didRemember: boolean) => {
    if (!card) return
    learned.setMany([card.id], didRemember)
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

  if (result) return <section className="lesson-result" aria-label="Kết quả flashcard">
    <h2>Kết quả · {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</h2>
    <p>{result.correct}/{result.total} từ đã nhớ</p>
    <p><strong>Từ cần ôn:</strong> {result.wrongItemIds.length ? result.wrongItemIds.map((id) => orderedCards.find((item) => item.id === id)?.word ?? id).join('、') : 'Không có'}</p>
    <button className="learn-action-button bauhaus-focus" type="button" onClick={retry}>Chơi lại</button>
  </section>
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
        <button type="button" className="flashcard-shuffle-button bauhaus-focus" onClick={shuffleRound} aria-label="Xáo trộn tất cả từ" title="Xáo trộn tất cả từ">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m16 3 4 4-4 4M4 7h3c4 0 6 10 10 10h3M16 13l4 4-4 4M4 17h3c1.4 0 2.6-1.2 3.7-2.8M13.3 9.8C14.4 8.2 15.5 7 17 7h3" /></svg>
        </button>
        <AudioButton id={card.id} text={card.furigana} kind="vocab" audioUrl={card.audio_url} compact />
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
