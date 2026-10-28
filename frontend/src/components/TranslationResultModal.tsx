import type { TranslationGradeResponse } from '../types/translation'
import RubricScore from './RubricScore'
import Card from './Card'
import ScoreBadge from './ScoreBadge'

interface TranslationResultModalProps {
  isOpen: boolean
  onClose: () => void
  result: TranslationGradeResponse | null
}

export default function TranslationResultModal({
  isOpen,
  onClose,
  result,
}: TranslationResultModalProps) {
  if (!isOpen || !result) return null

  const isMockShape = Boolean(
    result.scores || result.overall_score !== undefined
  )

  // Hàm tạo nhận xét động dựa theo thang điểm 1-5 nếu Backend không trả về feedback
  const getDynamicFeedback = (score: number, defaultText?: string) => {
    if (defaultText) return defaultText;
    if (score <= 1) return 'Cần cải thiện nhiều.';
    if (score <= 2) return 'Còn nhiều điểm chưa chính xác.';
    if (score <= 3) return 'Mức độ trung bình khá.';
    if (score <= 4) return 'Khá tốt, sai sót nhỏ.';
    return 'Rất tốt và chính xác.';
  }

  const criteria: Array<[string, number, number, string]> = isMockShape
    ? [
        ['Ngữ pháp', 0.35, result.scores?.grammar ?? 0, getDynamicFeedback(result.scores?.grammar ?? 0)],
        ['Từ vựng/Kanji', 0.25, result.scores?.vocabulary ?? 0, getDynamicFeedback(result.scores?.vocabulary ?? 0)],
        ['Ngữ nghĩa', 0.25, result.scores?.meaning ?? 0, getDynamicFeedback(result.scores?.meaning ?? 0)],
        ['Độ tự nhiên', 0.15, result.scores?.naturalness ?? 0, getDynamicFeedback(result.scores?.naturalness ?? 0)],
      ]
    : [
        [
          'Ngữ pháp',
          0.35,
          result.grammar_score ?? 0,
          getDynamicFeedback(result.grammar_score ?? 0, (result as any).grammar_feedback),
        ],
        [
          'Từ vựng/Kanji',
          0.25,
          result.vocab_score ?? 0,
          getDynamicFeedback(result.vocab_score ?? 0, (result as any).vocab_feedback),
        ],
        [
          'Ngữ nghĩa',
          0.25,
          result.meaning_score ?? 0,
          getDynamicFeedback(result.meaning_score ?? 0, (result as any).meaning_feedback),
        ],
        [
          'Độ tự nhiên',
          0.15,
          result.naturalness_score ?? 0,
          getDynamicFeedback(result.naturalness_score ?? 0, (result as any).naturalness_feedback),
        ],
      ]

  const overallFeedback =
    (result as any).detailed_feedback ??
    result.error_analysis ??
    'Hoàn thành bài dịch.'

  const suggested =
    result.native_suggestion ??
    result.suggested_sentence ??
    'Chưa có câu gợi ý.'

  // Thang điểm tổng: Backend trả về thang 10 (total_score từ 0 đến 10)
  const overall = result.overall_score ?? result.total_score ?? 0
  const maxTotalScore = isMockShape ? 100 : 10

  // Hỗ trợ cả 2 định dạng lỗi từ backend
  const errorList = (result as any).detected_errors ?? result.errors ?? []

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-20 grid place-items-center bg-bauhaus-foreground/70 p-4"
    >
      <Card className="max-h-[90vh] w-full max-w-xl overflow-y-auto p-5 shadow-hard-lg">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-bauhaus-foreground">
            Kết quả chấm điểm
          </h2>

          <button
            type="button"
            className="rounded-none border-2 border-bauhaus-foreground px-3 py-2 text-sm font-bold hover:bg-gray-100"
            onClick={onClose}
          >
            Đóng
          </button>
        </div>

        {/* Overall Score: Hiển thị đúng phần trăm (%) và thang điểm 10 */}
        <div className="mt-4 flex flex-col items-center justify-center gap-1">
          <ScoreBadge
            score={isMockShape ? overall : Math.round(overall * 10)}
            suffix="%"
          />
          <span className="text-sm font-bold text-gray-600">
            {overall} / {maxTotalScore}
          </span>
        </div>

        {/* 4 tiêu chí thành phần (mỗi tiêu chí chấm theo thang 5) */}
        <div className="mt-4 grid gap-3">
          {criteria.map(([name, weight, score, feedback]) => (
            <RubricScore
              key={name}
              name={name}
              weight={weight}
              score={score}
              maxScore={5}
              comment={feedback}
            />
          ))}
        </div>

        {/* Nhận xét tổng quan */}
        {overallFeedback && (
          <div className="mt-4 rounded-none border border-yellow-300 bg-yellow-50 p-3 text-sm text-bauhaus-foreground">
            <h3 className="font-semibold text-bauhaus-foreground">
              Nhận xét chung
            </h3>

            <p className="mt-1 leading-relaxed">{overallFeedback}</p>
          </div>
        )}

        {/* Danh sách lỗi */}
        {errorList.length > 0 ? (
          <div className="mt-4 space-y-2">
            <h3 className="font-semibold text-bauhaus-foreground">
              Lỗi cần sửa
            </h3>

            {errorList.map((error: any, index: number) => (
              <div
                key={`${error.type || 'error'}-${index}`}
                className="rounded-none border border-red-300 bg-red-50 p-3 text-sm text-bauhaus-red"
              >
                <p>
                  <mark className="border-t-4 border-bauhaus-foreground bg-rose-200 px-1 font-bold">
                    {error.original_part || error.found}
                  </mark>{' '}
                  → <strong>{error.correction}</strong>
                </p>

                <p className="mt-1 text-xs text-gray-700">{error.explanation}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-none border border-emerald-300 bg-emerald-50 p-3 text-sm font-bold text-emerald-900">
            ✓ Không có lỗi sai nào được phát hiện.
          </p>
        )}

        {/* Gợi ý bản xứ */}
        <div className="mt-4 rounded-none border border-sky-300 bg-sky-50 p-3 text-sm text-sky-900">
          <span className="font-semibold">Gợi ý bản xứ:</span>{' '}
          <span className="italic">{suggested}</span>
        </div>
      </Card>
    </div>
  )
}