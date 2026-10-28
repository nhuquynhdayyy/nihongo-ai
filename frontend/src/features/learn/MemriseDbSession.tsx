import { FormEvent, useEffect, useRef, useState } from 'react'

import { AudioButton } from '../../shared/AudioButton'
import {
  LearningQuestion,
  LearningStage,
  LearningSummary,
  newLearningClientKey,
  saveMnemonic,
  startLearningSession,
  submitLearningAnswer,
} from './learningApi'
import type { CurriculumLevel } from './types'

interface MemriseDbSessionProps {
  level: CurriculumLevel
  groupId: string
  isLoggedIn: boolean
  onClose: () => void
}

function stageTitle(stage: LearningStage) {
  if (stage === 'intro') return 'Làm quen với từ mới'
  if (stage === 'mcq') return 'Chọn câu trả lời phù hợp'
  if (stage === 'rmcq') return 'Chọn từ đúng với nghĩa'
  if (stage === 'listen') return 'Chọn đáp án bạn nghe thấy'
  return 'Gõ cách đọc chính xác'
}

function stageDescription(stage: LearningStage) {
  if (stage === 'intro') return 'Xem từ, cách đọc, nghĩa và mẹo nhớ. Khi sẵn sàng, hãy tiếp tục.'
  if (stage === 'mcq') return 'Chọn nghĩa đúng của từ đang học.'
  if (stage === 'rmcq') return 'Đọc nghĩa tiếng Việt rồi chọn từ tiếng Nhật phù hợp.'
  if (stage === 'listen') return 'Bấm nghe rồi chọn từ bạn nghe được.'
  return 'Nhập hiragana hoặc romaji, không cần phân biệt hoa thường.'
}

function itemTip(question: LearningQuestion) {
  return question.item.tips || question.item.mnemonic_tip
}

