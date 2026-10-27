import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchChatLineScenario } from '../learn/curriculumApi'
import type { ChatLineScenario } from '../learn/curriculumApi'
import type { CurriculumItem, CurriculumLevel } from '../learn/types'
import './ChatLineGame.css'

type Choice = { jp: string; vi: string; explanation?: string }
type Turn = ChatLineScenario['turns'][number]
export type ChatLineResult = { stars: 1 | 2 | 3; firstTryCorrect: number; wrongItemIds: string[] }
const withoutYukiPrefix = (text: string) => text.replace(/^(?:ユキ|Yuki)\s*[:：]\s*/i, '')

export function ChatLineGame({ level, groupId, items, onFinish }: { level: CurriculumLevel; groupId: string; items: CurriculumItem[]; onFinish: (result: ChatLineResult) => void }) {
  const [scenario, setScenario] = useState<ChatLineScenario | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [turnIndex, setTurnIndex] = useState(0)
  const [messages, setMessages] = useState<Array<{ speaker: 'Yuki' | 'Bạn' | 'Tip'; jp: string; vi?: string; state?: 'correct' | 'wrong' }>>([])
  const [typing, setTyping] = useState(false)
  const [wrongChoices, setWrongChoices] = useState<number[]>([])
  const [firstTryCount, setFirstTryCount] = useState(0)
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [result, setResult] = useState<ChatLineResult | null>(null)
  const [sound, setSound] = useState(true)
  const threadRef = useRef<HTMLDivElement>(null)
  const turn = scenario?.turns[turnIndex]
  const choices = useMemo(() => turn ? turn.choices.map((choice, originalIndex) => ({ choice, originalIndex })).sort(() => Math.random() - .5) : [], [turn])

  useEffect(() => {
    let active = true
    setLoading(true); setLoadError(''); setScenario(null)
    fetchChatLineScenario(level, groupId).then((data) => { if (active) setScenario(data) }).catch((error: unknown) => {
      if (active) setLoadError(error instanceof Error ? error.message : 'Không tải được hội thoại.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [level, groupId])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!['1', '2', '3'].includes(event.key)) return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('button, input, textarea, select')) return
      const selected = choices[Number(event.key) - 1]
      if (selected) { event.preventDefault(); select(selected.choice, selected.originalIndex) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  useEffect(() => {
    const thread = threadRef.current
    if (!thread) return
    thread.scrollTo({ top: thread.scrollHeight, behavior: 'smooth' })
  }, [messages, typing])

  useEffect(() => {
    if (!scenario) return
    setTyping(true)
    const timer = window.setTimeout(() => { setMessages([{ speaker: 'Yuki', jp: scenario.turns[0].jp, vi: scenario.turns[0].vi }]); setTyping(false) }, 550)
    return () => window.clearTimeout(timer)
  }, [scenario?.id])

  const say = (text: string) => {
    if (sound && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text); utterance.lang = 'ja-JP'; window.speechSynthesis.speak(utterance)
    }
  }
  const select = (choice: Choice, originalIndex: number) => {
    if (!turn || !scenario || wrongChoices.includes(originalIndex) || typing || result) return
    const correct = choice.jp === turn.correct.jp
    if (correct) {
      if (wrongChoices.length === 0) setFirstTryCount((count) => count + 1)
      const grammarPoint = items.find((item) => item.id === turn.target_item_id)?.grammar_point ?? 'Ngữ pháp bài này'
      setMessages((current) => [...current, { speaker: 'Bạn', jp: choice.jp, vi: choice.vi, state: 'correct' }, { speaker: 'Tip', jp: `${grammarPoint} · ${turn.tip}` }, { speaker: 'Yuki', jp: '', vi: '' }])
      window.setTimeout(() => {
        setMessages((current) => current.slice(0, -1))
        if (turnIndex === scenario.turns.length - 1) {
          const firstTry = firstTryCount + (wrongChoices.length === 0 ? 1 : 0)
          const stars = (firstTry === scenario.turns.length ? 3 : firstTry >= Math.max(1, scenario.turns.length - 1) ? 2 : 1) as 1 | 2 | 3
          const nextResult: ChatLineResult = { stars, firstTryCorrect: firstTry, wrongItemIds: [...new Set(wrongIds)] }
          setMessages((current) => [...current, { speaker: 'Yuki', jp: scenario.closing.jp, vi: scenario.closing.vi }]); setResult(nextResult); onFinish(nextResult)
        } else {
          const nextIndex = turnIndex + 1
          setTurnIndex(nextIndex); setWrongChoices([]); setMessages((current) => [...current, { speaker: 'Yuki', jp: scenario.turns[nextIndex].jp, vi: scenario.turns[nextIndex].vi }])
        }
      }, 650)
    } else {
      setWrongChoices((current) => [...current, originalIndex]); setWrongIds((current) => [...current, turn.target_item_id])
      setMessages((current) => [...current, { speaker: 'Bạn', jp: choice.jp, vi: choice.vi, state: 'wrong' }, { speaker: 'Yuki', jp: 'えっ？', vi: 'Ơ?' }])
      say('えっ？')
    }
  }

  if (loading) return <section className="chat-line-game" role="status">Đang tạo hội thoại từ ngữ pháp bài này…</section>
  if (loadError || !scenario) return <section className="chat-line-game" role="alert"><p>{loadError || 'Không có dữ liệu hội thoại.'}</p><button className="learn-action-button bauhaus-focus" type="button" onClick={() => { setLoadError(''); setLoading(true); fetchChatLineScenario(level, groupId).then(setScenario).catch((error: unknown) => setLoadError(error instanceof Error ? error.message : 'Không tải được hội thoại.')).finally(() => setLoading(false)) }}>Thử lại</button></section>

  if (result) return <section className="chat-line-result"><h3>Kết thúc cuộc trò chuyện · {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</h3><p>Bạn trả lời đúng ngay lần đầu {result.firstTryCorrect}/{scenario.turns.length} lượt.</p><p><strong>Câu cần ôn:</strong> {result.wrongItemIds.length ? result.wrongItemIds.map((id) => items.find((item) => item.id === id)?.grammar_point ?? id).join('、') : 'Không có'}</p><button className="learn-action-button bauhaus-focus" type="button" onClick={() => { setTurnIndex(0); setMessages([]); setWrongChoices([]); setFirstTryCount(0); setWrongIds([]); setResult(null); setTyping(true); window.setTimeout(() => { setMessages([{ speaker: 'Yuki', jp: scenario.turns[0].jp, vi: scenario.turns[0].vi }]); setTyping(false) }, 550) }}>Chơi lại</button></section>

  return <section className="chat-line-game" aria-label="Chat LINE với Yuki">
    <header className="chat-line-header"><span className="yuki-avatar" aria-hidden="true">ゆ</span><div><strong>Yuki đang online</strong><small>{level} · {turnIndex + 1}/{scenario.turns.length} · Đúng ngay {firstTryCount}</small></div><button type="button" className="chat-sound-toggle" aria-pressed={sound} onClick={() => setSound((value) => !value)}>{sound ? '♪' : '♫̸'}</button></header>
    <p className="flashcard-instruction">Chọn câu trả lời phù hợp để trò chuyện với Yuki.</p>
    <div ref={threadRef} className="chat-line-thread" aria-live="polite">
      {messages.map((message, index) => message.speaker === 'Tip' ? <div className="chat-tip-message" role="note" key={`${index}-${message.jp}`}><strong>Ghi nhớ:</strong> {message.jp}</div> : message.speaker === 'Yuki' ? <div className="chat-row yuki-row" key={`${index}-${message.jp}`}><span className="yuki-avatar mini" aria-hidden="true"><i /><b /><em /></span><div className="chat-bubble yuki-bubble">{message.jp && <><span lang="ja">{withoutYukiPrefix(message.jp)}</span><small>{message.vi ? withoutYukiPrefix(message.vi) : ''}</small></>}</div></div> : <div key={`${index}-${message.jp}`} className={`chat-row user-row ${message.state}`}><div className="chat-bubble user-bubble"><span lang="ja">{message.jp}</span>{message.vi && <small>{message.vi}</small>}</div></div>)}
      {typing && <div className="yuki-typing" aria-label="Yuki đang nhập tin nhắn"><span /><span /><span /></div>}
    </div>
    {wrongChoices.length > 0 && <p className="chat-reaction" role="status">Yuki: えっ？ Chọn lại nhé. Đáp án này bị khóa.</p>}
    {wrongChoices.length > 0 && <p className="chat-error-explanation" role="status">{turn.choices[wrongChoices[wrongChoices.length - 1]]?.explanation}</p>}
    {turn && <div className="chat-line-choices" role="group" aria-label="Chọn câu trả lời">{choices.map(({ choice, originalIndex }, position) => <button type="button" key={choice.jp} disabled={wrongChoices.includes(originalIndex) || typing} onClick={() => select(choice, originalIndex)}><span className="chat-choice-number">{position + 1}</span><span lang="ja">{choice.jp}</span><small>{choice.vi} · phím {position + 1}</small></button>)}</div>}
  </section>
}
