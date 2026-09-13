import { useState } from 'react'

import TranslationResultModal from '../components/TranslationResultModal'
import Toast from '../components/Toast'
import { useEvaluateTranslation } from '../hooks/useEvaluateTranslation'
import type { TranslationDirection, TranslationGradeRequest } from '../types/translation'

export default function TranslationPracticeScreen() {
  const [direction, setDirection] = useState<TranslationDirection>('vi_to_ja')
  const [sourceText, setSourceText] = useState('')
  const [text, setText] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const mutation = useEvaluateTranslation()
  const canSubmit = Boolean(sourceText.trim() && text.trim()) && !mutation.isPending

  const handleDirectionChange = (nextDirection: TranslationDirection) => {
    setDirection(nextDirection)
    setSourceText('')
    setText('')
    setIsModalOpen(false)
    mutation.reset()
  }

  const handleSubmit = () => {
    if (!canSubmit) return
    const payload: TranslationGradeRequest = {
      original_sentence: sourceText.trim(),
      user_translation: text.trim(),
      direction,
      jlpt_level: 'N4',
    }
    mutation.mutate(payload, { onSuccess: () => setIsModalOpen(true) })
  }

  return (
    <section className="space-y-5">
      <div className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Luyện dịch câu</h2>
            <p className="mt-1 text-sm text-slate-600">Nhập câu gốc và bản dịch của bạn.</p>
          </div>
          <div className="flex rounded-md border border-slate-300 bg-slate-100 p-1">
            <button type="button" className={`rounded px-3 py-2 text-sm font-medium ${direction === 'vi_to_ja' ? 'bg-emerald-600 text-white' : 'text-slate-700'}`} onClick={() => handleDirectionChange('vi_to_ja')}>Việt to Nhật</button>
            <button type="button" className={`rounded px-3 py-2 text-sm font-medium ${direction === 'ja_to_vi' ? 'bg-emerald-600 text-white' : 'text-slate-700'}`} onClick={() => handleDirectionChange('ja_to_vi')}>Nhật to Việt</button>
          </div>
        </div>
        <label className="mt-4 grid gap-2 text-sm font-medium text-slate-700">
          Câu gốc
          <input aria-label="Câu gốc" className="h-10 rounded-md border border-slate-300 px-3 text-slate-900" value={sourceText} onChange={(event) => setSourceText(event.target.value)} />
        </label>
        <label className="mt-4 grid gap-2 text-sm font-medium text-slate-700">
          Bài dịch của bạn
          <textarea aria-label="Bài dịch của bạn" className="min-h-36 rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100" value={text} onChange={(event) => setText(event.target.value)} />
          <span className="text-right text-xs text-slate-500">{text.length} ký tự</span>
        </label>
        {mutation.isError && <Toast message="Không thể chấm điểm. Vui lòng thử lại." />}
        <button type="button" className="mt-4 h-10 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300" disabled={!canSubmit} onClick={handleSubmit}>
          {mutation.isPending ? 'Đang chấm...' : 'Nộp bài'}
        </button>
      </div>
      <TranslationResultModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} result={mutation.data ?? null} />
    </section>
  )
}
