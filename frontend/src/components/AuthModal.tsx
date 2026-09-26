import React, { useState } from 'react'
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

export default function AuthModal({ isOpen, onClose, onAuthSuccess }: AuthModalProps) {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [targetLevel, setTargetLevel] = useState('N3')
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)

  if (!isOpen) return null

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
        onClose()
      } else {
        // Đăng ký tài khoản
        await apiClient.post('/api/auth/register', {
          email,
          password,
          full_name: fullName,
          target_level: targetLevel,
          role: 'user',
        })

        // Đăng ký xong tự động chuyển sang form Đăng nhập
        setIsLogin(true)
        setErrorMsg('Đăng ký thành công! Vui lòng nhập mật khẩu để đăng nhập.')
      }
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      setErrorMsg(typeof detail === 'string' ? detail : 'Thao tác thất bại. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md border-4 border-bauhaus-foreground bg-white p-6 shadow-hard">
        <div className="flex items-center justify-between border-b-2 border-bauhaus-foreground pb-3">
          <h2 className="text-xl font-bold text-bauhaus-foreground">
            {isLogin ? 'Đăng Nhập Tài Khoản' : 'Đăng Ký Học Viên'}
          </h2>
          <button
            type="button"
            onClick={onClose}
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
      </div>
    </div>
  )
}