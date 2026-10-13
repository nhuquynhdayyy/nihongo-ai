import { useEffect, useState } from 'react'

import ResultPanel from '../components/VocabLookup/ResultPanel'
import SearchBar, { type VocabLookupResult } from '../components/VocabLookup/SearchBar'
import { apiClient } from '../lib/apiClient'

type StudyVocab = VocabLookupResult & {
  id: string
  jlpt_level: string
  meaning: string
  examples: Array<{ jp: string; vi: string }>
}

export default function VocabLookupScreen() {
  const [vocabularies, setVocabularies] = useState<StudyVocab[]>([])
  const [selectedVocab, setSelectedVocab] = useState<VocabLookupResult | null>(null)
  const [activeWord, setActiveWord] = useState<string | null>(null)
  const [level, setLevel] = useState(() => new URLSearchParams(window.location.search).get('level') || 'N2')
  const [lessonId, setLessonId] = useState(() => new URLSearchParams(window.location.search).get('lesson_id') || '1')
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const loadStudyVocab = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const { data } = await apiClient.get<StudyVocab[]>('/api/study/vocab', {
        params: { level, lesson_id: lessonId },
      })
      setVocabularies(data)
      setSelectedVocab(data[0] ?? null)
      setActiveWord(data[0]?.word ?? null)
    } catch {
      setVocabularies([])
      setSelectedVocab(null)
      setActiveWord(null)
      setLoadError('Không tải được danh sách từ của bài học. Vui lòng thử lại.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadStudyVocab()
  }, [level, lessonId])

  return (
    <section className="nihongo-vocab-page space-y-4">
      <div className="nihongo-lesson-strip">
        <span className="nihongo-lesson-label">Từ trong bài:</span>
        <label className="flex items-center gap-2 text-sm font-bold">
          Level
          <select value={level} onChange={(event) => setLevel(event.target.value)} className="border-2 border-bauhaus-foreground bg-white px-2 py-1">
            {['N1', 'N2', 'N3', 'N4', 'N5'].map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm font-bold">
          Bài
          <input value={lessonId} onChange={(event) => setLessonId(event.target.value)} className="w-20 border-2 border-bauhaus-foreground px-2 py-1" />
        </label>
        {isLoading && <span role="status">Đang tải danh sách từ...</span>}
        {loadError && (
          <div className="flex items-center gap-3" role="alert">
            <span>{loadError}</span>
            <button type="button" className="border-2 border-bauhaus-foreground px-2 py-1 font-bold" onClick={() => void loadStudyVocab()}>
              Thử lại
            </button>
          </div>
        )}
        {!isLoading && !loadError && vocabularies.length === 0 && <span>Chưa có từ trong bài học này.</span>}
        {!isLoading && !loadError && vocabularies.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {vocabularies.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nihongo-word-chip ${activeWord === item.word ? 'nihongo-word-chip-active' : ''}`}
                onClick={() => { setActiveWord(item.word); setSelectedVocab(item) }}
              >
                {item.word}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="nihongo-search-panel">
        <SearchBar onSelect={(item) => { setActiveWord(item.word); setSelectedVocab(item) }} />
      </div>

      <ResultPanel vocab={selectedVocab} />
    </section>
  )
}
