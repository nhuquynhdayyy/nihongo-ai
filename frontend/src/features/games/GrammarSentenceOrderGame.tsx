import { useEffect, useMemo, useState } from 'react'
import type { DragEvent } from 'react'
import type { CurriculumItem } from '../learn/types'
import type { LessonResult } from './LessonShell'

type SentenceQuestion = { item: CurriculumItem; jp: string; pieces: string[] }

export function splitJapaneseSentence(jp: string): string[] {
  const sentence = jp.trim()
  const pieces: string[] = []
  let start = 0
  for (let index = 0; index < sentence.length; index += 1) {
    if ('はがをにでともへの、。'.includes(sentence[index])) {
      const piece = sentence.slice(start, index + 1)
      if (piece) pieces.push(piece)
      start = index + 1
    }
  }
  if (start < sentence.length) pieces.push(sentence.slice(start))
  return pieces
}

export function buildSentenceOrderQuestions(items: CurriculumItem[]): SentenceQuestion[] {
  const questions: SentenceQuestion[] = []
  const seen = new Set<string>()
  for (const item of items) {
    for (const example of item.examples ?? []) {
      const jp = example.jp?.trim()
      if (!jp || seen.has(jp)) continue
      const pieces = splitJapaneseSentence(jp)
      if (pieces.length < 4 || pieces.length > 8 || new Set(pieces).size !== pieces.length) continue
      seen.add(jp)
      questions.push({ item, jp, pieces })
    }
  }
  return questions
}

function shuffledIds(count: number, salt: number) {
  return Array.from({ length: count }, (_, index) => index).sort((a, b) => ((a * 17 + salt * 13) % 31) - ((b * 17 + salt * 13) % 31))
}

