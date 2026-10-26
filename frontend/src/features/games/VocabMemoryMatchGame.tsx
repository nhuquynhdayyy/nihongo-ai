import { useEffect, useMemo, useRef, useState } from 'react'
import type { CurriculumItem } from '../learn/types'
import type { LessonResult } from './LessonShell'

type MatchItem = CurriculumItem & { word: string; furigana: string; meaning_vi: string }
type Tile = { id: string; itemId: string; side: 'word' | 'meaning'; label: string; reading?: string }
export type VocabMemoryResult = LessonResult

function independentItems(items: CurriculumItem[]) {
  const words = new Set<string>()
  const readings = new Set<string>()
  const meanings = new Set<string>()
  const result: MatchItem[] = []
  for (const item of items) {
    if (!item.id || !item.word?.trim() || !item.furigana?.trim() || !item.meaning_vi?.trim()) continue
    if (words.has(item.word) || readings.has(item.furigana) || meanings.has(item.meaning_vi)) continue
    result.push(item as MatchItem)
    words.add(item.word)
    readings.add(item.furigana)
    meanings.add(item.meaning_vi)
  }
  return result
}

function shuffled<T>(values: T[]) {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swap]] = [result[swap], result[index]]
  }
  return result
}

function makeRounds(items: MatchItem[]) {
  const cards = shuffled(items)
  if (cards.length <= 7) return [cards]
  const count = Math.ceil(cards.length / 6)
  const baseSize = Math.floor(cards.length / count)
  const extraItems = cards.length % count
  const rounds: MatchItem[][] = []
  let offset = 0
  for (let index = 0; index < count; index += 1) {
    const size = baseSize + (index < extraItems ? 1 : 0)
    rounds.push(cards.slice(offset, offset + size))
    offset += size
  }
  return rounds
}

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function starsFor(correct: number, moves: number): 1 | 2 | 3 {
  const accuracy = moves ? correct / moves : 0
  if (correct >= 10 && accuracy >= .9) return 3
  if (correct >= 6 && accuracy >= .7) return 2
  return 1
}

export function hasVocabMemoryData(items: CurriculumItem[]) {
  return independentItems(items).length >= 4
}

