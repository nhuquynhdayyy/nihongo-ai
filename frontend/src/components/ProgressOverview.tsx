import { useQuery } from '@tanstack/react-query'
import type { CSSProperties } from 'react'

import { apiClient } from '../lib/apiClient'

interface Skill { id: string; label: string; value: number | null; color: string }
interface RoadmapItem { id: string; title: string; description: string; status: 'completed' | 'current' | 'upcoming' | 'expired'; week_start: number; week_end: number }
interface ActivityDay { date: string; count: number; level: number }
interface ProgressBadge {
  id: string
  name: string
  kanji: string
  unlocked: boolean
  description: string
  current: number
  target: number
  unit: string
}
interface CountdownData { exam_label: string; exam_date: string; days_remaining: number }

const skillColors: Record<string, string> = {
  green: 'bg-emerald-500', yellow: 'bg-bauhaus-yellow', pink: 'bg-pink-400', blue: 'bg-bauhaus-blue', gray: 'bg-gray-300',
}

function ErrorMessage({ label, onRetry }: { label: string; onRetry: () => void }) {
  return <div className="border-2 border-bauhaus-red bg-rose-100 p-3 text-sm font-bold" role="alert">{label} <button type="button" className="underline" onClick={onRetry}>Thử lại</button></div>
}

function BadgeArt({ id, name, kanji }: { id: string; name: string; kanji: string }) {
  const lowerName = name.toLowerCase()
  const kanjiKind: Record<string, string> = { 火: 'fire', 百: 'hundred', 試: 'exam', 週: 'flower', 満: 'flash', 種: 'seed', 山: 'fuji', 鳥: 'torii' }
  const idKind: Record<string, string> = {
    streak_5: 'fire', saved_100: 'hundred', first_test: 'exam', streak_7: 'flower',
    perfect_score: 'flash', seed_first: 'seed', fuji_peak: 'fuji', torii_gate: 'torii', quick_reaction: 'flash',
  }
  const kind = idKind[id] || kanjiKind[kanji] || (lowerName.includes('hạt') ? 'seed' : lowerName.includes('lửa') ? 'fire' : lowerName.includes('hoa') ? 'flower' : lowerName.includes('trăm') ? 'hundred' : lowerName.includes('thi thử') ? 'exam' : lowerName.includes('phản xạ') ? 'flash' : lowerName.includes('phú sĩ') ? 'fuji' : lowerName.includes('torii') || lowerName.includes('cổng') ? 'torii' : 'default')

  const assetByKind: Record<string, string> = {
    fire: '/badges/flame.svg',
    flower: '/badges/sakura.svg',
    fuji: '/badges/fuji.svg',
    seed: '/badges/sprout.svg',
    hundred: '/badges/hyaku.svg',
  }
  const asset = assetByKind[kind]

  return <span className={`progress-badge-art progress-badge-art-${kind}`} aria-hidden="true">
    {asset ? <img src={asset} alt="" /> : <svg viewBox="0 0 100 100">
      <circle className="badge-art-disc" cx="50" cy="50" r="39" />
      <circle className="badge-art-ring" cx="50" cy="50" r="33" />
      {kind === 'seed' && <><path d="M50 74V48M50 57C42 48 34 47 29 52C36 62 45 64 50 57ZM51 50C56 39 65 35 73 38C72 49 64 55 51 50Z" /><path d="M29 76H71" /></>}
      {kind === 'fire' && <path d="M52 76C68 74 74 63 68 51C66 61 59 63 57 54C55 47 62 39 55 28C53 40 42 44 43 55C38 51 37 44 39 39C27 50 29 67 42 73C45 75 49 76 52 76Z" />}
      {kind === 'flower' && <><circle cx="50" cy="53" r="8" /><path d="M50 44C39 39 38 28 47 25C53 28 55 35 50 44ZM57 48C61 37 71 34 76 42C75 49 67 53 57 48ZM57 57C68 54 76 60 73 69C66 73 59 68 57 57ZM47 59C42 69 32 70 28 62C30 54 38 52 47 59ZM43 49C33 49 28 41 34 34C42 33 47 39 43 49Z" /></>}
      {kind === 'hundred' && <text x="50" y="64" textAnchor="middle">百</text>}
      {kind === 'exam' && <><rect className="badge-art-stamp" x="31" y="31" width="38" height="38" rx="8" /><text className="badge-art-stamp-text" x="50" y="61" textAnchor="middle">{kanji || '試'}</text></>}
      {kind === 'flash' && <path d="M57 20L35 55H51L44 81L67 45H51Z" />}
      {kind === 'fuji' && <><path d="M22 73L45 43L52 53L60 38L81 73Z" /><path d="M52 53L60 38L66 49L60 47Z" /><circle cx="73" cy="29" r="6" /></>}
      {kind === 'torii' && <><path d="M25 30H75M20 38H80M29 38V77M71 38V77M37 52H63V77H37Z" /><path d="M18 30L25 24H75L82 30" /></>}
      {kind === 'default' && <text x="50" y="64" textAnchor="middle">{kanji}</text>}
    </svg>}
  </span>
}

