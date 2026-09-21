export type TranslationDirection = 'vi_to_ja' | 'ja_to_vi'

export interface TranslationGradeRequest {
  original_sentence: string
  user_translation: string
  direction: TranslationDirection
  jlpt_level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1'
  target_grammar_point?: string
}

export interface TranslationGradeResponse {
  grammar_score?: number
  vocab_score?: number
  meaning_score?: number
  naturalness_score?: number
  error_analysis?: string
  suggested_sentence?: string
  total_score?: number
  scores?: {
    grammar: number
    vocabulary: number
    meaning: number
    naturalness: number
  }
  overall_score?: number
  errors?: Array<{
    type: string
    found: string
    correction: string
    explanation: string
  }>
  native_suggestion?: string
}