export function VocabMemoryMatchGame({ items, onFinish }: {
  items: CurriculumItem[]
  onFinish: (result: VocabMemoryResult) => void
}) {
  const rounds = useMemo(() => makeRounds(independentItems(items)), [items])
  const [roundNumber, setRoundNumber] = useState(0)
  const pairItems = rounds[roundNumber % rounds.length] ?? []
  const tiles = useMemo(() => shuffled(pairItems.flatMap((item) => [
    { id: `${item.id}:word`, itemId: item.id, side: 'word' as const, label: item.word, reading: item.furigana },
    { id: `${item.id}:meaning`, itemId: item.id, side: 'meaning' as const, label: item.meaning_vi },
  ])), [pairItems, roundNumber])
  const [opened, setOpened] = useState<Tile[]>([])
  const [matched, setMatched] = useState<string[]>([])
  const [mismatchIds, setMismatchIds] = useState<string[]>([])
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [moves, setMoves] = useState(0)
  const [correctTotal, setCorrectTotal] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(25)
  const [started, setStarted] = useState(false)
  const [locked, setLocked] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [result, setResult] = useState<VocabMemoryResult | null>(null)
  const mismatchTimer = useRef<number | null>(null)

  useEffect(() => () => { if (mismatchTimer.current !== null) window.clearTimeout(mismatchTimer.current) }, [])
  const playSound = (correct: boolean) => {
    if (!soundEnabled || !('AudioContext' in window)) return
    try {
      const context = new AudioContext()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.frequency.value = correct ? 600 : 190
      oscillator.type = 'sine'
      gain.gain.setValueAtTime(.07, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .16)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start()
      oscillator.stop(context.currentTime + .16)
      window.setTimeout(() => void context.close(), 220)
    } catch { /* Optional sound does not affect matching. */ }
  }

  const finish = () => {
    const finalResult: VocabMemoryResult = {
      correct: correctTotal,
      total: moves,
      stars: starsFor(correctTotal, moves),
      wrongItemIds: wrongIds,
    }
    setResult(finalResult)
    onFinish(finalResult)
  }

  useEffect(() => {
    if (!started || result) return
    const timer = window.setInterval(() => setSecondsLeft((current) => Math.max(0, current - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [started, result])

  useEffect(() => {
    if (started && secondsLeft === 0 && !result) finish()
  }, [started, secondsLeft, result, correctTotal, moves, wrongIds])

  const reveal = (tile: Tile) => {
    if (locked || result || matched.includes(tile.itemId) || opened.some((current) => current.id === tile.id)) return
    if (!started) setStarted(true)
    const nextOpened = [...opened, tile]
    setOpened(nextOpened)
    if (nextOpened.length < 2) return
    const moveCount = moves + 1
    setMoves(moveCount)
    const first = nextOpened[0]
    if (first.itemId === tile.itemId && first.side !== tile.side) {
      const nextMatched = [...matched, tile.itemId]
      setMatched(nextMatched)
      setCorrectTotal((current) => current + 1)
      setOpened([])
      playSound(true)
      if (nextMatched.length === pairItems.length) {
        setRoundNumber((current) => current + 1)
        setMatched([])
        setMismatchIds([])
        setSecondsLeft(25)
      }
      return
    }
    setWrongIds((current) => [...new Set([...current, first.itemId, tile.itemId])])
    setMismatchIds([first.itemId, tile.itemId])
    playSound(false)
    setLocked(true)
    mismatchTimer.current = window.setTimeout(() => {
      setOpened([])
      setMismatchIds([])
      setLocked(false)
      mismatchTimer.current = null
    }, 700)
  }

  const retry = () => {
    setOpened([])
    setMatched([])
    setMismatchIds([])
    setWrongIds([])
    setMoves(0)
    setSecondsLeft(25)
    setCorrectTotal(0)
    setRoundNumber(0)
    setStarted(false)
    setLocked(false)
    setResult(null)
  }

  if (independentItems(items).length < 4) return <div className="learn-empty-state">Bài này chưa đủ 4 cặp phân biệt để mở nối cặp.</div>
  if (result) return <section className="lesson-result" aria-label="Kết quả nối cặp">
    <h2>Kết quả · {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</h2>
    <p>{result.correct} cặp đúng / {result.total} lượt</p>
    <p><strong>Cặp ghép nhầm:</strong> {result.wrongItemIds.length ? result.wrongItemIds.map((id) => independentItems(items).find((item) => item.id === id)?.word ?? id).join('、') : 'Không có'}</p>
    <button className="learn-action-button bauhaus-focus" type="button" onClick={retry}>Chơi lại</button>
  </section>

  return <section className="vocab-memory" aria-label="Nối cặp từ vựng">
    <p className="flashcard-instruction">Các thẻ đã lật sẵn. Chọn một từ tiếng Nhật rồi chọn nghĩa tiếng Việt tương ứng. Mỗi bộ có 25 giây; ghép hết bộ để sang bộ mới. Hết giờ thì trò chơi kết thúc.</p>
    <div className="vocab-memory-toolbar"><strong className={secondsLeft <= 10 ? 'is-urgent' : ''}>⏱ {formatTime(secondsLeft)}</strong><span>Bộ {roundNumber + 1} · {matched.length}/{pairItems.length} cặp · Tổng đúng {correctTotal}</span><button className="learn-action-button bauhaus-focus" type="button" aria-pressed={soundEnabled} onClick={() => setSoundEnabled((enabled) => !enabled)}>Âm thanh: {soundEnabled ? 'Bật' : 'Tắt'}</button></div>
    <div className="vocab-memory-board">
      {tiles.map((tile) => {
        const selected = opened.some((current) => current.id === tile.id)
        const faceUp = true
        return <button
          key={tile.id}
          className={`vocab-memory-tile bauhaus-focus ${faceUp ? 'is-open' : ''} ${selected ? 'is-selected' : ''} ${matched.includes(tile.itemId) ? 'is-matched' : ''} ${mismatchIds.includes(tile.itemId) ? 'is-mismatch' : ''}`}
          type="button"
          aria-pressed={selected || matched.includes(tile.itemId)}
          disabled={locked || matched.includes(tile.itemId)}
          onClick={() => reveal(tile)}
        >{faceUp ? <>{tile.side === 'word' ? <strong className="learn-japanese">{tile.label}</strong> : <span>{tile.label}</span>}{tile.reading && <small className="learn-japanese">{tile.reading}</small>}</> : <span aria-hidden="true">？</span>}</button>
      })}
    </div>
  </section>
}
