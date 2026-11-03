import React, { useState } from 'react'
import { apiClient } from '../lib/apiClient'

const getErrorMessage = (err: any, fallback: string): string => {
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

export default function ResetPasswordScreen() {
  // Lấy token trực tiếp từ URL query params (?token=...) bằng Web API có sẵn
  const searchParams = new URLSearchParams(window.location.search)
  const token = searchParams.get('token') || ''

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [success, setSuccess] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [capsLockOn, setCapsLockOn] = useState(false)

  const navigateToHome = () => {
    window.location.href = '/'
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')

    if (!token) {
      setErrorMsg('Mã xác thực không hợp lệ hoặc đường dẫn bị thiếu token.')
      return
    }

    if (newPassword.length < 8) {
      setErrorMsg('Mật khẩu mới phải có ít nhất 8 ký tự.')
      return
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Xác nhận mật khẩu không trùng khớp.')
      return
    }

    setLoading(true)
    try {
      await apiClient.post('/api/auth/reset-password', {
        token,
        new_password: newPassword,
      })
      setSuccess(true)
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Không thể đặt lại mật khẩu. Liên kết có thể đã hết hạn.'))
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(event.getModifierState('CapsLock'))
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="w-full max-w-md border-4 border-bauhaus-foreground bg-white p-6 shadow-hard">
        <div className="border-b-2 border-bauhaus-foreground pb-3 text-center">
          <h1 className="text-2xl font-bold uppercase tracking-wider text-bauhaus-foreground">
            Đặt Lại Mật Khẩu
          </h1>
          <p className="mt-1 text-xs text-gray-600">
            Tạo mật khẩu mới cho tài khoản của bạn
          </p>
        </div>

        {errorMsg && (
          <div className="mt-4 border-2 border-red-700 bg-red-100 p-3 text-xs font-bold text-red-800" role="alert">
            {errorMsg}
          </div>
        )}

        {success ? (
          <div className="mt-6 text-center space-y-4">
            <div className="border-2 border-bauhaus-foreground bg-green-100 p-4 text-sm font-bold text-green-800">
              🎉 Đặt lại mật khẩu thành công!
            </div>
            <p className="text-xs text-gray-600">
              Mật khẩu mới đã được cập nhật. Bạn có thể quay về trang chủ để đăng nhập ngay bây giờ.
            </p>
            <button
              type="button"
              onClick={navigateToHome}
              className="w-full border-2 border-bauhaus-foreground bg-bauhaus-blue py-2.5 font-bold text-white shadow-hard transition duration-200 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              Về Trang Chủ Đăng Nhập
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {!token && (
              <div className="border-2 border-bauhaus-foreground bg-yellow-100 p-2 text-xs font-bold text-yellow-800">
                ⚠️ Không tìm thấy mã xác thực (token) trong đường dẫn.
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-bauhaus-foreground">
                Mật khẩu mới (tối thiểu 8 ký tự)
              </label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  onKeyDown={handlePasswordKey}
                  onKeyUp={handlePasswordKey}
                  placeholder="••••••••"
                  className="w-full border-2 border-bauhaus-foreground p-2.5 pr-24 text-sm focus:outline-none"
                />
                <button type="button" className="absolute inset-y-0 right-0 min-h-10 min-w-12 px-2 text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-bauhaus-blue" aria-label={showPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}><PasswordVisibilityIcon hidden={showPassword} /></button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-bauhaus-foreground">
                Nhập lại mật khẩu mới
              </label>
              <div className="relative mt-1">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onKeyDown={handlePasswordKey}
                  onKeyUp={handlePasswordKey}
                  placeholder="••••••••"
                  className="w-full border-2 border-bauhaus-foreground p-2.5 pr-24 text-sm focus:outline-none"
                />
                <button type="button" className="absolute inset-y-0 right-0 min-h-10 min-w-12 px-2 text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-bauhaus-blue" aria-label={showConfirmPassword ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'} aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword((value) => !value)}><PasswordVisibilityIcon hidden={showConfirmPassword} /></button>
              </div>
              {capsLockOn && <p className="text-xs font-bold text-amber-700" role="status">Caps Lock đang bật.</p>}
            </div>

            <button
              type="submit"
              disabled={loading || !token}
              className="mt-4 w-full border-2 border-bauhaus-foreground bg-bauhaus-blue py-2.5 font-bold text-white shadow-hard transition duration-200 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
            >
              {loading ? 'Đang cập nhật...' : 'Cập Nhật Mật Khẩu'}
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={navigateToHome}
                className="text-xs font-bold underline text-gray-700"
              >
                ← Hủy và về trang chủ
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
