export type CurriculumLevel = 'N1' | 'N2' | 'N3' | 'N4' | 'N5'
export type CurriculumKind = 'vocab' | 'grammar'
export type AlphabetType = 'Hiragana' | 'Katakana'

export interface CurriculumGroup {
  id: string
  title: string
  source: string
  lesson_number: number | null
  count: number
}

export interface CurriculumExample {
  jp?: string
  vi?: string
  furigana?: string
}

export interface CurriculumItem {
  id: string
  level: CurriculumLevel
  lesson?: string
  lesson_number?: number | null
  group_id: string
  source: string
  word?: string
  furigana?: string
  romaji?: string
  meaning_vi?: string
  audio_url?: string
  grammar_point?: string
  structure?: string
  examples?: CurriculumExample[]
  tips?: string
  mnemonic_tip?: string
  confusable_ids?: string[]
  homograph_group?: string
  siblings?: string[]
  blank_ok?: boolean
  blank_sentence_indices?: number[]
}

export interface CurriculumGame {
  id: number
  name: string
  available: boolean
  available_count: number
}

export interface KanaItem {
  id: string
  alphabet_type: AlphabetType
  character: string
  romaji: string
  category: string
  subcategory: string
  mnemonic_tip: string
  audio_url?: string
}

export interface KanaGroup {
  id: string
  title: string
  count: number
  items: KanaItem[]
}
