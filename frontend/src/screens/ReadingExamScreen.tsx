import { useState } from 'react'

import FuriganaToggle from '../components/FuriganaToggle'
import QuestionCard from '../components/QuestionCard'
import QuestionNavigator from '../components/QuestionNavigator'
import ReadingPanel from '../components/ReadingPanel'
import ReadingResultScreen from './ReadingResultScreen'
import ProgressSegmented from '../components/ProgressSegmented'
import Toast from '../components/Toast'
import Badge from '../components/Badge'
import Button from '../components/Button'
import { apiClient } from '../lib/apiClient'
import { useSubmitReadingExam } from '../hooks/useSubmitReadingExam'
import type { ReadingExamData, ReadingReviewResult, ReadingSubmitResponse } from '../types/reading'

type Level = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'

const READING_TYPES = [
  { value: 'ALL', label: 'Tất cả dạng bài (Ngẫu nhiên)' },
  { value: 'READING_SHORT', label: 'Đoản văn (Ngắn - 短文)' },
  { value: 'READING_MEDIUM', label: 'Trung văn (Vừa - 中文)' },
  { value: 'READING_LONG', label: 'Trường văn (Dài - 長文)' },
  { value: 'READING_COMPARISON', label: 'So sánh ý kiến (統合理解 A-B)' },
  { value: 'READING_INFO', label: 'Tìm kiếm thông tin (情報検索)' },
]

interface ReadingExamScreenProps {
  data?: ReadingExamData
}

