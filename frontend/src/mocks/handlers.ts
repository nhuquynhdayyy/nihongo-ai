import { http, HttpResponse } from 'msw'

const question = (index: number) => ({
  id: `mock-${index}`,
  question_text: `Question ${index}`,
  question_type: 'GRAMMAR_CHOICE',
  options: [
    { id: `mock-${index}-a`, option_key: 'A', option_text: 'は' },
    { id: `mock-${index}-b`, option_key: 'B', option_text: 'が' },
    { id: `mock-${index}-c`, option_key: 'C', option_text: 'を' },
    { id: `mock-${index}-d`, option_key: 'D', option_text: 'に' },
  ],
})

export const handlers = [
  http.post('http://localhost:8000/api/grammar/generate-questions', () =>
    HttpResponse.json([question(1), question(2), question(3)]),
  ),
  http.post('http://localhost:8000/api/grammar/check-answer', () =>
    HttpResponse.json({
      is_correct: false,
      correct_option: 'B',
      explanation: 'Đáp án B phù hợp với ngữ cảnh câu.',
    }),
  ),
  http.post('http://localhost:8000/api/vocab/generate-questions', () =>
    HttpResponse.json([question(1)]),
  ),
  http.post('http://localhost:8000/api/vocab/check-answer', () =>
    HttpResponse.json({
      is_correct: true,
      correct_option: 'A',
      explanation: 'Đáp án A là cách đọc đúng.',
    }),
  ),
  http.post('http://localhost:8000/api/exams/generate', () =>
    HttpResponse.json({
      id: 'mock-exam',
      title: 'Mock reading exam',
      jlpt_level: 'N4',
      skill_type: 'READING',
      created_at: new Date().toISOString(),
      questions: [question(1)],
    }),
  ),
  http.post('http://localhost:8000/api/reading/submit', () =>
    HttpResponse.json({
      total: 1,
      correct: 1,
      percentage: 100,
      results: [{ question_id: 'mock-1', is_correct: true, correct_option: 'A', explanation: 'Đáp án A đúng theo bài đọc.', evidence: 'Câu dẫn chứng trong bài đọc.' }],
    }),
  ),
  http.post('http://localhost:8000/api/translation/challenge', () =>
    HttpResponse.json({
      original_sentence: '今日は勉強します。',
      target_grammar_point: 'N3',
      hint: 'study',
      jlpt_level: 'N3',
      direction: 'vi_to_ja',
    }),
  ),
  http.post('http://localhost:8000/api/translation/grade', () =>
    HttpResponse.json({
      grammar_score: 4,
      vocab_score: 4.5,
      meaning_score: 4,
      naturalness_score: 4,
      error_analysis: 'Good attempt.',
      suggested_sentence: '今日は図書館で日本語を勉強しました。',
      total_score: 8.3,
    }),
  ),
]
