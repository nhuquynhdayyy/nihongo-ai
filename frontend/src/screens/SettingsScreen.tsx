import { useEffect, useState, type FormEvent } from 'react'

import Card from '../components/Card'
import Button from '../components/Button'
import type { UserProfile } from '../components/AuthModal'
import { apiClient } from '../lib/apiClient'

type Level = 'N1' | 'N2' | 'N3' | 'N4' | 'N5'
const levels: Level[] = ['N5', 'N4', 'N3', 'N2', 'N1']

function getErrorMessage(error: any) {
  if (!error?.response) return 'Không kết nối được. Kiểm tra mạng rồi thử lại.'
  if (error.response.status === 429) return 'Bạn đã thử quá nhiều lần. Hãy đợi vài phút.'
  if (error.response.status >= 500) return 'Có lỗi từ máy chủ. Vui lòng thử lại sau.'
  return error.response.data?.detail || 'Không thể cập nhật cài đặt.'
}

function VisibilityButton({ visible, onClick, label }: { visible: boolean; onClick: () => void; label: string }) {
  return <button type="button" onClick={onClick} aria-label={`${visible ? 'Ẩn' : 'Hiện'} ${label}`} aria-pressed={visible} className="absolute inset-y-0 right-0 min-h-11 min-w-14 px-2 text-xs font-black underline focus:outline-none focus-visible:ring-2 focus-visible:ring-bauhaus-blue">{visible ? 'Ẩn' : 'Hiện'}</button>
}

