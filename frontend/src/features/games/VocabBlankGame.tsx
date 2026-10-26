import { useMemo, useState } from 'react'
import type { CurriculumItem } from '../learn/types'
import type { LessonResult } from './LessonShell'

type BlankItem = CurriculumItem & { word: string; furigana: string; meaning_vi: string }
type BlankQuestion = { item: BlankItem }
type QuestionField = 'word' | 'furigana' | 'meaning_vi'
export type VocabBlankResult = LessonResult

const FIELD_LABELS: Record<QuestionField, string> = { word: 'Chữ Hán / từ', furigana: 'Hiragana', meaning_vi: 'Nghĩa tiếng Việt' }

function fieldValue(item: BlankItem, field: QuestionField) {
  return item[field]
}

const syllables: Record<string, string> = {
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ', gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ', ja: 'じゃ', ju: 'じゅ', jo: 'じょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ', bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ', mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ', tsa: 'つぁ', tsi: 'つぃ', tse: 'つぇ', tso: 'つぉ',
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ', ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  sa: 'さ', shi: 'し', si: 'し', su: 'す', se: 'せ', so: 'そ', za: 'ざ', ji: 'じ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ta: 'た', chi: 'ち', ti: 'ち', tsu: 'つ', tu: 'つ', te: 'て', to: 'と', da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の', ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ', pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も', ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ', wa: 'わ', wo: 'を', n: 'ん',
}

export function romajiToKana(value: string, finalize = false) {
  const input = value.toLowerCase()
  let result = ''
  let index = 0
  while (index < input.length) {
    const current = input[index]
    const next = input[index + 1]
    if (current === 'n' && next === 'n') { result += 'ん'; index += 1; continue }
    if (current === 'n' && next && !'aiueoy'.includes(next)) { result += 'ん'; index += 1; continue }
    if (current === next && current && /[bcdfghjklmpqrstvwxyz]/.test(current) && current !== 'n') { result += 'っ'; index += 1; continue }
    if (current === 'n' && !next && !finalize) { result += 'n'; index += 1; continue }
    let matched = false
    for (const length of [3, 2, 1]) {
      const token = input.slice(index, index + length)
      if (syllables[token]) { result += syllables[token]; index += length; matched = true; break }
    }
    if (!matched) { result += current; index += 1 }
  }
  return result
}

export function buildBlankQuestions(items: CurriculumItem[]): BlankQuestion[] {
  const seenWords = new Set<string>()
  const seenReadings = new Set<string>()
  const questions: BlankQuestion[] = []
  for (const item of items) {
    if (!item.blank_ok || !item.id || !item.word?.trim() || !item.furigana?.trim() || !item.meaning_vi?.trim()) continue
    if (seenWords.has(item.word) || seenReadings.has(item.furigana)) continue
    questions.push({ item: item as BlankItem })
    seenWords.add(item.word)
    seenReadings.add(item.furigana)
  }
  return questions
}

function shuffled<T>(values: T[]) {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swap]] = [result[swap], result[index]]
  }
  return result
}

function scoreStars(correct: number, total: number): 1 | 2 | 3 {
  const ratio = total ? correct / total : 0
  return ratio >= .9 ? 3 : ratio >= .65 ? 2 : 1
}

export function hasVocabBlankData(items: CurriculumItem[]) {
  return new Set(buildBlankQuestions(items).map((question) => question.item.id)).size >= 5
}

