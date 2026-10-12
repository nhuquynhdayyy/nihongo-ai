import { useState } from 'react'

import { apiClient } from '../lib/apiClient'

interface ChatMessage { role: 'user' | 'assistant'; content: string }

function SenseiAvatar() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <path d="M12 100 Q14 78 50 76 Q86 78 88 100Z" fill="#3347f5" stroke="#111" strokeWidth="3" />
      <path d="M42 77 L50 92 L58 77Z" fill="#fff" stroke="#111" strokeWidth="2.5" />
      <circle cx="50" cy="48" r="26" fill="#f6d2ae" stroke="#111" strokeWidth="3" />
      <path d="M24 46 C20 18 46 14 56 17 C76 18 80 32 76 46 C72 36 62 30 50 30 C40 34 30 38 24 46Z" fill="#111" />
      <circle cx="39" cy="52" r="8.5" fill="#fff" stroke="#111" strokeWidth="3" />
      <circle cx="61" cy="52" r="8.5" fill="#fff" stroke="#111" strokeWidth="3" />
      <path d="M47.5 51 H52.5" stroke="#111" strokeWidth="2.5" />
      <circle cx="40" cy="53" r="3.2" fill="#111" />
      <circle cx="62" cy="53" r="3.2" fill="#111" />
      <path d="M41 67 Q50 73 59 67" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export default function SenseiChatWidget() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', content: 'Thầy đây! Em muốn hỏi gì về tiếng Nhật?' },
  ])
  const [isSending, setIsSending] = useState(false)

  const sendMessage = async () => {
    const message = input.trim()
    if (!message || isSending) return
    setInput('')
    setMessages((current) => [...current, { role: 'user', content: message }])
    setIsSending(true)
    try {
      const { data } = await apiClient.post<{ answer: string }>('/api/ai/chat-sensei', { message })
      setMessages((current) => [...current, { role: 'assistant', content: data.answer }])
    } catch {
      setMessages((current) => [...current, { role: 'assistant', content: 'Thầy chưa kết nối được với Ollama. Em thử lại sau nhé.' }])
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="sensei-chat-widget">
      {open && (
        <section className="sensei-chatbox" role="dialog" aria-label="Chat với Sensei">
          <div className="sensei-chat-header"><strong>師 Sensei</strong><button type="button" aria-label="Đóng chat" onClick={() => setOpen(false)}>×</button></div>
          <div className="sensei-chat-messages">
            {messages.map((item, index) => <div key={`${item.role}-${index}`} className={`sensei-chat-message ${item.role}`}>{item.content}</div>)}
            {isSending && <div className="sensei-chat-message assistant">Sensei đang suy nghĩ…</div>}
          </div>
          <form className="sensei-chat-form" onSubmit={(event) => { event.preventDefault(); void sendMessage() }}>
            <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Hỏi Sensei…" aria-label="Câu hỏi cho Sensei" />
            <button type="submit" disabled={isSending || !input.trim()}>Gửi</button>
          </form>
        </section>
      )}
      <button type="button" className="sensei-avatar-button" aria-label="Mở chat với Sensei" onClick={() => setOpen((current) => !current)}>
        <SenseiAvatar />
      </button>
    </div>
  )
}
