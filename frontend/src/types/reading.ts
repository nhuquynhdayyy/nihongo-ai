import type { AnswerableQuestion } from './question'
import type { GrammarAnswerResult } from './question'

export interface ReadingPassage {
  id?: string
  title: string
  clean_text?: string
  clean_content?: string
  raw_html: string
  jlpt_level?: string
}

export interface ReadingExamData {
  exam_id?: string
  passage?: ReadingPassage
  questions: AnswerableQuestion[]
}

export interface ExamGenerateResponse {
  id: string
  title: string
  jlpt_level: string
  skill_type: string
  created_at: string
  questions: AnswerableQuestion[]
  passage?: ReadingPassage
}

export interface ReadingSubmitRequest {
  exam_id: string
  exam_type: 'reading'
  started_at?: string
  answers: Array<{ question_id: string; selected_option: 'A' | 'B' | 'C' | 'D' | null }>
}

export interface EvidenceSpan {
  start: number
  end: number
  text: string
  score: number
}

export interface ReadingReviewResult extends GrammarAnswerResult {
  question_id: string
  selected_option?: 'A' | 'B' | 'C' | 'D' | null
  evidence_spans?: EvidenceSpan[]
}

export interface ReadingSubmitResponse {
  submission_id?: string
  exam_id?: string
  exam_type?: 'reading'
  total_questions?: number
  correct_count?: number
  score?: number
  duration_seconds?: number
  submitted_at?: string
  total: number
  correct: number
  percentage: number
  results: ReadingReviewResult[]
}