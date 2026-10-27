import { useEffect, useMemo, useState } from 'react'
import type { KanaItem } from '../learn/types'
import { LessonResultScreen } from './LessonShell'

type Card = { id: string; itemId: string; value: string; kind: 'kana' | 'romaji' }
type Result = { stars: 1 | 2 | 3; wrongItemIds: string[] }

export function KanaMatchGame({ items, onFinish }: { items: KanaItem[]; onFinish: (result: Result) => void }) {
  const cards = useMemo(() => items.slice(0, Math.min(6, items.length)).flatMap((item) => [{ id: `${item.id}:kana`, itemId: item.id, value: item.character, kind: 'kana' as const }, { id: `${item.id}:romaji`, itemId: item.id, value: item.romaji, kind: 'romaji' as const }]).sort(() => Math.random() - 0.5), [items])
  const [selected, setSelected] = useState<string[]>([])
  const [matched, setMatched] = useState<string[]>([])
  const [wrong, setWrong] = useState<string[]>([])
  const [result, setResult] = useState<Result | null>(null)
  const [startedAt] = useState(() => Date.now())
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [startedAt])
  const choose = (card: Card) => {
    if (matched.includes(card.itemId) || selected.includes(card.id) || selected.length === 2) return
    const next = [...selected, card.id]
    if (next.length < 2) { setSelected(next); return }
    const first = cards.find((entry) => entry.id === next[0])
    const isMatch = first?.itemId === card.itemId && first.kind !== card.kind
    if (isMatch) {
      const nextMatched = [...matched, card.itemId]
      setMatched(nextMatched); setSelected([])
      if (nextMatched.length === cards.length / 2) {
        const seconds = (Date.now() - startedAt) / 1000
        const stars: 1 | 2 | 3 = seconds <= 30 && wrong.length === 0 ? 3 : seconds <= 60 ? 2 : 1
        const finalResult = { stars, wrongItemIds: wrong } as Result
        setResult(finalResult); onFinish(finalResult)
      }
    } else {
      setWrong((current) => [...current, card.itemId]); setTimeout(() => setSelected([]), 450)
    }
  }
  if (result) return <LessonResultScreen result={{ correct: matched.length, total: cards.length / 2, stars: result.stars, wrongItemIds: result.wrongItemIds }} onRetry={() => window.location.reload()} />
  return <section className="kana-game" aria-label="Game 19: Nối kana với romaji">
    <p className="learn-game-instruction">Nối mỗi kana với romaji tương ứng trước khi hết giờ.</p>
    <div className="kana-match-grid">{cards.map((card) => <button type="button" className={`kana-match-card ${selected.includes(card.id) || matched.includes(card.itemId) ? 'is-selected' : ''}`} disabled={matched.includes(card.itemId)} key={card.id} onClick={() => choose(card)}>{card.value}</button>)}</div>
    <p className="kana-game-progress">Đã nối {matched.length}/{cards.length / 2} cặp · {elapsedSeconds} giây</p>
  </section>
}
