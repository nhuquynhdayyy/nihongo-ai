import type { ReadingSubmitResponse } from '../types/reading'
import type { AnswerableQuestion } from '../types/question'
import Button from './Button'
import Card from './Card'
import ScoreBadge from './ScoreBadge'

interface ReadingResultModalProps {
  isOpen: boolean
  result: ReadingSubmitResponse | null
  questions?: AnswerableQuestion[]
  onClose: () => void
}

export default function ReadingResultModal({ isOpen, result, questions = [], onClose }: ReadingResultModalProps) {
  if (!isOpen || !result) return null

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-20 grid place-items-center bg-bauhaus-foreground/70 p-4">
      <Card className="w-full max-w-md p-5 shadow-hard-lg">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-bauhaus-foreground">Kết quả đọc hiểu</h2>
          <Button type="button" variant="outline" className="px-3 py-1 text-sm shadow-none" onClick={onClose}>Đóng</Button>
        </div>
        <div className="mt-5 flex justify-center"><ScoreBadge score={result.percentage} /><span className="sr-only">{result.correct}/{result.total}</span></div>
        <p className="mt-2 text-center text-lg font-bold">{result.correct}/{result.total} câu đúng</p>
        <p className="mt-2 text-center text-bauhaus-foreground">Tỷ lệ đúng: {result.percentage}%</p>
        <Button type="button" className="mt-5 w-full" onClick={onClose}>Xem lại câu trả lời</Button>
        {result.duration_seconds !== undefined && (
          <p className="mt-1 text-center text-sm text-gray-600">Thời gian: {result.duration_seconds}s</p>
        )}
        <div className="mt-5 max-h-72 space-y-2 overflow-y-auto border-t-2 border-bauhaus-foreground pt-3">
          {result.results.map((item, index) => {
            const question = questions.find((candidate) => candidate.id === item.question_id)
            const selectedText = question?.options.find((option) => option.option_key === item.selected_option)?.option_text
            const correctText = question?.options.find((option) => option.option_key === item.correct_option)?.option_text
            return (
              <div key={item.question_id} className={`border-2 p-2 text-sm ${item.is_correct ? 'border-bauhaus-blue bg-blue-50' : 'border-bauhaus-red bg-red-50'}`}>
                <p className="font-bold">Câu {index + 1}: {item.is_correct ? 'Đúng' : item.selected_option ? 'Sai' : 'Chưa trả lời'}</p>
                <p>Bạn chọn: {item.selected_option ? `${item.selected_option}${selectedText ? ` - ${selectedText}` : ''}` : 'Chưa trả lời'}</p>
                <p>Đáp án đúng: {item.correct_option}{correctText ? ` - ${correctText}` : ''}</p>
                {item.explanation && <p className="mt-1">{item.explanation}</p>}
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
