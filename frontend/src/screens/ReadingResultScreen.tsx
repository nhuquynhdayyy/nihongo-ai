import { useMemo, useState } from 'react'
import DOMPurify from 'dompurify'

import Badge from '../components/Badge'
import Button from '../components/Button'
import ReadingPanel from '../components/ReadingPanel'
import ScoreBadge from '../components/ScoreBadge'
import type { AnswerableQuestion } from '../types/question'
import type { ReadingExamData, ReadingSubmitResponse } from '../types/reading'

interface ReadingResultScreenProps {
  exam: ReadingExamData
  result: ReadingSubmitResponse
  onNewExam: () => void
}

export default function ReadingResultScreen({ exam, result, onNewExam }: ReadingResultScreenProps) {
  const [selectedQuestionId, setSelectedQuestionId] = useState(result.results[0]?.question_id ?? '')
  const selectedResult = result.results.find((item) => item.question_id === selectedQuestionId) ?? result.results[0]
  const completed = result.results.filter((item) => item.selected_option).length
  const incorrect = result.total - result.correct

  const statusLabel = (questionResult: ReadingSubmitResponse['results'][number]) => {
    if (questionResult.is_correct) return 'Đúng'
    return questionResult.selected_option ? 'Sai' : 'Chưa trả lời'
  }

  const statusClass = (questionResult: ReadingSubmitResponse['results'][number]) => {
    if (questionResult.is_correct) return 'border-bauhaus-blue bg-blue-50'
    return questionResult.selected_option ? 'border-bauhaus-red bg-red-50' : 'border-bauhaus-foreground bg-gray-50'
  }

  const answerText = (question: AnswerableQuestion | undefined, key?: string | null) =>
    question?.options.find((option) => option.option_key === key)?.option_text

  const resultQuestionNumbers = useMemo(
    () => new Map(result.results.map((item, index) => [item.question_id, index + 1])),
    [result.results],
  )

  const currentEvidenceText =
    selectedResult?.evidence ||
    selectedResult?.evidence_spans?.map((s) => s.text).join(' ／ ')

  return (
    <section className="space-y-5" data-testid="reading-result-screen">
      <div className="flex flex-wrap items-center justify-between gap-4 border-4 border-bauhaus-foreground bg-white p-5 shadow-hard-lg">
        <div>
          <p className="text-sm font-black uppercase tracking-wide text-bauhaus-blue">Đã nộp bài thành công</p>
          <h1 className="mt-1 text-2xl font-black text-bauhaus-foreground">Kết quả đọc hiểu</h1>
          <p className="mt-1 text-sm text-gray-600">Bấm vào từng câu để xem đáp án và dẫn chứng trong bài đọc.</p>
        </div>
        <Button type="button" variant="secondary" onClick={onNewExam}>Làm bài khác</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-4 border-2 border-bauhaus-foreground bg-white p-4 shadow-hard sm:col-span-1">
          <ScoreBadge score={result.percentage} />
          <div>
            <p className="text-sm font-bold text-gray-600">Tổng điểm</p>
            <p className="text-xl font-black">{result.correct}/{result.total} câu đúng</p>
          </div>
        </div>
        <div className="border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
          <p className="text-sm font-bold text-gray-600">Đã trả lời</p>
          <p className="mt-2 text-3xl font-black">{completed}</p>
          <p className="text-sm">/{result.total} câu</p>
        </div>
        <div className="border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
          <p className="text-sm font-bold text-gray-600">Sai / bỏ qua</p>
          <p className="mt-2 text-3xl font-black text-bauhaus-red">{incorrect}</p>
          <p className="text-sm">Thời gian: {result.duration_seconds ?? 0}s</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="lg:sticky lg:top-4 lg:self-start">
          <ReadingPanel
            title={exam.passage?.title}
            cleanText={exam.passage?.clean_text ?? exam.passage?.clean_content ?? 'Chưa có nội dung bài đọc.'}
            rawHtml={exam.passage?.raw_html ?? ''}
            furiganaOn={false}
            evidence={selectedResult?.evidence}
            evidenceSpans={selectedResult?.evidence_spans}
          />
          {currentEvidenceText && (
            <div className="mt-3 border-2 border-amber-500 bg-amber-50 p-3 text-sm">
              <p className="font-black text-amber-900">
                Dẫn chứng cho câu {resultQuestionNumbers.get(selectedResult.question_id)}
              </p>
              <p className="mt-1 text-amber-950">{currentEvidenceText}</p>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {result.results.map((item, index) => {
            const question = exam.questions.find((candidate) => candidate.id === item.question_id) ?? exam.questions[index]
            const isActive = item.question_id === selectedResult?.question_id
            const selectedText = answerText(question, item.selected_option)
            const correctText = answerText(question, item.correct_option)
            const itemEvidence = item.evidence || item.evidence_spans?.map((s) => s.text).join(' ／ ')

            return (
              <article key={item.question_id} className={`border-2 p-4 shadow-hard ${statusClass(item)} ${isActive ? 'ring-4 ring-amber-300' : ''}`}>
                <button type="button" className="w-full text-left" onClick={() => setSelectedQuestionId(item.question_id)}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-black">Câu {index + 1}</p>
                    <Badge>{statusLabel(item)}</Badge>
                  </div>
                  {question && <p className="mt-2 font-jp font-bold" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(question.question_text, { ALLOWED_TAGS: ['u', 'br'] }) }} />}
                </button>
                <div className="mt-3 grid gap-2">
                  {question?.options.map((option) => {
                    const isCorrect = option.option_key === item.correct_option
                    const isSelected = option.option_key === item.selected_option
                    const isWrongSelected = isSelected && !isCorrect
                    const optionClass = isCorrect
                      ? 'border-bauhaus-blue bg-bauhaus-blue text-white'
                      : isWrongSelected
                        ? 'border-bauhaus-red bg-bauhaus-red text-white'
                        : 'border-bauhaus-foreground bg-white text-bauhaus-foreground'
                    return (
                      <div key={option.option_key} className={`flex items-start gap-3 border-2 px-3 py-2 text-sm ${optionClass}`}>
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center border-2 border-current font-black">{option.option_key}</span>
                        <span className="flex-1 font-jp">{option.option_text}</span>
                        <span className="shrink-0 text-xs font-black uppercase">
                          {isCorrect ? 'Đáp án đúng' : isWrongSelected ? 'Bạn chọn' : ''}
                        </span>
                      </div>
                    )
                  })}
                  {!item.selected_option && <p className="text-sm font-bold text-gray-600">Bạn chưa chọn đáp án câu này.</p>}
                  {item.explanation && <p className="text-sm"><strong>Giải thích:</strong> {item.explanation}</p>}
                  {itemEvidence && (
                    <p className="text-sm font-bold text-amber-800">
                      Dẫn chứng: {itemEvidence}
                    </p>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}