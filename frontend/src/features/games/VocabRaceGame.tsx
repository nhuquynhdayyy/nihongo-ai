import { useEffect, useMemo, useState } from 'react'
import type { CurriculumItem } from '../learn/types'
import type { VocabularyQuizResult } from './VocabularyQuizGame'
import { buildVocabularyQuiz } from './VocabularyQuizGame'

type RaceQuestion = ReturnType<typeof buildVocabularyQuiz>[number]

function questionKey(question: RaceQuestion) {
  return `${question.target.id}:${question.mode}:${question.prompt}`
}

function chooseQuestion(bank: RaceQuestion[], previousKey?: string): RaceQuestion | null {
  const options = bank.filter((question) => questionKey(question) !== previousKey)
  const source = options.length ? options : bank
  return source.length ? source[Math.floor(Math.random() * source.length)] : null
}

function starsFor(correct: number, maxCombo: number): 1 | 2 | 3 {
  if (correct >= 24 && maxCombo >= 8) return 3
  if (correct >= 12 && maxCombo >= 4) return 2
  return 1
}

function formatClock(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export function VocabRaceGame({ items, onFinish, mode = 'race' }: {
  items: CurriculumItem[]
  onFinish: (result: VocabularyQuizResult) => void
  mode?: 'race' | 'lives'
}) {
  const bank = useMemo(() => buildVocabularyQuiz(items), [items])
  const [started, setStarted] = useState(false)
  const [seconds, setSeconds] = useState(mode === 'race' ? 60 : 10)
  const [question, setQuestion] = useState<RaceQuestion | null>(() => chooseQuestion(bank))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [correctCount, setCorrectCount] = useState(0)
  const [answeredCount, setAnsweredCount] = useState(0)
  const [combo, setCombo] = useState(0)
  const [maxCombo, setMaxCombo] = useState(0)
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [result, setResult] = useState<VocabularyQuizResult | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [lives, setLives] = useState(3)

  useEffect(() => {
    if (!started || result) return
    const timer = window.setInterval(() => setSeconds((current) => Math.max(0, current - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [started, result])

  useEffect(() => {
    if (!started || seconds !== 0 || result || mode !== 'race') return
    const finalResult: VocabularyQuizResult = {
      correct: correctCount,
      total: answeredCount,
      stars: starsFor(correctCount, maxCombo),
      wrongItemIds: [...new Set(wrongIds)],
    }
    setResult(finalResult)
    onFinish(finalResult)
  }, [started, seconds, result, correctCount, answeredCount, maxCombo, wrongIds, onFinish, mode])

  useEffect(() => {
    if (!started || mode !== 'lives' || seconds !== 0 || selectedId || result) return
    answer('__timeout__')
  }, [started, mode, seconds, selectedId, result])

  useEffect(() => {
    if (!started || selectedId || result) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key >= '1' && event.key <= '4') {
        const choice = question?.choices[Number(event.key) - 1]
        if (choice) answer(choice.id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const answer = (id: string) => {
    const timedOut = id === '__timeout__'
    if (!question || selectedId || result || (seconds <= 0 && !timedOut)) return
    const isCorrect = !timedOut && id === question.answer
    setSelectedId(timedOut ? '__timeout__' : id)
    setAnsweredCount((count) => count + 1)
    if (isCorrect) {
      const nextCombo = combo + 1
      setCorrectCount((count) => count + 1)
      setCombo(nextCombo)
      setMaxCombo((current) => Math.max(current, nextCombo))
    } else {
      setWrongIds((current) => [...current, question.target.id])
      setCombo(0)
    }
    const remainingLives = lives - (isCorrect ? 0 : 1)
    if (mode === 'lives' && !isCorrect) setLives(remainingLives)
    if (soundEnabled && typeof window !== 'undefined' && 'AudioContext' in window) {
      try {
        const context = new AudioContext()
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.frequency.value = isCorrect ? 680 : 175
        oscillator.type = 'sine'
        gain.gain.setValueAtTime(.07, context.currentTime)
        gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .16)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start()
        oscillator.stop(context.currentTime + .16)
        window.setTimeout(() => void context.close(), 220)
      } catch { /* Optional audio feedback. */ }
    }
    window.setTimeout(() => {
      if (mode === 'lives' && remainingLives <= 0) {
        const wrongItemIds = [...new Set([...wrongIds, ...(!isCorrect ? [question.target.id] : [])])]
        const total = answeredCount + 1
        const resultValue: VocabularyQuizResult = {
          correct: correctCount,
          total,
          stars: starsFor(correctCount, maxCombo),
          wrongItemIds,
        }
        setResult(resultValue)
        onFinish(resultValue)
        return
      }
      if (mode === 'lives') setSeconds(10)
      setQuestion((current) => current ? chooseQuestion(bank, questionKey(current)) : chooseQuestion(bank))
      setSelectedId(null)
    }, 550)
  }

  const retry = () => {
    setSeconds(mode === 'race' ? 60 : 10)
    setQuestion(chooseQuestion(bank))
    setSelectedId(null)
    setCorrectCount(0)
    setAnsweredCount(0)
    setCombo(0)
    setMaxCombo(0)
    setWrongIds([])
    setLives(3)
    setResult(null)
    setStarted(false)
  }

  if (result) return <section className="lesson-result" aria-label="Kết quả trắc nghiệm có giới hạn">
    <h2>{mode === 'race' ? 'Hết giờ' : 'Hết mạng'} · {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</h2>
    <p>{result.correct}/{result.total} câu đúng{mode === 'race' ? ` · combo tốt nhất ${maxCombo}` : ''}</p>
    <p><strong>Mục cần ôn:</strong> {result.wrongItemIds.length ? [...new Set(result.wrongItemIds)].map((id) => items.find((item) => item.id === id)?.word ?? id).join('、') : 'Không có'}</p>
    <button className="learn-action-button bauhaus-focus" type="button" onClick={retry}>Chơi lại</button>
  </section>
  if (!bank.length) return <div className="learn-empty-state">Bài này chưa đủ dữ liệu để chạy đua.</div>

  if (!started) return <section className="vocab-race" aria-label={mode === 'race' ? 'Chạy đua 60 giây' : 'Thử thách 3 mạng'}>
    <p className="flashcard-instruction">{mode === 'race' ? 'Trả lời càng nhiều câu càng tốt trong 60 giây. Đúng liên tiếp để tăng combo.' : 'Bạn có 3 mạng. Mỗi câu có 10 giây; trả lời sai hoặc hết giờ sẽ mất một mạng.'}</p>
    <button className="learn-action-button bauhaus-focus vocab-race-start" type="button" onClick={() => setStarted(true)}>{mode === 'race' ? 'Bắt đầu 60 giây' : 'Bắt đầu thử thách'}</button>
  </section>

  if (!question) return <div className="learn-empty-state">Không có câu hỏi cho bài này.</div>
  return <section className="vocab-race" aria-label={mode === 'race' ? 'Chạy đua 60 giây' : 'Thử thách 3 mạng'}>
    <p className="flashcard-instruction">Chọn đáp án nhanh · phím 1–4 · câu hỏi chỉ lấy trong bài đang học.</p>
    <div className="vocab-race-toolbar"><strong className={seconds <= (mode === 'race' ? 10 : 3) ? 'is-urgent' : ''}>⏱ {mode === 'race' ? formatClock(seconds) : `00:${String(seconds).padStart(2, '0')}`}</strong><span>{mode === 'race' ? <>Đúng {correctCount} · Combo ×{combo} · Kỷ lục ×{maxCombo}</> : <>Mạng: {'❤️'.repeat(lives)}{'🖤'.repeat(3 - lives)} · Đúng {correctCount}</>}</span><button className="learn-action-button bauhaus-focus" type="button" aria-pressed={soundEnabled} onClick={() => setSoundEnabled((enabled) => !enabled)}>Âm thanh: {soundEnabled ? 'Bật' : 'Tắt'}</button></div>
    <div className="vocab-quiz-prompt">
      <span>{question.mode === 'word-meaning' ? 'TỪ' : question.mode === 'meaning-word' ? 'NGHĨA' : 'CÁCH ĐỌC'}</span>
      <strong className={question.mode === 'meaning-word' ? '' : 'learn-japanese'}>{question.prompt}</strong>
      {question.target.siblings?.length ? <small>{question.hint}</small> : null}
    </div>
    <div className="vocab-quiz-options">
      {question.choices.map((choice, choiceIndex) => {
        const correctChoice = choice.id === question.answer
        const selectedWrong = selectedId === choice.id && !correctChoice
        return <button
          key={`${choice.id}-${choiceIndex}`}
          className={`vocab-quiz-option bauhaus-focus ${selectedId && correctChoice ? 'is-correct' : ''} ${selectedWrong ? 'is-wrong' : ''}`}
          type="button"
          disabled={Boolean(selectedId)}
          onClick={() => answer(choice.id)}
        ><span>{choiceIndex + 1}</span><strong className={question.mode === 'word-meaning' ? '' : 'learn-japanese'}>{question.mode === 'word-meaning' ? choice.meaning_vi : choice.word}</strong></button>
      })}
    </div>
  </section>
}
