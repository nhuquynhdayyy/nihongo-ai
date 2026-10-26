import { useEffect, useMemo, useState, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'

import { apiClient } from '../../lib/apiClient'

export interface KanjiDetail {
  onyomi: string[]
  kunyomi: string[]
}

export interface VocabLookupResult {
  id?: string
  word: string
  furigana?: string | null
  kanji?: string[] | null
  pos?: string | null
  meaning_vi?: string | null
  meaning_en?: string | null
  jlpt_level?: string | null
  hanviet?: string | null
  example_sentence?: string | null
  kanji_details?: Record<string, KanjiDetail> | null
  romaji?: string | null
  meaning?: string | null
  tips?: string | null
  examples?: Array<{ jp: string; vi: string }> | null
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

  const isVerb =
    parts.includes('v1') || parts.some((part) => part.startsWith('v5')) || parts.includes('vs')
  const transitivity =
    parts.includes('vi') && parts.includes('vt')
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

interface SearchBarProps {
  onSelect: (item: VocabLookupResult) => void
  placeholder?: string
  initialQuery?: string
}

export default function SearchBar({
  onSelect,
  placeholder = 'Tra từ vựng tiếng Nhật...',
  initialQuery = '',
}: SearchBarProps) {
  const [inputValue, setInputValue] = useState(initialQuery)
  const [isOpen, setIsOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const autoSelectedQueryRef = useRef('')

  // Giảm debounce xuống 180ms để phản hồi gần như tức thì khi dừng tay
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    if (!initialQuery.trim()) return
    setInputValue(initialQuery)
    setSearchQuery(initialQuery.trim())
    setIsOpen(true)
  }, [initialQuery])

  useEffect(() => {
    const trimmed = inputValue.trim()
    if (!trimmed) {
      setSearchQuery('')
      return
    }
    const timer = setTimeout(() => {
      setSearchQuery(trimmed)
    }, 180)
    return () => clearTimeout(timer)
  }, [inputValue])

  const lookupQuery = useQuery({
    queryKey: ['vocab-lookup', searchQuery],
    queryFn: async () => {
      // The words endpoint searches both Japanese headwords and Vietnamese meanings.
      const { data } = await apiClient.get('/api/lookup/words', {
        params: { q: searchQuery, limit: 20 },
      })
      return data
    },
    enabled: searchQuery.length > 0,
    staleTime: 1000 * 60 * 10, // Cache 10 phút
    refetchOnWindowFocus: false,
    retry: false,
  })

  const suggestions: VocabLookupResult[] = useMemo(() => lookupQuery.data ?? [], [lookupQuery.data])

  useEffect(() => {
    if (initialQuery.trim() && autoSelectedQueryRef.current !== initialQuery.trim() && lookupQuery.isSuccess && suggestions[0]) {
      autoSelectedQueryRef.current = initialQuery.trim()
      onSelect(suggestions[0])
    }
  }, [initialQuery, lookupQuery.isSuccess, suggestions, onSelect])

  // Xử lý click ra ngoài để đóng dropdown tự nhiên, không dùng blur timeout dễ lỗi IME
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSelect = (item: VocabLookupResult) => {
    setInputValue(item.word)
    setIsOpen(false)
    onSelect(item)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      const query = inputValue.trim()
      if (query) {
        setSearchQuery(query)
        if (suggestions.length > 0) {
          handleSelect(suggestions[0])
        }
      }
    } else if (event.key === 'Escape') {
      setIsOpen(false)
    }
  }

  const showDropdown = isOpen && inputValue.trim().length > 0

  return (
    <div ref={wrapperRef} className="relative w-full">
      <label htmlFor="vocab-search-input" className="sr-only">
        Tìm từ vựng
      </label>
      <input
        id="vocab-search-input"
        type="text"
        value={inputValue}
        placeholder={placeholder}
        className="w-full rounded-lg border border-gray-300 px-4 py-2 text-base shadow-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
        onChange={(event) => {
          setInputValue(event.target.value)
          setIsOpen(true)
        }}
        onFocus={() => setIsOpen(true)}
        onKeyDown={handleKeyDown}
      />

      {showDropdown && (
        <div className="absolute z-10 mt-1 max-h-80 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg">
          {lookupQuery.isFetching ? (
            <div className="px-4 py-3 text-sm text-gray-400">Đang tra cứu từ điển...</div>
          ) : suggestions.length > 0 ? (
            <ul>
              {suggestions.map((item) => (
                <li key={item.word}>
                  <button
                    type="button"
                    className="flex w-full flex-col items-start gap-1 px-4 py-2 text-left hover:bg-gray-50"
                    onClick={() => handleSelect(item)}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-base font-semibold text-gray-900">{item.word}</span>
                      {item.jlpt_level && (
                        <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                          {item.jlpt_level}
                        </span>
                      )}
                    </div>

                    {item.furigana && (
                      <span className="text-sm text-gray-500">{item.furigana}</span>
                    )}

                    {item.pos && (
                      <span className="text-xs italic text-gray-400">
                        {formatPartOfSpeech(item.pos)}
                      </span>
                    )}

                    {(item.meaning_vi || item.meaning_en) && (
                      <span className="text-sm text-gray-700">
                        {item.meaning_vi ?? item.meaning_en}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-4 py-3 text-sm text-gray-400">
              Không tìm thấy từ này trong từ điển.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
