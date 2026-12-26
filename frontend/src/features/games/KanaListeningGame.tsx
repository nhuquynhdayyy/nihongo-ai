import { useMemo, useState } from 'react'
import type { KanaItem } from '../learn/types'
import { useKanaAudio } from '../learn/useKanaAudio'
import { LessonResultScreen } from './LessonShell'

type Result = { stars: 1 | 2 | 3; wrongItemIds: string[] }

function shuffled<T>(items: T[]) {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swapIndex]] = [result[swapIndex], result[index]]
  }
  return result
}

export function KanaListeningGame({ items, onFinish }: { items: KanaItem[]; onFinish: (result: Result) => void }) {
  const questions = useMemo(() => shuffled(items).slice(0, Math.min(6, items.length)), [items])
  const [index, setIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [wrong, setWrong] = useState<string[]>([])
  const [result, setResult] = useState<Result | null>(null)
  const [direction, setDirection] = useState<'listen' | 'read'>('listen')
  const question = questions[index]
  const audio = useKanaAudio(question ?? items[0] ?? { id: '', character: '', romaji: '', alphabet_type: 'Hiragana', category: '', subcategory: '', mnemonic_tip: '' })
  const canListen = Boolean(question && audio.canPlay)
  const effectiveDirection = direction === 'listen' && canListen ? 'listen' : 'read'
  const options = useMemo(() => {
    if (!question) return []
    const seenIds = new Set([question.id])
    const seenRomaji = new Set([question.romaji])
    const distractors = shuffled(items).filter((item) => {
      if (seenIds.has(item.id) || seenRomaji.has(item.romaji)) return false
      seenIds.add(item.id)
      seenRomaji.add(item.romaji)
      return true
    }).slice(0, 3)
    return shuffled([question, ...distractors])
  }, [items, question])
  const answer = (item: KanaItem) => {
    if (!question) return
    const correct = effectiveDirection === 'listen' ? item.id === question.id : item.romaji === question.romaji
    const nextScore = score + Number(correct)
    const nextWrong = correct ? wrong : [...wrong, question.id]
    if (index === questions.length - 1) {
      const finalResult = { stars: nextScore >= questions.length ? 3 : nextScore >= Math.ceil(questions.length / 2) ? 2 : 1, wrongItemIds: [...new Set(nextWrong)] } as Result
      setResult(finalResult); onFinish(finalResult); return
    }
    setScore(nextScore); setWrong(nextWrong); setIndex((value) => value + 1)
  }
  if (result) return <LessonResultScreen result={{ correct: score, total: questions.length, stars: result.stars, wrongItemIds: result.wrongItemIds }} onRetry={() => { setResult(null); setIndex(0); setScore(0); setWrong([]) }} />
  if (!question) return null
  return <section className="kana-game" aria-label="Game 18: Nghe và chọn">
    <p className="learn-game-instruction">Chọn đáp án đúng. Ưu tiên chữ gần giống nhau để luyện nhận mặt chữ.</p>
    {!canListen && direction === 'listen' && <p className="kana-audio-notice">Không có âm thanh, chuyển sang chiều hiện chữ → chọn romaji.</p>}
    <div className="kana-direction-switch" role="group" aria-label="Chiều câu hỏi">
      <button type="button" className="learn-action-button" disabled={!canListen} onClick={() => setDirection('listen')}>🔊 Nghe → chữ</button>
      <button type="button" className="learn-action-button" onClick={() => setDirection('read')}>Chữ → romaji</button>
    </div>
    <div className="kana-question-card">{effectiveDirection === 'listen' ? <button type="button" className="learn-action-button" onClick={() => void audio.play()}>🔊 Phát âm</button> : <strong className="kana-story-character">{question.character}</strong>}</div>
    <div className="kana-options">{options.map((option) => <button type="button" className="kana-option" key={option.id} onClick={() => answer(option)}>{effectiveDirection === 'listen' ? option.character : option.romaji}</button>)}</div>
    <p className="kana-game-progress">{index + 1}/{questions.length}</p>
  </section>
}
