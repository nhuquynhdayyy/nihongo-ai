import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import axios from 'axios'

import { apiClient } from '../lib/apiClient'

interface DashboardData {
  display_name: string
  exam_label: string
  exam_date: string
  days_remaining: number
  streak_count: number
  mission_total: number
  mission_completed: number
  recent_days: boolean[]
}

interface DailyTask {
  task_id: string
  name: string
  target: number
  current: number
  is_done: boolean
  route: string
}

interface Skill {
  id: string
  label: string
  value: number | null
  color: string
}

interface SkillAnalysis {
  skills: Skill[]
  summary: string
  focus_skill: string
  advice: string
  ai_available: boolean
  total_submissions: number
}

interface WeakPoint {
  item_id: string
  label: string
}

export default function DailyDashboardScreen({ onNavigate }: { onNavigate: (path: string) => void }) {
  const dashboard = useQuery({
    queryKey: ['daily-dashboard'],
    queryFn: async () => (await apiClient.get<DashboardData>('/api/user/daily-dashboard')).data,
    retry: false,
  })
  const tasks = useQuery({
    queryKey: ['daily-tasks'],
    queryFn: async () => (await apiClient.get<DailyTask[]>('/api/user/daily-tasks')).data,
    retry: false,
  })
  const skillAnalysis = useQuery({
    queryKey: ['skill-analysis'],
    queryFn: async () => (await apiClient.get<SkillAnalysis>('/api/progress/skill-analysis')).data,
    retry: false,
  })
  // Kept disabled for compatibility with the legacy hidden markup below.
  const weakPoints = useQuery({
    queryKey: ['weak-points-legacy'],
    queryFn: async () => (await apiClient.get<WeakPoint[]>('/api/user/weak-points')).data,
    enabled: false,
  })

  const progress = useMemo(() => {
    const items = tasks.data ?? []
    return items.length ? Math.round((items.filter((item) => item.is_done).length / items.length) * 100) : 0
  }, [tasks.data])

  const todayLabel = useMemo(
    () => new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' }).format(new Date()),
    [],
  )
  const recentDayLabels = useMemo(() => {
    const weekdayLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date()
      day.setDate(day.getDate() - (6 - index))
      return index === 6 ? 'Nay' : weekdayLabels[day.getDay()]
    })
  }, [])

  if (dashboard.isLoading) {
    return (
      <section className="nihongo-dashboard space-y-5" aria-label="Đang tải dashboard">
        <div className="nihongo-dashboard-hero animate-pulse"><div className="h-8 w-2/3 rounded bg-white/30" /><div className="mt-4 h-4 w-1/2 rounded bg-white/20" /></div>
        <div className="grid gap-5 lg:grid-cols-2"><div className="nihongo-dashboard-card h-64 animate-pulse bg-slate-100" /><div className="nihongo-dashboard-card h-64 animate-pulse bg-slate-100" /></div>
      </section>
    )
  }

  const isUnauthorized = axios.isAxiosError(dashboard.error) && dashboard.error.response?.status === 401
  if (dashboard.isError && isUnauthorized) {
    return (
      <section className="nihongo-dashboard-login border-4 border-bauhaus-foreground bg-white p-8 text-center shadow-hard">
        <p className="text-xl font-black">Đăng nhập để xem kế hoạch học hôm nay</p>
        <p className="mt-2 text-slate-500">Dashboard sẽ lưu streak, nhiệm vụ và điểm yếu riêng cho bạn.</p>
      </section>
    )
  }

  if (dashboard.isError) {
    return (
      <section className="border-4 border-bauhaus-foreground bg-white p-8 text-center shadow-hard" role="alert">
        <p className="text-xl font-black">Không tải được dashboard</p>
        <p className="mt-2 text-slate-500">Vui lòng kiểm tra kết nối hoặc thử lại.</p>
        <button type="button" className="nihongo-dashboard-primary mt-5" onClick={() => void dashboard.refetch()}>Thử lại</button>
      </section>
    )
  }

  const data = dashboard.data
  const taskItems = tasks.data ?? []
  const nextTask = taskItems.find((task) => !task.is_done)
  const isComplete = Boolean(data && data.mission_total > 0 && data.mission_completed === data.mission_total)

  return (
    <section className="nihongo-dashboard space-y-5">
      <div className="nihongo-dashboard-hero">
        <div>
          <p className="text-xs font-black uppercase tracking-[.18em] text-white/80">{todayLabel}</p>
          <h2 className="mt-2 max-w-2xl text-4xl font-black leading-[1.05] text-white sm:text-6xl">{isComplete ? `Xong rồi, ${data?.display_name || 'bạn'} ơi!` : `Chào ${data?.display_name || 'bạn'}, hôm nay chỉ cần 15 phút.`}</h2>
          <p className="mt-4 max-w-xl text-sm font-medium leading-6 text-white/85">{isComplete ? 'Bạn đã hoàn thành cả ba việc. Muốn học thêm thì ôn điểm yếu, còn không thì nghỉ ngơi và mai gặp lại.' : 'AI đã chọn sẵn ba việc vừa sức dựa trên những câu bạn hay sai. Bấm bắt đầu là vào học, không cần cấu hình gì.'}</p>
          <div className="nihongo-week" aria-label="7 ngày gần nhất">
            {(data?.recent_days ?? []).map((done, index) => <div key={index} className={`nihongo-week-day ${done ? 'done' : ''} ${index === 6 ? 'today' : ''}`}><span>{recentDayLabels[index]}</span><i /></div>)}
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className="nihongo-dashboard-primary" onClick={() => onNavigate(isComplete ? '/practice' : nextTask?.route || '/practice')}>{isComplete ? 'Ôn điểm yếu' : 'Bắt đầu nhiệm vụ đầu tiên'}</button>
            <button type="button" className="nihongo-dashboard-secondary" onClick={() => onNavigate('/practice')}>{isComplete ? 'Luyện thêm một bài' : 'Tự chọn bài luyện'}</button>
          </div>
        </div>
        <div className="nihongo-countdown-card">
          <span>{data?.exam_label || 'JLPT'}</span>
          <strong>{data?.days_remaining ?? '--'}</strong>
          <small>ngày nữa<br /></small>
        </div>
        <div className="nihongo-hero-decoration" aria-hidden="true">
          <span className="nihongo-hero-japanese">今<br />日<br />も<br />が<br />ん<br />ば<br />ろ<br />う</span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="nihongo-dashboard-card">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="nihongo-card-kicker">Nhiệm vụ hôm nay</p>
              <h3 className="text-2xl font-black">Ba việc, khoảng 15 phút</h3>
            </div>
            <strong className="text-2xl font-black">{tasks.isLoading ? '—/3' : `${data?.mission_completed ?? 0}/${data?.mission_total ?? 3}`}</strong>
          </div>
          <div className="nihongo-progress mt-4"><span style={{ width: `${progress}%` }} /></div>
          <div className="mt-4 space-y-3">
            {tasks.isLoading && <div className="h-28 animate-pulse border-2 border-slate-200 bg-slate-100" aria-label="Đang tải nhiệm vụ" />}
            {tasks.isError && <div className="border-2 border-bauhaus-red bg-rose-50 p-3 text-sm" role="alert">Không tải được nhiệm vụ. <button type="button" className="font-bold underline" onClick={() => void tasks.refetch()}>Thử lại</button></div>}
            {!tasks.isLoading && !tasks.isError && taskItems.map((task) => (
              <button key={task.task_id} type="button" onClick={() => onNavigate(task.route)} className="flex w-full items-center gap-3 border-2 border-bauhaus-foreground bg-white px-3 py-3 text-left shadow-hard hover:bg-bauhaus-muted">
                <span className={`grid h-7 w-7 shrink-0 place-items-center border-2 border-bauhaus-foreground text-sm font-black ${task.is_done ? 'bg-emerald-400' : 'bg-bauhaus-yellow'}`}>{task.is_done ? '✓' : '→'}</span>
                <span className="flex-1 text-sm font-bold">{task.name}</span>
                <span className="text-xs font-black text-slate-500">{task.current}/{task.target}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="nihongo-dashboard-card nihongo-weak-card">
          <p className="nihongo-card-kicker">Phân tích của bạn</p>
          <h3 className="text-2xl font-black">Năng lực theo kỹ năng</h3>
          {skillAnalysis.isLoading && <div className="mt-5 h-44 animate-pulse rounded bg-rose-100" aria-label="Đang phân tích kỹ năng" />}
          {skillAnalysis.isError && <div className="mt-5 border-2 border-bauhaus-red bg-white p-3 text-sm" role="alert">Không tải được phân tích. <button type="button" className="font-bold underline" onClick={() => void skillAnalysis.refetch()}>Thử lại</button></div>}
          {!skillAnalysis.isLoading && !skillAnalysis.isError && skillAnalysis.data && !Array.isArray(skillAnalysis.data) && (
            <>
              <div className="mt-5 space-y-3" aria-label="Biểu đồ kỹ năng">
                {skillAnalysis.data.skills.filter((skill) => skill.id !== 'listening').map((skill) => (
                  <div key={skill.id} className="space-y-1">
                    <div className="flex items-center justify-between text-sm font-bold"><span>{skill.label}</span><strong>{skill.id === 'listening' ? 'Sắp có' : skill.value === null ? 'Chưa làm bài' : `${skill.value}%`}</strong></div>
                    <div className="h-5 border-2 border-bauhaus-foreground bg-white"><span className={`block h-full ${skill.id === 'vocab' ? 'bg-emerald-500' : skill.id === 'grammar' ? 'bg-pink-400' : skill.id === 'reading' ? 'bg-bauhaus-blue' : skill.id === 'kanji' ? 'bg-bauhaus-yellow' : 'bg-gray-300'}`} style={{ width: `${skill.value ?? 0}%` }} /></div>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-sm font-bold">{skillAnalysis.data.summary}</p>
              <p className="mt-2 text-xs text-slate-600">{skillAnalysis.data.advice}</p>
              {!skillAnalysis.data.ai_available && skillAnalysis.data.total_submissions > 0 && <p className="mt-2 text-xs font-bold text-slate-500">Đang dùng phân tích dự phòng vì Ollama chưa phản hồi.</p>}
            </>
          )}
          <button type="button" className="nihongo-dashboard-secondary mt-6" onClick={() => onNavigate('/practice')}>Ôn điểm yếu</button>
        </section>

        <section className="hidden">
          <p className="nihongo-card-kicker">Điểm yếu của bạn</p>
          <h3 className="text-2xl font-black">AI thấy bạn hay nhầm</h3>
          {weakPoints.isLoading && <div className="h-20 animate-pulse rounded bg-rose-100" aria-label="Đang tải điểm yếu" />}
          {weakPoints.isError && <div className="border-2 border-bauhaus-red bg-white p-3 text-sm" role="alert">Không tải được điểm yếu. <button type="button" className="font-bold underline" onClick={() => void weakPoints.refetch()}>Thử lại</button></div>}
          <div className="mt-5 flex flex-wrap gap-2">
            {(weakPoints.data ?? []).map((point) => (
              <span key={point.item_id} className="nihongo-weak-badge">{point.label}</span>
            ))}
            {!weakPoints.isLoading && !weakPoints.isError && (weakPoints.data ?? []).length === 0 && <p className="text-sm text-slate-600">Chưa đủ dữ liệu. Hãy làm thêm một bài để AI tìm điểm yếu.</p>}
          </div>
          <button type="button" className="nihongo-dashboard-secondary mt-6" onClick={() => onNavigate('/practice')}>Ôn điểm yếu</button>
        </section>
      </div>

      <div className="nihongo-streak-row">
        <span>🔥 {data?.streak_count ?? 0} ngày liền</span>
        <span>Tiếp tục hôm nay để không mất chuỗi nhé.</span>
      </div>
    </section>
  )
}
