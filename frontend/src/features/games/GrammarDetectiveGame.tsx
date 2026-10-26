import { useEffect, useMemo, useState } from 'react'
import type { CurriculumItem } from '../learn/types'
import type { LessonResult } from './LessonShell'

type DetectiveQuestion = {
  target: CurriculumItem
  jpBefore: string
  jpAfter: string
  fragment: string
  choices: CurriculumItem[]
}

export function grammarFragment(point: string, sentence: string) {
  // Grammar titles contain teaching placeholders (N1, V, ～); retain only literal Japanese
  // fragments and blank the longest one that actually occurs in the source example.
  const fragments = point
    .replace(/[NVS]\d*|名詞|動詞|形容詞|普通形|[［\[【].*?[］\]】]/g, ' ')
    .replace(/[～〜~]/g, ' ')
    .split(/[／/・、,()（）\s]+/)
    .filter((part) => part.length >= 2)
    .sort((a, b) => b.length - a.length)
  return fragments.find((part) => sentence.includes(part)) ?? null
}

function makeChoices(target: CurriculumItem, groupItems: CurriculumItem[], levelItems: CurriculumItem[]) {
  const byId = new Map(levelItems.map((item) => [item.id, item]))
  const confusables = (target.confusable_ids ?? []).map((id) => byId.get(id)).filter((item): item is CurriculumItem => Boolean(item))
  const sameGroup = groupItems.filter((item) => item.id !== target.id)
  const sameLevel = levelItems.filter((item) => item.id !== target.id)
  const result: CurriculumItem[] = []
  const seen = new Set([target.grammar_point ?? ''])
  for (const item of [...confusables, ...sameGroup, ...sameLevel]) {
    const label = item.grammar_point?.trim()
    if (!label || seen.has(label)) continue
    seen.add(label)
    result.push(item)
    if (result.length === 3) break
  }
  return result.length === 3 ? [target, ...result] : null
}

export function buildGrammarDetectiveQuestions(items: CurriculumItem[], levelItems = items): DetectiveQuestion[] {
  const questions: DetectiveQuestion[] = []
  for (const target of items) {
    if (!target.grammar_point?.trim()) continue
    const choices = makeChoices(target, items, levelItems)
    if (!choices) continue
    for (const example of target.examples ?? []) {
      const jp = example.jp?.trim()
      if (!jp) continue
      const fragment = grammarFragment(target.grammar_point, jp)
      if (!fragment) continue
      const start = jp.indexOf(fragment)
      questions.push({ target, jpBefore: jp.slice(0, start), jpAfter: jp.slice(start + fragment.length), fragment, choices })
    }
  }
  return questions
}

