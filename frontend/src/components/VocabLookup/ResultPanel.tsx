import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'

import { apiClient } from '../../lib/apiClient'
import FuriganaText from './FuriganaText'
import KanjiStroke from './KanjiStroke'
import SenseiLoadingPopup from '../SenseiLoadingPopup'

interface VocabLookupResult {
  id?: string
  word: string
  furigana?: string | null
  romaji?: string | null
  kanji?: string[] | null
  pos?: string | null
  meaning_vi?: string | null
  meaning_en?: string | null
  jlpt_level?: string | null
  hanviet?: string | null
  example_sentence?: string | null
  meaning?: string | null
  tips?: string | null
  examples?: Array<{ jp: string; vi: string }> | null
  kanji_details?: Record<string, KanjiDetail> | null
}

interface KanjiDetail {
  onyomi: string[]
  kunyomi: string[]
}

interface RelatedWord {
  word: string
  reading: string
  meaning: string
}

interface MiniQuiz {
  question_text: string
  option_a: string
  option_b: string
  option_c: string
  option_d: string
  correct_option: 'A' | 'B' | 'C' | 'D'
  explanation: string
}

interface SenseiExample {
  jp: string
  vi: string
}

interface VocabAiEnrichResult {
  synonyms: RelatedWord[]
  antonyms: RelatedWord[]
  nuance_note: string
  confusable_words: string[]
  mini_quiz?: MiniQuiz | null
}

interface ResultPanelProps {
  vocab: VocabLookupResult | null
}

type TabId = 'meaning' | 'kanji' | 'ai'

const tabs: Array<{ id: TabId; label: string }> = [
  { id: 'meaning', label: 'Nghĩa & Cách dùng' },
  { id: 'kanji', label: 'Chi tiết Hán tự' },
  { id: 'ai', label: 'Phân tích' },
]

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

function normalizeJlptLevel(level?: string | null) {
  return /^N[1-5]$/.test(level ?? '') ? level : 'N5'
}

/**
 * Định dạng kunyomi:
 * KANJIDIC2 dùng dấu '.' phân cách okurigana, ví dụ: 'た.べる'
 * → hiển thị thành 'た(べる)' để trực quan hơn.
 */
function formatKunyomi(kun: string): string {
  const dotIndex = kun.indexOf('.')
  if (dotIndex === -1) return kun
  const base = kun.slice(0, dotIndex)
  const okurigana = kun.slice(dotIndex + 1)
  return `${base}(${okurigana})`
}

