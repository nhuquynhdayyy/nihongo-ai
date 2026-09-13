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
      <div className="rounded-none border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-bauhaus-foreground">Luyện dịch câu</h2>
            <p className="mt-1 text-sm text-bauhaus-foreground">Nhập câu gốc và bản dịch của bạn.</p>
          </div>
          <div className="flex rounded-none border-2 border-bauhaus-foreground bg-bauhaus-muted p-1">
            <button type="button" className={`rounded-none px-3 py-2 text-sm font-medium ${direction === 'vi_to_ja' ? 'bg-bauhaus-blue text-white' : 'text-bauhaus-foreground'}`} onClick={() => handleDirectionChange('vi_to_ja')}>Việt to Nhật</button>
            <button type="button" className={`rounded-none px-3 py-2 text-sm font-medium ${direction === 'ja_to_vi' ? 'bg-bauhaus-blue text-white' : 'text-bauhaus-foreground'}`} onClick={() => handleDirectionChange('ja_to_vi')}>Nhật to Việt</button>
          </div>
        </div>
        <label className="mt-4 grid gap-2 text-sm font-bold text-bauhaus-foreground">
          Câu gốc
          <input aria-label="Câu gốc" className="h-10 rounded-none border-2 border-bauhaus-foreground px-3 text-bauhaus-foreground" value={sourceText} onChange={(event) => setSourceText(event.target.value)} />
        </label>
        <label className="mt-4 grid gap-2 text-sm font-bold text-bauhaus-foreground">
          Bài dịch của bạn
          <textarea aria-label="Bài dịch của bạn" className="min-h-36 rounded-none border-2 border-bauhaus-foreground px-3 py-2 text-bauhaus-foreground outline-none focus:border-bauhaus-blue focus:ring-2 focus:ring-blue-100" value={text} onChange={(event) => setText(event.target.value)} />
          <span className="text-right text-xs text-bauhaus-foreground">{text.length} ký tự</span>
        </label>
        {mutation.isError && <Toast message="Không thể chấm điểm. Vui lòng thử lại." />}
        <button type="button" className="mt-4 h-10 rounded-none bg-bauhaus-blue px-4 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50" disabled={!canSubmit} onClick={handleSubmit}>
          {mutation.isPending ? 'Đang chấm...' : 'Nộp bài'}
        </button>
      </div>
      <TranslationResultModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} result={mutation.data ?? null} />
    </section>
  )
}
