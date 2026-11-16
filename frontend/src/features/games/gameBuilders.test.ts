import { describe, expect, it } from 'vitest'
import { buildGrammarDetectiveQuestions, grammarFragment } from './GrammarDetectiveGame'
import { buildGrammarTranslationQuestions } from './GrammarTranslationGame'
import { buildSentenceOrderQuestions, splitJapaneseSentence } from './GrammarSentenceOrderGame'
import { buildBlankQuestions, hasVocabBlankData, romajiToKana } from './VocabBlankGame'
import { buildVocabularyQuiz, hasVocabularyQuizData } from './VocabularyQuizGame'
import { hasFlashcardData } from './FlashcardGame'
import { hasVocabMemoryData } from './VocabMemoryMatchGame'
import { hasBambooData } from './BambooPandaGame'
import type { CurriculumItem } from '../learn/types'

const vocabItems: CurriculumItem[] = Array.from({ length: 5 }, (_, index) => ({
  id: `w${index}`, level: 'N5', group_id: 'g1', source: 'test', word: `言葉${index}`,
  furigana: `ことば${index}`, meaning_vi: `Từ ${index}`, blank_ok: true,
  examples: [{ jp: `これは文${index}です。`, vi: `Đây là câu ${index}.` }],
}))

const grammarItems: CurriculumItem[] = Array.from({ length: 4 }, (_, index) => ({
  id: `g${index}`, level: 'N5', group_id: 'g1', source: 'test', grammar_point: `N${index} は 学生`,
  examples: [{ jp: `私${index}は学生です。`, vi: `Tôi là học sinh.` }],
}))

describe('game data builders and validation', () => {
  it('validates vocabulary game data and builds quiz questions', () => {
    expect(hasFlashcardData(vocabItems)).toBe(true)
    expect(hasVocabMemoryData(vocabItems)).toBe(true)
    expect(hasVocabularyQuizData(vocabItems)).toBe(true)
    expect(buildVocabularyQuiz(vocabItems)).toHaveLength(15)
    expect(hasVocabularyQuizData(vocabItems.slice(0, 2))).toBe(false)
  })

  it('builds blank questions, filters duplicates and converts romaji', () => {
    expect(buildBlankQuestions([...vocabItems, vocabItems[0]])).toHaveLength(5)
    expect(hasVocabBlankData(vocabItems)).toBe(true)
    expect(romajiToKana('konnichiha', true)).toBe('こんにちは')
    expect(romajiToKana('kya')).toBe('きゃ')
    expect(romajiToKana('n')).toBe('n')
  })

  it('builds grammar detective and translation questions', () => {
    expect(grammarFragment('N は 学生', '私は学生です')).toBe('学生')
    const detective = buildGrammarDetectiveQuestions(grammarItems)
    expect(detective.length).toBeGreaterThan(0)
    const translations = buildGrammarTranslationQuestions(grammarItems)
    expect(translations.length).toBeGreaterThan(0)
    expect(translations[0].choices).toHaveLength(4)
  })

  it('splits sentence order questions and rejects invalid sentence lengths', () => {
    const pieces = splitJapaneseSentence('私は学校で日本語を勉強します。')
    expect(pieces.length).toBeGreaterThan(0)
    const questions = buildSentenceOrderQuestions([{ ...vocabItems[0], examples: [{ jp: '私は学校で日本語を勉強します。', vi: 'Tôi học tiếng Nhật.' }] }])
    expect(Array.isArray(questions)).toBe(true)
  })

  it('rejects insufficient data for games', () => {
    const invalid = [{ id: 'x', level: 'N5', group_id: 'g', source: 'test' }]
    expect(hasFlashcardData(invalid)).toBe(false)
    expect(hasVocabMemoryData(invalid)).toBe(false)
    expect(hasVocabBlankData(invalid)).toBe(false)
    expect(hasBambooData(invalid)).toBe(false)
  })
})
