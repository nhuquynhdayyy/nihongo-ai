import type { TranslationGradeResponse } from '../types/translation'
import RubricScore from './RubricScore'
import Card from './Card'
import ScoreBadge from './ScoreBadge'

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
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-20 grid place-items-center bg-bauhaus-foreground/70 p-4">
      <Card className="max-h-[90vh] w-full max-w-xl overflow-y-auto p-5 shadow-hard-lg">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-bauhaus-foreground">Kết quả chấm điểm</h2>
          <button type="button" className="rounded-none border-2 border-bauhaus-foreground px-3 py-2 text-sm" onClick={onClose}>Đóng</button>
        </div>
        <div className="mt-4 flex justify-center"><ScoreBadge score={isMockShape ? overall : overall * 10} suffix="%" /><span className="sr-only">{overall}/{maxScore}</span></div>
        <div className="mt-4 grid gap-3">
          {criteria.map(([name, weight, score]) => <RubricScore key={name} name={name} weight={weight} score={score} maxScore={maxScore} comment={comments} />)}
        </div>
        {result.errors && result.errors.length > 0 ? (
          <div className="mt-4 space-y-2">
            <h3 className="font-semibold text-bauhaus-foreground">Lỗi cần sửa</h3>
            {result.errors.map((error, index) => <div key={`${error.type}-${index}`} className="rounded-none bg-red-50 p-3 text-sm text-bauhaus-red"><p><mark className="border-t-4 border-bauhaus-foreground bg-rose-200 px-1">{error.found}</mark> → {error.correction}</p><p className="mt-1">{error.explanation}</p></div>)}
          </div>
        ) : <p className="mt-4 rounded-none bg-blue-50 p-3 text-sm text-emerald-900">Không có lỗi.</p>}
        <p className="mt-4 rounded-none bg-sky-50 p-3 text-sm text-sky-900"><span className="font-semibold">Gợi ý bản xứ:</span> {suggested}</p>
      </Card>
    </div>
  )
}