export function GrammarSentenceOrderGame({ items, onFinish }: { items: CurriculumItem[]; onFinish: (result: LessonResult) => void }) {
  const questions = useMemo(() => buildSentenceOrderQuestions(items), [items])
  const [run, setRun] = useState<SentenceQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [available, setAvailable] = useState<number[]>([])
  const [placed, setPlaced] = useState<number[]>([])
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [correctCount, setCorrectCount] = useState(0)
  const [checked, setChecked] = useState(false)
  const [lastCorrect, setLastCorrect] = useState(false)
  const [result, setResult] = useState<LessonResult | null>(null)
  const question = run[index]

  const resetBoard = (target: SentenceQuestion, salt: number) => {
    const order = shuffledIds(target.pieces.length, salt)
    setAvailable(order); setPlaced([])
  }
  const start = () => {
    const selectedRun = [...questions].sort(() => Math.random() - .5).slice(0, Math.min(10, questions.length))
    setRun(selectedRun); setIndex(0); setWrongIds([]); setCorrectCount(0); setResult(null)
    if (selectedRun[0]) resetBoard(selectedRun[0], 1)
  }
  const place = (id: number, position: number) => {
    if (!question || checked || (!available.includes(id) && !placed.includes(id))) return
    if (available.includes(id)) setAvailable((ids) => ids.filter((value) => value !== id))
    setPlaced((ids) => {
      const next = ids.filter((value) => value !== id)
      next.splice(Math.min(position, next.length), 0, id)
      return next
    })
  }
  const removePlaced = (id: number) => {
    if (checked) return
    setPlaced((ids) => ids.filter((value) => value !== id))
    setAvailable((ids) => [...ids, id])
  }
  const giveHint = () => {
    if (!question || checked) return
    let correctPrefixLength = 0
    while (placed[correctPrefixLength] === correctPrefixLength) correctPrefixLength += 1
    if (correctPrefixLength < question.pieces.length) place(correctPrefixLength, correctPrefixLength)
  }
  const insertDropped = (event: DragEvent, position: number) => {
    event.preventDefault()
    event.stopPropagation()
    const id = Number(event.dataTransfer.getData('text/plain'))
    if (Number.isInteger(id)) place(id, position)
  }
  const checkAnswer = () => {
    if (!question || checked || placed.length !== question.pieces.length) return
    const answer = placed.map((piece) => question.pieces[piece]).join('')
    const correct = answer === question.jp
    setLastCorrect(correct)
    setChecked(true)
    if (correct) setCorrectCount((count) => count + 1)
    else setWrongIds((ids) => [...ids, question.item.id])
  }
  const next = () => {
    if (!question || !checked) return
    if (index + 1 < run.length) {
      const nextIndex = index + 1
      setIndex(nextIndex); resetBoard(run[nextIndex], nextIndex + 3); setChecked(false)
      return
    }
    const right = correctCount
    const total = run.length
    const stars = (right / total >= .9 ? 3 : right / total >= .65 ? 2 : 1) as LessonResult['stars']
    const finalResult = { correct: right, total, stars, wrongItemIds: [...new Set(wrongIds)] }
    setResult(finalResult); onFinish(finalResult)
  }

  useEffect(() => {
    if (!checked || result) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter') return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('button:not(.vocab-quiz-option), a, input, select, textarea')) return
      event.preventDefault()
      next()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [checked, result, index, wrongIds, correctCount])

  if (!questions.length) return <div className="learn-empty-state">Bài/chặng này chưa có 3 câu hợp lệ để ghép.</div>
  if (result) return <section className="lesson-result" aria-label="Kết quả ghép câu"><h2>Kết quả · {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</h2><p>{result.correct}/{result.total} câu đúng</p><p><strong>Câu cần ôn:</strong> {result.wrongItemIds.length ? result.wrongItemIds.map((id) => items.find((item) => item.id === id)?.grammar_point ?? id).join('、') : 'Không có'}</p><button type="button" className="learn-action-button bauhaus-focus" onClick={start}>Chơi lại</button></section>
  if (!question) return <section className="lesson-shell"><p>Ghép câu kéo thả</p><p>Chạm một mảnh để đưa mảnh lên khung; bạn cũng có thể kéo mảnh lên và thả vào vị trí.</p><button type="button" className="learn-action-button bauhaus-focus" onClick={start}>Bắt đầu</button></section>

  return <section className="grammar-order-game" aria-label="Ghép câu tiếng Nhật">
    <p className="flashcard-instruction">Chạm mảnh ở khay dưới để đưa lên khung, hoặc kéo mảnh vào vị trí. Chạm mảnh đã đặt để trả về khay.</p>
    <div className="grammar-order-progress"><div className="flashcard-progress"><span>{index + 1} / {run.length}</span><progress value={index + 1} max={run.length} aria-label="Tiến độ ghép câu" /></div><button type="button" className="grammar-order-hint" onClick={giveHint} disabled={checked || placed.length === question.pieces.length} aria-label="Gợi ý: đưa mảnh tiếp theo lên khung" title="Gợi ý"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6m-5 3h4m-5-6.2a7 7 0 1 1 6 0c-.8.5-1 1.1-1 2.2h-4c0-1.1-.2-1.7-1-2.2Z" /></svg></button></div>
    <div className="grammar-order-board" aria-label="Thứ tự câu đang ghép" onDragOver={(event) => event.preventDefault()} onDrop={(event) => insertDropped(event, placed.length)}>
      {!placed.length && <span className="grammar-order-empty-hint">Chạm mảnh bên dưới hoặc kéo mảnh lên đây</span>}
      {placed.map((pieceId) => <button key={pieceId} className="grammar-order-piece is-placed" type="button" draggable disabled={checked} onDragStart={(event) => event.dataTransfer.setData('text/plain', String(pieceId))} onClick={() => removePlaced(pieceId)}>{question.pieces[pieceId]}</button>)}
    </div>
    <div className="grammar-order-bank" aria-label="Mảnh câu chưa dùng">{available.map((pieceId) => <button key={pieceId} className="grammar-order-piece" type="button" draggable disabled={checked} onDragStart={(event) => event.dataTransfer.setData('text/plain', String(pieceId))} onClick={() => place(pieceId, placed.length)}>{question.pieces[pieceId]}</button>)}</div>
    {checked && <div className={`vocab-quiz-explanation ${lastCorrect ? 'is-correct' : 'is-wrong'}`} role="status"><strong>{lastCorrect ? 'Chính xác!' : 'Chưa đúng.'}</strong>{!lastCorrect && <p className="learn-japanese">Câu gốc: {question.jp}</p>}<p>{question.item.tips}</p><button className="learn-action-button bauhaus-focus" type="button" onClick={next}>{index + 1 === run.length ? 'Xem kết quả' : 'Câu tiếp'}</button>{index + 1 < run.length && <small className="vocab-quiz-enter-hint">Nhấn Enter để sang câu tiếp theo.</small>}</div>}
    {!checked && <button className="learn-action-button bauhaus-focus grammar-order-check" type="button" disabled={placed.length !== question.pieces.length} onClick={checkAnswer}>Kiểm tra câu</button>}
  </section>
}
