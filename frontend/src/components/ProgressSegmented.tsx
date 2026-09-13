interface ProgressSegmentedProps {
  total: number
  completed: number
  label?: string
}

export default function ProgressSegmented({ total, completed, label = 'Tiến độ' }: ProgressSegmentedProps) {
  return (
    <div aria-label={`${label}: ${completed}/${total}`} className="flex flex-wrap gap-1">
      {Array.from({ length: total }, (_, index) => <span key={index} className={`h-5 w-5 border-2 border-bauhaus-foreground ${index < completed ? 'bg-bauhaus-yellow' : 'bg-white'}`} aria-hidden="true" />)}
    </div>
  )
}