export default function ProgressOverview() {
  const countdown = useQuery({ queryKey: ['daily-dashboard'], queryFn: async () => (await apiClient.get<CountdownData>('/api/user/daily-dashboard')).data, retry: false, refetchInterval: 60 * 60 * 1000 })
  const skills = useQuery({ queryKey: ['progress-skills'], queryFn: async () => (await apiClient.get<Skill[]>('/api/progress/skill-breakdown')).data, retry: false })
  const roadmap = useQuery({ queryKey: ['progress-roadmap'], queryFn: async () => (await apiClient.get<RoadmapItem[]>('/api/progress/roadmap')).data, retry: false })
  const activity = useQuery({ queryKey: ['progress-activity'], queryFn: async () => (await apiClient.get<ActivityDay[]>('/api/user/activity-matrix', { params: { weeks: 15 } })).data, retry: false })
  const badges = useQuery({ queryKey: ['progress-badges'], queryFn: async () => (await apiClient.get<ProgressBadge[]>('/api/user/badges')).data, retry: false })
  const visibleBadges = badges.data ?? []

  const skillValue = (id: string) => skills.data?.find((skill) => skill.id === id)?.value ?? 0
  const readiness = skills.data?.length
    ? Math.round(skills.data.reduce((sum, skill) => sum + (skill.value ?? 0), 0) / skills.data.length)
    : 0
  const radarPoint = (angle: number, value: number) => {
    const radius = 72 * Math.max(0, Math.min(value, 100)) / 100
    return `${100 + Math.cos(angle) * radius},${100 + Math.sin(angle) * radius}`
  }
  const radarPoints = [
    radarPoint(-Math.PI / 2, skillValue('vocab')),
    radarPoint(-Math.PI / 2 + (Math.PI * 2) / 5, skillValue('kanji')),
    radarPoint(-Math.PI / 2 + (Math.PI * 4) / 5, skillValue('grammar')),
    radarPoint(-Math.PI / 2 + (Math.PI * 6) / 5, skillValue('reading')),
    radarPoint(-Math.PI / 2 + (Math.PI * 8) / 5, skillValue('listening')),
  ].join(' ')

  return (
    <section className="space-y-5">
      <section className="progress-reference-hero">
        <div className="progress-reference-ring" style={{ '--progress': `${readiness}%` } as CSSProperties}>
          <strong>{readiness}<small>%</small></strong><span>sẵn sàng</span>
        </div>
        <div className="progress-reference-hero-copy">
          <p className="progress-kicker">Tiến độ học tập</p>
          <h2>Đang ở đâu so với ngày thi?</h2>
          <p>Còn nhiều mảng để chinh phục. Làm thêm một bài để radar đầy hơn nhé!</p>
        </div>
        <div className="nihongo-countdown-card" aria-label="Đếm ngược đến kỳ thi JLPT gần nhất">
          <span>{countdown.data?.exam_label || 'JLPT'}</span>
          <strong>{countdown.data?.days_remaining ?? '--'}</strong>
          <small>ngày nữa<br /></small>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <section className="nihongo-dashboard-card progress-panel">
          <h3 className="progress-title">Năng lực theo mảng</h3>
          <div className="progress-radar" aria-label="Biểu đồ năng lực">
            <svg viewBox="0 0 200 200" role="img" aria-hidden="true">
              {[24, 48, 72].map((radius) => <polygon key={radius} points={`100,${100 - radius} ${100 + radius * .95},${100 - radius * .31} ${100 + radius * .59},${100 + radius * .81} ${100 - radius * .59},${100 + radius * .81} ${100 - radius * .95},${100 - radius * .31}`} />)}
              <polygon className="progress-radar-value" points={radarPoints} />
            </svg>
            <span className="radar-label radar-label-top">Từ vựng</span><span className="radar-label radar-label-right">Hán tự</span><span className="radar-label radar-label-bottom-right">Ngữ pháp</span><span className="radar-label radar-label-bottom-left">Đọc hiểu</span><span className="radar-label radar-label-left">Nghe</span>
          </div>
          {skills.isLoading && <div className="mt-5 space-y-4" aria-label="Đang tải kỹ năng">{[1, 2, 3, 4].map((item) => <div key={item} className="h-8 animate-pulse bg-slate-200" />)}</div>}
          {skills.isError && <div className="mt-5"><ErrorMessage label="Không tải được năng lực." onRetry={() => void skills.refetch()} /></div>}
          {!skills.isLoading && !skills.isError && skills.data?.length === 0 && <p className="mt-5 text-sm text-slate-600">Chưa có dữ liệu bài làm để tính năng lực.</p>}
          {!skills.isLoading && !skills.isError && skills.data && skills.data.length > 0 && <div className="mt-5 space-y-4">
            {skills.data.map((skill) => <div key={skill.id} className="progress-skill-row"><span>{skill.label}</span>{skill.value === null ? <small>Chưa làm bài</small> : <><div className="progress-skill-track"><span className={skillColors[skill.color] ?? 'bg-bauhaus-blue'} style={{ width: `${skill.value}%` }} /></div><strong>{skill.value}%</strong></>}</div>)}
          </div>}
          <p className="mt-5 text-xs font-medium text-gray-500">Số liệu được tính từ kết quả thật của các bài luyện và thi thử.</p>
        </section>

        <section className="nihongo-dashboard-card progress-panel">
          <h3 className="progress-title">Lộ trình đến ngày thi</h3>
          {roadmap.isLoading && <div className="mt-5 h-56 animate-pulse bg-slate-200" aria-label="Đang tải lộ trình" />}
          {roadmap.isError && <div className="mt-5"><ErrorMessage label="Không tải được lộ trình." onRetry={() => void roadmap.refetch()} /></div>}
          {!roadmap.isLoading && !roadmap.isError && roadmap.data?.length === 0 && <p className="mt-5 text-sm text-slate-600">Chưa có lộ trình học.</p>}
          {!roadmap.isLoading && !roadmap.isError && roadmap.data && roadmap.data.length > 0 && <div className="progress-roadmap mt-5">{roadmap.data.map((item) => <div key={item.id} className={`progress-roadmap-card ${item.status}`}><span className="progress-timeline-marker">{item.status === 'completed' ? '✓' : item.status === 'expired' ? '!' : item.week_start}</span><div><p className="font-black">{item.title}</p><p className="text-sm text-gray-500">{item.description}</p>{item.status === 'current' && <div className="progress-roadmap-bar"><span style={{ width: `${Math.min(100, Math.max(4, readiness))}%` }} /></div>}</div></div>)}</div>}
        </section>
      </div>

      <section className="nihongo-dashboard-card progress-panel">
        <div className="progress-section-heading"><h3 className="progress-title">Hoạt động 15 tuần gần nhất</h3><strong>{activity.data?.filter((day) => day.count > 0).length ?? 0} ngày có học</strong></div>
        {activity.isLoading && <div className="progress-heatmap mt-5" aria-label="Đang tải hoạt động">{Array.from({ length: 105 }, (_, index) => <span key={index} className="animate-pulse bg-slate-200" />)}</div>}
        {activity.isError && <div className="mt-5"><ErrorMessage label="Không tải được hoạt động." onRetry={() => void activity.refetch()} /></div>}
        {!activity.isLoading && !activity.isError && activity.data?.length === 0 && <p className="mt-5 text-sm text-slate-600">Chưa có hoạt động học tập.</p>}
        {!activity.isLoading && !activity.isError && activity.data && activity.data.length > 0 && <div className="progress-heatmap mt-5" aria-label="Ma trận hoạt động">{activity.data.map((day) => <span key={day.date} title={`${day.date}: ${day.count} câu`} className={`heatmap-level-${day.level}`} />)}</div>}
      </section>

      <section className="nihongo-dashboard-card progress-panel">
        <div className="progress-section-heading"><h3 className="progress-title">Huy hiệu</h3><strong>{visibleBadges.filter((badge) => badge.unlocked).length} / {visibleBadges.length} đã đạt</strong></div>
        {badges.isLoading && <div className="mt-5 h-28 animate-pulse bg-slate-200" aria-label="Đang tải huy hiệu" />}
        {badges.isError && <div className="mt-5"><ErrorMessage label="Không tải được huy hiệu." onRetry={() => void badges.refetch()} /></div>}
        {!badges.isLoading && !badges.isError && visibleBadges.length === 0 && <p className="mt-5 text-sm text-slate-600">Chưa có huy hiệu.</p>}
        {!badges.isLoading && !badges.isError && visibleBadges.length > 0 && <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">{visibleBadges.map((badge) => { const percent = Math.min(100, Math.round((badge.current / badge.target) * 100)); return <div key={badge.id} className={`progress-badge ${badge.unlocked ? 'unlocked' : 'locked'}`}><BadgeArt id={badge.id} name={badge.name} kanji={badge.kanji} /><span>{badge.name}</span><p className="progress-badge-description">{badge.description}</p><div className="progress-badge-track"><span style={{ width: `${percent}%` }} /></div><small>{badge.unlocked ? 'Đã đạt' : `${badge.current} / ${badge.target} ${badge.unit}`}</small></div> })}</div>}
      </section>
    </section>
  )
}
