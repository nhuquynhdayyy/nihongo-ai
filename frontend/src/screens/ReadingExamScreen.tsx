import { useState } from 'react'

import FuriganaToggle from '../components/FuriganaToggle'
import QuestionCard from '../components/QuestionCard'
import QuestionNavigator from '../components/QuestionNavigator'
import ReadingPanel from '../components/ReadingPanel'
import ReadingResultModal from '../components/ReadingResultModal'
import ProgressSegmented from '../components/ProgressSegmented'
import Toast from '../components/Toast'
import { useGenerateQuestions } from '../hooks/useGenerateQuestions'
import { useSubmitReadingExam } from '../hooks/useSubmitReadingExam'
import type { ExamGenerateResponse, ReadingExamData, ReadingReviewResult, ReadingSubmitResponse } from '../types/reading'

interface ReadingExamScreenProps {
  data?: ReadingExamData
}

export default function ReadingExamScreen({ data }: ReadingExamScreenProps) {
  const [showFurigana, setShowFurigana] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({})
  const [review, setReview] = useState<Record<string, ReadingReviewResult>>({})
  const [result, setResult] = useState<ReadingSubmitResponse | null>(null)
  const [submitError, setSubmitError] = useState('')
  const mutation = useGenerateQuestions<ExamGenerateResponse>('/api/exams/generate')
  const submitMutation = useSubmitReadingExam()
  const activeData = data ?? (mutation.data ? { exam_id: mutation.data.id, questions: mutation.data.questions, passage: mutation.data.passage } : undefined)
  const answeredCount = Object.keys(answers).length
  const question = activeData?.questions[currentIndex]
  const progress = activeData ? `${answeredCount}/${activeData.questions.length}` : '0/0'

  const resetExam = () => {
    setAnswers({})
    setReview({})
    setResult(null)
    setSubmitError('')
    setCurrentIndex(0)
  }

  const handleGenerate = () => {
    resetExam()
    mutation.mutate({ jlpt_level: 'N4', skill_type: 'READING', num_questions: 5 })
  }

  const handleSubmit = async () => {
    if (!activeData) return
    if (answeredCount < activeData.questions.length) {
      setSubmitError(`Bạn còn ${activeData.questions.length - answeredCount} câu chưa trả lời.`)
      return
    }

    setSubmitError('')
    const payload = activeData.questions.map((item) => ({ question_id: item.id, selected_option: answers[item.id] }))
    const localResults: Array<ReadingReviewResult | null> = activeData.questions.map((item) => {
      const selected = answers[item.id]
      return item.correct_option
        ? { question_id: item.id, is_correct: selected === item.correct_option, selected_option: selected, correct_option: item.correct_option, explanation: item.explanation, evidence: item.evidence }
        : null
    })

    try {
      const submitted = localResults.every(Boolean)
        ? {
            total: localResults.length,
            correct: localResults.filter((item) => item?.is_correct).length,
            percentage: Math.round((localResults.filter((item) => item?.is_correct).length / localResults.length) * 100),
            results: localResults.filter((item): item is ReadingReviewResult => Boolean(item)),
          }
        : await submitMutation.mutateAsync({ exam_id: activeData.exam_id, answers: payload })
      const reviewWithSelections = submitted.results.map((item) => ({
        ...item,
        selected_option: item.selected_option ?? answers[item.question_id],
      }))
      setReview(Object.fromEntries(reviewWithSelections.map((item) => [item.question_id, item])))
      setResult(submitted)
    } catch {
      setSubmitError('Không thể nộp bài. Vui lòng thử lại.')
    }
  }

  if (!activeData || !question) {
    return (
      <section className="rounded-none border-2 border-bauhaus-foreground bg-white p-6 shadow-hard">
        <h2 className="text-xl font-semibold">Đọc hiểu</h2>
        <p className="mt-2 text-bauhaus-foreground">Tải một đề đọc hiểu để bắt đầu.</p>
        <button type="button" className="mt-4 inline-flex items-center gap-2 border-2 border-bauhaus-foreground bg-bauhaus-red px-4 py-2 font-bold text-white shadow-hard transition duration-200 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50" disabled={mutation.isPending} onClick={handleGenerate}>
          {mutation.isPending && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />}
          {mutation.isPending ? 'Đang tải...' : 'Tải bài đọc'}
        </button>
        {mutation.isError && <Toast message="Không thể tải bài đọc. Vui lòng thử lại." />}
      </section>
    )
  }

  const passage = activeData.passage
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-none border-2 border-bauhaus-foreground bg-white p-3">
        <p className="font-bold text-bauhaus-foreground">Đã làm {progress} câu</p>
        <button type="button" className="border-2 border-bauhaus-foreground bg-bauhaus-red px-4 py-2 text-sm font-bold text-white shadow-hard transition duration-200 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50" disabled={submitMutation.isPending} onClick={handleSubmit}>
          {submitMutation.isPending ? 'Đang nộp...' : 'Nộp bài'}
        </button>
      </div>
      {submitError && <Toast message={submitError} onClose={() => setSubmitError('')} />}
      <section className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3 md:sticky md:top-4 md:self-start">
          <div className="flex justify-end"><FuriganaToggle enabled={showFurigana} onToggle={() => setShowFurigana((value) => !value)} /></div>
          <ReadingPanel title={passage?.title} cleanText={passage?.clean_text ?? passage?.clean_content ?? 'Nội dung bài đọc chưa được backend trả về.'} rawHtml={passage?.raw_html ?? ''} furiganaOn={showFurigana} evidence={review[question.id]?.evidence} />
        </div>
        <aside className="grid gap-4">
          <ProgressSegmented total={activeData.questions.length} completed={answeredCount} label="Tiến độ bài đọc" />
          <QuestionNavigator total={activeData.questions.length} currentIndex={currentIndex} answeredIndexes={Object.keys(answers).map((id) => activeData.questions.findIndex((item) => item.id === id))} onNavigate={setCurrentIndex} />
          <QuestionCard
            key={question.id}
            question={question}
            hideCheck
            selectedOption={answers[question.id]}
            onSelect={(selected) => setAnswers((current) => ({ ...current, [question.id]: selected }))}
            answerResult={review[question.id] ?? null}
          />
        </aside>
      </section>
      <ReadingResultModal isOpen={Boolean(result)} result={result} onClose={() => setResult(null)} />
    </section>
  )
}