export default function SettingsScreen({ currentUser, onProfileUpdated }: { currentUser: UserProfile; onProfileUpdated: (user: UserProfile) => void }) {
  const [level, setLevel] = useState<Level>((currentUser.target_level as Level) || 'N3')
  const [fullName, setFullName] = useState(currentUser.full_name || '')
  const [savingName, setSavingName] = useState(false)
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showOld, setShowOld] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [savingLevel, setSavingLevel] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => { document.title = 'Cài đặt · NihonGo AI' }, [])

  const saveLevel = async () => {
    setSavingLevel(true); setError(''); setMessage('')
    try {
      const { data } = await apiClient.patch<UserProfile>('/api/auth/profile', { target_level: level })
      localStorage.setItem('user_profile', JSON.stringify(data)); onProfileUpdated(data); setMessage('Đã cập nhật mục tiêu học tập.')
    } catch (err) { setError(getErrorMessage(err)) } finally { setSavingLevel(false) }
  }

  const saveName = async () => {
    setError(''); setMessage('')
    if (!fullName.trim()) return setError('Vui lòng nhập họ và tên.')
    setSavingName(true)
    try {
      const { data } = await apiClient.patch<UserProfile>('/api/auth/profile', { full_name: fullName.trim() })
      localStorage.setItem('user_profile', JSON.stringify(data)); onProfileUpdated(data); setFullName(data.full_name || ''); setMessage('Đã cập nhật họ tên.')
    } catch (err) { setError(getErrorMessage(err)) } finally { setSavingName(false) }
  }

  const changePassword = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setMessage('')
    if (!oldPassword) return setError('Vui lòng nhập mật khẩu hiện tại.')
    if (newPassword.length < 8) return setError('Mật khẩu mới phải có ít nhất 8 ký tự.')
    if (newPassword === oldPassword) return setError('Mật khẩu mới phải khác mật khẩu hiện tại.')
    if (newPassword !== confirmPassword) return setError('Mật khẩu xác nhận chưa khớp.')
    setChangingPassword(true)
    try {
      await apiClient.post('/api/auth/change-password', { current_password: oldPassword, new_password: newPassword })
      setOldPassword(''); setNewPassword(''); setConfirmPassword(''); setMessage('Đổi mật khẩu thành công.')
    } catch (err) { setError(getErrorMessage(err)) } finally { setChangingPassword(false) }
  }

  return <section className="settings-page space-y-6 pb-28">
    <header className="border-4 border-bauhaus-foreground bg-bauhaus-blue p-5 text-bauhaus-foreground shadow-hard-lg md:p-7"><p className="text-xs font-black uppercase tracking-[.2em]">NihonGo AI</p><h2 className="mt-2 text-3xl font-black">Cài đặt</h2><p className="mt-2 font-bold">Quản lý tài khoản, mục tiêu và bảo mật.</p></header>
    <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <nav className="settings-nav flex gap-2 overflow-x-auto lg:block lg:space-y-2" aria-label="Mục cài đặt"><a href="#account" className="settings-nav-link">Tài khoản</a><a href="#learning-goal" className="settings-nav-link">Mục tiêu học</a><a href="#security" className="settings-nav-link">Bảo mật</a></nav>
      <div className="space-y-6">
        <Card id="account" className="scroll-mt-6 p-5 md:p-6"><p className="text-xs font-black uppercase tracking-widest text-bauhaus-blue">Tài khoản</p><h3 className="mt-1 text-2xl font-black">Thông tin tài khoản</h3><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="grid gap-1 text-sm font-black" htmlFor="settings-full-name">Họ và tên<input id="settings-full-name" value={fullName} maxLength={255} autoComplete="name" onChange={(event) => setFullName(event.target.value)} className="min-h-11 border-2 border-bauhaus-foreground bg-white px-3" /></label><label className="grid gap-1 text-sm font-black" htmlFor="settings-email">Email<input id="settings-email" value={currentUser.email} readOnly className="min-h-11 border-2 border-bauhaus-foreground bg-bauhaus-muted px-3" /></label></div><Button type="button" className="mt-4" disabled={savingName} onClick={saveName}>{savingName ? 'Đang lưu...' : 'Lưu họ tên'}</Button></Card>
        <Card id="learning-goal" className="scroll-mt-6 p-5 md:p-6"><p className="text-xs font-black uppercase tracking-widest text-bauhaus-red">Mục tiêu học</p><h3 className="mt-1 text-2xl font-black">Chọn cấp độ JLPT</h3><div className="mt-5 flex flex-col gap-3 sm:flex-row"><label className="sr-only" htmlFor="settings-level">Cấp độ mục tiêu</label><select id="settings-level" value={level} onChange={(event) => setLevel(event.target.value as Level)} className="min-h-11 flex-1 border-2 border-bauhaus-foreground bg-white px-3 font-black">{levels.map((item) => <option key={item}>{item}</option>)}</select><Button type="button" disabled={savingLevel} onClick={saveLevel}>{savingLevel ? 'Đang lưu...' : 'Lưu mục tiêu'}</Button></div></Card>
        <Card id="security" className="scroll-mt-6 p-5 md:p-6"><p className="text-xs font-black uppercase tracking-widest text-bauhaus-red">Bảo mật</p><h3 className="mt-1 text-2xl font-black">Đổi mật khẩu</h3><form className="mt-5 space-y-4" onSubmit={changePassword}>{[[oldPassword, setOldPassword, showOld, setShowOld, 'Mật khẩu hiện tại', 'current-password'], [newPassword, setNewPassword, showNew, setShowNew, 'Mật khẩu mới', 'new-password'], [confirmPassword, setConfirmPassword, showConfirm, setShowConfirm, 'Nhập lại mật khẩu mới', 'new-password']].map(([value, setter, visible, visibilitySetter, label, autocomplete], index) => { const id = `settings-password-${index}`; return <label key={id} className="grid gap-1 text-sm font-black" htmlFor={id}>{label as string}<span className="relative"><input id={id} required minLength={index > 0 ? 8 : undefined} type={visible ? 'text' : 'password'} autoComplete={autocomplete as string} value={value as string} onChange={(event) => (setter as (value: string) => void)(event.target.value)} className="min-h-11 w-full border-2 border-bauhaus-foreground px-3 pr-16 focus:outline-none focus-visible:ring-2 focus-visible:ring-bauhaus-blue" /><VisibilityButton visible={visible as boolean} onClick={() => (visibilitySetter as (value: boolean) => void)(!(visible as boolean))} label={label as string} /></span></label>})}<Button type="submit" disabled={changingPassword} variant="secondary" className="w-full">{changingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}</Button></form></Card>
        {(error || message) && <div role={error ? 'alert' : 'status'} className={error ? 'border-2 border-red-700 bg-red-100 p-3 font-bold text-red-800' : 'border-2 border-green-700 bg-green-100 p-3 font-bold text-green-800'}>{error || message}</div>}
      </div>
    </div>
  </section>
}