function WordList({ title, words }: { title: string; words: RelatedWord[] }) {
  return (
    <section>
      <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h4>
      {words.length > 0 ? (
        <div className="mt-2 grid gap-2">
          {words.map((item) => (
            <div key={`${title}-${item.word}-${item.reading}`} className="rounded-md border border-slate-200 bg-white px-3 py-2">
              <p className="font-medium text-slate-900">
                {item.word}
                {item.reading && <span className="ml-2 text-sm font-normal text-slate-500">{item.reading}</span>}
              </p>
              <p className="mt-1 text-sm text-slate-600">{item.meaning}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-500">Chưa có dữ liệu.</p>
      )}
    </section>
  )
}

function MiniQuizPanel({ quiz }: { quiz: MiniQuiz }) {
  const [selectedOption, setSelectedOption] = useState<MiniQuiz['correct_option'] | null>(null)
  const options = [
    { key: 'A', text: quiz.option_a },
    { key: 'B', text: quiz.option_b },
    { key: 'C', text: quiz.option_c },
    { key: 'D', text: quiz.option_d },
  ] as const

  useEffect(() => {
    setSelectedOption(null)
  }, [quiz.question_text])

  return (
    <section>
      <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Mini quiz</h4>
      <div className="mt-2 border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
        <p className="text-base font-medium leading-[2.2rem] text-slate-900">
          <FuriganaText text={quiz.question_text} />
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {options.map((option) => {
            const isSelected = selectedOption === option.key
            const isCorrect = option.key === quiz.correct_option
            const stateClass = !selectedOption
              ? 'border-2 border-bauhaus-foreground bg-white text-bauhaus-foreground hover:bg-bauhaus-yellow'
              : isCorrect
                ? 'border-2 border-bauhaus-blue bg-bauhaus-yellow text-bauhaus-foreground'
                : isSelected
                  ? 'border-2 border-bauhaus-red bg-red-100 text-bauhaus-red'
                  : 'border-2 border-bauhaus-foreground bg-bauhaus-muted text-slate-500'

            return (
              <button
                key={option.key}
                type="button"
                disabled={Boolean(selectedOption)}
                className={`rounded-md border px-3 py-2 text-left transition disabled:cursor-default ${stateClass}`}
                onClick={() => setSelectedOption(option.key)}
              >
                <span className="font-semibold">{option.key}. </span>
                <span>{option.text}</span>
              </button>
            )
          })}
        </div>
        {selectedOption && (
                <div className="mt-3 border-l-8 border-bauhaus-blue bg-bauhaus-yellow px-3 py-2 text-sm leading-6 text-bauhaus-foreground">
            <p className="font-medium">
              {selectedOption === quiz.correct_option ? 'Chính xác' : `Đáp án đúng: ${quiz.correct_option}`}
            </p>
            <p className="mt-1">{quiz.explanation}</p>
          </div>
        )}
      </div>
    </section>
  )
}

export default function ResultPanel({ vocab }: ResultPanelProps) {
  const [activeTab, setActiveTab] = useState<TabId>('meaning')
  const [isAddedToNotebook, setIsAddedToNotebook] = useState(false)
  const [isAddingNotebook, setIsAddingNotebook] = useState(false)
  const [notebookToast, setNotebookToast] = useState<string | null>(null)

  const aiEnrichMutation = useMutation({
    mutationFn: async (item: VocabLookupResult) => {
      const { data } = await apiClient.post<VocabAiEnrichResult>('/api/vocab/ai-enrich', {
        word: item.word,
        jlpt_level: normalizeJlptLevel(item.jlpt_level),
      })
      return { word: item.word, result: data }
    },
  })

  const seenExamples = useRef<string[]>([])

  const senseiMutation = useMutation({
    mutationFn: async (item: VocabLookupResult) => {
      const { data } = await apiClient.post<SenseiExample>('/api/ai/ask-sensei', {
        word: item.word,
        furigana: item.furigana || '',
        meaning: item.meaning_vi || item.meaning || '',
        exclude: [item.example_sentence, ...seenExamples.current.slice(-5)].filter(Boolean),
      })
      seenExamples.current.push(data.jp)
      return data
    },
  })

  useEffect(() => {
    aiEnrichMutation.reset()
    senseiMutation.reset()
    seenExamples.current = []
    setIsAddedToNotebook(false)
    setNotebookToast(null)

    if (vocab?.word) {
      const token = localStorage.getItem('access_token')
      if (token) {
        apiClient
          .get<{ is_added: boolean }>('/api/notebook/check', {
            params: { word: vocab.word },
          })
          .then((res) => {
            if (res.data.is_added) {
              setIsAddedToNotebook(true)
            }
          })
          .catch(() => {})
      }
    }
  }, [vocab?.word])

  useEffect(() => {
    if (!notebookToast) return
    const timer = setTimeout(() => {
      setNotebookToast(null)
    }, 3000)
    return () => clearTimeout(timer)
  }, [notebookToast])

  const currentAiResult = aiEnrichMutation.data && aiEnrichMutation.data.word === vocab?.word
    ? aiEnrichMutation.data.result
    : null
  const meaning = useMemo(() => vocab?.meaning_vi || vocab?.meaning_en || 'Chưa có nghĩa.', [vocab])
  const partOfSpeech = formatPartOfSpeech(vocab?.pos)

  if (!vocab) {
    return (
      <section className="nihongo-vocab-empty border-2 border-dashed border-bauhaus-foreground bg-white p-8 text-center text-bauhaus-foreground shadow-hard">
        Chọn một từ từ gợi ý để xem chi tiết.
      </section>
    )
  }

  const speak = () => {
    if (!window.speechSynthesis) return

    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(vocab.word)
    utterance.lang = 'ja-JP'
    window.speechSynthesis.speak(utterance)
  }

  const requestAiEnrich = () => {
    if (!currentAiResult && !aiEnrichMutation.isPending) {
      aiEnrichMutation.mutate(vocab)
    }
  }

  const handleToggleNotebook = async () => {
    const token = localStorage.getItem('access_token')
    if (!token) {
      setNotebookToast('Bạn cần đăng nhập để quản lý sổ tay.')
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
        setNotebookToast(`Đã xóa "${vocab.word}" khỏi sổ tay cá nhân.`)
      } else {
        await apiClient.post('/api/notebook/add', {
          ...(vocab.id ? { word_id: vocab.id } : {}),
          vocab_word: vocab.word,
          vocab_reading: vocab.furigana || '',
          vocab_meaning: meaning,
          jlpt_level: vocab.jlpt_level ? normalizeJlptLevel(vocab.jlpt_level) : null,
        })
        setIsAddedToNotebook(true)
        setNotebookToast(`✓ Đã lưu từ "${vocab.word}" vào sổ tay cá nhân!`)
      }
    } catch (err) {
      console.error(err)
      setNotebookToast('Thao tác thất bại. Vui lòng thử lại.')
    } finally {
      setIsAddingNotebook(false)
    }
  }

  const examples = [
    ...(vocab.examples ?? []),
    ...(vocab.example_sentence ? [{ jp: vocab.example_sentence, vi: '' }] : []),
    ...(senseiMutation.data ? [senseiMutation.data] : []),
  ].filter((item, index, items) => items.findIndex((candidate) => candidate.jp === item.jp) === index)
  const wordLength = Array.from(vocab.word).length
  const wordMarkFontSize = `${Math.min(88, Math.max(20, 180 / Math.max(wordLength, 1)))}px`
  const wordTitleFontSize = `clamp(1rem, ${Math.min(48, Math.max(16, 96 / Math.max(wordLength, 1)))}px, 3rem)`

  return (
    <section className="nihongo-vocab-result border-2 border-bauhaus-foreground bg-white p-5 shadow-hard sm:p-6">
      <SenseiLoadingPopup open={senseiMutation.isPending} />
      {notebookToast && (
        <div className="mb-4 flex items-center justify-between border-2 border-bauhaus-foreground bg-bauhaus-yellow px-4 py-2 text-sm font-bold text-bauhaus-foreground shadow-hard">
          <span>{notebookToast}</span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)_auto] lg:items-start">
        <div className="flex min-h-[10rem] items-center justify-center border-4 border-bauhaus-foreground bg-bauhaus-yellow px-4 py-5 text-center shadow-hard">
          <span className="whitespace-nowrap font-black leading-none text-bauhaus-foreground" style={{ fontSize: wordMarkFontSize }}>{vocab.word}</span>
        </div>
        <div>
          <div className="flex flex-wrap items-end gap-3">
            <h2 className="min-w-0 whitespace-nowrap font-black tracking-tight text-bauhaus-foreground" style={{ fontSize: wordTitleFontSize }}>{vocab.word}</h2>
            {vocab.jlpt_level && <span className="border-2 border-bauhaus-foreground bg-bauhaus-yellow px-2 py-1 text-sm font-black">{vocab.jlpt_level}</span>}
          </div>
          {vocab.furigana && <p className="mt-1 text-lg text-bauhaus-foreground">{vocab.furigana}</p>}
          {vocab.romaji && <p className="text-sm font-medium text-slate-500">{vocab.romaji}</p>}
          {partOfSpeech && (
            <span className="mt-2 inline-flex border-2 border-bauhaus-foreground bg-bauhaus-red px-2.5 py-1 text-sm font-bold text-white">
              {partOfSpeech}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Phát âm tiếng Nhật"
            title="Phát âm"
            className="bauhaus-focus flex h-10 w-10 items-center justify-center rounded-none border-2 border-bauhaus-foreground bg-bauhaus-yellow text-lg text-bauhaus-foreground shadow-hard transition hover:bg-yellow-300"
            onClick={speak}
          >
            &#128266;
          </button>
          <button
            type="button"
            disabled={isAddingNotebook}
            className={`bauhaus-focus rounded-none border-2 border-bauhaus-foreground px-4 py-2 text-sm font-bold shadow-hard transition ${
              isAddedToNotebook
                ? 'bg-emerald-600 text-white hover:bg-rose-700'
                : 'bg-bauhaus-blue text-white hover:bg-blue-800'
            }`}
            onClick={handleToggleNotebook}
            title={isAddedToNotebook ? 'Bấm để xóa khỏi sổ tay' : 'Thêm vào sổ tay'}
          >
            {isAddingNotebook ? 'Đang xử lý...' : isAddedToNotebook ? '✓ Đã thêm' : 'Thêm vào Sổ tay'}
          </button>
        </div>
      </div>

      <div className="mt-6 border-b-2 border-bauhaus-foreground">
        <div className="flex gap-1 overflow-x-auto" role="tablist" aria-label="Chi tiet tu vung">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`whitespace-nowrap rounded-t-md px-4 py-2 text-sm font-medium transition ${
                activeTab === tab.id
                  ? 'border-2 border-b-bauhaus-foreground bg-bauhaus-yellow text-bauhaus-foreground'
                  : 'text-bauhaus-foreground hover:bg-bauhaus-muted hover:text-bauhaus-foreground'
              }`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-5">
        {activeTab === 'meaning' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Nghĩa</h3>
                <p className="mt-2 text-xl font-semibold leading-8 text-bauhaus-foreground">{vocab.meaning || meaning}</p>
            </div>
            {partOfSpeech && (
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Loại từ</h3>
                <p className="mt-2 text-base text-slate-900">{partOfSpeech}</p>
              </div>
            )}
            {vocab.tips && (
              <div className="border-l-8 border-bauhaus-red bg-rose-50 px-4 py-3">
                <h3 className="text-sm font-black uppercase tracking-wide text-bauhaus-red">Mẹo ghi nhớ</h3>
                <p className="mt-1 leading-7 text-slate-800">{vocab.tips}</p>
              </div>
            )}
            {vocab.example_sentence && (
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Ví dụ</h3>
                <p className="mt-2 rounded-md bg-slate-50 px-4 py-3 text-base leading-[2.2rem] text-slate-800">
                  <FuriganaText text={vocab.example_sentence} />
                </p>
              </div>
            )}
            {examples.filter((example) => example.jp !== vocab.example_sentence).map((example) => (
              <div key={example.jp} className="border-l-4 border-bauhaus-blue bg-slate-50 px-4 py-3">
                <p className="text-base leading-8 text-slate-800"><FuriganaText text={example.jp} /></p>
                {example.vi && <p className="mt-1 text-sm text-slate-600">{example.vi}</p>}
              </div>
            ))}
            <div className="flex justify-end">
              <button
                type="button"
                disabled={senseiMutation.isPending}
                className="border-2 border-bauhaus-foreground bg-white px-4 py-2 text-sm font-bold shadow-hard hover:bg-bauhaus-yellow disabled:opacity-60"
                onClick={() => senseiMutation.mutate(vocab)}
              >
                {senseiMutation.isPending ? 'Sensei đang nghĩ...' : 'Hỏi Sensei ví dụ khác'}
              </button>
            </div>
            {senseiMutation.isError && (
              <div className="flex items-center justify-between gap-3 border-2 border-bauhaus-red bg-rose-50 px-3 py-2 text-sm text-bauhaus-red" role="alert">
                <span>Không thể lấy ví dụ từ Sensei. Vui lòng thử lại.</span>
                <button type="button" className="font-bold underline" onClick={() => senseiMutation.mutate(vocab)}>
                  Thử lại
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'kanji' && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-md bg-slate-50 p-4">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Hán Việt</h3>
              <p className="mt-2 text-lg font-medium text-slate-900">{vocab.hanviet || 'Chưa có dữ liệu'}</p>
            </div>
            <div className="rounded-md bg-slate-50 p-4">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Kanji</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {vocab.kanji && vocab.kanji.length > 0 ? (
                  vocab.kanji.map((kanji) => (
                    <span key={kanji} className="rounded border border-slate-200 bg-white px-3 py-1 text-xl font-semibold">
                      {kanji}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-slate-500">Chưa có dữ liệu</span>
                )}
              </div>
            </div>
            <div className="rounded-md bg-slate-50 p-4">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">JLPT</h3>
              <p className="mt-2 text-lg font-medium text-slate-900">{vocab.jlpt_level || 'Chưa xếp cấp'}</p>
            </div>
            {/* Onyomi / Kunyomi theo từng chữ Hán */}
            {vocab.kanji_details && Object.keys(vocab.kanji_details).length > 0 && (
              <section className="sm:col-span-3">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Âm đọc Hán tự
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {vocab.kanji
                    ?.filter((char) => vocab.kanji_details?.[char])
                    .map((char) => {
                      const detail = vocab.kanji_details![char]
                      return (
                        <div
                          key={char}
                          className="rounded-md border border-slate-200 bg-white p-4"
                        >
                          <p className="mb-3 text-3xl font-bold text-slate-900">{char}</p>
                          <div className="space-y-2">
                            {detail.onyomi.length > 0 && (
                              <div>
                                <span className="mr-2 inline-block rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                                  音読み
                                </span>
                                <span className="text-sm text-slate-800">
                                  {detail.onyomi.join('・')}
                                </span>
                              </div>
                            )}
                            {detail.kunyomi.length > 0 && (
                              <div>
                                <span className="mr-2 inline-block rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                                  訓読み
                                </span>
                                <span className="text-sm text-slate-800">
                                  {detail.kunyomi.map(formatKunyomi).join('・')}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                </div>
              </section>
            )}
            <KanjiStroke kanji={vocab.kanji ?? []} />
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="space-y-5">
            {!currentAiResult && (
              <button
                type="button"
                disabled={aiEnrichMutation.isPending}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                onClick={requestAiEnrich}
              >
                {aiEnrichMutation.isPending ? 'Đang phân tích...' : 'Xem phân tích chuyên sâu'}
              </button>
            )}

            {aiEnrichMutation.isError && (
              <p role="alert" className="rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-700">
                Không thể tải phân tích AI. Vui lòng thử lại.
              </p>
            )}

            {currentAiResult && (
              <div className="space-y-5">
                <WordList title="Đồng nghĩa" words={currentAiResult.synonyms} />
                <WordList title="Trái nghĩa" words={currentAiResult.antonyms} />
                <section>
                  <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Sắc thái nghĩa</h4>
                  <p className="mt-2 rounded-md bg-slate-50 px-4 py-3 leading-7 text-slate-800">
                    {currentAiResult.nuance_note}
                  </p>
                </section>
                <section>
                  <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Dễ nhầm lẫn</h4>
                  {currentAiResult.confusable_words.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {currentAiResult.confusable_words.map((word) => (
                        <span key={word} className="rounded bg-amber-50 px-3 py-1 text-sm font-medium text-amber-800">
                          {word}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500">Chưa có dữ liệu.</p>
                  )}
                </section>
                {currentAiResult.mini_quiz && <MiniQuizPanel quiz={currentAiResult.mini_quiz} />}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
