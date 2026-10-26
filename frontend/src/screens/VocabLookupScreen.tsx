import { useState } from 'react'

import ResultPanel from '../components/VocabLookup/ResultPanel'
import SearchBar, { type VocabLookupResult } from '../components/VocabLookup/SearchBar'
import { getProgress, updateProgress } from '../shared/progressStore'

const historyKey = 'lookup:recent'

export default function VocabLookupScreen() {
  const [selectedVocab, setSelectedVocab] = useState<VocabLookupResult | null>(null)
  const [recent, setRecent] = useState<string[]>(() => getProgress<string[]>(historyKey, []))
  const [searchVersion, setSearchVersion] = useState(0)
  const [searchTerm, setSearchTerm] = useState(() => new URLSearchParams(window.location.search).get('q') || '')

  const handleSelect = (item: VocabLookupResult) => {
    setSelectedVocab(item)
    setRecent(updateProgress<string[]>(historyKey, (items) => [item.word, ...items.filter((word) => word !== item.word)].slice(0, 10), []))
  }

  const searchRecent = (word: string) => {
    setSelectedVocab(null)
    const url = new URL(window.location.href)
    url.searchParams.set('q', word)
    window.history.replaceState({}, '', url)
    setSearchTerm(word)
    setSearchVersion((version) => version + 1)
  }

  return (
    <section className="nihongo-vocab-page space-y-5">
      <header className="nihongo-lookup-heading">
        <div>
          <p className="text-sm font-black uppercase tracking-wide text-slate-500">TỪ ĐIỂN NHẬT–VIỆT</p>
          <h1 className="text-3xl font-black">Tra cứu từ vựng</h1>
          <p className="mt-1 text-sm text-slate-600">Tra nghĩa, cách dùng, Hán tự và ví dụ của từ tiếng Nhật.</p>
        </div>
        <span className="nihongo-lookup-mark" aria-hidden="true">辞</span>
      </header>

      <div className="nihongo-search-panel">
        <SearchBar key={searchVersion} initialQuery={searchTerm} onSelect={handleSelect} placeholder="Nhập kana, kanji, romaji hoặc nghĩa tiếng Việt..." />
      </div>

      {recent.length > 0 && (
        <section className="nihongo-recent-searches" aria-label="Các từ đã tra gần đây">
          <div className="nihongo-recent-heading">
            <div>
              <p className="nihongo-lookup-eyebrow">LỊCH SỬ TRA CỨU</p>
              <h2>Tra gần đây</h2>
            </div>
            <span>{recent.length} từ</span>
          </div>
          <div className="nihongo-recent-list">
            {recent.map((word) => (
              <button key={word} type="button" className="nihongo-recent-chip bauhaus-focus" onClick={() => searchRecent(word)}>
                <span lang="ja">{word}</span><span aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <ResultPanel vocab={selectedVocab} />
    </section>
  )
}
