import { useEffect, useMemo, useState, type FormEvent } from 'react'

import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import Toast from '../components/Toast'
import { apiClient } from '../lib/apiClient'
import type { UserProfile } from '../components/AuthModal'
import ProgressOverview from '../components/ProgressOverview'

type Level = 'N1' | 'N2' | 'N3' | 'N4' | 'N5'

interface SubmissionHistory {
  id: string
  exam_type: 'vocab' | 'grammar' | 'reading'
  total_questions: number
  correct_count: number
  score: number
  duration_seconds: number
  submitted_at: string
}

interface ProfileData extends UserProfile {
  submissions: SubmissionHistory[]
}

interface ProfileScreenProps {
  view?: 'progress' | 'account'
  currentUser: UserProfile
  onProfileUpdated: (user: UserProfile) => void
}

const levelOptions: Level[] = ['N5', 'N4', 'N3', 'N2', 'N1']
const examTypeLabels: Record<SubmissionHistory['exam_type'], string> = {
  vocab: 'Từ vựng',
  grammar: 'Ngữ pháp',
  reading: 'Đọc hiểu',
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatDuration(seconds: number) {
  if (seconds < 60) return `${seconds}s`
  return `${Math.floor(seconds / 60)}p ${seconds % 60}s`
}

const ITEMS_PER_PAGE = 8

export default function ProfileScreen({ view = 'account', currentUser, onProfileUpdated }: ProfileScreenProps) {
  const [currentPage, setCurrentPage] = useState(1)
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [targetLevel, setTargetLevel] = useState<Level>((currentUser.target_level as Level) || 'N3')
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingLevel, setSavingLevel] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    apiClient.get<ProfileData>('/api/auth/profile')
      .then(({ data }) => {
        if (cancelled) return
        setProfile(data)
        setTargetLevel((data.target_level as Level) || 'N3')
      })
      .catch((err) => {
        if (!cancelled) setError(err?.response?.data?.detail || 'Không thể tải hồ sơ cá nhân.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const submissions = profile?.submissions ?? []
  const totalPages = Math.ceil(submissions.length / ITEMS_PER_PAGE)
  const paginatedSubmissions = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
    return submissions.slice(startIndex, startIndex + ITEMS_PER_PAGE)
  }, [submissions, currentPage])
  
  const averageScore = useMemo(() => (
    submissions.length
      ? Math.round(submissions.reduce((total, item) => total + item.score, 0) / submissions.length)
      : 0
  ), [submissions])

  const showSuccess = (message: string) => {
    setError('')
    setSuccess(message)
  }

  const handleLevelSave = async () => {
    setSavingLevel(true)
    setError('')
    try {
      const { data } = await apiClient.patch<UserProfile>('/api/auth/profile', { target_level: targetLevel })
      setProfile((current) => current ? { ...current, ...data } : current)
      localStorage.setItem('user_profile', JSON.stringify(data))
      onProfileUpdated(data)
      showSuccess('Đã cập nhật mục tiêu học tập.')
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Không thể cập nhật mục tiêu học tập.')
    } finally {
      setSavingLevel(false)
    }
  }

  const handlePasswordChange = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận chưa khớp.')
      return
    }
    setChangingPassword(true)
    try {
      await apiClient.post('/api/auth/change-password', {
        current_password: oldPassword,
        new_password: newPassword,
      })
      setOldPassword('')
      setNewPassword('')
      setConfirmPassword('')
      showSuccess('Đổi mật khẩu thành công.')
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Không thể đổi mật khẩu.')
    } finally {
      setChangingPassword(false)
    }
  }

  if (loading) {
    return <div role="status" className="border-4 border-bauhaus-foreground bg-white p-8 text-center font-bold shadow-hard-lg">Đang tải hồ sơ...</div>
  }

  if (view === 'progress') {
    return (
      <section className="nihongo-dashboard space-y-5">
        {error && <Toast message={error} onClose={() => setError('')} />}
        <ProgressOverview />
      </section>
    )
  }

  return (
    <section className="space-y-6">
      <div className="relative overflow-hidden border-4 border-bauhaus-foreground bg-bauhaus-blue p-6 text-white shadow-hard-lg md:p-8">
        <div className="absolute -right-8 -top-12 h-40 w-40 rotate-12 border-8 border-bauhaus-yellow bg-bauhaus-red" aria-hidden="true" />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.25em] text-bauhaus-yellow">Hồ sơ học tập</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight md:text-4xl">Xin chào, {profile?.full_name || currentUser.email}</h2>
            <p className="mt-2 max-w-xl text-sm font-medium text-blue-100">Theo dõi mục tiêu JLPT, thành tích và hành trình tiến bộ của bạn tại NihonGo AI.</p>
          </div>
          <Badge color="yellow">Mục tiêu {profile?.target_level || targetLevel}</Badge>
        </div>
      </div>

      {error && <Toast message={error} onClose={() => setError('')} />}
      {success && <Toast message={success} onClose={() => setSuccess('')} />}

      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="p-5 md:p-6">
          <div className="flex items-start justify-between gap-3 border-b-2 border-bauhaus-foreground pb-4">
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-bauhaus-blue">Thông tin cá nhân</p>
              <h3 className="mt-1 text-2xl font-black">Account identity</h3>
            </div>
            <div className="flex h-12 w-12 items-center justify-center border-2 border-bauhaus-foreground bg-bauhaus-yellow text-xl font-black shadow-hard" aria-hidden="true">
              {(profile?.full_name || currentUser.email).charAt(0).toUpperCase()}
            </div>
          </div>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="border-2 border-bauhaus-foreground bg-bauhaus-muted p-3">
              <dt className="text-xs font-black uppercase text-gray-600">Họ và tên</dt>
              <dd className="mt-1 break-words font-bold">{profile?.full_name || 'Chưa cập nhật'}</dd>
            </div>
            <div className="border-2 border-bauhaus-foreground bg-bauhaus-muted p-3">
              <dt className="text-xs font-black uppercase text-gray-600">Email</dt>
              <dd className="mt-1 break-words font-bold">{profile?.email || currentUser.email}</dd>
            </div>
          </dl>

          <div className="mt-5 border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
            <label htmlFor="profile-target-level" className="text-sm font-black uppercase">Cấp độ mục tiêu</label>
            <p className="mt-1 text-sm text-gray-600">NihonGo AI sẽ dùng cấp độ này để gợi ý nội dung luyện tập.</p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <select
                id="profile-target-level"
                value={targetLevel}
                onChange={(event) => setTargetLevel(event.target.value as Level)}
                className="h-11 flex-1 border-2 border-bauhaus-foreground bg-white px-3 font-black"
              >
                {levelOptions.map((level) => <option key={level}>{level}</option>)}
              </select>
              <Button type="button" disabled={savingLevel} onClick={handleLevelSave}>
                {savingLevel ? 'Đang lưu...' : 'Lưu mục tiêu'}
              </Button>
            </div>
          </div>
        </Card>

        <Card className="p-5 md:p-6">
          <div className="border-b-2 border-bauhaus-foreground pb-4">
            <p className="text-xs font-black uppercase tracking-widest text-bauhaus-red">Bảo mật</p>
            <h3 className="mt-1 text-2xl font-black">Đổi mật khẩu</h3>
          </div>
          <form className="mt-5 space-y-3" onSubmit={handlePasswordChange}>
            <label className="grid gap-1 text-sm font-bold">Mật khẩu hiện tại<input required type="password" value={oldPassword} onChange={(event) => setOldPassword(event.target.value)} className="h-11 border-2 border-bauhaus-foreground px-3" /></label>
            <label className="grid gap-1 text-sm font-bold">Mật khẩu mới<input required minLength={8} type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="h-11 border-2 border-bauhaus-foreground px-3" /></label>
            <label className="grid gap-1 text-sm font-bold">Nhập lại mật khẩu mới<input required minLength={8} type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="h-11 border-2 border-bauhaus-foreground px-3" /></label>
            <Button type="submit" disabled={changingPassword} variant="secondary" className="mt-2 w-full">
              {changingPassword ? 'Đang cập nhật...' : 'Xác nhận đổi mật khẩu'}
            </Button>
          </form>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-bauhaus-yellow p-4"><p className="text-xs font-black uppercase">Tổng lần làm bài</p><p className="mt-1 text-4xl font-black">{submissions.length}</p></Card>
        <Card className="bg-bauhaus-blue p-4 text-white"><p className="text-xs font-black uppercase text-blue-100">Điểm trung bình</p><p className="mt-1 text-4xl font-black">{averageScore}<span className="text-lg">%</span></p></Card>
        <Card className="bg-white p-4"><p className="text-xs font-black uppercase">Cấp độ hiện tại</p><p className="mt-1 text-4xl font-black text-bauhaus-red">{profile?.target_level || targetLevel}</p></Card>
      </div>

      <Card className="overflow-hidden p-0">
        <div className="flex flex-col gap-2 border-b-4 border-bauhaus-foreground bg-white p-5 sm:flex-row sm:items-end sm:justify-between md:p-6">
          <div><p className="text-xs font-black uppercase tracking-widest text-bauhaus-blue">Progress archive</p><h3 className="mt-1 text-2xl font-black">Lịch sử làm bài</h3></div>
          <p className="text-sm font-bold text-gray-600">Dữ liệu được lấy từ exam_submissions</p>
        </div>
        {submissions.length === 0 ? (
          <div className="p-8 text-center"><p className="text-lg font-black">Chưa có lần nộp bài nào</p><p className="mt-1 text-sm text-gray-600">Bắt đầu luyện tập để ghi lại tiến bộ của bạn.</p></div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-bauhaus-foreground text-white"><tr><th className="px-5 py-3 font-black uppercase">Ngày làm</th><th className="px-5 py-3 font-black uppercase">Dạng đề</th><th className="px-5 py-3 font-black uppercase">Kết quả</th><th className="px-5 py-3 font-black uppercase">Điểm</th><th className="px-5 py-3 font-black uppercase">Thời gian</th></tr></thead>
                <tbody>
                  {paginatedSubmissions.map((submission) => ( // 👈 Đổi thành paginatedSubmissions
                    <tr key={submission.id} className="border-b-2 border-gray-200 odd:bg-white even:bg-bauhaus-muted/50">
                      <td className="px-5 py-4 font-bold">{formatDate(submission.submitted_at)}</td>
                      <td className="px-5 py-4"><Badge color={submission.exam_type === 'reading' ? 'blue' : submission.exam_type === 'grammar' ? 'red' : 'yellow'}>{examTypeLabels[submission.exam_type]}</Badge></td>
                      <td className="px-5 py-4 font-bold">{submission.correct_count}/{submission.total_questions} câu đúng</td>
                      <td className="px-5 py-4 text-lg font-black text-bauhaus-blue">{submission.score}%</td>
                      <td className="px-5 py-4 font-bold">{formatDuration(submission.duration_seconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 👈 THANH PHÂN TRANG (PAGINATION CONTROLS) */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t-2 border-bauhaus-foreground bg-bauhaus-muted p-4">
                <p className="text-xs font-bold text-gray-600">
                  Hiển thị {(currentPage - 1) * ITEMS_PER_PAGE + 1} - {Math.min(currentPage * ITEMS_PER_PAGE, submissions.length)} trong tổng số {submissions.length} lượt làm bài
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                    className="border-2 border-bauhaus-foreground bg-white px-3 py-1 text-xs font-black shadow-hard hover:bg-gray-100 disabled:opacity-40"
                  >
                    ◀ Trang trước
                  </button>
                  <span className="text-xs font-black px-2">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                    className="border-2 border-bauhaus-foreground bg-white px-3 py-1 text-xs font-black shadow-hard hover:bg-gray-100 disabled:opacity-40"
                  >
                    Trang sau ▶
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </section>
  )
}
