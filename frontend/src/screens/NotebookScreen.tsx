import { useEffect, useMemo, useState } from 'react'
import { apiClient } from '../lib/apiClient'

interface NotebookEntry {
  id: string
  vocab_word: string
  vocab_reading: string | null
  vocab_meaning: string | null
  jlpt_level: string | null
  is_memorized: boolean
  is_hard: boolean
  created_at: string
  example_sentence?: string | null
  mnemonic?: string | null
}

interface NotebookResponse {
  items: NotebookEntry[]
  total: number
  page: number
  page_size: number
  counts: Record<NotebookFilter, number>
}

type ReviewMode = 'list' | 'flash' | 'match' | 'quiz' | 'type'
type NotebookFilter = 'all' | 'new' | 'learning' | 'mastered' | 'hard'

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
const sampleExamples: Record<string, string> = {
  人: 'あの人は先生です。',
  猫: '猫が窓の外を見ている。',
  約束: '友達と約束した。',
}
const sampleMnemonics: Record<string, string> = {
  人: 'Hình người đang bước đi',
  猫: 'Bộ 犭 (thú) + 苗 (mầm): thú nhỏ nhẹ như mầm cây',
  約束: '約 thắt chặt + 束 bó lại = buộc chặt lời nói',
}

export default function NotebookScreen() {
  const [items, setItems] = useState<NotebookEntry[]>([])
  const [total, setTotal] = useState(0)
  const [counts, setCounts] = useState<Record<NotebookFilter, number>>({ all: 0, new: 0, learning: 0, mastered: 0, hard: 0 })
  const [page, setPage] = useState(1)
  const pageSize = 100
  const [jlptLevel, setJlptLevel] = useState('ALL')
  const [notebookFilter, setNotebookFilter] = useState<NotebookFilter>('all')
  const [sortBy, setSortBy] = useState('created_at')
  const [sortOrder, setSortOrder] = useState('desc')
  const [hideMeaning, setHideMeaning] = useState(false)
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
      params.status = notebookFilter
      params.sort_by = sortBy
      params.sort_order = sortOrder
      params.hide_meaning = hideMeaning && mode === 'list'
      const response = await apiClient.get<NotebookResponse>('/api/notebook', { params })
      setItems(response.data.items)
      setTotal(response.data.total)
      setCounts(response.data.counts)
    } catch (err) {
      console.error(err)
      setError('Không thể tải sổ tay từ vựng. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void fetchNotebook() }, [page, jlptLevel, notebookFilter, sortBy, sortOrder, hideMeaning, mode, token])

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

  const visibleItems = filteredItems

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
      await fetchNotebook()
    } catch (err) {
      console.error(err)
      setToastMessage('Cập nhật trạng thái thất bại.')
    }
  }

  const handleToggleHard = async (id: string) => {
    try {
      const response = await apiClient.patch<NotebookEntry>(`/api/notebook/${id}/toggle-hard`)
      setItems((current) => current.map((item) => item.id === id ? { ...item, is_hard: response.data.is_hard } : item))
      await fetchNotebook()
    } catch (err) {
      console.error(err)
      setToastMessage('Cập nhật trạng thái từ khó thất bại.')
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

  const handleSpeak = (word: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(word)
      utterance.lang = 'ja-JP'
      utterance.rate = .8
      window.speechSynthesis.speak(utterance)
    }
  }

  const handleExport = () => {
    const escapeHtml = (value: string | null | undefined) => String(value || '—')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;')
    const exportedAt = new Date().toLocaleString('vi-VN')
    const cards = visibleItems.map((item) => `<article class="word-card ${item.is_memorized ? 'mastered' : ''} ${item.is_hard ? 'hard' : ''}">
      <div class="word-main"><div class="kanji">${escapeHtml(item.vocab_word)}</div><div><div class="reading">${escapeHtml(item.vocab_reading)}</div><h2>${escapeHtml(item.vocab_meaning)}</h2><span class="meta">${escapeHtml(item.jlpt_level)} · ${item.is_memorized ? 'Đã thuộc' : 'Đang học'}${item.is_hard ? ' · Từ khó' : ''}</span></div></div>
      <button class="speak" type="button" data-word="${escapeHtml(item.vocab_word)}">🔊 Nghe phát âm</button>
    </article>`).join('')
    const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sổ tay từ vựng NihonGo AI</title><style>
      :root{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#3d4a42;background:#fdfbf7}*{box-sizing:border-box}body{margin:0;padding:32px;background-image:radial-gradient(#d9e7e0 1.5px,transparent 1.5px);background-size:22px 22px}.page{max-width:980px;margin:auto}.hero{padding:28px 32px;border:3px solid #3d4a42;border-radius:24px;background:#ffc4b3;box-shadow:6px 6px 0 #3d4a42}.eyebrow{font-size:12px;font-weight:800;letter-spacing:.14em}.hero h1{margin:6px 0;font-size:clamp(28px,5vw,48px)}.hero p{margin:0;font-weight:700;color:#52635a}.summary{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}.pill{padding:7px 12px;border:2px solid #3d4a42;border-radius:999px;background:#ffe29a;font-weight:800}.toolbar{display:flex;justify-content:space-between;gap:12px;align-items:center;margin:24px 0 12px;padding:14px 18px;border:3px solid #3d4a42;border-radius:18px;background:#fff;box-shadow:4px 4px 0 #3d4a42}.toolbar strong{font-size:20px}.toolbar small{color:#6b786f;font-weight:700}.word-card{display:flex;align-items:center;justify-content:space-between;gap:20px;margin:14px 0;padding:20px;border:3px solid #3d4a42;border-radius:20px;background:#fff;box-shadow:4px 4px 0 #3d4a42}.word-card.mastered{background:#e4f5ec}.word-card.hard{border-color:#e2725b}.word-main{display:flex;align-items:center;gap:20px;min-width:0}.kanji{display:grid;place-items:center;min-width:86px;height:86px;border:3px solid #3d4a42;border-radius:16px;background:#ffe29a;font-size:40px;font-weight:900}.reading{color:#6b786f;font-weight:700}.word-card h2{margin:3px 0;font-size:22px}.meta{color:#6b786f;font-weight:800;font-size:14px}.speak{border:3px solid #3d4a42;border-radius:12px;padding:10px 14px;background:#bfe3f5;color:#3d4a42;font-weight:900;cursor:pointer;white-space:nowrap}.speak:active{transform:translateY(2px)}@media(max-width:620px){body{padding:16px}.hero{padding:22px}.toolbar,.word-card{align-items:stretch;flex-direction:column}.word-main{align-items:flex-start}.speak{width:100%}}@media print{body{padding:0;background:#fff}.hero,.toolbar,.word-card{box-shadow:none}.speak{display:none}.word-card{break-inside:avoid}}
    </style></head><body><main class="page"><header class="hero"><div class="eyebrow">NIHONGO AI · SỔ TAY TỪ VỰNG</div><h1>Sổ tay từ vựng</h1><p>Danh sách được xuất từ NihonGo AI · ${escapeHtml(exportedAt)}</p><div class="summary"><span class="pill">${visibleItems.length} từ</span><span class="pill">${visibleItems.filter((item) => item.is_memorized).length} đã thuộc</span><span class="pill">${visibleItems.filter((item) => item.is_hard).length} từ khó</span></div></header><div class="toolbar"><strong>Từ vựng của tôi</strong><small>Nhấn “Nghe phát âm” để luyện nghe</small></div>${cards || '<div class="toolbar">Chưa có từ nào phù hợp.</div>'}</main><script>document.querySelectorAll('.speak').forEach(button=>button.addEventListener('click',()=>{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(button.dataset.word);u.lang='ja-JP';u.rate=.8;speechSynthesis.speak(u)}));</script></body></html>`
    const printWindow = window.open('', '_blank', 'width=1000,height=800')
    if (!printWindow) {
      setToastMessage('Trình duyệt đã chặn cửa sổ xuất PDF. Hãy cho phép popup rồi thử lại.')
      return
    }
    printWindow.document.open()
    printWindow.document.write(html.replace('</body>', '<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),250))<\/script></body>'))
    printWindow.document.close()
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
    <section className={`notebook-page ${hideMeaning ? 'meaning-hidden' : ''}`}>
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

      <div className="notebook-filter-row">
        <div className="notebook-status-filters" aria-label="Lọc trạng thái từ">
          {[
            ['all', `Tất cả ${counts.all}`, '🧺'],
            ['new', `Mới ${counts.new}`, '🌋'],
            ['learning', `Đang nhớ ${counts.learning}`, '🌱'],
            ['mastered', `Đã thuộc ${counts.mastered}`, '🌸'],
            ['hard', `Từ khó ${counts.hard}`, '⭐'],
          ].map(([value, label]) => <button key={value} type="button" className={notebookFilter === value ? 'is-active' : ''} onClick={() => setNotebookFilter(value as NotebookFilter)}>{label}</button>)}
        </div>
        <div className="notebook-list-actions">
          <select aria-label="Sắp xếp sổ tay" value={`${sortBy}:${sortOrder}`} onChange={(event) => {
            const [nextSortBy, nextSortOrder] = event.target.value.split(':')
            setSortBy(nextSortBy)
            setSortOrder(nextSortOrder)
            setPage(1)
          }}>
            <option value="created_at:desc">Sắp xếp: mới thêm</option>
            <option value="created_at:asc">Sắp xếp: cũ nhất</option>
            <option value="level:asc">Theo cấp độ</option>
            <option value="memorized:desc">Đã thuộc trước</option>
            <option value="hard:desc">Từ khó trước</option>
          </select>
          <button type="button" aria-pressed={hideMeaning} onClick={() => setHideMeaning((value) => !value)}>{hideMeaning ? 'Hiện nghĩa' : 'Che nghĩa'}</button>
          <button type="button" onClick={handleExport}>Xuất PDF</button>
        </div>
      </div>

      {toastMessage && <div className="notebook-toast" role="status">{toastMessage}</div>}
      {error && <div className="notebook-error">{error}</div>}
      {loading && <div className="notebook-state">Đang tải sổ tay từ vựng...</div>}

      {!loading && mode === 'list' && <div className="notebook-list-view">
        <div className="notebook-tools"><input type="search" aria-label="Tìm trong sổ tay" placeholder="Tìm chữ Hán, cách đọc hoặc nghĩa..." value={query} onChange={(event) => setQuery(event.target.value)} /><span>{visibleItems.length} từ đang hiển thị</span></div>
        {visibleItems.length === 0 ? <div className="notebook-state">Chưa có từ nào phù hợp.</div> : visibleItems.map((item) => <article className={`notebook-word ${item.is_memorized ? 'is-mastered' : ''}`} key={item.id}>
          <div className="notebook-binder" aria-hidden="true"><i /><i /><i /><i /></div>
          <div className="notebook-word-status-mark"><small>{item.is_memorized ? 'Đã thuộc' : 'Mới'}</small></div>
          <div className="notebook-word-content">
            <button type="button" className="notebook-word-main" onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}><span className="notebook-kanji-tile" aria-label={item.vocab_word}>{Array.from(item.vocab_word).map((character, index) => <span className="notebook-kanji-char" key={`${item.id}-${index}`}>{character}</span>)}</span><span className="notebook-word-copy"><span className="notebook-word-reading">{item.vocab_reading || '—'}</span><strong>{firstMeaning(item.vocab_meaning)}</strong><span className="notebook-word-meta"><b className="notebook-word-level">{item.jlpt_level || '—'}</b> · ôn hôm nay</span></span></button>
            {(item.example_sentence || sampleExamples[item.vocab_word]) && !hideMeaning && <p className="notebook-word-example">{item.example_sentence || sampleExamples[item.vocab_word]}</p>}
            {(item.mnemonic || sampleMnemonics[item.vocab_word]) && <p className="notebook-word-mnemonic">Mẹo nhớ: {item.mnemonic || sampleMnemonics[item.vocab_word]}</p>}
          </div>
          <div className="notebook-word-actions"><button type="button" className={item.is_hard ? 'is-active' : ''} aria-pressed={item.is_hard} aria-label="Đánh dấu từ khó" onClick={() => void handleToggleHard(item.id)}>{item.is_hard ? 'Đã đánh dấu khó' : 'Từ khó'}</button><button type="button" aria-label="Nghe phát âm" onClick={() => handleSpeak(item.vocab_word)}>Nghe</button><button type="button" className="notebook-master-button" onClick={() => void handleToggleMemorized(item.id)}>{item.is_memorized ? 'Đã thuộc' : 'Đánh dấu thuộc'}</button><button type="button" aria-label="Xóa từ" onClick={() => void handleDelete(item.id, item.vocab_word)}>Xóa</button></div>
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
