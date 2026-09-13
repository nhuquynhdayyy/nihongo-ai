interface ToastProps {
  message: string
  onClose?: () => void
}

export default function Toast({ message, onClose }: ToastProps) {
  return (
    <div className="fixed inset-x-4 bottom-4 z-50 flex items-center justify-between gap-4 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 shadow-lg md:left-auto md:right-4 md:max-w-md" role="alert" aria-live="assertive">
      <span>{message}</span>
      {onClose && (
        <button type="button" className="shrink-0 font-semibold text-rose-700 hover:text-rose-900" onClick={onClose} aria-label="Đóng thông báo">
          Đóng
        </button>
      )}
    </div>
  )
}
