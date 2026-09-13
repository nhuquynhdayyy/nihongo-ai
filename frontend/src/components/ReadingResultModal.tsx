import type { ReadingSubmitResponse } from '../types/reading'
import Button from './Button'
import Card from './Card'
import ScoreBadge from './ScoreBadge'

interface ReadingResultModalProps {
  isOpen: boolean
  result: ReadingSubmitResponse | null
  onClose: () => void
}

export default function ReadingResultModal({ isOpen, result, onClose }: ReadingResultModalProps) {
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
      </Card>
    </div>
  )
}
