import { apiClient } from '../../lib/apiClient'
import type { CurriculumItem, CurriculumLevel } from './types'

export type LearningStage = 'intro' | 'mcq' | 'rmcq' | 'listen' | 'type'

export interface LearningSessionItem {
  session_item_id: string
  word_id: string
  item_order: number
  stage: LearningStage
  status: string
  known_before: boolean
  item: CurriculumItem & { word: string; meaning_vi: string }
}

export interface LearningQuestion {
  session_item_id: string
  word_id: string
  stage: LearningStage
  item: CurriculumItem & { word: string; meaning_vi: string }
  options: string[]
  position: number
  total: number
}

export interface LearningStep extends LearningQuestion {
  step_id: string
  phase: number
  batch_index: number | null
  status: string
}

export interface LearningSummary {
  xp_earned: number
  known_count: number
  learning_count: number
  known_before_count: number
  max_combo: number
  review_count: number
}

export interface LearningSession {
  id: string
  level: CurriculumLevel
  lesson_id: string
  batch_size: number
  status: 'active' | 'completed' | 'abandoned'
  xp_earned: number
  current_combo: number
  max_combo: number
  started_at: string
  items: LearningSessionItem[]
  current_question: LearningQuestion | null
  steps: LearningStep[]
  total_steps: number
  completed_steps: number
  chunk_index: number
  chunk_session_index: number
  chunk_session_count: number
  chunk_count: number
  summary: LearningSummary | null
}

export interface LearningAnswerResult {
  correct: boolean | null
  xp_awarded: number
  combo: number
  session_status: LearningSession['status']
  completed_items: number
  total_items: number
  next_question: LearningQuestion | null
  next_step: LearningStep | null
  session_progress: number
  chunk_progress: number
  summary: LearningSummary | null
}

export interface LearningLessonProgress {
  lesson_id: string
  status: 'completed' | 'current' | 'locked'
  total_items: number
  known_items: number
  known_word_ids: string[]
  learning_word_ids: string[]
  is_unlocked: boolean
  is_completed: boolean
  sessions_completed: number
  sessions_per_chunk: number
  current_chunk: number
  chunk_count: number
  chunk_session_index: number
  streak: number
}

export function newLearningClientKey() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `learn-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export async function startLearningSession(level: CurriculumLevel, lessonId: string, clientKey: string) {
  const response = await apiClient.post<LearningSession>('/api/learning/sessions', {
    level,
    lesson_id: lessonId,
    batch_size: 8,
    client_key: clientKey,
  })
  return response.data
}

export async function fetchLearningProgress(level: CurriculumLevel) {
  const response = await apiClient.get<LearningLessonProgress[]>(`/api/learning/progress/${level}`)
  return response.data
}

export async function submitLearningAnswer(
  sessionId: string,
  payload: {
    session_item_id: string
    stage: LearningStage
    action?: 'answer' | 'continue' | 'known'
    answer?: string
    client_event_id: string
  },
) {
  const response = await apiClient.post<LearningAnswerResult>(`/api/learning/sessions/${sessionId}/answer`, payload)
  return response.data
}

// These names intentionally mirror the previous memrise.js mock so the screen
// flow can switch from mock data to fetch without changing its event flow.
export async function saveMnemonic(level: CurriculumLevel, lessonId: string, wordId: string, mnemonic: string) {
  const response = await apiClient.post(`/api/learning/mnemonics`, {
    level,
    lesson_id: lessonId,
    word_id: wordId,
    mnemonic,
  })
  return response.data
}

export async function submitSession(
  sessionId: string,
  payload: Parameters<typeof submitLearningAnswer>[1],
) {
  return submitLearningAnswer(sessionId, payload)
}

