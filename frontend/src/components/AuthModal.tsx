import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { blur, scale, transition as motionTransition, useShouldReduceMotion, useTempoTransition } from '@animate-ui/react/utils/motion'
import { apiClient } from '../lib/apiClient'

export interface UserProfile {
  id: string
  email: string
  full_name: string
  role: string
  target_level?: string
}

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
  onAuthSuccess: (user: UserProfile, destination: '/admin' | '/practice') => void
}

const OTP_RESEND_COOLDOWN = 60

const getErrorMessage = (err: any, fallback: string): string => {
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg
  return fallback
}

export default function AuthModal({ isOpen, onClose, onAuthSuccess }: AuthModalProps) {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [targetLevel, setTargetLevel] = useState('N3')
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [loading, setLoading] = useState(false)

  // Trạng thái modal: 'auth' (Đăng nhập/Đăng ký), 'verify' (Nhập OTP), 'forgot' (Quên mật khẩu)
  const [step, setStep] = useState<'auth' | 'verify' | 'forgot'>('auth')
  const [otp, setOtp] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [resending, setResending] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  useEffect(() => {
    if (!isOpen) return
    const focusableSelector = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]'
    const focusFirst = () => {
      const first = dialogRef.current?.querySelector<HTMLElement>(focusableSelector)
      first?.focus()
    }
    const frame = window.requestAnimationFrame(focusFirst)
    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(focusableSelector))
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleTab)
    document.addEventListener('keydown', handleEscape)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', handleTab)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen, onClose])

  const shouldReduceMotion = useShouldReduceMotion()
  const overlayTransition = useTempoTransition(motionTransition.overlay)
  const dialogTransition = useTempoTransition(motionTransition.dialogFade)

  const handleClose = () => {
    setStep('auth')
    setOtp('')
    setCooldown(0)
    setErrorMsg('')
    setSuccessMsg('')
    onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    setLoading(true)

    try {
      if (isLogin) {
        const formData = new URLSearchParams()
        formData.append('username', email)
        formData.append('password', password)

        const res = await apiClient.post<{ access_token: string; user: UserProfile }>(
          '/api/auth/login',
          formData,
          { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
        )

        localStorage.setItem('access_token', res.data.access_token)
        localStorage.setItem('user_profile', JSON.stringify(res.data.user))
        onAuthSuccess(res.data.user, res.data.user.role === 'admin' ? '/admin' : '/practice')
        handleClose()
      } else {
        await apiClient.post('/api/auth/register', {
          email,
          password,
          full_name: fullName,
          target_level: targetLevel,
        })

        setOtp('')
        setCooldown(OTP_RESEND_COOLDOWN)
        setStep('verify')
      }
    } catch (err: any) {
      if (isLogin && err?.response?.status === 403) {
        try {
          await apiClient.post('/api/auth/resend-otp', { email })
        } catch {
          // Bỏ qua nếu dính cooldown
        }
        setOtp('')
        setCooldown(OTP_RESEND_COOLDOWN)
        setStep('verify')
        setErrorMsg('Tài khoản chưa được xác thực. Vui lòng nhập mã OTP đã gửi đến email của bạn.')
      } else {
        setErrorMsg(getErrorMessage(err, 'Thao tác thất bại. Vui lòng thử lại.'))
      }
    } finally {
      setLoading(false)
    }
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    if (otp.length !== 6) {
      setErrorMsg('Vui lòng nhập đủ 6 chữ số mã xác thực.')
      return
    }

    setLoading(true)
    try {
      await apiClient.post('/api/auth/verify-email', { email, otp })
      setStep('auth')
      setIsLogin(true)
      setOtp('')
      setCooldown(0)
      setSuccessMsg('Xác thực thành công! Vui lòng đăng nhập.')
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Mã xác thực không hợp lệ hoặc đã hết hạn.'))
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    setErrorMsg('')
    setSuccessMsg('')
    setResending(true)
    try {
      await apiClient.post('/api/auth/resend-otp', { email })
      setCooldown(OTP_RESEND_COOLDOWN)
      setSuccessMsg('Đã gửi lại mã OTP mới vào hộp thư của bạn.')
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Không thể gửi lại mã lúc này.'))
    } finally {
      setResending(false)
    }
  }

  // Gửi yêu cầu quên mật khẩu
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    if (!email) {
      setErrorMsg('Vui lòng nhập địa chỉ email.')
      return
    }

    setLoading(true)
    try {
      const res = await apiClient.post<{ message: string }>('/api/auth/forgot-password', { email })
      setSuccessMsg(res.data.message || 'Đã gửi hướng dẫn đặt lại mật khẩu vào email của bạn.')
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Không thể gửi yêu cầu đặt lại mật khẩu.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={overlayTransition}
        >
          <motion.div
            ref={dialogRef}
            className="max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto border-4 border-bauhaus-foreground bg-white p-6 shadow-hard"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            initial={{ opacity: 0, scale: shouldReduceMotion ? 1 : scale.dialog, filter: shouldReduceMotion ? 'none' : blur.surface }}
            animate={{ opacity: 1, scale: 1, filter: 'none' }}
            exit={{ opacity: 0, scale: shouldReduceMotion ? 1 : scale.action, filter: shouldReduceMotion ? 'none' : blur.surface }}
            transition={dialogTransition}
          >
        <div className="flex items-center justify-between border-b-2 border-bauhaus-foreground pb-3">
          <h2 id="auth-modal-title" className="text-xl font-bold text-bauhaus-foreground">
            {step === 'verify'
              ? 'Xác Thực Email'
              : step === 'forgot'
              ? 'Quên Mật Khẩu'
              : isLogin
              ? 'Đăng Nhập Tài Khoản'
              : 'Đăng Ký Học Viên'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng hộp thoại"
            className="border-2 border-bauhaus-foreground bg-bauhaus-red px-2 py-0.5 text-xs font-bold text-white shadow-hard"
          >
            ✕
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 border-2 border-bauhaus-foreground bg-red-100 p-2 text-xs font-bold text-bauhaus-foreground" role="alert">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="mt-3 border-2 border-bauhaus-foreground bg-green-100 p-2 text-xs font-bold text-green-800">
            {successMsg}
          </div>
        )}

        {/* ===== 1. BƯỚC NHẬP OTP ===== */}
        {step === 'verify' && (
          <>
            <form onSubmit={handleVerify} className="mt-4 space-y-3">
              <p className="text-xs text-bauhaus-foreground">
                Chúng tôi đã gửi mã xác nhận 6 số đến email:{' '}
                <span className="font-bold">{email}</span>. Mã có hiệu lực trong 10 phút.
              </p>

              <div>
                <label className="block text-xs font-bold text-bauhaus-foreground">
                  Mã xác thực (OTP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  autoFocus
                  className="mt-1 w-full border-2 border-bauhaus-foreground p-2 text-center text-2xl font-bold tracking-[8px] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-4 w-full border-2 border-bauhaus-foreground bg-bauhaus-blue py-2.5 font-bold text-white shadow-hard transition duration-200 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
              >
                {loading ? 'Đang kiểm tra...' : 'Xác Nhận'}
              </button>
            </form>

            <div className="mt-4 text-center text-xs">
              <span>Không nhận được mã? </span>
              <button
                type="button"
                onClick={handleResend}
                disabled={resending || cooldown > 0}
                className="font-bold underline disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline"
              >
                {resending
                  ? 'Đang gửi...'
                  : cooldown > 0
                  ? `Gửi lại mã (${cooldown}s)`
                  : 'Gửi lại mã'}
              </button>
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStep('auth')
                    setOtp('')
                    setErrorMsg('')
                    setSuccessMsg('')
                  }}
                  className="font-bold underline"
                >
                  ← Quay lại
                </button>
              </div>
            </div>
          </>
        )}

        {/* ===== 2. BƯỚC QUÊN MẬT KHẨU ===== */}
        {step === 'forgot' && (
          <>
            <form onSubmit={handleForgotPassword} className="mt-4 space-y-3">
              <p className="text-xs text-bauhaus-foreground">
                Nhập địa chỉ email đăng ký tài khoản của bạn. Hệ thống sẽ gửi một liên kết an toàn để đặt lại mật khẩu mới.
              </p>

              <div>
                <label className="block text-xs font-bold text-bauhaus-foreground">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@example.com"
                  autoFocus
                  className="mt-1 w-full border-2 border-bauhaus-foreground p-2 text-sm focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-4 w-full border-2 border-bauhaus-foreground bg-bauhaus-blue py-2.5 font-bold text-white shadow-hard transition duration-200 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
              >
                {loading ? 'Đang gửi email...' : 'Gửi Liên Kết Xác Nhận'}
              </button>
            </form>

            <div className="mt-4 text-center text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep('auth')
                  setIsLogin(true)
                  setErrorMsg('')
                  setSuccessMsg('')
                }}
                className="font-bold underline"
              >
                ← Quay lại Đăng nhập
              </button>
            </div>
          </>
        )}

        {/* ===== 3. BƯỚC ĐĂNG NHẬP / ĐĂNG KÝ ===== */}
        {step === 'auth' && (
          <>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              {!isLogin && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-bauhaus-foreground">Họ và Tên</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="mt-1 w-full border-2 border-bauhaus-foreground p-2 text-sm focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-bauhaus-foreground">Mục tiêu JLPT</label>
                    <select
                      value={targetLevel}
                      onChange={(e) => setTargetLevel(e.target.value)}
                      className="mt-1 w-full border-2 border-bauhaus-foreground p-2 text-sm focus:outline-none"
                    >
                      {['N5', 'N4', 'N3', 'N2', 'N1'].map((lvl) => (
                        <option key={lvl} value={lvl}>{lvl}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-bauhaus-foreground">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="mt-1 w-full border-2 border-bauhaus-foreground p-2 text-sm focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-bauhaus-foreground">Mật khẩu</label>
                  {isLogin && (
                    <button
                      type="button"
                      onClick={() => {
                        setStep('forgot')
                        setErrorMsg('')
                        setSuccessMsg('')
                      }}
                      className="text-xs font-bold text-bauhaus-blue underline hover:text-blue-800"
                    >
                      Quên mật khẩu?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full border-2 border-bauhaus-foreground p-2 text-sm focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-4 w-full border-2 border-bauhaus-foreground bg-bauhaus-blue py-2.5 font-bold text-white shadow-hard transition duration-200 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
              >
                {loading ? 'Đang xử lý...' : isLogin ? 'Đăng Nhập' : 'Tạo Tài Khoản'}
              </button>
            </form>

            <div className="mt-4 text-center text-xs">
              {isLogin ? (
                <span>
                  Chưa có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(false)
                      setErrorMsg('')
                      setSuccessMsg('')
                    }}
                    className="font-bold underline"
                  >
                    Đăng ký ngay
                  </button>
                </span>
              ) : (
                <span>
                  Đã có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(true)
                      setErrorMsg('')
                      setSuccessMsg('')
                    }}
                    className="font-bold underline"
                  >
                    Đăng nhập
                  </button>
                </span>
              )}
            </div>
          </>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
