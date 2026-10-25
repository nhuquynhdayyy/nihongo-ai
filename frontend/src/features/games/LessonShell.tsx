import type { ReactNode } from 'react'

export interface LessonResult { correct: number; total: number; stars: 1 | 2 | 3; wrongItemIds: string[] }

export function LessonShell({ title, children, result, onRetry }: {
  title: string
  children: ReactNode
  result?: LessonResult | null
  onRetry?: () => void
}) {
  if (result) return <LessonResultScreen result={result} onRetry={onRetry ?? (() => undefined)} />
  return (
    <section className="lesson-shell" aria-label={title}>
      <div className="lesson-shell-top"><strong>{title}</strong><span aria-label="3 lượt">♥ ♥ ♥</span></div>
      {children}
      <div className="lesson-shell-stations" aria-label="Các trạm học">
        {['Học mẫu', 'Luyện tập', 'Trò chơi', 'Boss'].map((station) => <span key={station}>{station} · Sắp có</span>)}
      </div>
      <span className="lesson-shell-hint">Các trạm đang được chuẩn bị.</span>
    </section>
  )
}

export function LessonResultScreen({ result, onRetry }: { result: LessonResult; onRetry: () => void }) {
  return <section className="lesson-result"><h2>Kết quả · {'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</h2><p>{result.correct}/{result.total} câu đúng</p><button className="learn-action-button" type="button" onClick={onRetry}>Chơi lại</button></section>
}