export function VocabBlankGame({ items, onFinish }: {
  items: CurriculumItem[]
  onFinish: (result: VocabBlankResult) => void
}) {
  const questionBank = useMemo(() => shuffled(buildBlankQuestions(items)), [items])
  const [index, setIndex] = useState(0)
  const [input, setInput] = useState('')
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [result, setResult] = useState<VocabBlankResult | null>(null)
  const [feedback, setFeedback] = useState<boolean | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [promptField, setPromptField] = useState<QuestionField>('meaning_vi')
  const [answerField, setAnswerField] = useState<QuestionField>('word')
  const [questionCountInput, setQuestionCountInput] = useState(() => String(Math.min(10, questionBank.length)))
  const [started, setStarted] = useState(false)
  const [runQuestions, setRunQuestions] = useState<BlankQuestion[]>([])
  const activeQuestions = runQuestions
  const question = activeQuestions[index]
  const questionItem = question?.item
  const questionCount = Number(questionCountInput)
  const validQuestionCount = Number.isInteger(questionCount) && questionCount >= 1 && questionCount <= questionBank.length
  const expectedAnswer = questionItem ? fieldValue(questionItem, answerField) : ''
  const visibleInput = answerField === 'furigana' ? romajiToKana(input) : input

  const submit = () => {
    if (!question || feedback !== null) return
    const normalize = (value: string) => value.trim().replace(/[\s　]/g, '').normalize('NFKC')
    const actual = answerField === 'furigana' ? romajiToKana(input.trim(), true) : input
    const correct = normalize(actual) === normalize(expectedAnswer)
    setFeedback(correct)
    if (!correct) setWrongIds((previous) => [...previous, question.item.id])
    if (soundEnabled && 'AudioContext' in window) {
      try {
        const context = new AudioContext()
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.frequency.value = correct ? 650 : 180
        oscillator.type = 'sine'
        gain.gain.setValueAtTime(.06, context.currentTime)
        gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .15)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start()
        oscillator.stop(context.currentTime + .15)
        window.setTimeout(() => void context.close(), 200)
      } catch { /* Optional answer sound. */ }
    }
  }

  const next = () => {
    if (!question) return
    if (index === activeQuestions.length - 1) {
      const correct = activeQuestions.length - wrongIds.length
      const finalResult = { correct, total: activeQuestions.length, stars: scoreStars(correct, activeQuestions.length), wrongItemIds: [...new Set(wrongIds)] }
      setResult(finalResult)
      onFinish(finalResult)
      return
    }
    setIndex((value) => value + 1)
    setInput('')
    setFeedback(null)
  }

  const retry = () => {
    setIndex(0)
    setInput('')
    setWrongIds([])
    setFeedback(null)
    setResult(null)
    setRunQuestions(shuffled(questionBank).slice(0, questionCount))
  }

  const start = () => {
    if (!validQuestionCount || promptField === answerField) return
    setRunQuestions(shuffled(questionBank).slice(0, questionCount))
    setIndex(0)
    setInput('')
    setWrongIds([])
    setFeedback(null)
    setStarted(true)
  }

  if (result) return <section className="lesson-result" aria-label="Kết quả điền từ">
    <h2>Kết quả · {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</h2>
    <p>{result.correct}/{result.total} câu đúng</p>
    <p><strong>Mục cần ôn:</strong> {result.wrongItemIds.length ? [...new Set(result.wrongItemIds)].map((id) => questionBank.find((q) => q.item.id === id)?.item.word ?? id).join('、') : 'Không có'}</p>
    <button className="learn-action-button bauhaus-focus" type="button" onClick={retry}>Chơi lại</button>
  </section>
  if (new Set(questionBank.map((question) => question.item.id)).size < 5) return <div className="learn-empty-state">Bài này chưa đủ 5 mục có câu điền từ hợp lệ.</div>
  if (!started) return <section className="vocab-blank-game vocab-blank-setup" aria-label="Cài đặt bài điền từ">
    <p className="flashcard-instruction">Chọn loại gợi ý, loại đáp án và số câu. Các câu sẽ được xáo trộn trong bài này.</p>
    <label className="vocab-blank-label" htmlFor="vocab-blank-prompt">Gợi ý bằng</label>
    <select id="vocab-blank-prompt" className="vocab-blank-select bauhaus-focus" value={promptField} onChange={(event) => setPromptField(event.target.value as QuestionField)}>{Object.entries(FIELD_LABELS).map(([field, label]) => <option key={field} value={field}>{label}</option>)}</select>
    <label className="vocab-blank-label" htmlFor="vocab-blank-answer-field">Cần trả lời bằng</label>
    <select id="vocab-blank-answer-field" className="vocab-blank-select bauhaus-focus" value={answerField} onChange={(event) => setAnswerField(event.target.value as QuestionField)}>{Object.entries(FIELD_LABELS).map(([field, label]) => <option key={field} value={field} disabled={field === promptField}>{label}</option>)}</select>
    <label className="vocab-blank-label" htmlFor="vocab-blank-count">Số lượng câu</label>
    <input id="vocab-blank-count" className="vocab-blank-input bauhaus-focus" type="number" min={1} max={questionBank.length} step={1} inputMode="numeric" value={questionCountInput} onChange={(event) => setQuestionCountInput(event.target.value)} />
    <small className="vocab-quiz-count-help">Nhập từ 1 đến {questionBank.length} câu.</small>
    <button className="learn-action-button bauhaus-focus vocab-blank-submit" type="button" disabled={!validQuestionCount || promptField === answerField} onClick={start}>Bắt đầu</button>
  </section>
  if (!question) return <div className="learn-empty-state">Không có câu hỏi trong bài này.</div>

  return <section className="vocab-blank-game" aria-label="Điền từ vào chỗ trống">
    <p className="flashcard-instruction">Nhập từ phù hợp với nghĩa và cách đọc. Có thể nhập chữ Nhật hoặc gõ romaji để ra kana.</p>
    <button className="learn-action-button bauhaus-focus vocab-quiz-sound" type="button" aria-pressed={soundEnabled} onClick={() => setSoundEnabled((enabled) => !enabled)}>Âm thanh: {soundEnabled ? 'Bật' : 'Tắt'}</button>
    <div className="flashcard-progress"><span>{index + 1} / {activeQuestions.length}</span><progress value={index + 1} max={activeQuestions.length} aria-label="Tiến độ điền từ" /></div>
    <div className="vocab-blank-sentence"><p><strong>{FIELD_LABELS[promptField]}:</strong> <span className={promptField === 'meaning_vi' ? '' : 'learn-japanese'}>{questionItem ? fieldValue(questionItem, promptField) : ''}</span></p></div>
    <form onSubmit={(event) => { event.preventDefault(); feedback === null ? submit() : next() }}>
      <label className="vocab-blank-label" htmlFor="vocab-blank-answer">Nhập từ</label>
      <input
        id="vocab-blank-answer"
        className="vocab-blank-input learn-japanese bauhaus-focus"
        type="text"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value={visibleInput}
        disabled={feedback !== null}
        onChange={(event) => setInput(event.target.value)}
        placeholder={answerField === 'furigana' ? 'Nhập hiragana hoặc romaji' : answerField === 'word' ? 'Nhập chữ Hán / từ' : 'Nhập nghĩa tiếng Việt'}
      />
      {feedback !== null && <p className={`vocab-blank-feedback ${feedback ? 'is-correct' : 'is-wrong'}`} role="status">
        {feedback ? 'Đúng rồi!' : <>Chưa đúng. Đáp án: <strong className={answerField === 'meaning_vi' ? '' : 'learn-japanese'}>{expectedAnswer}</strong></>}
      </p>}
      <button className="learn-action-button bauhaus-focus vocab-blank-submit" type="submit" disabled={feedback === null && !input.trim()}>{feedback === null ? 'Kiểm tra' : index === activeQuestions.length - 1 ? 'Xem kết quả' : 'Câu tiếp · Enter'}</button>
      {feedback !== null && index < activeQuestions.length - 1 && <small className="vocab-quiz-enter-hint">Nhấn Enter để sang câu tiếp theo.</small>}
    </form>
  </section>
}
