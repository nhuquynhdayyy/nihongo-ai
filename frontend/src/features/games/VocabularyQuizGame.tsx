import { useEffect, useMemo, useState } from 'react'
import type { CurriculumItem } from '../learn/types'
import { AudioButton } from '../../shared/AudioButton'
import type { LessonResult } from './LessonShell'
import { VocabRaceGame } from './VocabRaceGame'

type QuizItem = CurriculumItem & { word: string; furigana: string; meaning_vi: string }
type QuizMode = 'word-meaning' | 'meaning-word' | 'reading-word'
type Question = { target: QuizItem; mode: QuizMode; choices: QuizItem[]; answer: string; prompt: string; hint: string }
type QuizPlayMode = 'practice' | 'race' | 'lives'
export type VocabularyQuizResult = LessonResult

const MODES: QuizMode[] = ['word-meaning', 'meaning-word', 'reading-word']
const MODE_LABELS: Record<QuizMode, string> = {
  'word-meaning': 'Chọn nghĩa đúng',
  'meaning-word': 'Chọn từ đúng',
  'reading-word': 'Chọn từ theo cách đọc',
}

function validItems(items: CurriculumItem[]): QuizItem[] {
  return items.filter((item): item is QuizItem => Boolean(
    item.id && item.word?.trim() && item.furigana?.trim() && item.meaning_vi?.trim(),
  ))
}

function isSibling(a: QuizItem, b: QuizItem) {
  return a.word === b.word || a.furigana === b.furigana
}

function makeQuestion(target: QuizItem, mode: QuizMode, pool: QuizItem[], salt: number): Question | null {
  let distractors = pool.filter((item) => item.id !== target.id && !isSibling(target, item))
  if (mode === 'word-meaning') distractors = distractors.filter((item) => item.meaning_vi !== target.meaning_vi)
  if (mode === 'meaning-word') distractors = distractors.filter((item) => item.meaning_vi !== target.meaning_vi)
  if (mode === 'reading-word') distractors = distractors.filter((item) => item.word !== target.word && item.meaning_vi !== target.meaning_vi)

  const choiceLabel = (item: QuizItem) => mode === 'word-meaning' ? item.meaning_vi : item.word
  const uniqueDistractors = [...new Map(distractors.map((item) => [choiceLabel(item), item])).values()]
  if (uniqueDistractors.length < 3) return null
  const rotated = [...uniqueDistractors.slice(salt % uniqueDistractors.length), ...uniqueDistractors.slice(0, salt % uniqueDistractors.length)]
  const choices = [target, ...rotated.slice(0, 3)]
  // A fixed, varied ordering avoids the correct answer always occupying the first slot.
  const shift = (salt * 3 + (mode === 'reading-word' ? 2 : mode === 'meaning-word' ? 1 : 0)) % choices.length
  const orderedChoices = [...choices.slice(shift), ...choices.slice(0, shift)]
  const prompt = mode === 'word-meaning' ? target.word : mode === 'meaning-word' ? target.meaning_vi : target.furigana
  const hint = 'Hãy chọn đúng mục từ trong bài đang học.'
  return { target, mode, choices: orderedChoices, answer: target.id, prompt, hint }
}

export function buildVocabularyQuiz(items: CurriculumItem[]): Question[] {
  const pool = validItems(items)
  return pool.flatMap((target, index) => MODES
    .map((mode) => makeQuestion(target, mode, pool, index + MODES.indexOf(mode)))
    .filter((question): question is Question => question !== null))
}

export function hasVocabularyQuizData(items: CurriculumItem[]) {
  return buildVocabularyQuiz(items).length > 0
}

function shuffleQuestions(questions: Question[]) {
  const shuffled = [...questions]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }
  return shuffled
}

function answerLabel(item: QuizItem, mode: QuizMode) {
  return mode === 'word-meaning' ? item.meaning_vi : item.word
}

