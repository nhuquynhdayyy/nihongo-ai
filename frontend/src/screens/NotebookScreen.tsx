import { useEffect, useMemo, useState } from 'react'
import { apiClient } from '../lib/apiClient'

interface NotebookEntry {
  id: string
  vocab_word: string
  vocab_reading: string | null
  vocab_meaning: string | null
  jlpt_level: string | null
  is_memorized: boolean
  created_at: string
}

interface NotebookResponse {
  items: NotebookEntry[]
  total: number
  page: number
  page_size: number
}

type ReviewMode = 'list' | 'flash' | 'match' | 'quiz' | 'type'

const REVIEW_TABS: Array<{ id: ReviewMode; glyph: string; label: string }> = [
  { id: 'list', glyph: '帳', label: 'Sổ tay' },
  { id: 'flash', glyph: '札', label: 'Flashcard' },
  { id: 'match', glyph: '合', label: 'Ghép thẻ' },
  { id: 'quiz', glyph: '選', label: 'Trắc nghiệm' },
  { id: 'type', glyph: '書', label: 'Gõ cách đọc' },
]

const shuffle = <T,>(values: T[]) => {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swapIndex]] = [result[swapIndex], result[index]]
  }
  return result
}

const firstMeaning = (meaning: string | null) => meaning?.split(';')[0]?.trim() || 'Chưa có nghĩa'

