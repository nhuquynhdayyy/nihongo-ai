import { useEffect, useRef, useState } from 'react'
import { apiClient } from '../../lib/apiClient'
import { VocabLookupResult } from './SearchBar'

export interface ClickToLookupProps {
  /** Text content to display if children is not provided */
  text?: string
  /** Optional custom React children node to wrap for selection lookup */
  children?: React.ReactNode
  /** Additional CSS class names for the container */
  className?: string
  /** Whether click-to-lookup functionality is disabled */
  disabled?: boolean
}

interface PopoverPosition {
  x: number
  y: number
}

interface PopoverState {
  isOpen: boolean
  position: PopoverPosition
  selectedText: string
  loading: boolean
  results: VocabLookupResult[] | null
  notFound: boolean
  errorMessage?: string | null
}

const posLabels: Record<string, string> = {
  n: 'Danh từ',
  v1: 'Động từ ichidan',
  v5u: 'Động từ godan',
  v5k: 'Động từ godan',
  v5g: 'Động từ godan',
  v5s: 'Động từ godan',
  v5t: 'Động từ godan',
  v5n: 'Động từ godan',
  v5b: 'Động từ godan',
  v5m: 'Động từ godan',
  v5r: 'Động từ godan',
  vs: 'Danh từ/する',
  vi: 'Tự động từ',
  vt: 'Tha động từ',
  'adj-i': 'Tính từ i',
  'adj-na': 'Tính từ na',
  'adj-no': 'Bổ nghĩa の',
  adv: 'Trạng từ',
  'adv-to': 'Trạng từ と',
  exp: 'Cụm từ',
  pn: 'Đại từ',
  int: 'Thán từ',
  conj: 'Liên từ',
  pref: 'Tiền tố',
  suf: 'Hậu tố',
  aux: 'Trợ từ phụ',
  'aux-v': 'Trợ động từ',
}

function formatPartOfSpeech(pos?: string | null) {
  if (!pos) return null

  const parts = pos
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)

  const isVerb = parts.includes('v1') || parts.some((part) => part.startsWith('v5')) || parts.includes('vs')
  const transitivity = parts.includes('vi') && parts.includes('vt')
    ? ' (tha/tự động từ)'
    : parts.includes('vt')
      ? ' (tha động từ)'
      : parts.includes('vi')
        ? ' (tự động từ)'
        : ''

  if (parts.includes('n') && parts.includes('vs')) return `Danh từ / Động từ${transitivity}`
  if (parts.includes('n')) return 'Danh từ'
  if (isVerb) return `Động từ${transitivity}`
  if (parts.includes('adj-i')) return 'Tính từ i'
  if (parts.includes('adj-na')) return 'Tính từ na'
  if (parts.includes('adv') || parts.includes('adv-to')) return 'Trạng từ'
  if (parts.includes('exp')) return 'Cụm từ'

  return parts
    .slice(0, 2)
    .map((part) => posLabels[part] ?? part)
    .join(' / ')
}