export default function ReadingExamScreen({ data }: ReadingExamScreenProps) {
  const [level, setLevel] = useState<Level>('N3')
  const [readingType, setReadingType] = useState<string>('ALL')
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')

  const [activeData, setActiveData] = useState<ReadingExamData | undefined>(data)
  const [showFurigana, setShowFurigana] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({})
  const [review, setReview] = useState<Record<string, ReadingReviewResult>>({})
  const [result, setResult] = useState<ReadingSubmitResponse | null>(null)
  const [submitError, setSubmitError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString())

  const submitMutation = useSubmitReadingExam()
  const answeredCount = Object.keys(answers).length
  const question = activeData?.questions[currentIndex]
  const progress = activeData ? `${answeredCount}/${activeData.questions.length}` : '0/0'

  const resetExam = () => {
    setAnswers({})
    setReview({})
    setResult(null)
    setSubmitError('')
    setCurrentIndex(0)
    setConfirmOpen(false)
  }

  const handleStartExam = async () => {
    resetExam()
    setLoading(true)
    setLoadError('')
    try {
      const res = await apiClient.post<ReadingExamData>('/api/reading/practice-exam', {
        level,
        question_type: readingType,
      })
      setActiveData(res.data)
      setStartedAt(new Date().toISOString())
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Không thể tải đề đọc hiểu từ cơ sở dữ liệu.'
      setLoadError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async () => {
    if (!activeData) return
    if (!confirmOpen) {
      setConfirmOpen(true)
      return
    }
    setConfirmOpen(false)
    if (answeredCount < activeData.questions.length && !confirmOpen) {
      setSubmitError(`Bạn còn ${activeData.questions.length - answeredCount} câu chưa trả lời.`)
      return
    }

    setSubmitError('')
    const payload = activeData.questions.map((item) => ({
      question_id: item.id,
      selected_option: answers[item.id],
    }))

    try {
      const submitted = await submitMutation.mutateAsync({
        exam_id: activeData.exam_id ?? '',
        exam_type: 'reading',
        started_at: startedAt,
        answers: payload,
      })

      const reviewWithSelections = submitted.results.map((item) => ({
        ...item,
        selected_option: item.selected_option ?? answers[item.question_id],
      }))
      setReview(Object.fromEntries(reviewWithSelections.map((item) => [item.question_id, item])))
      setResult({ ...submitted, results: reviewWithSelections })
    } catch {
      setSubmitError('Không thể nộp bài. Vui lòng thử lại.')
    }
  }

  // Màn hình chọn đề trước khi làm bài
  if (!activeData || !question) {
    return (
      <section className="space-y-6">
        <div className="border-4 border-bauhaus-foreground bg-white p-6 shadow-hard-lg">
          <h2 className="text-xl font-bold uppercase text-bauhaus-foreground">
            Luyện Tập Đọc Hiểu JLPT
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Hệ thống tự động chọn đề bài đọc hiểu chuẩn đề thi từ ngân hàng đề thi đã nạp.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Bộ lọc Cấp độ */}
            <div>
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold uppercase text-bauhaus-foreground">
                  Cấp độ JLPT
                </label>
                <Badge>{level}</Badge>
              </div>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as Level)}
                className="mt-2 h-12 w-full border-2 border-bauhaus-foreground bg-white px-3 font-bold text-bauhaus-foreground focus:outline-none"
              >
                {(['N5', 'N4', 'N3', 'N2', 'N1'] as Level[]).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            {/* Bộ lọc Dạng bài đọc */}
            <div>
              <label className="text-sm font-bold uppercase text-bauhaus-foreground">
                Dạng bài đọc
              </label>
              <select
                value={readingType}
                onChange={(e) => setReadingType(e.target.value)}
                className="mt-2 h-12 w-full border-2 border-bauhaus-foreground bg-white px-3 font-bold text-bauhaus-foreground focus:outline-none"
              >
                {READING_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <Button
              type="button"
              variant="primary"
              className="h-12 w-full md:w-auto md:min-w-56"
              disabled={loading}
              onClick={handleStartExam}
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Đang lấy bài đọc...
                </span>
              ) : (
                'Bắt đầu làm bài'
              )}
            </Button>
          </div>
        </div>

        {loadError && <Toast message={loadError} onClose={() => setLoadError('')} />}
      </section>
    )
  }

  if (result) {
    return <ReadingResultScreen exam={activeData} result={result} onNewExam={() => { setResult(null); setActiveData(undefined); resetExam() }} />
  }

  const passage = activeData.passage
  return (
    <section className="space-y-4">
      {/* Thanh trạng thái phía trên */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-bauhaus-foreground bg-white p-3 shadow-hard">
        <div className="flex items-center gap-3">
          <Badge>{level}</Badge>
          <p className="font-bold text-bauhaus-foreground">Đã làm {progress} câu</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveData(undefined)}
            className="border-2 border-bauhaus-foreground bg-gray-100 px-3 py-1.5 text-xs font-bold text-bauhaus-foreground shadow-hard hover:bg-white active:translate-x-[1px] active:translate-y-[1px]"
          >
            Đổi bài khác
          </button>
          <button
            type="button"
            className="border-2 border-bauhaus-foreground bg-bauhaus-red px-5 py-1.5 text-sm font-bold text-white shadow-hard transition duration-200 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
            disabled={submitMutation.isPending}
            onClick={handleSubmit}
          >
            {submitMutation.isPending ? 'Đang nộp...' : 'Nộp bài'}
          </button>
        </div>
      </div>

      {submitError && <Toast message={submitError} onClose={() => setSubmitError('')} />}

      {/* Màn hình làm bài 2 cột */}
      <section className="grid gap-5 md:grid-cols-2">
        {/* Cột trái: Văn bản bài đọc */}
        <div className="space-y-3 md:sticky md:top-4 md:self-start">
          <div className="flex justify-end">
            <FuriganaToggle enabled={showFurigana} onToggle={() => setShowFurigana((v) => !v)} />
          </div>
          <ReadingPanel
            title={passage?.title}
            cleanText={passage?.clean_text ?? passage?.clean_content ?? 'Chưa có nội dung bài đọc.'}
            rawHtml={passage?.raw_html ?? ''}
            furiganaOn={showFurigana}
            evidence={review[question.id]?.evidence}
          />
        </div>

        {/* Cột phải: Câu hỏi và Đáp án */}
        <aside className="grid gap-4 md:sticky md:top-4 md:max-h-[calc(100vh-2rem)] md:self-start md:overflow-y-auto">
          <ProgressSegmented
            total={activeData.questions.length}
            completed={answeredCount}
            label="Tiến độ bài đọc"
          />
          <QuestionNavigator
            total={activeData.questions.length}
            currentIndex={currentIndex}
            answeredIndexes={Object.keys(answers).map((id) =>
              activeData.questions.findIndex((item) => item.id === id)
            )}
            onNavigate={setCurrentIndex}
          />
          <QuestionCard
            key={question.id}
            question={question}
            hideCheck
            selectedOption={answers[question.id]}
            onSelect={(selected) => setAnswers((curr) => ({ ...curr, [question.id]: selected }))}
            answerResult={review[question.id] ?? null}
          />
        </aside>
      </section>

      {confirmOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-30 grid place-items-center bg-bauhaus-foreground/70 p-4">
          <div className="w-full max-w-md border-4 border-bauhaus-foreground bg-white p-5 shadow-hard-lg">
            <h2 className="text-xl font-bold">Xác nhận nộp bài</h2>
            {activeData.questions.length - answeredCount > 0 ? (
              <p role="alert" className="mt-3 border-2 border-bauhaus-red bg-red-50 p-3 font-bold text-bauhaus-red">
                Còn {activeData.questions.length - answeredCount} câu chưa hoàn thành
              </p>
            ) : (
              <p className="mt-3">Bạn đã hoàn thành tất cả câu hỏi. Bạn có chắc muốn nộp bài?</p>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>
                Hủy
              </Button>
              <Button type="button" disabled={submitMutation.isPending} onClick={handleSubmit}>
                {submitMutation.isPending ? 'Đang nộp...' : 'Xác nhận'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
