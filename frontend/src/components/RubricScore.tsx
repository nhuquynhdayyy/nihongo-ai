interface RubricScoreProps {
  name: string
  weight: number
  score: number
  comment: string
  maxScore?: number
}

export default function RubricScore({ name, weight, score, comment, maxScore = 5 }: RubricScoreProps) {
  const percentage = Math.max(0, Math.min(100, (score / maxScore) * 100))

  return (
    <div className="rounded-md border border-slate-200 p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium text-slate-800">{name} ({Math.round(weight * 100)}%)</span>
        <span className="font-semibold text-slate-900">{score}/{maxScore}</span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-slate-100" aria-label={`${name} progress`}>
        <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${percentage}%` }} />
      </div>
      <p className="mt-2 text-sm text-slate-600">{comment}</p>
    </div>
  )
}
