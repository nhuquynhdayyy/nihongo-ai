import { useEffect, useMemo, useState } from 'react'
import Badge from '../components/Badge'
import Card from '../components/Card'
import type { UserProfile } from '../components/AuthModal'
import { apiClient } from '../lib/apiClient'

type ExamType = 'vocab' | 'grammar' | 'reading' | 'mixed'
interface Submission { id: string; exam_type: ExamType; total_questions: number; correct_count: number; score: number; duration_seconds: number; submitted_at: string }
interface ProfileData extends UserProfile { submissions: Submission[] }
const labels: Record<ExamType, string> = { vocab: 'Từ vựng', grammar: 'Ngữ pháp', reading: 'Đọc hiểu', mixed: 'Tổng hợp' }
const pageSize = 8

const date = (value: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
const duration = (seconds: number) => seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}p ${seconds % 60}s`

export default function ProfileScreen({ currentUser }: { view?: 'progress' | 'account'; currentUser: UserProfile; onProfileUpdated?: (user: UserProfile) => void }) {
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [filter, setFilter] = useState<'all' | ExamType>('all')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => { let cancelled = false; apiClient.get<ProfileData>('/api/auth/profile').then(({ data }) => { if (!cancelled) setProfile(data) }).catch((err) => { if (!cancelled) setError(err?.response?.data?.detail || 'Không thể tải hồ sơ cá nhân.') }).finally(() => { if (!cancelled) setLoading(false) }); return () => { cancelled = true } }, [])
  const submissions = profile?.submissions ?? []
  const filtered = useMemo(() => filter === 'all' ? submissions : submissions.filter((item) => item.exam_type === filter), [filter, submissions])
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize)
  const average = submissions.length ? Math.round(submissions.reduce((sum, item) => sum + item.score, 0) / submissions.length) : 0
  const level = profile?.target_level || currentUser.target_level || 'N3'
  useEffect(() => { setPage(1) }, [filter])
  if (loading) return <div role="status" className="border-4 border-bauhaus-foreground bg-white p-8 text-center font-bold shadow-hard-lg">Đang tải hồ sơ...</div>
  if (error) return <div role="alert" className="border-4 border-red-700 bg-red-100 p-6 font-bold text-red-800 shadow-hard-lg">{error}</div>
  return <section className="profile-view space-y-6 pb-28">
    <header className="border-4 border-bauhaus-foreground bg-bauhaus-blue p-5 text-bauhaus-foreground shadow-hard-lg md:p-7"><p className="text-xs font-black uppercase tracking-[.2em]">Hồ sơ học tập</p><h2 className="mt-2 text-3xl font-black md:text-4xl">Xin chào, {profile?.full_name || currentUser.email}</h2><p className="mt-2 font-bold">Theo dõi thành tích và lịch sử học tập của bạn tại NihonGo AI.</p><div className="mt-4 flex flex-wrap items-center gap-3"><Badge color="yellow">Mục tiêu {level}</Badge><a href="/settings#learning-goal" className="font-black underline focus:outline-none focus-visible:ring-2 focus-visible:ring-bauhaus-foreground">Đổi mục tiêu trong Cài đặt</a></div></header>
    <div className="grid gap-4 sm:grid-cols-3"><Card className="bg-bauhaus-yellow p-4"><p className="text-xs font-black uppercase">Tổng lần làm bài</p><p className="mt-1 text-4xl font-black">{submissions.length}</p></Card><Card className="bg-bauhaus-blue p-4 text-bauhaus-foreground"><p className="text-xs font-black uppercase">Điểm trung bình</p><p className="mt-1 text-4xl font-black">{Number((average / 10).toFixed(1))}<span className="text-lg">/10</span></p></Card><Card className="bg-white p-4"><p className="text-xs font-black uppercase">Cấp độ hiện tại</p><p className="mt-1 text-4xl font-black text-bauhaus-red">{level}</p></Card></div>
    <Card className="overflow-hidden p-0"><div className="flex flex-col gap-3 border-b-4 border-bauhaus-foreground bg-white p-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-black uppercase tracking-widest text-bauhaus-blue">Lưu trữ tiến độ</p><h3 className="mt-1 text-2xl font-black">Lịch sử làm bài</h3></div><label className="flex items-center gap-2 text-sm font-black" htmlFor="profile-skill-filter">Lọc theo kỹ năng<select id="profile-skill-filter" value={filter} onChange={(event) => setFilter(event.target.value as 'all' | ExamType)} className="min-h-11 border-2 border-bauhaus-foreground bg-white px-3 font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-bauhaus-blue"><option value="all">Tất cả</option><option value="vocab">Từ vựng</option><option value="grammar">Ngữ pháp</option><option value="reading">Đọc hiểu</option><option value="mixed">Tổng hợp</option></select></label></div>{filtered.length === 0 ? <div className="p-8 text-center"><p className="text-lg font-black">Chưa có lịch sử phù hợp</p><p className="mt-1 font-bold text-gray-700">Bắt đầu luyện tập để ghi lại tiến bộ của bạn.</p></div> : <><div className="overflow-x-auto" role="region" aria-label="Bảng lịch sử làm bài" tabIndex={0}><table className="w-full min-w-[680px] text-left text-sm"><caption className="sr-only">Lịch sử các lần làm bài</caption><thead className="bg-bauhaus-foreground text-white"><tr><th className="px-5 py-3 font-black uppercase">Thời gian</th><th className="px-5 py-3 font-black uppercase">Kỹ năng</th><th className="px-5 py-3 font-black uppercase">Kết quả</th><th className="px-5 py-3 font-black uppercase">Điểm</th><th className="px-5 py-3 font-black uppercase">Thời lượng</th></tr></thead><tbody>{visible.map((item) => <tr key={item.id} className="border-b-2 border-gray-200 odd:bg-white even:bg-bauhaus-muted/50"><td className="px-5 py-4 font-bold">{date(item.submitted_at)}</td><td className="px-5 py-4"><Badge color={item.exam_type === 'reading' ? 'blue' : item.exam_type === 'grammar' ? 'red' : item.exam_type === 'mixed' ? 'yellow' : 'muted'}>{labels[item.exam_type]}</Badge></td><td className="px-5 py-4 font-bold">{item.correct_count}/{item.total_questions} câu đúng</td><td className="px-5 py-4 text-lg font-black text-bauhaus-blue">{Number((item.score / 10).toFixed(1))}/10</td><td className="px-5 py-4 font-bold">{duration(item.duration_seconds)}</td></tr>)}</tbody></table></div>{totalPages > 1 && <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-bauhaus-foreground bg-bauhaus-muted p-4"><span className="text-xs font-bold">Trang {page}/{totalPages}</span><div className="flex gap-2"><button type="button" disabled={page === 1} onClick={() => setPage((value) => value - 1)} className="min-h-11 border-2 border-bauhaus-foreground bg-white px-3 text-xs font-black shadow-hard disabled:opacity-40">◀ Trang trước</button><button type="button" disabled={page === totalPages} onClick={() => setPage((value) => value + 1)} className="min-h-11 border-2 border-bauhaus-foreground bg-white px-3 text-xs font-black shadow-hard disabled:opacity-40">Trang sau ▶</button></div></div>}</>}</Card>
  </section>
}
