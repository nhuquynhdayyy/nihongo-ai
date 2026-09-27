import { useEffect, useState } from 'react'

interface CountdownTimerProps {
  initialSeconds: number
  onTimeUp: () => void
  isPaused?: boolean
  className?: string
}

export default function CountdownTimer({
  initialSeconds,
  onTimeUp,
  isPaused = false,
  className = '',
}: CountdownTimerProps) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds)

  useEffect(() => {
    setSecondsLeft(initialSeconds)
  }, [initialSeconds])

  useEffect(() => {
    if (isPaused || secondsLeft <= 0) return

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          onTimeUp()
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [isPaused, secondsLeft, onTimeUp])

  const minutes = Math.floor(secondsLeft / 60)
  const seconds = secondsLeft % 60
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  const isLowTime = secondsLeft > 0 && secondsLeft <= 60

  return (
    <div
      className={`inline-flex items-center gap-2 border-2 border-bauhaus-foreground px-3 py-1 font-mono font-bold text-sm shadow-hard transition-colors ${
        isLowTime
          ? 'bg-red-600 text-white animate-pulse'
          : 'bg-bauhaus-yellow text-bauhaus-foreground'
      } ${className}`}
      role="timer"
      aria-live="polite"
      aria-label={`Thời gian còn lại: ${formattedTime}`}
    >
      <span aria-hidden="true">⏱️</span>
      <span>{formattedTime}</span>
    </div>
  )
}
