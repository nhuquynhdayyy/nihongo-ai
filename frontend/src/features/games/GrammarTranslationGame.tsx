import { useEffect, useMemo, useState } from 'react'
import type { CurriculumExample, CurriculumItem } from '../learn/types'
import type { LessonResult } from './LessonShell'

type TranslationChoice = { item: CurriculumItem; label: string }
type TranslationQuestion = {
  target: CurriculumItem
  prompt: string
  direction: 'jp-vi' | 'vi-jp'
  answer: string
  choices: TranslationChoice[]
  example: CurriculumExample
}

function validExamples(item: CurriculumItem) {
  return (item.examples ?? []).filter((example) => Boolean(example.jp?.trim() && example.vi?.trim()))
}

function makeChoices(target: CurriculumItem, example: CurriculumExample, direction: TranslationQuestion['direction'], groupItems: CurriculumItem[], levelItems: CurriculumItem[]) {
  const answer = direction === 'jp-vi' ? example.vi!.trim() : example.jp!.trim()
  const byId = new Map(levelItems.map((item) => [item.id, item]))
  const confusables = (target.confusable_ids ?? []).map((id) => byId.get(id)).filter((item): item is CurriculumItem => Boolean(item))
  const candidates = [...confusables, ...groupItems.filter((item) => item.id !== target.id), ...levelItems.filter((item) => item.id !== target.id)]
  const seen = new Set([answer])
  const distractors: TranslationChoice[] = []
  for (const item of candidates) {
    if (!item.grammar_point || item.id === target.id) continue
    const pair = validExamples(item).find((candidate) => {
      const label = direction === 'jp-vi' ? candidate.vi!.trim() : candidate.jp!.trim()
      return !seen.has(label)
    })
    if (!pair) continue
    const label = (direction === 'jp-vi' ? pair.vi : pair.jp)!.trim()
    seen.add(label); distractors.push({ item, label })
    if (distractors.length === 3) break
  }
  if (distractors.length < 3) return null
  const choices = [{ item: target, label: answer }, ...distractors]
  return choices
}

export function buildGrammarTranslationQuestions(items: CurriculumItem[], levelItems = items): TranslationQuestion[] {
  const questions: TranslationQuestion[] = []
  for (const target of items) {
    if (!target.grammar_point) continue
    for (const example of validExamples(target)) {
      for (const direction of ['jp-vi', 'vi-jp'] as const) {
        const choices = makeChoices(target, example, direction, items, levelItems)
        if (!choices) continue
        questions.push({
          target,
          example,
          direction,
          prompt: (direction === 'jp-vi' ? example.jp : example.vi)!.trim(),
          answer: (direction === 'jp-vi' ? example.vi : example.jp)!.trim(),
          choices,
        })
      }
    }
  }
  return questions
}

function shuffle<T>(values: T[]) { return [...values].sort(() => Math.random() - .5) }

