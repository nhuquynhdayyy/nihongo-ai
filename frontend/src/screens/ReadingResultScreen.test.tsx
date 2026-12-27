import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import ReadingResultScreen from './ReadingResultScreen'
import type { ReadingExamData, ReadingSubmitResponse } from '../types/reading'

const exam: ReadingExamData = {
  exam_id: 'exam-1',
  passage: {
    title: '短い読解',
    clean_text: '今日は天気がいいです。',
    raw_html: '<p>今日は天気がいいです。</p>',
  },
  questions: [
    {
      id: 'q1', question_text: '天気はどうですか？', question_type: 'choice',
      options: [
        { id: 'a1', option_key: 'A', option_text: 'いいです' },
        { id: 'b1', option_key: 'B', option_text: '悪いです' },
      ],
    },
    {
      id: 'q2', question_text: '何をしますか？', question_type: 'choice',
      options: [
        { id: 'a2', option_key: 'A', option_text: '勉強します' },
        { id: 'b2', option_key: 'B', option_text: '休みます' },
      ],
    },
  ],
}

const result: ReadingSubmitResponse = {
  total: 2,
  correct: 1,
  percentage: 50,
  duration_seconds: 42,
  results: [
    { question_id: 'q1', is_correct: true, correct_option: 'A', selected_option: 'A', evidence: '天気がいい' },
    { question_id: 'q2', is_correct: false, correct_option: 'A', selected_option: null, explanation: 'Chọn đáp án phù hợp.' },
  ],
}

describe('ReadingResultScreen', () => {
  it('renders score, completion statistics, question states and explanations', () => {
    render(<ReadingResultScreen exam={exam} result={result} onNewExam={vi.fn()} />)

    expect(screen.getByTestId('reading-result-screen')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(screen.getByText(/1\/2/)).toBeInTheDocument()
    expect(screen.getByText(/Thời gian/)).toHaveTextContent('42')
    expect(screen.getByText('天気はどうですか？')).toBeInTheDocument()
    expect(screen.getByText('何をしますか？')).toBeInTheDocument()
    expect(screen.getByText(/Chọn đáp án phù hợp/)).toBeInTheDocument()
    expect(screen.getByText(/chưa chọn đáp án/i)).toBeInTheDocument()
  })

  it('changes the selected question and calls the new-exam action', () => {
    const onNewExam = vi.fn()
    render(<ReadingResultScreen exam={exam} result={result} onNewExam={onNewExam} />)
    const questions = screen.getAllByRole('article')

    expect(screen.getByText(/đang xem dẫn chứng/i)).toBeInTheDocument()
    fireEvent.click(questions[1])
    expect(screen.getAllByText(/đang xem dẫn chứng/i)).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: /l.m b.i kh.c/i }))
    expect(onNewExam).toHaveBeenCalledOnce()
  })

  it('sanitizes question HTML while keeping allowed formatting', () => {
    const htmlExam = {
      ...exam,
      questions: [{ ...exam.questions[0], question_text: '<u>安全</u><script>alert(1)</script>' }],
    }
    const htmlResult = { ...result, total: 1, correct: 1, results: [{ ...result.results[0] }] }
    render(<ReadingResultScreen exam={htmlExam} result={htmlResult} onNewExam={vi.fn()} />)

    expect(screen.getByText('安全').tagName).toBe('U')
    expect(screen.queryByText('alert(1)')).not.toBeInTheDocument()
  })
})
