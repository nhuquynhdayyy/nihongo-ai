import { useState } from 'react'

import ResultPanel from '../components/VocabLookup/ResultPanel'
import SearchBar, { type VocabLookupResult } from '../components/VocabLookup/SearchBar'
import { apiClient } from '../lib/apiClient'

const lessonWords = [
  { word: '表記', label: '表記' },
  { word: '承認', label: '承認' },
  { word: '維持', label: '維持' },
  { word: '傾向', label: '傾向' },
  { word: '妥協', label: '妥協' },
]

export default function VocabLookupScreen() {
  const [selectedVocab, setSelectedVocab] = useState<VocabLookupResult | null>(null)
  const [activeWord, setActiveWord] = useState<string | null>(null)

  const selectLessonWord = async (word: string) => {
    setActiveWord(word)
    try {
      const { data } = await apiClient.get<VocabLookupResult[]>('/api/vocab/lookup', { params: { q: word } })
      setSelectedVocab(data[0] ?? null)
    } catch {
      setSelectedVocab(null)
    }
  }

  return (
    <section className="nihongo-vocab-page space-y-4">
      <div className="nihongo-lesson-strip">
        <span className="nihongo-lesson-label">Thứ:</span>
        <div className="flex flex-wrap gap-2">
          {lessonWords.map((item) => (
            <button
              key={item.word}
              type="button"
              className={`nihongo-word-chip ${activeWord === item.word ? 'nihongo-word-chip-active' : ''}`}
              onClick={() => selectLessonWord(item.word)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="nihongo-search-panel">
        <SearchBar onSelect={(item) => { setActiveWord(item.word); setSelectedVocab(item) }} />
      </div>

      <ResultPanel vocab={selectedVocab} />
    </section>
  )
}