export default function ClickToLookup({ text, children, className = '', disabled = false }: ClickToLookupProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const [popover, setPopover] = useState<PopoverState>({
    isOpen: false,
    position: { x: 0, y: 0 },
    selectedText: '',
    loading: false,
    results: null,
    notFound: false,
    errorMessage: null,
  })

  const [activeIndex, setActiveIndex] = useState<number>(0)
  const [isAddedToNotebook, setIsAddedToNotebook] = useState<boolean>(false)
  const [isAddingNotebook, setIsAddingNotebook] = useState<boolean>(false)
  const [notebookToast, setNotebookToast] = useState<string | null>(null)

  const closePopover = () => {
    setPopover((prev) => ({ ...prev, isOpen: false }))
  }

  const handleMouseUp = async () => {
    if (disabled) return

    const selection = window.getSelection()
    if (!selection || selection.isCollapsed) {
      return
    }

    const selectedStr = selection.toString().trim()
    if (!selectedStr) {
      return
    }

    // Determine position for Popover relative to container
    let x = 0
    let y = 0

    if (selection.rangeCount > 0) {
      const range = selection.getRangeAt(0)
      const rect = range.getBoundingClientRect()

      if (containerRef.current) {
        const containerRect = containerRef.current.getBoundingClientRect()
        // Center horizontally above/below selection
        x = Math.max(10, rect.left - containerRect.left + rect.width / 2)
        y = rect.bottom - containerRect.top + 8
      } else {
        x = rect.left + rect.width / 2
        y = rect.bottom + 8
      }
    }

    setPopover({
      isOpen: true,
      position: { x, y },
      selectedText: selectedStr,
      loading: true,
      results: null,
      notFound: false,
      errorMessage: null,
    })
    setActiveIndex(0)
    setIsAddedToNotebook(false)
    setNotebookToast(null)

    try {
      const response = await apiClient.get<VocabLookupResult[]>('/api/vocab/lookup', {
        params: { q: selectedStr },
      })

      if (!response.data || response.data.length === 0) {
        setPopover((prev) => ({
          ...prev,
          loading: false,
          notFound: true,
          results: [],
        }))
      } else {
        setPopover((prev) => ({
          ...prev,
          loading: false,
          results: response.data,
          notFound: false,
        }))

        // Tự động kiểm tra xem từ đã có trong Sổ tay chưa
        const firstWord = response.data[0]?.word || selectedStr
        const token = localStorage.getItem('access_token')
        if (token && firstWord) {
          apiClient
            .get<{ is_added: boolean }>('/api/notebook/check', {
              params: { word: firstWord },
            })
            .then((res) => {
              if (res.data.is_added) {
                setIsAddedToNotebook(true)
              }
            })
            .catch(() => {})
        }
      }
    } catch (err: any) {
      if (err?.response?.status === 404) {
        setPopover((prev) => ({
          ...prev,
          loading: false,
          notFound: true,
          results: [],
        }))
      } else {
        setPopover((prev) => ({
          ...prev,
          loading: false,
          notFound: true,
          errorMessage: 'Không thể kết nối đến hệ thống tra từ',
        }))
      }
    }
  }

  // Handle click outside popover
  useEffect(() => {
    const handleDocumentMouseDown = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        closePopover()
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closePopover()
      }
    }

    document.addEventListener('mousedown', handleDocumentMouseDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleDocumentMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  useEffect(() => {
    if (!notebookToast) return
    const timer = setTimeout(() => {
      setNotebookToast(null)
    }, 3000)
    return () => clearTimeout(timer)
  }, [notebookToast])

  const currentResult = popover.results && popover.results.length > activeIndex
    ? popover.results[activeIndex]
    : null

  const speak = (word: string) => {
    if (!window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(word)
    utterance.lang = 'ja-JP'
    window.speechSynthesis.speak(utterance)
  }

  const normalizeJlptLevel = (level?: string | null): string | null => {
    if (!level) return null
    const upper = level.trim().toUpperCase()
    return /^N[1-5]$/.test(upper) ? upper : null
  }

  const handleToggleNotebook = async (vocab: VocabLookupResult) => {
    const token = localStorage.getItem('access_token')
    if (!token) {
      setNotebookToast('Bạn cần đăng nhập để lưu từ vựng.')
      return
    }

    setIsAddingNotebook(true)
    setNotebookToast(null)
    try {
      if (isAddedToNotebook) {
        await apiClient.delete('/api/notebook/by-word', {
          params: { word: vocab.word },
        })
        setIsAddedToNotebook(false)
        setNotebookToast(`Đã xóa "${vocab.word}" khỏi sổ tay.`)
      } else {
        await apiClient.post('/api/notebook/add', {
          vocab_word: vocab.word,
          vocab_reading: vocab.furigana || '',
          vocab_meaning: vocab.meaning_vi || vocab.meaning_en || 'Chưa có nghĩa.',
          jlpt_level: normalizeJlptLevel(vocab.jlpt_level),
        })
        setIsAddedToNotebook(true)
        setNotebookToast(`✓ Đã lưu "${vocab.word}" vào sổ tay!`)
      }
    } catch (err: any) {
      console.error(err)
      if (err?.response?.status === 401) {
        setNotebookToast('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.')
      } else {
        const detail = err?.response?.data?.detail
        setNotebookToast(typeof detail === 'string' ? detail : 'Thao tác thất bại.')
      }
    } finally {
      setIsAddingNotebook(false)
    }
  }

  return (
    <div
      ref={containerRef}
      onMouseUp={handleMouseUp}
      className={`relative select-text ${className}`}
    >
      {children || <div className="leading-relaxed text-slate-800">{text}</div>}

      {popover.isOpen && (
        <div
          ref={popoverRef}
          style={{
            left: `${popover.position.x}px`,
            top: `${popover.position.y}px`,
            transform: 'translateX(-50%)',
          }}
          className="absolute z-50 w-72 max-w-[90vw] rounded-lg border border-slate-200 bg-white p-4 shadow-xl transition-all animate-in fade-in zoom-in-95"
          role="dialog"
          aria-label="Tra từ nhanh"
        >
          {/* Header bar */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 flex items-center gap-1">
              <span>🔍</span> Tra từ nhanh: <strong className="text-slate-900 font-bold">{popover.selectedText}</strong>
            </span>
            <button
              type="button"
              onClick={closePopover}
              className="text-slate-400 hover:text-slate-600 rounded p-1 text-sm leading-none"
              aria-label="Đóng"
            >
              ✕
            </button>
          </div>

          {/* Toast / Status alert */}
          {notebookToast && (
            <div className="mb-2 rounded bg-emerald-50 border border-emerald-200 p-2 text-xs font-semibold text-emerald-800 flex items-center justify-between">
              <span>{notebookToast}</span>
            </div>
          )}

          {/* Loading state */}
          {popover.loading && (
            <div className="py-4 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
              <span className="animate-spin text-emerald-600">⌛</span> Đang tra cứu nghĩa...
            </div>
          )}

          {/* Error / Not Found state */}
          {!popover.loading && popover.notFound && (
            <div className="py-3 text-center text-sm text-slate-600 bg-slate-50 rounded-md border border-slate-100 p-2">
              {popover.errorMessage || 'Không tìm thấy nghĩa của từ này'}
            </div>
          )}

          {/* Results Display */}
          {!popover.loading && !popover.notFound && currentResult && (
            <div className="space-y-2">
              {/* Multiple results tabs if array length > 1 */}
              {popover.results && popover.results.length > 1 && (
                <div className="flex gap-1 overflow-x-auto pb-1 mb-2 border-b border-slate-100 text-xs">
                  {popover.results.map((res, idx) => (
                    <button
                      key={`${res.word}-${idx}`}
                      type="button"
                      onClick={() => {
                        setActiveIndex(idx)
                        setIsAddedToNotebook(false)
                        setNotebookToast(null)
                      }}
                      className={`px-2 py-0.5 rounded whitespace-nowrap ${
                        idx === activeIndex
                          ? 'bg-emerald-100 text-emerald-800 font-medium'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {res.word}
                    </button>
                  ))}
                </div>
              )}

              {/* Main Word Header */}
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-baseline gap-2">
                    <h4 className="text-xl font-bold text-slate-900">{currentResult.word}</h4>
                    {currentResult.jlpt_level && (
                      <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        {currentResult.jlpt_level}
                      </span>
                    )}
                  </div>
                  {currentResult.furigana && (
                    <p className="text-xs text-slate-600 font-medium">{currentResult.furigana}</p>
                  )}
                  {currentResult.hanviet && (
                    <p className="text-xs text-amber-700 font-medium">Hán Việt: {currentResult.hanviet}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => speak(currentResult.word)}
                  className="p-1 text-slate-500 hover:text-emerald-600 transition rounded hover:bg-slate-50 text-base"
                  title="Nghe phát âm"
                >
                  🔊
                </button>
              </div>

              {/* Part of Speech */}
              {currentResult.pos && (
                <div className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded inline-block">
                  {formatPartOfSpeech(currentResult.pos)}
                </div>
              )}

              {/* Meaning */}
              <div className="text-sm text-slate-800 pt-1">
                <p className="font-medium text-slate-900">
                  {currentResult.meaning_vi || currentResult.meaning_en || 'Chưa có thông tin nghĩa.'}
                </p>
              </div>

              {/* Example sentence if available */}
              {currentResult.example_sentence && (
                <div className="mt-2 text-xs bg-slate-50 p-2 rounded border border-slate-100 text-slate-700">
                  <span className="font-semibold text-slate-500 block mb-0.5">Ví dụ:</span>
                  <p>{currentResult.example_sentence}</p>
                </div>
              )}

              {/* Add / Remove from Notebook Button */}
              <button
                type="button"
                disabled={isAddingNotebook}
                onClick={() => handleToggleNotebook(currentResult)}
                className={`w-full mt-3 px-3 py-1.5 text-xs font-bold rounded transition border shadow-sm ${
                  isAddedToNotebook
                    ? 'bg-emerald-600 text-white border-emerald-700 hover:bg-rose-700 hover:border-rose-800'
                    : 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700'
                }`}
                title={isAddedToNotebook ? 'Bấm để xóa khỏi sổ tay' : 'Thêm vào sổ tay'}
              >
                {isAddingNotebook ? 'Đang xử lý...' : isAddedToNotebook ? '✓ Đã thêm vào Sổ tay' : '+ Thêm vào Sổ tay'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