export default function NotebookScreen() {
  const [items, setItems] = useState<NotebookEntry[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 100
  const [jlptLevel, setJlptLevel] = useState('ALL')
  const [mode, setMode] = useState<ReviewMode>('list')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [flashIndex, setFlashIndex] = useState(0)
  const [flashFlipped, setFlashFlipped] = useState(false)
  const [flashScore, setFlashScore] = useState({ known: 0, learning: 0 })
  const [matchCards, setMatchCards] = useState<NotebookEntry[]>([])
  const [matchSelected, setMatchSelected] = useState<string | null>(null)
  const [matchSolved, setMatchSolved] = useState<string[]>([])
  const [quizIndex, setQuizIndex] = useState(0)
  const [quizSelected, setQuizSelected] = useState<string | null>(null)
  const [typeIndex, setTypeIndex] = useState(0)
  const [typeAnswer, setTypeAnswer] = useState('')
  const [typeChecked, setTypeChecked] = useState<boolean | null>(null)

  const token = localStorage.getItem('access_token')

  const fetchNotebook = async () => {
    if (!token) return
    setLoading(true)
    setError(null)
    try {
      const params: Record<string, unknown> = { page, page_size: pageSize }
      if (jlptLevel !== 'ALL') params.jlpt_level = jlptLevel
      const response = await apiClient.get<NotebookResponse>('/api/notebook', { params })
      setItems(response.data.items)
      setTotal(response.data.total)
    } catch (err) {
      console.error(err)
      setError('Không thể tải sổ tay từ vựng. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void fetchNotebook() }, [page, jlptLevel, token])

  useEffect(() => {
    if (!toastMessage) return
    const timeout = window.setTimeout(() => setToastMessage(null), 3000)
    return () => window.clearTimeout(timeout)
  }, [toastMessage])

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return items
    return items.filter((item) => `${item.vocab_word} ${item.vocab_reading || ''} ${item.vocab_meaning || ''}`.toLowerCase().includes(normalized))
  }, [items, query])

  const dueItems = filteredItems.filter((item) => !item.is_memorized)
  const masteredItems = filteredItems.filter((item) => item.is_memorized)
  const reviewItems = dueItems.length ? dueItems : filteredItems

  const resetReview = (nextMode: ReviewMode) => {
    setMode(nextMode)
    setFlashIndex(0)
    setFlashFlipped(false)
    setFlashScore({ known: 0, learning: 0 })
    setMatchSelected(null)
    setMatchSolved([])
    setQuizIndex(0)
    setQuizSelected(null)
    setTypeIndex(0)
    setTypeAnswer('')
    setTypeChecked(null)
    if (nextMode === 'match') setMatchCards(shuffle(reviewItems).slice(0, 6))
  }

  const handleToggleMemorized = async (id: string) => {
    try {
      const response = await apiClient.patch<NotebookEntry>(`/api/notebook/${id}/toggle-memorized`)
      setItems((current) => current.map((item) => item.id === id ? { ...item, is_memorized: response.data.is_memorized } : item))
    } catch (err) {
      console.error(err)
      setToastMessage('Cập nhật trạng thái thất bại.')
    }
  }

  const handleReviewAnswer = async (item: NotebookEntry, known: boolean) => {
    try {
      await apiClient.post(`/api/notebook/${item.id}/review`)
    } catch (err) {
      console.error(err)
      setToastMessage('Không ghi nhận được lượt ôn. Vui lòng thử lại.')
      return
    }
    if (known && !item.is_memorized) await handleToggleMemorized(item.id)
    setFlashScore((score) => ({ ...score, [known ? 'known' : 'learning']: score[known ? 'known' : 'learning'] + 1 }))
    setFlashIndex((index) => index + 1)
    setFlashFlipped(false)
  }

  const handleDelete = async (id: string, word: string) => {
    try {
      await apiClient.delete(`/api/notebook/${id}`)
      setToastMessage(`Đã xóa "${word}" khỏi sổ tay.`)
      await fetchNotebook()
    } catch (err) {
      console.error(err)
      setToastMessage(`Xóa từ "${word}" thất bại.`)
    }
  }

  const chooseMatchCard = (card: string) => {
    if (matchSolved.includes(card)) return
    if (!matchSelected) {
      setMatchSelected(card)
      return
    }
    const first = matchCards.find((item) => matchSelected.endsWith(item.id))
    const second = matchCards.find((item) => card.endsWith(item.id))
    const same = first && second && first.id === second.id && (matchSelected.startsWith('word:') !== card.startsWith('word:'))
    if (same) {
      setMatchSolved((solved) => [...solved, matchSelected, card])
      setMatchSelected(null)
    } else {
      setMatchSelected(null)
      setToastMessage('Chưa đúng cặp, thử lại nhé.')
    }
  }

  if (!token) {
    return <section className="notebook-empty"><h2>Vui lòng đăng nhập</h2><p>Bạn cần đăng nhập để xem và quản lý Sổ tay từ vựng cá nhân.</p></section>
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const currentFlash = reviewItems[flashIndex]
  const currentQuiz = reviewItems[quizIndex]
  const currentType = reviewItems[typeIndex]
  const quizOptions = useMemo(
    () => currentQuiz ? shuffle([currentQuiz, ...shuffle(reviewItems.filter((item) => item.id !== currentQuiz.id)).slice(0, 3)]) : [],
    [currentQuiz, reviewItems],
  )
  const matchTiles = useMemo(
    () => shuffle([
      ...matchCards.map((item) => ({ key: `word:${item.id}`, text: item.vocab_word })),
      ...matchCards.map((item) => ({ key: `meaning:${item.id}`, text: firstMeaning(item.vocab_meaning) })),
    ]),
    [matchCards],
  )

  return (
    <section className="notebook-page">
      <div className="notebook-heading">
        <div>
          <span className="notebook-eyebrow">Sổ tay từ vựng</span>
          <h1>Hôm nay ôn {dueItems.length} từ nhé</h1>
          <p>Ôn đúng lúc, nhớ lâu hơn với những từ bạn đã lưu.</p>
          <div className="notebook-hero-pills"><span>{total} tổng số từ</span><span>{dueItems.length} cần ôn</span><span>{masteredItems.length} đã thuộc</span></div>
        </div>
        <div className="notebook-progress-ring"><strong>{total ? Math.round((masteredItems.length / total) * 100) : 0}%</strong><span>đã thuộc</span></div>
      </div>

      <div className="notebook-tabs" role="tablist">
        {REVIEW_TABS.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={mode === tab.id} onClick={() => resetReview(tab.id)}><b>{tab.glyph}</b><span><strong>{tab.label}</strong><small>{tab.id === 'list' ? 'Xem và đánh dấu' : tab.id === 'flash' ? 'Lật thẻ ghi nhớ' : tab.id === 'match' ? 'Nối từ và nghĩa' : tab.id === 'quiz' ? 'Chọn đáp án' : 'Gõ lại hiragana'}</small></span></button>)}
      </div>

      <div className="notebook-level-chips" aria-label="Lọc theo cấp độ">
        {['ALL', 'N5', 'N4', 'N3', 'N2', 'N1'].map((level) => <button key={level} type="button" aria-pressed={jlptLevel === level} onClick={() => { setJlptLevel(level); setPage(1) }}>{level === 'ALL' ? 'Tất cả' : level}</button>)}
      </div>

      {toastMessage && <div className="notebook-toast" role="status">{toastMessage}</div>}
      {error && <div className="notebook-error">{error}</div>}
      {loading && <div className="notebook-state">Đang tải sổ tay từ vựng...</div>}

      {!loading && mode === 'list' && <div className="notebook-list-view">
        <div className="notebook-tools"><input type="search" aria-label="Tìm trong sổ tay" placeholder="Tìm chữ Hán, cách đọc hoặc nghĩa..." value={query} onChange={(event) => setQuery(event.target.value)} /><span>{filteredItems.length} từ đang hiển thị</span></div>
        {filteredItems.length === 0 ? <div className="notebook-state">Chưa có từ nào phù hợp.</div> : filteredItems.map((item) => <article className={`notebook-word ${item.is_memorized ? 'is-mastered' : ''}`} key={item.id}>
          <button type="button" className="notebook-word-main" onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}><span className="notebook-kanji"><ruby>{item.vocab_word}<rt>{item.vocab_reading}</rt></ruby></span><span className="notebook-word-level">{item.jlpt_level || '—'}</span><span className="notebook-word-meaning">{item.vocab_meaning || 'Chưa có nghĩa'}</span><span className="notebook-word-status">{item.is_memorized ? '✓ Đã thuộc' : 'Ôn hôm nay'}</span><span aria-hidden="true">{expandedId === item.id ? '−' : '+'}</span></button>
          {expandedId === item.id && <div className="notebook-word-detail"><p>Lưu ngày {new Date(item.created_at).toLocaleDateString('vi-VN')}</p><div><button type="button" className="notebook-button yellow" onClick={() => void handleToggleMemorized(item.id)}>{item.is_memorized ? 'Đánh dấu chưa thuộc' : 'Đánh dấu đã thuộc'}</button><button type="button" className="notebook-button" onClick={() => void handleDelete(item.id, item.vocab_word)}>Xóa khỏi sổ tay</button></div></div>}
        </article>)}
        {totalPages > 1 && <div className="notebook-pagination"><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>← Trang trước</button><span>Trang {page} / {totalPages}</span><button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Trang sau →</button></div>}
      </div>}

      {!loading && mode === 'flash' && <div className="review-panel"><div className="review-counter">{flashIndex < reviewItems.length ? `${flashIndex + 1} / ${reviewItems.length}` : 'Hoàn thành vòng ôn'}</div>{currentFlash ? <><button type="button" className={`flashcard ${flashFlipped ? 'flipped' : ''}`} onClick={() => setFlashFlipped((value) => !value)}><span className="flashcard-front"><strong>{currentFlash.vocab_word}</strong><small>Bấm để lật thẻ</small></span><span className="flashcard-back"><strong>{currentFlash.vocab_word}</strong><em>{currentFlash.vocab_reading}</em><b>{currentFlash.vocab_meaning}</b></span></button><div className="review-actions"><button type="button" className="notebook-button bad" disabled={!flashFlipped} onClick={() => void handleReviewAnswer(currentFlash, false)}>✕ Cần ôn lại</button><button type="button" className="notebook-button green" disabled={!flashFlipped} onClick={() => void handleReviewAnswer(currentFlash, true)}>✓ Đã biết</button></div></> : <div className="notebook-state"><h2>Đã ôn xong!</h2><p>Biết: {flashScore.known} · Cần ôn lại: {flashScore.learning}</p><button type="button" className="notebook-button yellow" onClick={() => resetReview('flash')}>Ôn lại từ đầu</button></div>}</div>}

      {!loading && mode === 'match' && <div className="review-panel"><div className="review-counter">Ghép chữ Hán với nghĩa của nó</div><div className="match-grid">{matchTiles.map((tile) => <button key={tile.key} type="button" className={`match-tile ${matchSelected === tile.key ? 'selected' : ''} ${matchSolved.includes(tile.key) ? 'solved' : ''}`} onClick={() => chooseMatchCard(tile.key)} disabled={matchSolved.includes(tile.key)}>{tile.text}</button>)}</div>{matchCards.length === 0 && <div className="notebook-state">Chưa có từ để ghép.</div>}</div>}

      {!loading && mode === 'quiz' && <div className="review-panel quiz-panel">{currentQuiz ? <><div className="review-counter">Câu {quizIndex + 1} / {reviewItems.length}</div><p className="review-prompt">Nghĩa của từ này là gì?</p><h2>{currentQuiz.vocab_word}</h2><div className="quiz-options">{quizOptions.map((option) => <button key={option.id} type="button" className={quizSelected ? option.id === currentQuiz.id ? 'correct' : option.id === quizSelected ? 'incorrect' : '' : ''} disabled={Boolean(quizSelected)} onClick={() => { setQuizSelected(option.id); if (option.id === currentQuiz.id) void handleToggleMemorized(option.id) }}>{option.vocab_meaning}</button>)}</div>{quizSelected && <button type="button" className="notebook-button yellow" onClick={() => { setQuizIndex((index) => (index + 1) % reviewItems.length); setQuizSelected(null) }}>Câu tiếp →</button>}</> : <div className="notebook-state">Chưa có từ để làm trắc nghiệm.</div>}</div>}

      {!loading && mode === 'type' && <div className="review-panel quiz-panel">{currentType ? <><div className="review-counter">Từ {typeIndex + 1} / {reviewItems.length}</div><p className="review-prompt">Gõ cách đọc bằng hiragana</p><h2>{currentType.vocab_word}</h2><p>{currentType.vocab_meaning}</p><div className="type-form"><input aria-label="Cách đọc" value={typeAnswer} disabled={typeChecked !== null} onChange={(event) => setTypeAnswer(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') setTypeChecked(typeAnswer.trim() === currentType.vocab_reading?.trim()) }} /><button type="button" className="notebook-button yellow" onClick={() => { if (typeChecked !== null) { setTypeIndex((index) => (index + 1) % reviewItems.length); setTypeAnswer(''); setTypeChecked(null) } else setTypeChecked(typeAnswer.trim() === currentType.vocab_reading?.trim()) }}>{typeChecked === null ? 'Kiểm tra' : 'Từ tiếp →'}</button></div>{typeChecked !== null && <p className={typeChecked ? 'review-success' : 'review-failure'}>{typeChecked ? 'Chính xác!' : `Đáp án: ${currentType.vocab_reading}`}</p>}</> : <div className="notebook-state">Chưa có từ để luyện cách đọc.</div>}</div>}
    </section>
  )
}
