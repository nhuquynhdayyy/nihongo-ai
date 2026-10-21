import { useQuery } from '@tanstack/react-query'

import { apiClient } from '../lib/apiClient'

interface Skill { id: string; label: string; value: number | null; color: string }
interface RoadmapItem { id: string; title: string; description: string; status: 'completed' | 'current' | 'upcoming' | 'expired'; week_start: number; week_end: number }
interface ActivityDay { date: string; count: number; level: number }
interface ProgressBadge { id: string; name: string; kanji: string; unlocked: boolean }

const skillColors: Record<string, string> = {
  green: 'bg-emerald-500', yellow: 'bg-bauhaus-yellow', pink: 'bg-pink-400', blue: 'bg-bauhaus-blue', gray: 'bg-gray-300',
}

function ErrorMessage({ label, onRetry }: { label: string; onRetry: () => void }) {
  return <div className="border-2 border-bauhaus-red bg-rose-100 p-3 text-sm font-bold" role="alert">{label} <button type="button" className="underline" onClick={onRetry}>Thử lại</button></div>
}

export default function ProgressOverview() {
  const skills = useQuery({ queryKey: ['progress-skills'], queryFn: async () => (await apiClient.get<Skill[]>('/api/progress/skill-breakdown')).data, retry: false })
  const roadmap = useQuery({ queryKey: ['progress-roadmap'], queryFn: async () => (await apiClient.get<RoadmapItem[]>('/api/progress/roadmap')).data, retry: false })
  const activity = useQuery({ queryKey: ['progress-activity'], queryFn: async () => (await apiClient.get<ActivityDay[]>('/api/user/activity-matrix', { params: { weeks: 15 } })).data, retry: false })
  const badges = useQuery({ queryKey: ['progress-badges'], queryFn: async () => (await apiClient.get<ProgressBadge[]>('/api/user/badges')).data, retry: false })

  return (
    <section className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <section className="nihongo-dashboard-card progress-panel">
          <p className="progress-kicker">Skill breakdown</p>
          <h3 className="progress-title">Năng lực theo mảng</h3>
          {skills.isLoading && <div className="mt-5 space-y-4" aria-label="Đang tải kỹ năng">{[1, 2, 3, 4].map((item) => <div key={item} className="h-8 animate-pulse bg-slate-200" />)}</div>}
          {skills.isError && <div className="mt-5"><ErrorMessage label="Không tải được năng lực." onRetry={() => void skills.refetch()} /></div>}
          {!skills.isLoading && !skills.isError && skills.data?.length === 0 && <p className="mt-5 text-sm text-slate-600">Chưa có dữ liệu bài làm để tính năng lực.</p>}
          {!skills.isLoading && !skills.isError && skills.data && skills.data.length > 0 && <div className="mt-5 space-y-4">
            {skills.data.map((skill) => <div key={skill.id} className="progress-skill-row"><span>{skill.label}</span>{skill.value === null ? <small>Chưa làm bài</small> : <><div className="progress-skill-track"><span className={skillColors[skill.color] ?? 'bg-bauhaus-blue'} style={{ width: `${skill.value}%` }} /></div><strong>{skill.value}%</strong></>}</div>)}
          </div>}
          <p className="mt-5 text-xs font-medium text-gray-500">Số liệu được tính từ kết quả thật của các bài luyện và thi thử.</p>
        </section>

        <section className="nihongo-dashboard-card progress-panel">
          <p className="progress-kicker">Exam roadmap</p>
          <h3 className="progress-title">Lộ trình đến ngày thi</h3>
          {roadmap.isLoading && <div className="mt-5 h-56 animate-pulse bg-slate-200" aria-label="Đang tải lộ trình" />}
          {roadmap.isError && <div className="mt-5"><ErrorMessage label="Không tải được lộ trình." onRetry={() => void roadmap.refetch()} /></div>}
          {!roadmap.isLoading && !roadmap.isError && roadmap.data?.length === 0 && <p className="mt-5 text-sm text-slate-600">Chưa có lộ trình học.</p>}
          {!roadmap.isLoading && !roadmap.isError && roadmap.data && roadmap.data.length > 0 && <div className="progress-timeline mt-5">{roadmap.data.map((item) => <div key={item.id} className={`progress-timeline-item ${item.status}`}><span className="progress-timeline-marker">{item.status === 'completed' ? '✓' : item.status === 'expired' ? '!' : item.week_start}</span><div><p className="font-black">{item.title}</p><p className="text-sm text-gray-500">{item.description}</p></div></div>)}</div>}
        </section>
      </div>

      <section className="nihongo-dashboard-card progress-panel">
        <p className="progress-kicker">Activity</p>
        <h3 className="progress-title">Hoạt động 15 tuần gần nhất</h3>
        {activity.isLoading && <div className="progress-heatmap mt-5" aria-label="Đang tải hoạt động">{Array.from({ length: 105 }, (_, index) => <span key={index} className="animate-pulse bg-slate-200" />)}</div>}
        {activity.isError && <div className="mt-5"><ErrorMessage label="Không tải được hoạt động." onRetry={() => void activity.refetch()} /></div>}
        {!activity.isLoading && !activity.isError && activity.data?.length === 0 && <p className="mt-5 text-sm text-slate-600">Chưa có hoạt động học tập.</p>}
        {!activity.isLoading && !activity.isError && activity.data && activity.data.length > 0 && <div className="progress-heatmap mt-5" aria-label="Ma trận hoạt động">{activity.data.map((day) => <span key={day.date} title={`${day.date}: ${day.count} câu`} className={`heatmap-level-${day.level}`} />)}</div>}
      </section>

      <section className="nihongo-dashboard-card progress-panel">
        <p className="progress-kicker">Achievements</p>
        <h3 className="progress-title">Huy hiệu</h3>
        {badges.isLoading && <div className="mt-5 h-28 animate-pulse bg-slate-200" aria-label="Đang tải huy hiệu" />}
        {badges.isError && <div className="mt-5"><ErrorMessage label="Không tải được huy hiệu." onRetry={() => void badges.refetch()} /></div>}
        {!badges.isLoading && !badges.isError && badges.data?.length === 0 && <p className="mt-5 text-sm text-slate-600">Chưa có huy hiệu.</p>}
        {!badges.isLoading && !badges.isError && badges.data && badges.data.length > 0 && <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">{badges.data.map((badge) => <div key={badge.id} className={`progress-badge ${badge.unlocked ? 'unlocked' : 'locked'}`}><strong>{badge.kanji}</strong><span>{badge.name}</span></div>)}</div>}
      </section>
    </section>
  )
}