export function VocabularyQuizGame({ items, onFinish, timedAvailable = true }: {
  items: CurriculumItem[]
  onFinish: (result: VocabularyQuizResult) => void
  timedAvailable?: boolean
}) {
  const questions = useMemo(() => buildVocabularyQuiz(items), [items])
  const [index, setIndex] = useState(0)
  const [questionCountInput, setQuestionCountInput] = useState(() => String(Math.min(10, questions.length)))
  const [started, setStarted] = useState(false)
  const [runQuestions, setRunQuestions] = useState<Question[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [result, setResult] = useState<VocabularyQuizResult | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [playMode, setPlayMode] = useState<QuizPlayMode>('practice')
  const [timedStarted, setTimedStarted] = useState(false)
  const enteredCount = Number(questionCountInput)
  const questionCount = Number.isInteger(enteredCount) && enteredCount >= 1 && enteredCount <= questions.length
    ? enteredCount
    : 0
  const activeQuestions = runQuestions
  const question = activeQuestions[index]
  const answered = selectedId !== null
  const isCorrect = selectedId === question?.answer

  useEffect(() => {
    if (!started || answered) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key >= '1' && event.key <= '4') {
        const choice = question?.choices[Number(event.key) - 1]
        if (choice) setSelectedId(choice.id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [started, answered, question])

  const choose = (id: string) => {
    if (answered || !question) return
    setSelectedId(id)
    const correct = id === question.answer
    if (!correct) setWrongIds((current) => [...current, question.target.id])
    if (soundEnabled && typeof window !== 'undefined' && 'AudioContext' in window) {
      try {
        const context = new AudioContext()
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.frequency.value = correct ? 660 : 180
        oscillator.type = 'sine'
        gain.gain.setValueAtTime(.08, context.currentTime)
        gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .18)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start()
        oscillator.stop(context.currentTime + .18)
        window.setTimeout(() => void context.close(), 250)
      } catch { /* Audio feedback is optional; answer interaction remains available. */ }
    }
  }

  const next = () => {
    if (!question) return
    const correct = index + 1 - wrongIds.length
    if (index === activeQuestions.length - 1) {
      const stars = correct / activeQuestions.length >= .9 ? 3 : correct / activeQuestions.length >= .65 ? 2 : 1
      const finalResult = { correct, total: activeQuestions.length, stars: stars as 1 | 2 | 3, wrongItemIds: [...new Set(wrongIds)] }
      setResult(finalResult)
      onFinish(finalResult)
    } else {
      setIndex((current) => current + 1)
      setSelectedId(null)
    }
  }

  useEffect(() => {
    if (!started || !answered) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter') return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('button:not(.vocab-quiz-option), a, input, select, textarea')) return
      event.preventDefault()
      next()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [started, answered, index, wrongIds, activeQuestions.length])

  const startQuiz = () => {
    if (playMode !== 'practice') {
      setTimedStarted(true)
      return
    }
    if (!questionCount) return
    setRunQuestions(shuffleQuestions(questions).slice(0, questionCount))
    setStarted(true)
  }
  const retry = () => {
    setIndex(0)
    setSelectedId(null)
    setWrongIds([])
    setResult(null)
    setRunQuestions(shuffleQuestions(questions).slice(0, questionCount))
  }
  if (result) {
    return <section className="lesson-result" aria-label="Kết quả trắc nghiệm">
      <h2>Kết quả · {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</h2>
      <p>{result.correct}/{result.total} câu đúng</p>
      <p><strong>Mục cần ôn:</strong> {result.wrongItemIds.length ? [...new Set(result.wrongItemIds)].map((id) => validItems(items).find((item) => item.id === id)?.word ?? id).join('、') : 'Không có'}</p>
      <button className="learn-action-button bauhaus-focus" type="button" onClick={retry}>Chơi lại</button>
    </section>
  }
  if (!questions.length) return <div className="learn-empty-state">Bài này chưa có đủ dữ liệu phân biệt để mở trắc nghiệm.</div>
  if (timedStarted && playMode !== 'practice') return <VocabRaceGame key={playMode} items={items} mode={playMode} onFinish={onFinish} />
  if (!started) return <section className="vocab-quiz vocab-quiz-setup" aria-label="Chọn số câu trắc nghiệm">
    <label className="vocab-quiz-count-label" htmlFor="vocab-play-mode">Chế độ chơi</label>
    <select id="vocab-play-mode" className="vocab-quiz-count-input bauhaus-focus" value={playMode} onChange={(event) => setPlayMode(event.target.value as QuizPlayMode)}>
      <option value="practice">Luyện tập · chọn số câu</option>
      {timedAvailable && <option value="race">Chạy đua · 60 giây</option>}
      {timedAvailable && <option value="lives">Thử thách · 3 mạng, 10 giây/câu</option>}
    </select>
    {playMode === 'practice' && <>
    <p className="flashcard-instruction">Bài này có {questions.length} câu hỏi hợp lệ. Nhập số câu muốn làm.</p>
    <label className="vocab-quiz-count-label" htmlFor="vocab-quiz-count">Số lượng câu</label>
    <input
      id="vocab-quiz-count"
      className="vocab-quiz-count-input bauhaus-focus"
      type="number"
      inputMode="numeric"
      min={1}
      max={questions.length}
      step={1}
      value={questionCountInput}
      aria-describedby="vocab-quiz-count-help"
      onChange={(event) => setQuestionCountInput(event.target.value)}
    />
    <small id="vocab-quiz-count-help" className="vocab-quiz-count-help">Nhập từ 1 đến {questions.length} câu.</small>
    </>}
    <button className="learn-action-button bauhaus-focus vocab-quiz-start" type="button" disabled={playMode === 'practice' && !questionCount} onClick={startQuiz}>Bắt đầu</button>
  </section>
  if (!question) return <div className="learn-empty-state">Không còn câu hỏi trong lượt này.</div>

  return <section className="vocab-quiz" aria-label="Trắc nghiệm từ vựng">
    <p className="flashcard-instruction">{MODE_LABELS[question.mode]} · Nhấn phím 1–4 hoặc chọn một đáp án.</p>
    <button className="learn-action-button bauhaus-focus vocab-quiz-sound" type="button" aria-pressed={soundEnabled} onClick={() => setSoundEnabled((enabled) => !enabled)}>Âm thanh: {soundEnabled ? 'Bật' : 'Tắt'}</button>
    <div className="flashcard-progress"><span>{index + 1} / {activeQuestions.length}</span><progress value={index + 1} max={activeQuestions.length} aria-label="Tiến độ trắc nghiệm" /></div>
    <div className="vocab-quiz-prompt">
      <span>{question.mode === 'word-meaning' ? 'TỪ' : question.mode === 'meaning-word' ? 'NGHĨA' : 'CÁCH ĐỌC'}</span>
      <strong className={question.mode === 'meaning-word' ? '' : 'learn-japanese'}>{question.prompt}</strong>
      {question.target.siblings?.length ? <small>{question.hint}</small> : null}
    </div>
    <div className="vocab-quiz-options">
      {question.choices.map((choice, choiceIndex) => {
        const chosen = selectedId === choice.id
        const correctChoice = choice.id === question.answer
        return <button
          className={`vocab-quiz-option bauhaus-focus ${answered && correctChoice ? 'is-correct' : ''} ${chosen && !isCorrect ? 'is-wrong' : ''}`}
          key={`${choice.id}-${choiceIndex}`}
          type="button"
          disabled={answered}
          onClick={() => choose(choice.id)}
        ><span>{choiceIndex + 1}</span><strong className={question.mode === 'word-meaning' ? '' : 'learn-japanese'}>{answerLabel(choice, question.mode)}</strong></button>
      })}
    </div>
    {answered && <div className={`vocab-quiz-explanation ${isCorrect ? 'is-correct' : 'is-wrong'}`} role="status">
      {isCorrect && <span className="vocab-quiz-confetti" aria-hidden="true">✦　✧　★　✦　✧</span>}
      <div><strong>{isCorrect ? 'Chính xác!' : 'Chưa đúng.'}</strong><p>Đáp án: <span className="learn-japanese">{question.target.word}（{question.target.furigana}）</span> — {question.target.meaning_vi}</p>
        {question.target.siblings?.length ? <p>{question.hint}</p> : null}
      </div>
      <AudioButton id={`${question.target.id}:quiz`} text={question.target.furigana} kind="vocab" audioUrl={question.target.audio_url} />
      <button type="button" className="learn-action-button bauhaus-focus" onClick={next}>{index === activeQuestions.length - 1 ? 'Xem kết quả' : 'Câu tiếp ↵ Enter'}</button>
      {index < activeQuestions.length - 1 && <small className="vocab-quiz-enter-hint">Bạn cũng có thể nhấn Enter để sang câu tiếp theo.</small>}
    </div>}
  </section>
}
