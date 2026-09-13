import type { TranslationGradeResponse } from '../types/translation'
import RubricScore from './RubricScore'

interface TranslationResultModalProps {
  isOpen: boolean
  onClose: () => void
  result: TranslationGradeResponse | null
}

export default function TranslationResultModal({ isOpen, onClose, result }: TranslationResultModalProps) {
  if (!isOpen || !result) return null

  const isMockShape = Boolean(result.scores || result.overall_score !== undefined)
  const criteria: Array<[string, number, number]> = isMockShape
    ? [
        ['Ngữ pháp', 0.35, result.scores?.grammar ?? 0],
        ['Từ vựng/Kanji', 0.25, result.scores?.vocabulary ?? 0],
        ['Ngữ nghĩa', 0.25, result.scores?.meaning ?? 0],
        ['Độ tự nhiên', 0.15, result.scores?.naturalness ?? 0],
      ]
    : [
        ['Ngữ pháp', 0.35, result.grammar_score ?? 0],
        ['Từ vựng/Kanji', 0.25, result.vocab_score ?? 0],
        ['Ngữ nghĩa', 0.25, result.meaning_score ?? 0],
        ['Độ tự nhiên', 0.15, result.naturalness_score ?? 0],
      ]
  const comments = result.error_analysis ?? result.errors?.map((error) => error.explanation).join(' ') ?? 'Chưa có nhận xét.'
  const suggested = result.native_suggestion ?? result.suggested_sentence ?? 'Chưa có câu gợi ý.'
  const overall = result.overall_score ?? result.total_score ?? 0
  const maxScore = isMockShape ? 100 : 10

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-20 grid place-items-center bg-slate-900/40 p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-md bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-slate-900">Kết quả chấm điểm</h2>
          <button type="button" className="rounded-md border border-slate-300 px-3 py-2 text-sm" onClick={onClose}>Đóng</button>
        </div>
        <p className="mt-4 text-3xl font-bold text-emerald-700">{overall}/{maxScore}</p>
        <div className="mt-4 grid gap-3">
          {criteria.map(([name, weight, score]) => <RubricScore key={name} name={name} weight={weight} score={score} maxScore={maxScore} comment={comments} />)}
        </div>
        {result.errors && result.errors.length > 0 ? (
          <div className="mt-4 space-y-2">
            <h3 className="font-semibold text-slate-900">Lỗi cần sửa</h3>
            {result.errors.map((error, index) => <div key={`${error.type}-${index}`} className="rounded-md bg-rose-50 p-3 text-sm text-rose-800"><p><mark className="rounded bg-rose-200 px-1">{error.found}</mark> → {error.correction}</p><p className="mt-1">{error.explanation}</p></div>)}
          </div>
        ) : <p className="mt-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900">Không có lỗi.</p>}
        <p className="mt-4 rounded-md bg-sky-50 p-3 text-sm text-sky-900"><span className="font-semibold">Gợi ý bản xứ:</span> {suggested}</p>
      </div>
    </div>
  )
}