export function MemriseDbSession({ level, groupId, isLoggedIn, onClose }: MemriseDbSessionProps) {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [question, setQuestion] = useState<LearningQuestion | null>(null)
  const [summary, setSummary] = useState<LearningSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [answerText, setAnswerText] = useState('')
  const [mnemonicText, setMnemonicText] = useState('')
  const [savingMnemonic, setSavingMnemonic] = useState(false)
  const [chunkProgress, setChunkProgress] = useState({ current: 0, total: 1 })
  const [sessionRun, setSessionRun] = useState(0)
  const [feedback, setFeedback] = useState<{ question: LearningQuestion; correct: boolean; xp: number; combo: number; next: LearningQuestion | null } | null>(null)
  const clientKey = useRef(newLearningClientKey())

  useEffect(() => {
    let mounted = true
    if (!isLoggedIn) {
      setLoading(false)
      setError(null)
      return () => { mounted = false }
    }
    setLoading(true)
    setError(null)
    void startLearningSession(level, groupId, clientKey.current)
      .then((data) => {
        if (!mounted) return
        setSessionId(data.id)
        setQuestion(data.current_question)
        setSummary(data.summary)
        setChunkProgress({ current: data.chunk_index, total: data.chunk_count })
        setMnemonicText(data.current_question?.item.mnemonic_tip || '')
      })
      .catch((reason: unknown) => {
        if (!mounted) return
        const status = (reason as { response?: { status?: number } })?.response?.status
        setError(status === 423 ? 'Bài này đang bị khóa. Hãy hoàn thành bài trước trước nhé.' : 'Không thể tạo phiên học. Vui lòng thử lại.')
      })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [groupId, isLoggedIn, level, sessionRun])

  const submit = async (action: 'answer' | 'continue' | 'known', answer = '') => {
    if (!sessionId || !question || submitting) return
    setSubmitting(true)
    try {
      const result = await submitLearningAnswer(sessionId, {
        session_item_id: question.session_item_id,
        stage: question.stage,
        action,
        answer,
        client_event_id: newLearningClientKey(),
      })
      setAnswerText('')
      setMnemonicText(result.next_question?.item.mnemonic_tip || '')
      setChunkProgress((current) => ({ ...current, current: Math.max(current.current, Math.round(result.chunk_progress * current.total)) }))
      if (action !== 'answer') {
        setQuestion(result.next_question)
        setSummary(result.summary)
      } else if (result.session_status === 'completed') {
        setQuestion(null)
        setSummary(result.summary)
        window.dispatchEvent(new Event('learning-progress-updated'))
      } else {
        setFeedback({ question, correct: Boolean(result.correct), xp: result.xp_awarded, combo: result.combo, next: result.next_question })
      }
    } catch {
      setError('Không thể ghi nhận câu trả lời. Vui lòng thử lại.')
    } finally {
      setSubmitting(false)
    }
  }

  const goNext = () => {
    if (!feedback) return
    setQuestion(feedback.next)
    setFeedback(null)
    setAnswerText('')
    setMnemonicText(feedback.next?.item.mnemonic_tip || '')
  }

  const persistMnemonic = async () => {
    if (!question || savingMnemonic) return
    setSavingMnemonic(true)
    try {
      await saveMnemonic(level, groupId, question.word_id, mnemonicText)
    } catch {
      setError('Không thể lưu mẹo nhớ. Vui lòng thử lại.')
    } finally {
      setSavingMnemonic(false)
    }
  }

  const continueToNextSession = () => {
    clientKey.current = newLearningClientKey()
    setSessionId(null)
    setQuestion(null)
    setSummary(null)
    setFeedback(null)
    setError(null)
    setAnswerText('')
    setSessionRun((value) => value + 1)
  }

  const retryCreateSession = () => {
    clientKey.current = newLearningClientKey()
    setError(null)
    setLoading(true)
    setSessionId(null)
    setQuestion(null)
    setSummary(null)
    setSessionRun((value) => value + 1)
  }

  const submitTyped = (event: FormEvent) => {
    event.preventDefault()
    if (answerText.trim()) void submit('answer', answerText)
  }

  if (!isLoggedIn) return (
    <section className="learn-vocabulary-session learn-vocabulary-result" aria-label="Đăng nhập để học từ vựng">
      <p className="learn-eyebrow">PHIÊN HỌC CÁ NHÂN</p>
      <h3>Đăng nhập để lưu tiến độ</h3>
      <p>Phiên học Memrise và XP sẽ được lưu theo tài khoản của bạn.</p>
      <button type="button" className="learn-action-button bauhaus-focus" onClick={onClose}>Về danh sách</button>
    </section>
  )

  if (loading) return <p className="learn-status" role="status">Đang tạo phiên học 8 từ...</p>
  if (error) return (
    <section className="learn-empty-state" role="alert">
      <p>{error}</p>
      <button type="button" className="learn-action-button bauhaus-focus" onClick={retryCreateSession}>Thử tạo lại phiên</button>
      <button type="button" className="learn-action-button bauhaus-focus" onClick={onClose}>Về danh sách</button>
    </section>
  )

  if (summary) return (
    <section className="learn-vocabulary-session learn-vocabulary-result" aria-label="Kết quả học từ vựng">
      <p className="learn-eyebrow">HOÀN THÀNH PHIÊN HỌC</p>
      <h3>Bạn vừa hoàn thành {summary.known_count + summary.learning_count} từ</h3>
      <p><strong>+{summary.xp_earned} XP</strong> · Đã thuộc: <strong>{summary.known_count}</strong> · Cần ôn lại: <strong>{summary.learning_count}</strong> · Đã biết sẵn: <strong>{summary.known_before_count}</strong></p>
      {summary.max_combo >= 3 && <p className="learn-session-feedback is-correct">Combo cao nhất: x{summary.max_combo}</p>}
      <div className="learn-session-actions">
        <button type="button" className="learn-action-button bauhaus-focus" onClick={continueToNextSession}>Học phiên tiếp theo →</button>
        <button type="button" className="learn-action-button bauhaus-focus" onClick={onClose}>Về danh sách</button>
      </div>
    </section>
  )

  if (!question) return <div className="learn-empty-state">Phiên học không còn câu hỏi.</div>
  if (feedback) return (
    <section className="learn-vocabulary-session" aria-label="Kết quả câu trả lời">
      <div className="learn-session-heading">
        <div>
          <p className="learn-eyebrow">KIỂM TRA · {level}</p>
          <h3>{feedback.correct ? 'Chính xác!' : 'Chưa đúng, ôn lại nhé'}</h3>
          <p>{feedback.correct ? `+${feedback.xp} XP` : 'Từ này sẽ quay lại sau vài bước để bạn thử lại.'}{feedback.combo >= 3 ? ` · Combo x${feedback.combo}` : ''}</p>
        </div>
        <span className="learn-source-pill">{feedback.question.position}/{feedback.question.total}</span>
      </div>
      <div className="learn-memrise-card is-feedback">
        <span className="learn-eyebrow">{feedback.correct ? 'ĐÚNG' : 'ĐÁP ÁN'}</span>
        <strong className="learn-japanese learn-session-word">{feedback.question.item.word}</strong>
        {feedback.question.item.furigana && <span className="learn-session-reading">{feedback.question.item.furigana}{feedback.question.item.romaji ? ` · ${feedback.question.item.romaji}` : ''}</span>}
        <span className="learn-session-meaning">{feedback.question.item.meaning_vi}</span>
      </div>
      <div className="learn-session-tools">
        <button type="button" className="learn-action-button bauhaus-focus" onClick={goNext}>Tiếp tục</button>
        <button type="button" className="learn-action-button bauhaus-focus" onClick={onClose}>Đóng</button>
      </div>
    </section>
  )

  return (
    <section className="learn-vocabulary-session learn-memrise-session" aria-label="Học từ vựng">
      <div className="learn-session-heading">
        <div>
          <p className="learn-eyebrow">HỌC TỪNG TỪ · {level}</p>
          <h3>{stageTitle(question.stage)}</h3>
          <p>{stageDescription(question.stage)}</p>
        </div>
        <span className="learn-source-pill">{question.position}/{question.total}</span>
      </div>
      <div className="learn-session-progress" role="progressbar" aria-label="Tiến độ phiên học" aria-valuemin={0} aria-valuemax={question.total} aria-valuenow={question.position}>
        <span style={{ width: `${(question.position / question.total) * 100}%` }} />
      </div>
      <div className="learn-session-chunk-progress" aria-label="Tiến độ chặng">
        <span>Chặng · {Math.min(chunkProgress.current, chunkProgress.total)}/{chunkProgress.total} phiên</span>
        <span className="learn-session-chunk-label">Chặng {Math.min(chunkProgress.current + 1, chunkProgress.total)}/{chunkProgress.total} · {chunkProgress.current}/{chunkProgress.total} chặng</span>
        <i><b style={{ width: `${Math.min(100, (chunkProgress.current / chunkProgress.total) * 100)}%` }} /></i>
      </div>
      <div className={`learn-memrise-card is-${question.stage}`}>
        <span className="learn-eyebrow">{question.stage === 'intro' ? 'TỪ MỚI' : question.stage === 'listen' ? 'ÂM THANH' : question.stage === 'type' ? 'TỰ GÕ' : 'KIỂM TRA'}</span>
        <strong className="learn-japanese learn-session-word">{question.item.word}</strong>
        {question.item.furigana && <span className="learn-session-reading">{question.item.furigana}{question.item.romaji ? ` · ${question.item.romaji}` : ''}</span>}
        {question.stage === 'intro' && <>
          <span className="learn-session-meaning">{question.item.meaning_vi}</span>
          {question.item.examples?.[0]?.jp && <span className="learn-session-example">{question.item.examples[0].jp}</span>}
          {question.item.examples?.[0]?.vi && <span className="learn-session-example-translation">{question.item.examples[0].vi}</span>}
          {itemTip(question) && <span className="learn-session-hint">💡 {itemTip(question)}</span>}
          <label className="learn-session-mnemonic">
            <span>Mẹo nhớ riêng</span>
            <textarea value={mnemonicText} onChange={(event) => setMnemonicText(event.target.value)} placeholder="Viết mẹo của bạn cho từ này..." rows={2} />
            <button type="button" className="learn-action-button bauhaus-focus" disabled={savingMnemonic} onClick={() => void persistMnemonic()}>{savingMnemonic ? 'Đang lưu...' : 'Lưu mẹo nhớ'}</button>
          </label>
        </>}
        {question.stage === 'mcq' && <div className="learn-session-options">{question.options.map((option) => <button type="button" key={option} className="learn-session-option bauhaus-focus" disabled={submitting} onClick={() => void submit('answer', option)}>{option}</button>)}</div>}
        {question.stage === 'rmcq' && <>
          <span className="learn-session-meaning">{question.item.meaning_vi}</span>
          <div className="learn-session-options">{question.options.map((option) => <button type="button" key={option} className="learn-session-option bauhaus-focus" disabled={submitting} onClick={() => void submit('answer', option)}>{option}</button>)}</div>
        </>}
        {question.stage === 'listen' && <>
          {question.item.furigana && <AudioButton id={question.item.id} text={question.item.furigana} kind="vocab" audioUrl={question.item.audio_url} />}
          <div className="learn-session-options">{question.options.map((option) => <button type="button" key={option} className="learn-session-option bauhaus-focus" disabled={submitting} onClick={() => void submit('answer', option)}>{option}</button>)}</div>
        </>}
        {question.stage === 'type' && <form className="learn-session-typing" onSubmit={submitTyped}>
          <span className="learn-session-typing-prompt">{question.item.meaning_vi}</span>
          <input autoFocus value={answerText} onChange={(event) => setAnswerText(event.target.value)} placeholder="Nhập hiragana hoặc romaji..." aria-label="Gõ cách đọc" />
          <button type="submit" className="learn-action-button bauhaus-focus" disabled={submitting || !answerText.trim()}>Kiểm tra</button>
        </form>}
      </div>
      <div className="learn-session-tools">
        <a className="learn-action-button bauhaus-focus" href={`/lookup?q=${encodeURIComponent(question.item.word)}`}>Tra cứu</a>
        {question.item.furigana && <AudioButton id={question.item.id} text={question.item.furigana} kind="vocab" audioUrl={question.item.audio_url} compact />}
        {question.stage === 'intro' && <>
          <button type="button" className="learn-session-known bauhaus-focus" disabled={submitting} onClick={() => void submit('known')}>✓ Tôi đã biết từ này</button>
          <button type="button" className="learn-action-button bauhaus-focus" disabled={submitting} onClick={() => void submit('continue')}>Tiếp tục</button>
        </>}
        {question.stage !== 'intro' && <button type="button" className="learn-session-unknown bauhaus-focus" disabled={submitting} onClick={() => void submit('answer', '')}>? Tôi không biết</button>}
        <button type="button" className="learn-action-button bauhaus-focus" onClick={onClose}>Đóng</button>
      </div>
    </section>
  )
}

