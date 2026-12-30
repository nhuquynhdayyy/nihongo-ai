import { useMemo, useState } from 'react'

import FuriganaToggle from '../components/FuriganaToggle'
import QuestionCard from '../components/QuestionCard'
import QuestionSidebar from '../components/QuestionSidebar'
import ReadingPanel from '../components/ReadingPanel'
import ReadingResultScreen from './ReadingResultScreen'
import ProgressSegmented from '../components/ProgressSegmented'
import QuestionNavigator from '../components/QuestionNavigator'
import Toast from '../components/Toast'
import Badge from '../components/Badge'
import Button from '../components/Button'
import CountdownTimer from '../components/CountdownTimer'
import { apiClient } from '../lib/apiClient'
import { useSubmitReadingExam } from '../hooks/useSubmitReadingExam'
import type { ReadingExamData, ReadingReviewResult, ReadingSubmitResponse } from '../types/reading'

type Level = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'
type StudyMode = 'practice' | 'test'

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
  embedded?: boolean
  onBack?: () => void
  initialLevel?: Level
  initialMode?: StudyMode
}

export default function ReadingExamScreen({ data, embedded = false, onBack, initialLevel = 'N3', initialMode = 'practice' }: ReadingExamScreenProps) {
  const [mode, setMode] = useState<StudyMode>(initialMode)
  const [level, setLevel] = useState<Level>(initialLevel)
  const [readingType, setReadingType] = useState<string>('ALL')

  // Quản lý thời gian làm bài Đọc hiểu (có Tự chọn / Custom)
  const [timerOption, setTimerOption] = useState<string>('10')
  const [customTimerMinutes, setCustomTimerMinutes] = useState<number>(15)

  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')

  const [activeData, setActiveData] = useState<ReadingExamData | undefined>(data)
  const [showFurigana, setShowFurigana] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({})
  const [review, setReview] = useState<Record<string, ReadingReviewResult>>({})
  const [result, setResult] = useState<ReadingSubmitResponse | null>(null)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString())

  const effectiveTimerMinutes = timerOption === 'custom' ? customTimerMinutes : Number(timerOption)

  const submitMutation = useSubmitReadingExam()
  const answeredCount = Object.keys(answers).length
  const question = activeData?.questions[currentIndex]
  const progress = activeData ? `${answeredCount}/${activeData.questions.length}` : '0/0'

  const answeredIndexes = useMemo(() => {
    if (!activeData) return []
    return Object.keys(answers)
      .map((id) => activeData.questions.findIndex((item) => item.id === id))
      .filter((idx) => idx !== -1)
  }, [activeData, answers])

  const resetExam = () => {
    setAnswers({})
    setReview({})
    setResult(null)
    setIsSubmitted(false)
    setSubmitError('')
    setCurrentIndex(0)
    setConfirmOpen(false)
  }

  const handleModeChange = (newMode: StudyMode) => {
    setMode(newMode)
    resetExam()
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

  // force = true: nộp thẳng, bỏ qua hộp thoại xác nhận (dùng khi hết giờ)
  const handleSubmit = async (force = false) => {
    if (!activeData) return
    if (!force && !confirmOpen) {
      setConfirmOpen(true)
      return
    }
    setConfirmOpen(false)

    setSubmitError('')
    const payload = activeData.questions.map((item) => ({
      question_id: item.id,
      selected_option: answers[item.id] || ('A' as const),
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
      setIsSubmitted(true)
    } catch {
      setSubmitError('Không thể nộp bài. Vui lòng thử lại.')
    }
  }

  // MÀN HÌNH CHỌN CẤU HÌNH ĐỀ BÀI (Chưa có activeData)
  if (!activeData || !question) {
    return (
      <section className="space-y-6">
        {/* CỤM SUB-TABS TÁCH BIỆT RÕ RÀNG: LUYỆN TẬP VS KIỂM TRA */}
        <div className="flex border-4 border-bauhaus-foreground bg-white shadow-hard">
          <button
            type="button"
            onClick={() => handleModeChange('practice')}
            disabled={loading}
            className={`bauhaus-focus flex-1 py-3.5 px-4 text-sm md:text-base font-black transition duration-200 ${
              mode === 'practice'
                ? 'bg-amber-400 text-bauhaus-foreground shadow-inner border-b-4 border-bauhaus-foreground'
                : 'bg-gray-100 text-gray-600 hover:bg-white'
            }`}
          >
            🏋️ Luyện tập đọc hiểu
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('test')}
            disabled={loading}
            className={`bauhaus-focus flex-1 py-3.5 px-4 text-sm md:text-base font-black transition duration-200 ${
              mode === 'test'
                ? 'bg-bauhaus-red text-white shadow-inner border-b-4 border-bauhaus-foreground'
                : 'bg-gray-100 text-gray-600 hover:bg-white'
            }`}
          >
            ⏱️ Thi thử đọc hiểu (Có tính giờ đếm ngược)
          </button>
        </div>

        <div className="border-4 border-bauhaus-foreground bg-white p-6 shadow-hard-lg space-y-6">
          {embedded && onBack && (
            <button
              type="button"
              onClick={onBack}
              className="border-2 border-bauhaus-foreground bg-gray-100 px-3 py-2 text-xs font-bold text-bauhaus-foreground shadow-hard hover:bg-white"
            >
              ← Quay lại các dạng luyện
            </button>
          )}
          <div>
            <h2 className="text-xl font-black uppercase text-bauhaus-foreground">
              {mode === 'test' ? '⏱️ Thi Thử Đọc Hiểu JLPT' : '🏋️ Luyện Tập Đọc Hiểu JLPT'}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {mode === 'test'
                ? 'Bài thi có đồng hồ đếm ngược, khóa tra từ nhanh để đảm bảo tính khách quan như đi thi thật.'
                : 'Luyện làm các đoạn văn JLPT chuẩn đề thi, bôi đen/click từ bất kỳ để tra từ nhanh và xem dẫn chứng.'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 md:items-end">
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
            <fieldset className="reading-type-picker">
              <legend className="text-sm font-bold text-bauhaus-foreground">
                Muốn gặp dạng bài nào?
              </legend>
              <div className="practice-type-chips mt-2">
                {READING_TYPES.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={readingType === item.value}
                    onClick={() => setReadingType(item.value)}
                  >
                    {item.value === 'ALL' ? 'Ngẫu nhiên' : item.label.split(' (')[0]}
                  </button>
                ))}
              </div>
              <select
                aria-label="Dạng bài đọc"
                hidden
                value={readingType}
                onChange={(e) => setReadingType(e.target.value)}
              >
                {READING_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </fieldset>

            {/* Cấu hình Thời gian làm bài cho Chế độ Kiểm tra (Có hỗ trợ Tự chọn Custom) */}
            {mode === 'test' && (
              <div>
                <label className="text-sm font-bold uppercase text-bauhaus-foreground">
                  Thời gian đếm ngược
                </label>
                <div className="mt-2 flex gap-2">
                  <select
                    value={timerOption}
                    onChange={(e) => setTimerOption(e.target.value)}
                    className="h-12 flex-1 border-2 border-bauhaus-foreground bg-white px-3 font-bold text-bauhaus-foreground focus:outline-none"
                  >
                    <option value="5">5 phút</option>
                    <option value="10">10 phút (Khuyên dùng)</option>
                    <option value="15">15 phút</option>
                    <option value="20">20 phút (Trường văn)</option>
                    <option value="custom">✏️ Tự chọn...</option>
                  </select>

                  {timerOption === 'custom' && (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={1}
                        max={180}
                        aria-label="Số phút tự chọn"
                        value={customTimerMinutes}
                        onChange={(e) => setCustomTimerMinutes(Math.max(1, Number(e.target.value)))}
                        className="h-12 w-20 border-2 border-bauhaus-foreground px-2 text-center font-black focus:outline-none"
                      />
                      <span className="text-xs font-bold text-bauhaus-foreground">phút</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              variant={mode === 'test' ? 'danger' : 'primary'}
              className="h-12 w-full md:w-auto md:min-w-60 font-black text-base"
              disabled={loading}
              onClick={handleStartExam}
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Đang lấy bài đọc...
                </span>
              ) : mode === 'test' ? (
                `⏱️ Bắt đầu thi (${effectiveTimerMinutes} phút)`
              ) : (
                '🏋️ Bắt đầu làm bài'
              )}
            </Button>
          </div>
        </div>

        {loadError && <Toast message={loadError} onClose={() => setLoadError('')} />}
      </section>
    )
  }

  if (result) {
    return (
      <ReadingResultScreen
        exam={activeData}
        result={result}
        onNewExam={() => {
          if (embedded && onBack) {
            onBack()
            return
          }
          setResult(null)
          setActiveData(undefined)
          resetExam()
        }}
      />
    )
  }

  const passage = activeData.passage
  return (
    <section className="space-y-5">
      {/* FLOATING SIDEBAR NAVIGATION ỐP VÀO MÉP PHẢI MÀN HÌNH */}
      <QuestionSidebar
        total={activeData.questions.length}
        answeredIndexes={answeredIndexes}
        currentIndex={currentIndex}
        onNavigate={setCurrentIndex}
        title="Danh sách câu"
      />

      {/* MÀN HÌNH LÀM BÀI ĐỘC LẬP - HIDE TOÀN BỘ FORM CẤU HÌNH */}
      <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 border-4 border-bauhaus-foreground bg-white p-4 shadow-hard-lg">
        <div className="flex items-center gap-3">
          <Badge>{level}</Badge>
          <div>
            <h3 className="text-base font-black uppercase text-bauhaus-foreground leading-tight">
              {mode === 'test' ? '⏱️ Thi Thử Đọc Hiểu JLPT' : '🏋️ Luyện Tập Đọc Hiểu'}
            </h3>
            <p className="text-xs font-bold text-gray-600">Đã làm {progress} câu</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {mode === 'test' && (
            <CountdownTimer
              initialSeconds={effectiveTimerMinutes * 60}
              onTimeUp={() => handleSubmit(true)}
              isPaused={isSubmitted || Boolean(result)}
            />
          )}

          {!isSubmitted && (
            <button
              type="button"
              className="border-2 border-bauhaus-foreground bg-bauhaus-red px-5 py-2 text-sm font-black text-white shadow-hard transition duration-200 hover:brightness-95 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none disabled:opacity-50"
              disabled={submitMutation.isPending}
              onClick={() => handleSubmit()}
            >
              {submitMutation.isPending ? 'Đang nộp...' : 'Nộp bài'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setActiveData(undefined)
              if (embedded && onBack) onBack()
            }}
            className="border-2 border-bauhaus-foreground bg-gray-100 px-3 py-2 text-xs font-bold text-bauhaus-foreground shadow-hard hover:bg-white active:translate-x-[1px] active:translate-y-[1px]"
            title="Quay lại chọn đề đọc hiểu khác"
          >
            ⚙️ Đổi đề / Thoát
          </button>
        </div>
      </div>

      {submitError && <Toast message={submitError} onClose={() => setSubmitError('')} />}

      {/* Màn hình làm bài 2 cột */}
      <section className="grid gap-5 md:grid-cols-2">
        {/* Cột trái: Văn bản bài đọc */}
        <div className="space-y-3 md:sticky md:top-24 md:self-start">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-500 italic">
              {mode === 'test' && !isSubmitted
                ? '🔒 Đã khóa tính năng tra từ nhanh (Chế độ thi)'
                : '💡 Tip: Bôi đen/click từ bất kỳ để tra từ nhanh'}
            </span>
            <FuriganaToggle enabled={showFurigana} onToggle={() => setShowFurigana((v) => !v)} />
          </div>
          <ReadingPanel
            title={passage?.title}
            cleanText={passage?.clean_text ?? passage?.clean_content ?? 'Chưa có nội dung bài đọc.'}
            rawHtml={passage?.raw_html ?? ''}
            furiganaOn={showFurigana}
            evidence={review[question.id]?.evidence}
            evidenceSpans={review[question.id]?.evidence_spans}
            disabledLookup={mode === 'test' && !isSubmitted}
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
            answeredIndexes={answeredIndexes}
            onNavigate={setCurrentIndex}
          />
          <QuestionCard
            key={question.id}
            question={question}
            questionIndex={currentIndex}
            hideCheck
            disabledLookup={mode === 'test' && !isSubmitted}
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
              <Button type="button" disabled={submitMutation.isPending} onClick={() => handleSubmit()}>
                {submitMutation.isPending ? 'Đang nộp...' : 'Xác nhận'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