export function GrammarDetectiveGame({ items, levelItems = items, onFinish }: {
  items: CurriculumItem[]
  levelItems?: CurriculumItem[]
  onFinish: (result: LessonResult) => void
}) {
  const questions = useMemo(() => buildGrammarDetectiveQuestions(items, levelItems), [items, levelItems])
  const [run, setRun] = useState<DetectiveQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [wrongCount, setWrongCount] = useState(0)
  const [result, setResult] = useState<LessonResult | null>(null)
  const [sound, setSound] = useState(true)
  const question = run[index]
  const answered = selected !== null
  const correct = selected === question?.target.id

  const start = () => {
    const shuffled = [...questions].sort(() => Math.random() - .5)
    setRun(shuffled.slice(0, Math.min(10, shuffled.length)))
    setIndex(0); setSelected(null); setWrongIds([]); setWrongCount(0); setResult(null)
  }
  const choose = (id: string) => {
    if (answered || !question) return
    setSelected(id)
    if (id !== question.target.id) { setWrongIds((current) => [...current, question.target.id]); setWrongCount((count) => count + 1) }
    if (sound && 'AudioContext' in window) {
      try {
        const context = new AudioContext(); const oscillator = context.createOscillator(); const gain = context.createGain()
        oscillator.frequency.value = id === question.target.id ? 620 : 170
        gain.gain.setValueAtTime(.06, context.currentTime); gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .16)
        oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + .16)
        window.setTimeout(() => void context.close(), 220)
      } catch { /* Audio feedback is optional. */ }
    }
  }
  const next = () => {
    if (!question) return
    if (index + 1 < run.length) { setIndex((value) => value + 1); setSelected(null); return }
    const total = run.length
    const wrong = new Set(wrongIds)
    const right = total - wrongCount
    const stars = (right / total >= .9 ? 3 : right / total >= .65 ? 2 : 1) as LessonResult['stars']
    const finalResult = { correct: right, total, stars, wrongItemIds: [...wrong] }
    setResult(finalResult); onFinish(finalResult)
  }

  useEffect(() => {
    if (!question || answered || result) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key >= '1' && event.key <= '4') {
        const option = question.choices[Number(event.key) - 1]
        if (option) choose(option.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [question, answered, result])

  useEffect(() => {
    if (!answered || result) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter') return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('button:not(.vocab-quiz-option), a, input, select, textarea')) return
      event.preventDefault()
      next()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [answered, result, index, wrongIds, wrongCount, run.length])

  if (!questions.length) return <div className="learn-empty-state">Chưa đủ câu có chỗ trống và 4 mẫu phân biệt để mở game này.</div>
  if (result) return <section className="lesson-result" aria-label="Kết quả thám tử ngữ pháp"><h2>Kết quả · {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</h2><p>{result.correct}/{result.total} câu đúng</p><p><strong>Mẫu cần ôn:</strong> {result.wrongItemIds.length ? result.wrongItemIds.map((id) => items.find((item) => item.id === id)?.grammar_point ?? id).join('、') : 'Không có'}</p><button type="button" className="learn-action-button bauhaus-focus" onClick={start}>Chơi lại</button></section>
  if (!question) return <section className="lesson-shell"><p>Thám tử ngữ pháp</p><p>Mỗi câu có một chỗ trống. Chọn mẫu phù hợp nhất.</p><button type="button" className="learn-action-button bauhaus-focus" onClick={start}>Bắt đầu</button></section>

  return <section className="vocab-quiz grammar-detective" aria-label="Thám tử ngữ pháp">
    <p className="flashcard-instruction">Chọn mẫu điền vào chỗ trống · Nhấn phím 1–4 hoặc chạm đáp án.</p>
    <button type="button" className="learn-action-button bauhaus-focus vocab-quiz-sound" aria-pressed={sound} onClick={() => setSound((value) => !value)}>Âm thanh: {sound ? 'Bật' : 'Tắt'}</button>
    <div className="flashcard-progress"><span>{index + 1} / {run.length}</span><progress value={index + 1} max={run.length} aria-label="Tiến độ thám tử" /></div>
    <div className="vocab-quiz-prompt"><span>CÂU CÓ CHỖ TRỐNG</span><strong className="learn-japanese">{question.jpBefore}<span className="grammar-blank">（　　）</span>{question.jpAfter}</strong></div>
    <div className="vocab-quiz-options">{question.choices.map((choice, choiceIndex) => <button key={choice.id} type="button" disabled={answered} className={`vocab-quiz-option bauhaus-focus ${answered && choice.id === question.target.id ? 'is-correct' : ''} ${selected === choice.id && !correct ? 'is-wrong' : ''}`} onClick={() => choose(choice.id)}><span>{choiceIndex + 1}</span><strong className="learn-japanese">{choice.grammar_point}</strong></button>)}</div>
    {answered && <div className={`vocab-quiz-explanation ${correct ? 'is-correct' : 'is-wrong'}`} role="status"><div><strong>{correct ? 'Chính xác!' : 'Chưa đúng.'}</strong><p>{question.target.grammar_point} — {question.target.meaning_vi}</p>{question.target.structure && <p className="learn-japanese">{question.target.structure}</p>}{question.target.tips && <p>{question.target.tips}</p>}</div><button type="button" className="learn-action-button bauhaus-focus" onClick={next}>{index + 1 === run.length ? 'Xem kết quả' : 'Câu tiếp'}</button>{index + 1 < run.length && <small className="vocab-quiz-enter-hint">Nhấn Enter để sang câu tiếp theo.</small>}</div>}
  </section>
}
