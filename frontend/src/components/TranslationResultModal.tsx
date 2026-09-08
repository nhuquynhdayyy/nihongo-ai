import type { TranslationGradeResponse } from '../types/translation'
import RubricScore from './RubricScore'

interface TranslationResultModalProps {
  isOpen: boolean
  onClose: () => void
  result: TranslationGradeResponse | null
}

export default function TranslationResultModal({ isOpen, onClose, result }: TranslationResultModalProps) {
  if (!isOpen || !result) {
    return null
  }

  const criteria = [
    ['Ngữ pháp', 0.35, result.grammar_score],
    ['Từ vựng/Kanji', 0.25, result.vocab_score],
    ['Ngữ nghĩa', 0.25, result.meaning_score],
    ['Độ tự nhiên', 0.15, result.naturalness_score],
  ] as const

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-20 grid place-items-center bg-slate-900/40 p-4">
      <div className="w-full max-w-xl rounded-md bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-slate-900">Kết quả chấm điểm</h2>
          <button type="button" className="rounded-md border border-slate-300 px-3 py-2 text-sm" onClick={onClose}>
            Đóng
          </button>
        </div>
        <p className="mt-4 text-3xl font-bold text-emerald-700">{result.total_score}/10</p>
        <div className="mt-4 grid gap-3">
          {criteria.map(([name, weight, score]) => (
            <RubricScore key={name} name={name} weight={weight} score={score} comment={result.error_analysis} />
          ))}
        </div>
        <p className="mt-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900">{result.suggested_sentence}</p>
      </div>
    </div>
  )
}
