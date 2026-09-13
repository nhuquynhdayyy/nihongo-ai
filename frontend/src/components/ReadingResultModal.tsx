import type { ReadingSubmitResponse } from '../types/reading'

interface ReadingResultModalProps {
  isOpen: boolean
  result: ReadingSubmitResponse | null
  onClose: () => void
}

export default function ReadingResultModal({ isOpen, result, onClose }: ReadingResultModalProps) {
  if (!isOpen || !result) return null

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-20 grid place-items-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-md bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-slate-900">Kết quả đọc hiểu</h2>
          <button type="button" className="rounded-md border border-slate-300 px-3 py-2 text-sm" onClick={onClose}>Đóng</button>
        </div>
        <p className="mt-5 text-center text-4xl font-bold text-emerald-700">{result.correct}/{result.total}</p>
        <p className="mt-2 text-center text-slate-600">Tỷ lệ đúng: {result.percentage}%</p>
        <button type="button" className="mt-5 w-full rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white" onClick={onClose}>Xem lại câu trả lời</button>
      </div>
    </div>
  )
}
