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
    <div className="rounded-none border-2 border-bauhaus-foreground p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="font-bold text-bauhaus-foreground">{name} ({Math.round(weight * 100)}%)</span>
        <span className="font-semibold text-bauhaus-foreground">{score}/{maxScore}</span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-bauhaus-muted" aria-label={`${name} progress`}>
        <div className="h-2 rounded-full bg-blue-500" style={{ width: `${percentage}%` }} />
      </div>
      <p className="mt-2 text-sm text-bauhaus-foreground">{comment}</p>
    </div>
  )
}
