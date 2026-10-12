import React, { useEffect, useState } from 'react' // [SỬA] thêm useEffect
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
  onAuthSuccess: (user: UserProfile) => void
}

const OTP_RESEND_COOLDOWN = 60 // [MỚI] khớp với cooldown 60s ở backend

// [MỚI] Lấy thông báo lỗi từ FastAPI (detail có thể là string hoặc mảng lỗi 422)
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
  const [loading, setLoading] = useState(false)

  // [MỚI] State cho bước xác thực OTP
  const [step, setStep] = useState<'auth' | 'verify'>('auth')
  const [otp, setOtp] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [resending, setResending] = useState(false)

  // [MỚI] Đếm ngược thời gian chờ gửi lại mã
  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  if (!isOpen) return null

  // [MỚI] Đóng modal và reset về trạng thái ban đầu
  const handleClose = () => {
    setStep('auth')
    setOtp('')
    setCooldown(0)
    setErrorMsg('')
    onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setLoading(true)

    try {
      if (isLogin) {
        // FastAPI OAuth2PasswordRequestForm yêu cầu định dạng form-urlencoded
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
        onAuthSuccess(res.data.user)
        handleClose() // [SỬA] dùng handleClose thay onClose để reset state
      } else {
        // Đăng ký tài khoản
        await apiClient.post('/api/auth/register', {
          email,
          password,
          full_name: fullName,
          target_level: targetLevel,
        })

        // [SỬA] Đăng ký xong -> chuyển sang bước nhập OTP (thay vì về form đăng nhập)
        setOtp('')
        setCooldown(OTP_RESEND_COOLDOWN) // OTP vừa được gửi lúc đăng ký
        setStep('verify')
      }
    } catch (err: any) {
      // [MỚI] Đăng nhập bị chặn vì chưa xác thực email -> gửi OTP mới và mở bước nhập mã
      if (isLogin && err?.response?.status === 403) {
        try {
          await apiClient.post('/api/auth/resend-otp', { email })
        } catch {
          // Nếu bị cooldown (429) thì mã cũ vẫn còn hiệu lực, bỏ qua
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

  // [MỚI] Gửi mã OTP để xác thực email
  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')

    if (otp.length !== 6) {
      setErrorMsg('Vui lòng nhập đủ 6 chữ số mã xác thực.')
      return
    }

    setLoading(true)
    try {
      await apiClient.post('/api/auth/verify-email', { email, otp })

      // Xác thực xong -> quay về form Đăng nhập (email và mật khẩu vẫn còn sẵn)
      setStep('auth')
      setIsLogin(true)
      setOtp('')
      setCooldown(0)
      setErrorMsg('Xác thực thành công! Vui lòng bấm Đăng Nhập.')
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Mã xác thực không hợp lệ hoặc đã hết hạn.'))
    } finally {
      setLoading(false)
    }
  }

  // [MỚI] Gửi lại mã OTP
  const handleResend = async () => {
    setErrorMsg('')
    setResending(true)
    try {
      await apiClient.post('/api/auth/resend-otp', { email })
      setCooldown(OTP_RESEND_COOLDOWN)
      setErrorMsg('Đã gửi lại mã OTP mới vào hộp thư của bạn.')
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Không thể gửi lại mã lúc này.'))
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md border-4 border-bauhaus-foreground bg-white p-6 shadow-hard">
        <div className="flex items-center justify-between border-b-2 border-bauhaus-foreground pb-3">
          <h2 className="text-xl font-bold text-bauhaus-foreground">
            {step === 'verify'
              ? 'Xác Thực Email' // [SỬA]
              : isLogin
              ? 'Đăng Nhập Tài Khoản'
              : 'Đăng Ký Học Viên'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="border-2 border-bauhaus-foreground bg-bauhaus-red px-2 py-0.5 text-xs font-bold text-white shadow-hard"
          >
            ✕
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 border-2 border-bauhaus-foreground bg-yellow-100 p-2 text-xs font-bold text-bauhaus-foreground">
            {errorMsg}
          </div>
        )}

        {/* [MỚI] ===== BƯỚC NHẬP OTP ===== */}
        {step === 'verify' ? (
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
                  }}
                  className="font-bold underline"
                >
                  ← Quay lại
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* ===== BƯỚC ĐĂNG NHẬP / ĐĂNG KÝ (giữ nguyên như cũ) ===== */}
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
                <label className="block text-xs font-bold text-bauhaus-foreground">Mật khẩu</label>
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
      </div>
    </div>
  )
}