interface ScoreBadgeProps {
  score: number
  suffix?: string
}

export default function ScoreBadge({ score, suffix = '%' }: ScoreBadgeProps) {
  const color = score >= 80 ? 'bg-bauhaus-blue text-white' : score >= 50 ? 'bg-bauhaus-yellow text-bauhaus-foreground' : 'bg-bauhaus-red text-white'
  return <div className={`flex h-32 w-32 shrink-0 items-center justify-center border-4 border-bauhaus-foreground text-5xl font-black shadow-hard-lg ${color}`}>{score}{suffix}</div>
}
