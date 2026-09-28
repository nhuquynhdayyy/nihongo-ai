import { useState } from 'react'

interface QuestionSidebarProps {
  total: number
  answeredIndexes: number[]
  currentIndex: number
  onNavigate: (index: number) => void
  title?: string
}

export default function QuestionSidebar({
  total,
  answeredIndexes,
  currentIndex,
  onNavigate,
  title = 'Danh sách câu',
}: QuestionSidebarProps) {
  const [isOpen, setIsOpen] = useState(true)

  const answeredCount = answeredIndexes.length

  const handleQuestionClick = (index: number) => {
    onNavigate(index)
    // Scroll đến element câu hỏi nếu có trên DOM
    const element = document.getElementById(`question-card-${index}`) || document.getElementById(`question-${index}`)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  return (
    <aside
      aria-label="Bảng câu hỏi"
      className={`fixed right-0 top-1/2 -translate-y-1/2 z-50 flex items-center transition-transform duration-300 ease-in-out ${
        isOpen ? 'translate-x-0' : 'translate-x-full'
      }`}
    >
      {/* Nút Tab Dán mép màn hình (Thò ra phía bên trái của Side Drawer) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="absolute -left-11 top-1/2 -translate-y-1/2 flex flex-col items-center justify-center gap-1.5 rounded-l-lg border-y-4 border-l-4 border-bauhaus-foreground bg-bauhaus-yellow py-3.5 px-2.5 text-xs font-black uppercase text-bauhaus-foreground shadow-hard transition duration-200 hover:brightness-95 active:translate-y-[calc(-50%+1px)]"
        title={isOpen ? 'Thu gọn danh sách câu hỏi' : 'Mở danh sách câu hỏi'}
        aria-expanded={isOpen}
      >
        <span className="text-sm">📋</span>
        <span className="text-[10px] font-mono leading-none">{isOpen ? '▶' : '◀'}</span>
        <span className="rounded bg-black px-1 py-0.5 text-[10px] font-black text-white">
          {answeredCount}/{total}
        </span>
      </button>

      {/* Panel Ngăn Kéo (Side Drawer) dán chặt mép phải */}
      <div className="w-72 max-w-[85vw] border-y-4 border-l-4 border-bauhaus-foreground bg-white p-4 shadow-hard-lg">
        <div className="mb-3 flex items-center justify-between border-b-2 border-bauhaus-foreground pb-2">
          <span className="text-xs font-black uppercase tracking-wider text-bauhaus-foreground">
            {title}
          </span>
          <span className="border border-bauhaus-foreground bg-bauhaus-yellow px-1.5 py-0.5 text-[11px] font-black text-bauhaus-foreground">
            {answeredCount}/{total} câu ({Math.round((answeredCount / (total || 1)) * 100)}%)
          </span>
        </div>

        <div className="grid grid-cols-5 gap-2 max-h-72 overflow-y-auto p-1">
          {Array.from({ length: total }, (_, index) => {
            const isAnswered = answeredIndexes.includes(index)
            const isCurrent = currentIndex === index

            return (
              <button
                key={index}
                type="button"
                onClick={() => handleQuestionClick(index)}
                title={`Câu ${index + 1}: ${isAnswered ? 'Đã chọn đáp án' : 'Chưa chọn đáp án'}`}
                aria-label={`Câu ${index + 1} ${isAnswered ? 'Đã chọn' : 'Chưa chọn'}`}
                className={`bauhaus-focus flex h-10 w-full items-center justify-center border-2 text-xs transition duration-150 ${
                  isCurrent
                    ? 'ring-2 ring-bauhaus-blue ring-offset-1 border-bauhaus-blue font-black scale-105'
                    : ''
                } ${
                  isAnswered
                    ? 'border-bauhaus-foreground bg-bauhaus-yellow text-bauhaus-foreground font-black shadow-hard'
                    : 'border-gray-300 bg-white text-gray-500 font-normal hover:border-bauhaus-foreground hover:bg-gray-100 hover:text-bauhaus-foreground'
                }`}
              >
                {isAnswered ? `✓${index + 1}` : index + 1}
              </button>
            )
          })}
        </div>

        <div className="mt-3 flex items-center justify-around border-t-2 border-gray-100 pt-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 border border-bauhaus-foreground bg-bauhaus-yellow shadow-sm inline-block" />
            <span className="font-bold text-bauhaus-foreground">Đã chọn</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 border border-gray-300 bg-white inline-block" />
            <span className="text-gray-500">Chưa chọn</span>
          </div>
        </div>
      </div>
    </aside>
  )
}
