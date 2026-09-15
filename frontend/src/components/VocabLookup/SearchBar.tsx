import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { apiClient } from '../../lib/apiClient'

export interface KanjiDetail {
  onyomi: string[]
  kunyomi: string[]
}

export interface VocabLookupResult {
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

interface SearchBarProps {
  onSelect: (item: VocabLookupResult) => void
  placeholder?: string
}

function useDebouncedValue(value: string, delayMs: number) {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedValue(value), delayMs)
    return () => window.clearTimeout(timeoutId)
  }, [delayMs, value])

  return debouncedValue
}

export default function SearchBar({ onSelect, placeholder = 'Tra từ vựng tiếng Nhật...' }: SearchBarProps) {
  const [inputValue, setInputValue] = useState('')
  const [isFocused, setIsFocused] = useState(false)
  const debouncedQuery = useDebouncedValue(inputValue.trim(), 400)

  const lookupQuery = useQuery({
    queryKey: ['vocab-lookup', debouncedQuery],
    queryFn: async () => {
      const { data } = await apiClient.get<VocabLookupResult[]>('/api/vocab/lookup', {
        params: { q: debouncedQuery },
      })
      return data
    },
    enabled: debouncedQuery.length > 0,
    retry: false,
  })

  const suggestions = useMemo(() => lookupQuery.data ?? [], [lookupQuery.data])
  const showSuggestions = isFocused && suggestions.length > 0

  const handleSelect = (item: VocabLookupResult) => {
    setInputValue(item.word)
    setIsFocused(false)
    onSelect(item)
  }

  return (
    <div className="relative w-full">
      <label htmlFor="vocab-search" className="mb-2 block text-sm font-bold uppercase tracking-wide text-bauhaus-foreground">
        Tìm từ vựng
      </label>
      <input
        id="vocab-search"
        type="search"
        value={inputValue}
        placeholder={placeholder}
        autoComplete="off"
        className="bauhaus-focus w-full rounded-none border-2 border-bauhaus-foreground bg-white px-4 py-3 text-base text-bauhaus-foreground outline-none transition placeholder:text-slate-500 focus:border-bauhaus-blue focus:shadow-hard"
        onBlur={() => window.setTimeout(() => setIsFocused(false), 150)}
        onChange={(event) => setInputValue(event.target.value)}
        onFocus={() => setIsFocused(true)}
      />

      {lookupQuery.isFetching && debouncedQuery && (
        <div className="absolute right-3 top-11 text-sm text-slate-500">Đang tìm...</div>
      )}

      {showSuggestions && (
        <div className="absolute left-0 right-0 z-20 mt-2 max-h-80 overflow-y-auto border-2 border-bauhaus-foreground bg-white shadow-hard">
          {suggestions.map((item) => (
            <button
              key={`${item.word}-${item.furigana ?? ''}-${item.jlpt_level ?? ''}`}
              type="button"
              className="bauhaus-focus flex w-full flex-col gap-1 border-b-2 border-bauhaus-foreground px-4 py-3 text-left transition last:border-b-0 hover:bg-bauhaus-yellow focus:bg-bauhaus-yellow"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => handleSelect(item)}
            >
              <span className="flex items-center gap-2">
                <span className="text-lg font-bold text-bauhaus-foreground">{item.word}</span>
                {item.jlpt_level && (
                  <span className="border-2 border-bauhaus-foreground bg-bauhaus-blue px-2 py-0.5 text-xs font-bold text-white">
                    {item.jlpt_level}
                  </span>
                )}
              </span>
              {item.furigana && <span className="text-sm text-bauhaus-foreground">{item.furigana}</span>}
              {item.pos && <span className="text-xs font-bold text-bauhaus-red">{formatPartOfSpeech(item.pos)}</span>}
              {(item.meaning_vi || item.meaning_en) && (
                <span className="line-clamp-1 text-sm text-bauhaus-foreground">{item.meaning_vi ?? item.meaning_en}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
