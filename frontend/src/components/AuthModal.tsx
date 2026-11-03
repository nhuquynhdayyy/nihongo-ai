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

const getErrorMessage = (err: any, fallback: string, invalidCredentials = false): string => {
  if (!err?.response) return 'Không kết nối được. Kiểm tra mạng rồi thử lại.'
  if (err.response.status === 429) return 'Bạn đã thử quá nhiều lần. Hãy đợi vài phút.'
  if (err.response.status >= 500) return 'Có lỗi từ máy chủ. Vui lòng thử lại sau.'
  if (invalidCredentials && (err.response.status === 400 || err.response.status === 401)) return 'Email hoặc mật khẩu không đúng.'
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg
  return fallback
}

const PasswordVisibilityIcon = ({ hidden }: { hidden: boolean }) => hidden ? (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7M9.9 5.2A10.8 10.8 0 0 1 12 5c5.5 0 9 7 9 7a16.8 16.8 0 0 1-3.1 3.9M6.2 6.2C3.9 7.8 3 12 3 12s3.5 7 9 7a9.7 9.7 0 0 0 3.4-.6" />
  </svg>
) : (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
    <circle cx="12" cy="12" r="2.5" />
  </svg>
)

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
  const [showPassword, setShowPassword] = useState(false)
  const [capsLockOn, setCapsLockOn] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})
  const dialogRef = useRef<HTMLDivElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  useEffect(() => {
    if (!isOpen) return
    const focusableSelector = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]'
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusFirst = () => {
      const first = dialogRef.current?.querySelector<HTMLElement>('[data-auth-email]')
        ?? dialogRef.current?.querySelector<HTMLElement>(focusableSelector)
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
      if (returnFocusRef.current) window.requestAnimationFrame(() => returnFocusRef.current?.focus())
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
    setShowPassword(false)
    setCapsLockOn(false)
    setFieldErrors({})
    onClose()
  }

  const validateEmail = () => {
    if (!email.trim()) return 'Vui lòng nhập email.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Email không đúng định dạng.'
    return ''
  }

  const validateAuthFields = () => {
    const nextErrors: { email?: string; password?: string } = {}
    const emailError = validateEmail()
    if (emailError) nextErrors.email = emailError
    if (!password) nextErrors.password = 'Vui lòng nhập mật khẩu.'
    setFieldErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handlePasswordKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(event.getModifierState('CapsLock'))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    setFieldErrors({})
    if (isLogin && !validateAuthFields()) return
    if (!isLogin) {
      const emailError = validateEmail()
      if (emailError) {
        setFieldErrors({ email: emailError })
        return
      }
      if (password.length < 8) {
        setFieldErrors({ password: 'Mật khẩu phải có ít nhất 8 ký tự.' })
        return
      }
    }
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
        setErrorMsg(getErrorMessage(err, 'Có lỗi từ máy chủ. Vui lòng thử lại sau.', isLogin))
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

    const emailError = validateEmail()
    if (emailError) {
      setFieldErrors({ email: emailError })
      return
    }

    setLoading(true)
    try {
      await apiClient.post<{ message: string }>('/api/auth/forgot-password', { email })
      setSuccessMsg('Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu.')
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
            className="min-h-10 min-w-10 border-2 border-bauhaus-foreground bg-bauhaus-red px-2 py-1 text-base font-bold text-white shadow-hard focus:outline-none focus-visible:ring-2 focus-visible:ring-bauhaus-blue"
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
                <label htmlFor="auth-email" className="block text-xs font-bold text-bauhaus-foreground">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  inputMode="email"
                  autoComplete="email"
                  data-auth-email
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setFieldErrors((current) => ({ ...current, email: undefined })) }}
                  placeholder="user@example.com"
                  autoFocus
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                  className={`mt-1 w-full border-2 p-2 text-sm focus:outline-none ${fieldErrors.email ? 'border-red-700' : 'border-bauhaus-foreground'}`}
                />
                {fieldErrors.email && <p id="auth-email-error" className="mt-1 text-xs font-bold text-red-700">{fieldErrors.email}</p>}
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
                <label htmlFor="auth-email" className="block text-xs font-bold text-bauhaus-foreground">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  inputMode="email"
                  autoComplete="email"
                  data-auth-email
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setFieldErrors((current) => ({ ...current, email: undefined })) }}
                  placeholder="user@example.com"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                  className={`mt-1 w-full border-2 p-2 text-sm focus:outline-none ${fieldErrors.email ? 'border-red-700' : 'border-bauhaus-foreground'}`}
                />
                {fieldErrors.email && <p id="auth-email-error" className="mt-1 text-xs font-bold text-red-700">{fieldErrors.email}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-password" className="block text-xs font-bold text-bauhaus-foreground">Mật khẩu</label>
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
                <div className="relative mt-1">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setFieldErrors((current) => ({ ...current, password: undefined })) }}
                    onKeyDown={handlePasswordKey}
                    onKeyUp={handlePasswordKey}
                    placeholder="••••••••"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'auth-password-error' : capsLockOn ? 'auth-caps-lock' : undefined}
                    className={`w-full border-2 p-2 pr-24 text-sm focus:outline-none ${fieldErrors.password ? 'border-red-700' : 'border-bauhaus-foreground'}`}
                  />
                  <button type="button" className="absolute inset-y-0 right-0 min-h-10 min-w-12 px-2 text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-bauhaus-blue" aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}><PasswordVisibilityIcon hidden={showPassword} /></button>
                </div>
                {capsLockOn && <p id="auth-caps-lock" className="mt-1 text-xs font-bold text-amber-700" role="status">Caps Lock đang bật.</p>}
                {fieldErrors.password && <p id="auth-password-error" className="mt-1 text-xs font-bold text-red-700">{fieldErrors.password}</p>}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-4 w-full border-2 border-bauhaus-foreground bg-bauhaus-blue py-2.5 font-bold text-white shadow-hard transition duration-200 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
              >
                {loading ? (isLogin ? 'Đang đăng nhập...' : 'Đang đăng ký...') : isLogin ? 'Đăng Nhập' : 'Tạo Tài Khoản'}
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
