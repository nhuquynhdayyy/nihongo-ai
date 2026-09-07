import { useState } from 'react'

import { apiClient } from '../lib/apiClient'
import type {
  TranslationDirection,
  TranslationGradeRequest,
  TranslationGradeResponse,
} from '../types/translation'

const sourceByDirection: Record<TranslationDirection, string> = {
  vi_to_ja: 'Hôm nay tôi học tiếng Nhật ở thư viện.',
  ja_to_vi: '今日は図書館で日本語を勉強しました。',
}

export default function TranslationPracticeScreen() {
  const [direction, setDirection] = useState<TranslationDirection>('vi_to_ja')
  const [text, setText] = useState('')
  const [result, setResult] = useState<TranslationGradeResponse | null>(null)
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)

  const trimmedText = text.trim()
  const canSubmit = Boolean(trimmedText) && !isPending

  const handleSubmit = async () => {
    if (!canSubmit) {
      setError('Vui lòng nhập câu dịch trước khi chấm điểm.')
      return
    }

    setIsPending(true)
    setError('')
    setResult(null)
    try {
      const payload: TranslationGradeRequest = {
        original_sentence: sourceByDirection[direction],
        user_translation: trimmedText,
        direction,
        jlpt_level: 'N4',
      }
      const { data } = await apiClient.post<TranslationGradeResponse>('/api/translation/grade', payload)
      setResult(data)
      setIsModalOpen(true)
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : 'Không thể chấm điểm.'
      setError(message)
    } finally {
      setIsPending(false)
    }
  }

  return (
    <section className="space-y-5">
      <div className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Luyện dịch câu</h2>
            <p className="mt-1 text-sm text-slate-600">{sourceByDirection[direction]}</p>
          </div>
          <div className="flex rounded-md border border-slate-300 bg-slate-100 p-1">
            <button
              type="button"
              className={`rounded px-3 py-2 text-sm font-medium ${
                direction === 'vi_to_ja' ? 'bg-emerald-600 text-white' : 'text-slate-700'
              }`}
              onClick={() => setDirection('vi_to_ja')}
            >
              Việt to Nhật
            </button>
            <button
              type="button"
              className={`rounded px-3 py-2 text-sm font-medium ${
                direction === 'ja_to_vi' ? 'bg-emerald-600 text-white' : 'text-slate-700'
              }`}
              onClick={() => setDirection('ja_to_vi')}
            >
              Nhật to Việt
            </button>
          </div>
        </div>

        <label className="mt-4 grid gap-2 text-sm font-medium text-slate-700">
          Bài dịch của bạn
          <textarea
            aria-label="Bài dịch của bạn"
            className="min-h-36 rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>

        {error && (
          <p role="alert" className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}

        <button
          type="button"
          className="mt-4 h-10 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          disabled={!canSubmit}
          onClick={handleSubmit}
        >
          {isPending ? 'Đang chấm...' : 'Chấm điểm'}
        </button>
      </div>

      {isModalOpen && result && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-10 grid place-items-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl rounded-md bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-slate-900">Kết quả chấm điểm</h3>
              <button
                type="button"
                className="rounded-md border border-slate-300 px-3 py-1 text-sm text-slate-700"
                onClick={() => setIsModalOpen(false)}
              >
                Đóng
              </button>
            </div>

            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded bg-slate-50 p-3">
                <dt className="text-sm text-slate-600">Ngữ pháp 35%</dt>
                <dd className="text-xl font-semibold">{result.grammar_score}/5</dd>
              </div>
              <div className="rounded bg-slate-50 p-3">
                <dt className="text-sm text-slate-600">Từ vựng/Kanji 25%</dt>
                <dd className="text-xl font-semibold">{result.vocab_score}/5</dd>
              </div>
              <div className="rounded bg-slate-50 p-3">
                <dt className="text-sm text-slate-600">Ngữ nghĩa 25%</dt>
                <dd className="text-xl font-semibold">{result.meaning_score}/5</dd>
              </div>
              <div className="rounded bg-slate-50 p-3">
                <dt className="text-sm text-slate-600">Độ tự nhiên 15%</dt>
                <dd className="text-xl font-semibold">{result.naturalness_score}/5</dd>
              </div>
            </dl>

            <p className="mt-4 text-2xl font-bold text-emerald-700">Tổng điểm: {result.total_score}/10</p>
            <p className="mt-3 text-sm text-slate-700">{result.error_analysis}</p>
            <p className="mt-3 rounded bg-emerald-50 p-3 text-sm text-emerald-800">
              {result.suggested_sentence}
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
