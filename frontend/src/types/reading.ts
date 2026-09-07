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
  passage: ReadingPassage
  questions: AnswerableQuestion[]
}
