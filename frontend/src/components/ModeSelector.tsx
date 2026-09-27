export type StudyMode = 'practice' | 'test'

interface ModeSelectorProps {
  mode: StudyMode
  onChange: (mode: StudyMode) => void
  disabled?: boolean
}

export default function ModeSelector({ mode, onChange, disabled = false }: ModeSelectorProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('practice')}
        className={`bauhaus-focus relative flex flex-col items-start p-3.5 text-left transition duration-200 ease-out border-2 ${
          mode === 'practice'
            ? 'border-bauhaus-foreground bg-amber-50 shadow-hard'
            : 'border-gray-300 bg-white hover:border-bauhaus-foreground hover:bg-gray-50'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <div className="flex items-center gap-2">
          <span className="text-xl">🏋️</span>
          <span className="font-extrabold text-sm uppercase tracking-wide text-bauhaus-foreground">
            Chế độ Luyện tập
          </span>
          {mode === 'practice' && (
            <span className="ml-auto border border-bauhaus-foreground bg-bauhaus-yellow px-1.5 py-0.5 text-[10px] font-black text-black">
              ĐANG CHỌN
            </span>
          )}
        </div>
        <p className="mt-1.5 text-xs text-gray-600 leading-snug">
          Vừa làm vừa xem ngay đáp án &amp; giải thích. Cho phép <strong>tra từ nhanh</strong> trực tiếp trên văn bản.
        </p>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('test')}
        className={`bauhaus-focus relative flex flex-col items-start p-3.5 text-left transition duration-200 ease-out border-2 ${
          mode === 'test'
            ? 'border-bauhaus-foreground bg-red-50 shadow-hard'
            : 'border-gray-300 bg-white hover:border-bauhaus-foreground hover:bg-gray-50'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <div className="flex items-center gap-2">
          <span className="text-xl">⏱️</span>
          <span className="font-extrabold text-sm uppercase tracking-wide text-bauhaus-foreground">
            Chế độ Kiểm tra
          </span>
          {mode === 'test' && (
            <span className="ml-auto border border-bauhaus-foreground bg-bauhaus-red px-1.5 py-0.5 text-[10px] font-black text-white">
              ĐANG CHỌN
            </span>
          )}
        </div>
        <p className="mt-1.5 text-xs text-gray-600 leading-snug">
          Đồng hồ đếm ngược, <strong>khóa tra từ</strong> chuẩn thi thật. Chỉ hiển thị điểm và đáp án khi Nộp bài.
        </p>
      </button>
    </div>
  )
}
