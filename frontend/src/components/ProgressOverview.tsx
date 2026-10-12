import { useEffect, useState } from 'react'

import { apiClient } from '../lib/apiClient'

interface Skill { id: string; label: string; value: number; color: string }
interface RoadmapItem { id: string; title: string; description: string; status: 'completed' | 'current' | 'upcoming'; week_start: number; week_end: number }
interface ActivityDay { date: string; count: number; level: number }
interface ProgressBadge { id: string; name: string; kanji: string; unlocked: boolean }

const skillColors: Record<string, string> = {
  green: 'bg-emerald-500', yellow: 'bg-bauhaus-yellow', pink: 'bg-pink-400', blue: 'bg-bauhaus-blue', gray: 'bg-gray-300',
}

export default function ProgressOverview() {
  const [skills, setSkills] = useState<Skill[]>([])
  const [roadmap, setRoadmap] = useState<RoadmapItem[]>([])
  const [activity, setActivity] = useState<ActivityDay[]>([])
  const [badges, setBadges] = useState<ProgressBadge[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([
      apiClient.get<Skill[]>('/api/progress/skill-breakdown'),
      apiClient.get<RoadmapItem[]>('/api/progress/roadmap'),
      apiClient.get<ActivityDay[]>('/api/user/activity-matrix', { params: { weeks: 15 } }),
      apiClient.get<ProgressBadge[]>('/api/user/badges'),
    ])
      .then(([skillsResponse, roadmapResponse, activityResponse, badgesResponse]) => {
        if (cancelled) return
        setSkills(skillsResponse.data)
        setRoadmap(roadmapResponse.data)
        setActivity(activityResponse.data)
        setBadges(badgesResponse.data)
      })
      .catch(() => {
        if (!cancelled) setError('Không thể tải thống kê tiến độ.')
      })
    return () => { cancelled = true }
  }, [])

  return (
    <section className="space-y-5">
      {error && <div className="border-3 border-bauhaus-foreground bg-rose-100 p-3 font-bold shadow-hard">{error}</div>}

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <section className="progress-panel">
          <p className="progress-kicker">Skill breakdown</p>
          <h3 className="progress-title">Năng lực theo mảng</h3>
          <div className="mt-5 space-y-4">
            {skills.map((skill) => (
              <div key={skill.id} className="progress-skill-row">
                <span>{skill.label}</span>
                {skill.id === 'listening' ? <small>Sắp có</small> : <>
                  <div className="progress-skill-track"><span className={skillColors[skill.color] ?? 'bg-bauhaus-blue'} style={{ width: `${skill.value}%` }} /></div>
                  <strong>{skill.value}%</strong>
                </>}
              </div>
            ))}
          </div>
          <p className="mt-5 text-xs font-medium text-gray-500">Số liệu được tính từ kết quả các bài luyện và thi thử.</p>
        </section>

        <section className="progress-panel">
          <p className="progress-kicker">Exam roadmap</p>
          <h3 className="progress-title">Lộ trình đến ngày thi</h3>
          <div className="progress-timeline mt-5">
            {roadmap.map((item) => (
              <div key={item.id} className={`progress-timeline-item ${item.status}`}>
                <span className="progress-timeline-marker">{item.status === 'completed' ? '✓' : item.week_start}</span>
                <div><p className="font-black">{item.title}</p><p className="text-sm text-gray-500">{item.description}</p></div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="progress-panel">
        <p className="progress-kicker">Activity</p>
        <h3 className="progress-title">Hoạt động 15 tuần gần nhất</h3>
        <div className="progress-heatmap mt-5" aria-label="Ma trận hoạt động">
          {activity.map((day) => <span key={day.date} title={`${day.date}: ${day.count} câu`} className={`heatmap-level-${day.level}`} />)}
        </div>
      </section>

      <section className="progress-panel">
        <p className="progress-kicker">Achievements</p>
        <h3 className="progress-title">Huy hiệu</h3>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {badges.map((badge) => (
            <div key={badge.id} className={`progress-badge ${badge.unlocked ? 'unlocked' : 'locked'}`}>
              <strong>{badge.kanji}</strong><span>{badge.name}</span>
            </div>
          ))}
        </div>
      </section>
    </section>
  )
}
