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
            className={`h-9 w-9 rounded-none border text-sm font-semibold ${
              current
                ? 'border-bauhaus-blue bg-bauhaus-blue text-white'
                : answered
                  ? 'border-bauhaus-yellow bg-bauhaus-yellow text-bauhaus-foreground'
                  : 'border-bauhaus-foreground bg-white text-bauhaus-foreground'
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
