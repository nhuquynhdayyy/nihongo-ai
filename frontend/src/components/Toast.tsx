import { useEffect } from 'react'

interface ToastProps {
  message: string
  onClose?: () => void
  duration?: number
}

export default function Toast({ message, onClose, duration = 3000 }: ToastProps) {
  useEffect(() => {
    if (!duration || !onClose) return
    const timer = setTimeout(() => {
      onClose()
    }, duration)
    return () => clearTimeout(timer)
  }, [message, duration, onClose])

  return (
    <div className="fixed inset-x-4 bottom-4 z-50 flex items-center justify-between gap-4 rounded-none border border-rose-200 bg-red-50 px-4 py-3 text-sm text-bauhaus-red shadow-lg md:left-auto md:right-4 md:max-w-md" role="alert" aria-live="assertive">
      <span>{message}</span>
    </div>
  )
}
