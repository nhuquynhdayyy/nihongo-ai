export interface QuestionOption {
  id: string
  option_key: 'A' | 'B' | 'C' | 'D'
  option_text: string
}

export interface Question {
  id: string
  question_text: string
  question_type: string
  options: QuestionOption[]
}

export interface AnswerableQuestion extends Question {
  correct_option?: 'A' | 'B' | 'C' | 'D'
  explanation?: string
  evidence?: string
}

export interface GrammarAnswerResult {
  is_correct: boolean
  correct_option: 'A' | 'B' | 'C' | 'D'
  selected_option?: 'A' | 'B' | 'C' | 'D' | null
  explanation?: string
  evidence?: string
}