export function GrammarTranslationGame({ items, levelItems = items, onFinish }: {
  items: CurriculumItem[]
  levelItems?: CurriculumItem[]
  onFinish: (result: LessonResult) => void
}) {
  const questions = useMemo(() => buildGrammarTranslationQuestions(items, levelItems), [items, levelItems])
  const [run, setRun] = useState<TranslationQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [wrongCount, setWrongCount] = useState(0)
  const [result, setResult] = useState<LessonResult | null>(null)
  const [sound, setSound] = useState(true)
  const question = run[index]
  const answered = selected !== null
  const correct = selected === question?.answer
  const start = () => { setRun(shuffle(questions).slice(0, 10)); setIndex(0); setSelected(null); setWrongIds([]); setWrongCount(0); setResult(null) }
  const choose = (answer: string) => {
    if (answered || !question) return
    setSelected(answer)
    if (answer !== question.answer) { setWrongIds((ids) => [...ids, question.target.id]); setWrongCount((count) => count + 1) }
    if (sound && 'AudioContext' in window) {
      try { const context = new AudioContext(); const osc = context.createOscillator(); const gain = context.createGain(); osc.frequency.value = answer === question.answer ? 620 : 170; gain.gain.setValueAtTime(.06, context.currentTime); gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .16); osc.connect(gain); gain.connect(context.destination); osc.start(); osc.stop(context.currentTime + .16); window.setTimeout(() => void context.close(), 220) } catch { /* Sound is optional. */ }
    }
  }
  const next = () => {
    if (!question) return
    if (index + 1 < run.length) { setIndex((value) => value + 1); setSelected(null); return }
    const total = run.length; const right = total - wrongCount
    const stars = (right / total >= .9 ? 3 : right / total >= .65 ? 2 : 1) as LessonResult['stars']
    const finalResult = { correct: right, total, stars, wrongItemIds: [...new Set(wrongIds)] }
    setResult(finalResult); onFinish(finalResult)
  }
  useEffect(() => {
    if (!question || answered || result) return
    const onKey = (event: KeyboardEvent) => { if (event.key >= '1' && event.key <= '4') { const choice = question.choices[Number(event.key) - 1]; if (choice) choose(choice.label) } }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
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
  if (!questions.length) return <div className="learn-empty-state">Chưa đủ câu song ngữ và đáp án phân biệt để mở game.</div>
  if (result) return <section className="lesson-result" aria-label="Kết quả dịch câu"><h2>Kết quả · {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</h2><p>{result.correct}/{result.total} câu đúng</p><p><strong>Mẫu cần ôn:</strong> {result.wrongItemIds.length ? result.wrongItemIds.map((id) => items.find((item) => item.id === id)?.grammar_point ?? id).join('、') : 'Không có'}</p><button type="button" className="learn-action-button bauhaus-focus" onClick={start}>Chơi lại</button></section>
  if (!question) return <section className="lesson-shell"><p>Dịch câu chọn đáp án Nhật ↔ Việt</p><p>Đọc câu và chọn bản dịch đúng; chiều dịch thay đổi giữa tiếng Nhật và tiếng Việt.</p><button type="button" className="learn-action-button bauhaus-focus" onClick={start}>Bắt đầu</button></section>
  return <section className="vocab-quiz grammar-translation" aria-label="Dịch câu ngữ pháp">
    <p className="flashcard-instruction">Dịch câu {question.direction === 'jp-vi' ? 'Nhật → Việt' : 'Việt → Nhật'} · Nhấn phím 1–4 hoặc chạm đáp án.</p>
    <button type="button" className="learn-action-button bauhaus-focus vocab-quiz-sound" aria-pressed={sound} onClick={() => setSound((value) => !value)}>Âm thanh: {sound ? 'Bật' : 'Tắt'}</button>
    <div className="flashcard-progress"><span>{index + 1} / {run.length}</span><progress value={index + 1} max={run.length} aria-label="Tiến độ dịch câu" /></div>
    <div className="vocab-quiz-prompt"><span>{question.direction === 'jp-vi' ? 'CÂU TIẾNG NHẬT' : 'CÂU TIẾNG VIỆT'}</span><strong className={question.direction === 'jp-vi' ? 'learn-japanese' : ''}>{question.prompt}</strong></div>
    <div className="vocab-quiz-options">{question.choices.map((choice, choiceIndex) => <button key={`${choice.item.id}-${choiceIndex}`} type="button" disabled={answered} className={`vocab-quiz-option bauhaus-focus ${answered && choice.label === question.answer ? 'is-correct' : ''} ${selected === choice.label && !correct ? 'is-wrong' : ''}`} onClick={() => choose(choice.label)}><span>{choiceIndex + 1}</span><strong className={question.direction === 'vi-jp' ? 'learn-japanese' : ''}>{choice.label}</strong></button>)}</div>
    {answered && <div className={`vocab-quiz-explanation ${correct ? 'is-correct' : 'is-wrong'}`} role="status"><div><strong>{correct ? 'Chính xác!' : 'Chưa đúng.'}</strong><p><span className="learn-japanese">{question.example.jp}</span> — {question.example.vi}</p><p><strong>{question.target.grammar_point}</strong> · {question.target.meaning_vi}</p>{question.target.tips && <p>{question.target.tips}</p>}</div><button type="button" className="learn-action-button bauhaus-focus" onClick={next}>{index + 1 === run.length ? 'Xem kết quả' : 'Câu tiếp'}</button>{index + 1 < run.length && <small className="vocab-quiz-enter-hint">Nhấn Enter để sang câu tiếp theo.</small>}</div>}
  </section>
}
