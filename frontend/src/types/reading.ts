import type { AnswerableQuestion } from './question'

export interface ReadingPassage {
  id?: string
  title: string
  clean_text?: string
  clean_content?: string
  raw_html: string
  jlpt_level?: string
}

export interface ReadingExamData {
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