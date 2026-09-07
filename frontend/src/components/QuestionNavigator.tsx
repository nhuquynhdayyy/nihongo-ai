interface QuestionNavigatorProps {
  total: number
  currentIndex: number
  answeredIndexes: number[]
  onNavigate: (index: number) => void
}

export default function QuestionNavigator({
  total,
  currentIndex,
  answeredIndexes,
  onNavigate,
}: QuestionNavigatorProps) {
  return (
    <nav aria-label="Điều hướng câu hỏi" className="flex flex-wrap gap-2">
      {Array.from({ length: total }, (_, index) => {
        const answered = answeredIndexes.includes(index)
        const current = currentIndex === index
        return (
          <button
            key={index}
            type="button"
            aria-label={`Câu ${index + 1}`}
            aria-current={current ? 'step' : undefined}
            className={`h-9 w-9 rounded-md border text-sm font-semibold ${
              current
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : answered
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-slate-300 bg-white text-slate-600'
            }`}
            onClick={() => onNavigate(index)}
          >
            {answered ? '✓' : index + 1}
          </button>
        )
      })}
    </nav>
  )
}
