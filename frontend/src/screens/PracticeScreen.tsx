import { useMemo, useRef, useState } from 'react'

import QuestionCard from '../components/QuestionCard'
import Button from '../components/Button'
import Badge from '../components/Badge'
import Toast from '../components/Toast'
import CountdownTimer from '../components/CountdownTimer'
import QuestionSidebar from '../components/QuestionSidebar'
import ReadingExamScreen from './ReadingExamScreen'
import { useCheckGrammarAnswer } from '../hooks/useCheckGrammarAnswer'
import { useGenerateQuestions } from '../hooks/useGenerateQuestions'
import { apiClient } from '../lib/apiClient'
import type { AnswerableQuestion, GrammarAnswerResult } from '../types/question'
import type { ReadingExamData } from '../types/reading'

type Level = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'
type PracticeType = 'grammar' | 'vocab' | 'reading'
type StudyMode = 'practice' | 'test'

type MockExamPreset = {
  id: 'mini' | 'half' | 'full'
  title: string
  durationMinutes: number
  detail: string
  questionCount: number
}

type ExamGenerateResponse = {
  id: string
  questions: AnswerableQuestion[]
}

type ReadingQuestionType = 'ALL' | 'READING_SHORT' | 'READING_MEDIUM' | 'READING_LONG' | 'READING_COMPARISON' | 'READING_INFO'

const MOCK_EXAM_PRESETS: MockExamPreset[] = [
  { id: 'mini', title: 'Mini 20 câu', durationMinutes: 25, detail: 'Ngữ pháp + Từ vựng', questionCount: 20 },
  { id: 'half', title: 'Nửa đề N2', durationMinutes: 60, detail: '3 phần đầu', questionCount: 40 },
  { id: 'full', title: 'Đề đầy đủ N2', durationMinutes: 105, detail: 'như đề thật', questionCount: 60 },
]

type GrammarQuestionType =
  | 'ALL'
  | 'GRAMMAR_SELECTION'
  | 'SENTENCE_ORDER'
  | 'GRAMMAR_PASSAGE'

const endpoints: Record<PracticeType, string> = {
  grammar: '/api/grammar/generate-questions',
  vocab: '/api/vocab/generate-questions',
  reading: '/api/reading/practice-exam',
}

const GRAMMAR_TYPES = [
  { value: 'ALL', label: 'Tất cả dạng bài (Ngẫu nhiên)' },
  { value: 'GRAMMAR_SELECTION', label: 'Điền ngữ pháp câu đơn' },
  { value: 'SENTENCE_ORDER', label: 'Sắp xếp câu dạng sao (★)' },
  { value: 'GRAMMAR_PASSAGE', label: 'Điền ngữ pháp đoạn văn' },
]

const VOCAB_TYPES = [
  { value: 'ALL', label: 'Tất cả dạng bài (Ngẫu nhiên)' },
  { value: 'VOCAB_READING', label: 'Cách đọc Hiragana (漢字読み)' },
  { value: 'KANJI_IDENTIFY', label: 'Chọn chữ Hán (表記)' },
  { value: 'WORD_FORMATION', label: 'Từ ghép / Phái sinh (語形成 - N2)' },
  { value: 'VOCAB_CONTEXT', label: 'Điền theo ngữ cảnh (文脈規定)' },
  { value: 'SYNONYM_REPLACE', label: 'Tìm từ gần nghĩa (言い換え類義)' },
  { value: 'VOCAB_USAGE', label: 'Cách dùng từ (用法)' },
]

const READING_TYPES = [
  { value: 'ALL', label: 'Tất cả dạng bài (Ngẫu nhiên)' },
  { value: 'READING_SHORT', label: 'Đoạn văn ngắn' },
  { value: 'READING_MEDIUM', label: 'Trung văn' },
  { value: 'READING_LONG', label: 'Trường văn' },
  { value: 'READING_COMPARISON', label: 'So sánh ý kiến' },
  { value: 'READING_INFO', label: 'Tìm kiếm thông tin' },
]

// Dạng bài không có trong đề JLPT của từng cấp (dạng không liệt kê ở đây thì cấp nào cũng có)
const TYPE_LEVELS: Record<string, string[]> = {
  KANJI_IDENTIFY: ['N5', 'N4', 'N3', 'N2'],
  WORD_FORMATION: ['N2'],
  VOCAB_USAGE: ['N4', 'N3', 'N2', 'N1'],
  READING_LONG: ['N3', 'N2', 'N1'],
  READING_COMPARISON: ['N2', 'N1'],
}

const isTypeInLevel = (type: string, level: string) => TYPE_LEVELS[type]?.includes(level) ?? true

interface PracticeScreenProps {
  initialPracticeType?: PracticeType
}

export default function PracticeScreen({ initialPracticeType = 'grammar' }: PracticeScreenProps) {
  const [mode, setMode] = useState<StudyMode>('practice')
  const [level, setLevel] = useState<Level>('N3')
  const [practiceType, setPracticeType] = useState<PracticeType>(initialPracticeType)
  const [grammarQuestionType, setGrammarQuestionType] = useState<GrammarQuestionType>('ALL')
  const [vocabQuestionType, setVocabQuestionType] = useState<string>('ALL')
  const [readingQuestionType, setReadingQuestionType] = useState<ReadingQuestionType>('ALL')
  const [questionCount, setQuestionCount] = useState<number>(5)
  
  // Quản lý thời gian thi (có hỗ trợ Tự chọn / Custom)
  const [timerOption, setTimerOption] = useState<string>('5')
  const [customTimerMinutes, setCustomTimerMinutes] = useState<number>(10)
  const [selectedMockExam, setSelectedMockExam] = useState<MockExamPreset | null>(null)
  
  const [answers, setAnswers] = useState<boolean[]>([])
  const [activeQuestionIndex, setActiveQuestionIndex] = useState<number>(0)

  // State dành cho Chế độ Kiểm tra (Test Mode)
  const [testSelections, setTestSelections] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({})
  const [testResults, setTestResults] = useState<Record<string, GrammarAnswerResult>>({})
  const [isTestSubmitted, setIsTestSubmitted] = useState(false)
  const [isSubmittingTest, setIsSubmittingTest] = useState(false)
  const [testError, setTestError] = useState('')
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [generatedExamId, setGeneratedExamId] = useState<string | null>(null)
  const [readingData, setReadingData] = useState<ReadingExamData | null>(null)
  const submissionSavedRef = useRef(false)

  const effectiveTimerMinutes = selectedMockExam
    ? selectedMockExam.durationMinutes
    : timerOption === 'custom'
      ? customTimerMinutes
      : Number(timerOption)

  const endpoint = mode === 'test' ? '/api/exams/generate' : endpoints[practiceType]
  const params = useMemo(
    () =>
      mode === 'test'
        ? { jlpt_level: level, skill_type: 'MIXED', num_questions: selectedMockExam?.questionCount ?? 20 }
        : practiceType === 'grammar'
        ? { level, count: questionCount, question_type: grammarQuestionType }
        : practiceType === 'vocab'
          ? { level, count: questionCount, question_type: vocabQuestionType }
          : { level, count: questionCount, question_type: readingQuestionType },
    [grammarQuestionType, level, mode, practiceType, questionCount, readingQuestionType, selectedMockExam, vocabQuestionType],
  )

  const mutation = useGenerateQuestions<AnswerableQuestion[] | ExamGenerateResponse | ReadingExamData>(endpoint)
  const answerMutation = useCheckGrammarAnswer(
    practiceType === 'grammar' ? '/api/grammar/check-answer' : '/api/vocab/check-answer',
  )
  const questions = (mode === 'test' && mutation.data && !Array.isArray(mutation.data)
    ? mutation.data.questions
    : mutation.data ?? []) as AnswerableQuestion[]
  const hasQuestions = questions.length > 0
  const answeredCount = mode === 'test' ? Object.keys(testSelections).length : answers.length
  const correctCount = mode === 'test'
    ? Object.values(testResults).filter((r) => r.is_correct).length
    : answers.filter(Boolean).length

  // Danh sách index các câu đã được chọn đáp án
  const answeredIndexes = useMemo(() => {
    if (mode === 'test') {
      return questions
        .map((q, idx) => (testSelections[q.id] ? idx : -1))
        .filter((i) => i !== -1)
    }
    return answers.map((_, idx) => idx)
  }, [answers, mode, questions, testSelections])

  const resetPractice = () => {
    setAnswers([])
    setTestSelections({})
    setTestResults({})
    setIsTestSubmitted(false)
    setTestError('')
    setStartedAt(null)
    setGeneratedExamId(null)
    setReadingData(null)
    submissionSavedRef.current = false
    setActiveQuestionIndex(0)
    mutation.reset()
    answerMutation.reset()
  }

  const handleModeChange = (newMode: StudyMode) => {
    setMode(newMode)
    setSelectedMockExam(null)
    resetPractice()
  }

  const handleLevelChange = (nextLevel: Level) => {
    setLevel(nextLevel)
    // Dạng đang chọn không có ở cấp mới thì quay về "Ngẫu nhiên"
    if (!isTypeInLevel(vocabQuestionType, nextLevel)) setVocabQuestionType('ALL')
    if (!isTypeInLevel(readingQuestionType, nextLevel)) setReadingQuestionType('ALL')
    if (mode === 'test') setSelectedMockExam(null)
    resetPractice()
  }

  const handlePracticeTypeChange = (nextType: PracticeType) => {
    setPracticeType(nextType)
    resetPractice()
  }

  const selectedQuestionTypeLabel = practiceType === 'grammar'
    ? GRAMMAR_TYPES.find((item) => item.value === grammarQuestionType)?.label
    : practiceType === 'vocab'
      ? VOCAB_TYPES.find((item) => item.value === vocabQuestionType)?.label
      : READING_TYPES.find((item) => item.value === readingQuestionType)?.label
  const summaryQuestionType = selectedQuestionTypeLabel
    ?.replace('Tất cả dạng bài (Ngẫu nhiên)', 'Ngẫu nhiên')
    .replace(/\s*\(.*$/, '') || 'Ngẫu nhiên'

  if (readingData) {
    return (
      <ReadingExamScreen
        data={readingData}
        embedded
        initialLevel={level}
        initialMode={mode}
        onBack={() => {
          setReadingData(null)
          resetPractice()
        }}
      />
    )
  }

  const startPractice = () => {
    resetPractice()
    mutation.mutate(params, {
      onSuccess: (data) => {
        setStartedAt(Date.now())
        if (practiceType === 'reading' && !Array.isArray(data)) {
          setReadingData(data as ReadingExamData)
          return
        }
        if (mode === 'test' && !Array.isArray(data) && 'id' in data) setGeneratedExamId(data.id)
      },
    })
  }

  const selectMockExam = (preset: MockExamPreset) => {
    setSelectedMockExam(preset)
    resetPractice()
  }

  const startSelectedMockExam = () => {
    if (!selectedMockExam) return
    resetPractice()
    mutation.mutate(
      { jlpt_level: level, skill_type: 'MIXED', num_questions: selectedMockExam.questionCount, preset: selectedMockExam.id },
      {
        onSuccess: (data) => {
          setStartedAt(Date.now())
          if (!Array.isArray(data) && 'id' in data) setGeneratedExamId(data.id)
        },
      },
    )
  }

  const savePracticeSubmission = async (correct: number, total: number) => {
    if (!localStorage.getItem('access_token') || !startedAt || submissionSavedRef.current) return

    submissionSavedRef.current = true
    const scorePercentage = total ? Number(((correct / total) * 100).toFixed(2)) : 0
    try {
      await apiClient.post('/api/exams/submit-practice', {
        exam_type: practiceType,
        level,
        total_questions: total,
        correct_count: correct,
        score_percentage: scorePercentage,
        time_spent_seconds: Math.max(0, Math.floor((Date.now() - startedAt) / 1000)),
      })
    } catch {
      submissionSavedRef.current = false
      setTestError('Không thể lưu lịch sử bài làm. Vui lòng thử lại.')
    }
  }

  const handleFinishTest = async () => {
    if (isTestSubmitted || isSubmittingTest) return
    setIsSubmittingTest(true)
    setTestError('')

    try {
      if (generatedExamId) {
        const response = await apiClient.post('/api/exams/submit', {
          exam_id: generatedExamId,
          exam_type: 'mixed',
          started_at: startedAt ? new Date(startedAt).toISOString() : undefined,
          answers: questions.map((question) => ({
            question_id: question.id,
            selected_option: testSelections[question.id] || undefined, 
          })),
        })
        const resultsMap = Object.fromEntries(
          (response.data.results ?? []).map((result: GrammarAnswerResult & { question_id: string }) => [result.question_id, result]),
        ) as Record<string, GrammarAnswerResult>
        setTestResults(resultsMap)
        setIsTestSubmitted(true)
        return
      }

      const resultsMap: Record<string, GrammarAnswerResult> = {}
      for (const q of questions) {
        const selected = testSelections[q.id]
        if (q.correct_option) {
          resultsMap[q.id] = {
            is_correct: selected === q.correct_option,
            selected_option: selected,
            correct_option: q.correct_option,
            explanation: q.explanation || 'Chưa có giải thích cho câu này.',
          }
        } else if (selected) {
          try {
            const res = await answerMutation.mutateAsync({
              question_id: q.id,
              selected_option: selected,
            })
            resultsMap[q.id] = {
              ...res,
              selected_option: selected,
            }
          } catch {
            resultsMap[q.id] = {
              is_correct: false,
              selected_option: selected,
              correct_option: 'A',
              explanation: 'Không thể chấm câu hỏi này.',
            }
          }
        } else {
          resultsMap[q.id] = {
            is_correct: false,
            selected_option: undefined,
            correct_option: q.correct_option || 'A',
            explanation: 'Chưa chọn đáp án cho câu hỏi này.',
          }
        }
      }
      setTestResults(resultsMap)
      setIsTestSubmitted(true)
      await savePracticeSubmission(
        Object.values(resultsMap).filter((result) => result.is_correct).length,
        questions.length,
      )
    } catch {
      setTestError('Có lỗi xảy ra khi nộp bài. Vui lòng thử lại.')
    } finally {
      setIsSubmittingTest(false)
    }
  }

  return (
    <section className="practice-screen space-y-5" data-mode={mode}>
      {mutation.isPending && <div role="status" aria-live="polite">Đang tạo câu hỏi...</div>}
      {/* KHÔNG CÓ BÀI LÀM: Hiển thị Form Chọn Cấu Hình Đề Bài */}
      {!hasQuestions && !mutation.isPending && (
        <>
          {/* CỤM SUB-TABS TÁCH BIỆT RÕ RÀNG: LUYỆN TẬP VS KIỂM TRA */}
          <div className="practice-mode-tabs">
            <button
              type="button"
              aria-pressed={mode === 'practice'}
              onClick={() => handleModeChange('practice')}
              className={`bauhaus-focus flex-1 py-3.5 px-4 text-sm md:text-base font-black transition duration-200 ${
                mode === 'practice'
                  ? 'bg-amber-400 text-bauhaus-foreground shadow-inner border-b-4 border-bauhaus-foreground'
                  : 'bg-gray-100 text-gray-600 hover:bg-white'
              }`}
            >
              🏋️ Luyện tập (Xem đáp án & tra từ ngay)
            </button>
            <button
              type="button"
              aria-pressed={mode === 'test'}
              onClick={() => handleModeChange('test')}
              className={`bauhaus-focus flex-1 py-3.5 px-4 text-sm md:text-base font-black transition duration-200 ${
                mode === 'test'
                  ? 'bg-bauhaus-red text-white shadow-inner border-b-4 border-bauhaus-foreground'
                  : 'bg-gray-100 text-gray-600 hover:bg-white'
              }`}
            >
              ⏱️ Kiểm tra / Thi thử (Tính giờ đếm ngược)
            </button>
          </div>

          {/* Control Panel Cấu hình bài làm */}
          {mode === 'test' ? (
            <div className="mock-exam-picker">
              <div className="practice-mode-step">
              <div className="practice-step-title"><i>1</i>Bạn muốn luyện hay thi thử?</div>
              <div className="practice-mode-tabs practice-inline-mode-tabs">
                <button
                  type="button"
                  aria-pressed={mode === 'practice'}
                  onClick={() => handleModeChange('practice')}
                  className="practice-choice-card bauhaus-focus flex-1 px-4 text-sm font-black"
                >
                  <i>練</i><span><b>Luyện tập</b><small>Xem đáp án và tra từ ngay sau mỗi câu</small></span>
                </button>
                <button
                  type="button"
                  aria-pressed={mode === 'test'}
                  onClick={() => handleModeChange('test')}
                  className="practice-choice-card bauhaus-focus flex-1 px-4 text-sm font-black"
                >
                  <i>試</i><span><b>Thi thử</b><small>Tính giờ đếm ngược, đáp án hiện khi nộp bài</small></span>
                </button>
              </div>
              </div>
              <div className="mock-exam-picker-header">
                <div>
                  <h2>Luyện tập và thi thử JLPT</h2>
                  <p>Chọn cách bạn muốn học hôm nay, phần còn lại mình lo.</p>
                </div>
                <Badge>{level}</Badge>
              </div>

              <label className="mock-exam-level-label">
                <span className="practice-step-title"><i>2</i>Bạn đang ở cấp nào?</span>
                <div className="practice-level-options" aria-label="Cấp độ">
                  {(['N5', 'N4', 'N3', 'N2', 'N1'] as Level[]).map((option) => (
                  <button key={option} type="button" aria-pressed={level === option} onClick={() => handleLevelChange(option)}>
                    <b>{option}</b><small>{option === 'N5' ? 'Nhập môn' : option === 'N4' ? 'Cơ bản' : option === 'N3' ? 'Trung cấp' : option === 'N2' ? 'Khá' : 'Cao cấp'}</small>
                  </button>
                  ))}
                </div>
              </label>

              <div className="mock-exam-step-title"><i>3</i>Chọn mẫu đề</div>
              <div className="mock-exam-grid">
                {MOCK_EXAM_PRESETS.map((preset) => (
                  <article key={preset.id} className="mock-exam-card">
                    <h3>{preset.title.replace('N2', level)}</h3>
                    <p>{preset.durationMinutes} phút · {preset.detail}</p>
                    <button
                      type="button"
                      aria-pressed={selectedMockExam?.id === preset.id}
                      onClick={() => selectMockExam(preset)}
                      disabled={mutation.isPending}
                    >
                      {selectedMockExam?.id === preset.id ? 'Đã chọn' : 'Chọn mẫu'}
                    </button>
                  </article>
                ))}
              </div>

              <aside className="mock-exam-summary">
                <h3>Phiếu của bạn</h3>
                <div><span>Chế độ</span><strong>Thi thử tính giờ</strong></div>
                <div><span>Cấp độ</span><strong>{level}</strong></div>
                <div><span>Mẫu đề</span><strong>{selectedMockExam?.title.replace('N2', level) || 'Chọn bên trái'}</strong></div>
                <div><span>Nội dung</span><strong>{selectedMockExam?.detail || 'Chưa chọn'}</strong></div>
                <div><span>Thời gian</span><strong>{selectedMockExam ? `${selectedMockExam.durationMinutes} phút` : 'Tuỳ mẫu đề'}</strong></div>
                <button type="button" aria-label="Vào thi" className="mock-exam-start-button" disabled={!selectedMockExam || mutation.isPending} onClick={startSelectedMockExam}>
                  ⏱️ Vào thi
                </button>
                <p>Đáp án chỉ hiện sau khi nộp bài.</p>
              </aside>

              <p className="mock-exam-note">Thi thử không hiện đáp án cho đến khi nộp bài.</p>
            </div>
          ) : <div className="practice-config-card practice-flow-card">
            <div className="practice-flow-header flex items-center justify-between border-b border-gray-200 pb-3">
              <div>
                <h2 className="text-xl font-black uppercase text-bauhaus-foreground">
                  Luyện tập và thi thử JLPT
                </h2>
                <p className="text-xs text-gray-600 mt-0.5">
                  Vừa làm vừa tra từ nhanh (Click-to-Search) và xem giải thích chi tiết tức thì.
                </p>
              </div>
              <Badge>{level}</Badge>
            </div>

            <div className="practice-mode-step">
              <div className="practice-step-title"><i>1</i>Bạn muốn luyện hay thi thử?</div>
              <div className="practice-mode-tabs practice-inline-mode-tabs">
                <button type="button" aria-pressed={mode === 'practice'} onClick={() => handleModeChange('practice')} className="practice-choice-card bauhaus-focus flex-1 px-4 text-sm font-black">
                  <i>練</i><span><b> Luyện tập</b><small>Xem đáp án và tra từ ngay sau mỗi câu</small></span>
                </button>
                <button type="button" aria-pressed={mode === 'test'} onClick={() => handleModeChange('test')} className="practice-choice-card bauhaus-focus flex-1 px-4 text-sm font-black">
                  <i>試</i><span><b> Thi thử</b><small>Tính giờ đếm ngược, đáp án hiện khi nộp bài</small></span>
                </button>
              </div>
            </div>

            <div className="practice-config-grid practice-flow-grid grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-4 md:items-end">
              {/* Cấp độ */}
              <label className="practice-level-field practice-step grid gap-2 text-sm font-bold text-bauhaus-foreground">
                <span className="practice-step-title"><i>2</i>Bạn đang ở cấp nào?</span>
                <div className="practice-level-options" aria-label="Cấp độ">
                  {(['N5', 'N4', 'N3', 'N2', 'N1'] as Level[]).map((option) => (
                    <button key={option} type="button" aria-pressed={level === option} onClick={() => handleLevelChange(option)}>
                      <b>{option}</b><small>{option === 'N5' ? 'Nhập môn' : option === 'N4' ? 'Cơ bản' : option === 'N3' ? 'Trung cấp' : option === 'N2' ? 'Khá' : 'Cao cấp'}</small>
                    </button>
                  ))}
                </div>
              </label>

              {/* Loại bài */}
              <fieldset className="practice-step practice-type-step grid gap-1">
                <legend className="practice-step-title"><i>3</i>Hôm nay luyện phần nào?</legend>
                <div className="practice-type-options">
                  <button
                    type="button"
                    aria-label="Ngữ pháp"
                    aria-pressed={practiceType === 'grammar'}
                    className={`bauhaus-focus flex-1 px-3 text-sm font-bold transition duration-200 ${
                      practiceType === 'grammar'
                        ? 'border-2 border-bauhaus-foreground bg-amber-500 text-white shadow-hard'
                        : 'text-bauhaus-foreground hover:bg-white'
                    }`}
                    onClick={() => handlePracticeTypeChange('grammar')}
                  >
                    <i>文</i><span><b>Ngữ pháp</b><small>Mẫu câu và cách dùng</small></span>
                  </button>
                  <button
                    type="button"
                    aria-label="Từ vựng"
                    aria-pressed={practiceType === 'vocab'}
                    className={`bauhaus-focus flex-1 px-3 text-sm font-bold transition duration-200 ${
                      practiceType === 'vocab'
                        ? 'border-2 border-bauhaus-foreground bg-bauhaus-blue text-white shadow-hard'
                        : 'text-bauhaus-foreground hover:bg-white'
                    }`}
                    onClick={() => handlePracticeTypeChange('vocab')}
                  >
                    <i>語</i><span><b>Từ vựng</b><small>Nghĩa, cách đọc, ngữ cảnh</small></span>
                  </button>
                  <button
                    type="button"
                    aria-label="Đọc hiểu"
                    aria-pressed={practiceType === ('reading' as PracticeType)}
                    className="bauhaus-focus flex-1 px-3 text-sm font-bold text-bauhaus-foreground transition duration-200 hover:bg-white"
                    onClick={() => handlePracticeTypeChange('reading')}
                  >
                    <i>読</i><span><b>Đọc hiểu</b><small>Đoạn ngắn, tìm ý chính</small></span>
                  </button>
                </div>
              </fieldset>

              {/* Dạng ngữ pháp */}
              {practiceType === 'grammar' && (
                <label className="practice-step practice-question-type-step grid gap-2 text-sm font-bold text-bauhaus-foreground">
                  <span className="practice-step-title"><i>4</i>Muốn gặp dạng bài nào?</span>
                  <div className="practice-type-chips">
                    {GRAMMAR_TYPES.map((item) => <button key={item.value} type="button" aria-pressed={grammarQuestionType === item.value} onClick={() => { setGrammarQuestionType(item.value as GrammarQuestionType); resetPractice() }}>{item.value === 'ALL' ? 'Ngẫu nhiên' : item.label.replace(/\s*\(.*$/, '')}</button>)}
                  </div>
                  {/* Keep the native value available to existing form semantics. */}
                  <select
                    aria-label="Dạng ngữ pháp"
                    className="sr-only"
                    value={grammarQuestionType}
                    onChange={(event) => {
                      setGrammarQuestionType(event.target.value as GrammarQuestionType)
                      resetPractice()
                    }}
                  >
                    {GRAMMAR_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {/* Dạng từ vựng */}
              {practiceType === 'vocab' && (
                <label className="practice-step practice-question-type-step grid gap-2 text-sm font-bold text-bauhaus-foreground">
                  <span className="practice-step-title"><i>4</i>Muốn gặp dạng bài nào?</span>
                  <div className="practice-type-chips">
                    {VOCAB_TYPES.filter((t) => isTypeInLevel(t.value, level)).map((item) => <button key={item.value} type="button" aria-pressed={vocabQuestionType === item.value} onClick={() => { setVocabQuestionType(item.value); resetPractice() }}>{item.value === 'ALL' ? 'Ngẫu nhiên' : item.label.replace(/\s*\(.*$/, '')}</button>)}
                  </div>
                  <select
                    aria-label="Dạng từ vựng"
                    className="sr-only"
                    value={vocabQuestionType}
                    onChange={(event) => {
                      setVocabQuestionType(event.target.value)
                      resetPractice()
                    }}
                  >
                    {VOCAB_TYPES.filter((t) => isTypeInLevel(t.value, level)).map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {/* Dạng đọc hiểu: dùng chung form cấu hình với từ vựng/ngữ pháp */}
              {practiceType === 'reading' && (
                <label className="practice-step practice-question-type-step grid gap-2 text-sm font-bold text-bauhaus-foreground">
                  <span className="practice-step-title"><i>4</i>Muốn gặp dạng bài nào?</span>
                  <div className="practice-type-chips">
                    {READING_TYPES.filter((t) => isTypeInLevel(t.value, level)).map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        aria-pressed={readingQuestionType === item.value}
                        onClick={() => { setReadingQuestionType(item.value as ReadingQuestionType); resetPractice() }}
                      >
                        {item.value === 'ALL' ? 'Ngẫu nhiên' : item.label}
                      </button>
                    ))}
                  </div>
                  <select
                    aria-label="Dạng bài đọc hiểu"
                    className="sr-only"
                    value={readingQuestionType}
                    onChange={(event) => { setReadingQuestionType(event.target.value as ReadingQuestionType); resetPractice() }}
                  >
                    {READING_TYPES.filter((t) => isTypeInLevel(t.value, level)).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </label>
              )}

              {/* Chỉ hiển thị chọn số câu nếu không phải là Đọc hiểu */}
              {practiceType !== 'reading' && (
                <label className="practice-step practice-count-step grid gap-2 text-sm font-bold text-bauhaus-foreground">
                  <span className="practice-step-title"><i>5</i>Làm bao nhiêu câu?</span>
                  <div className="practice-count-control">
                    <output>{questionCount} <small>câu</small></output>
                    <input
                      type="range"
                      min={5}
                      max={15}
                      step={5}
                      value={questionCount}
                      aria-label="Số lượng câu"
                      onChange={(event) => { setQuestionCount(Number(event.target.value)); resetPractice() }}
                    />
                  </div>
                </label>
              )}

            </div>

            <aside className="practice-start-bar practice-summary-panel">
              <h3>Phiếu của bạn</h3>
              {mode === 'test' && <span className="sr-only">Thi thử tính giờ</span>}
              <div className="practice-summary-rows">
                <div><span>Chế độ</span><strong>Luyện tập</strong></div>
                <div><span>Cấp độ</span><strong className="practice-summary-level">{level}</strong></div>
                <div><span>Phần</span><strong>{practiceType === 'grammar' ? 'Ngữ pháp' : practiceType === 'vocab' ? 'Từ vựng' : 'Đọc hiểu'}</strong></div>
                <div><span>Dạng bài</span><strong>{summaryQuestionType}</strong></div>
                {practiceType !== 'reading' && (
                  <div><span>Số câu</span><strong>{questionCount} câu</strong></div>
                )}
              </div>
              <div>
                <strong>{level} · {practiceType === 'grammar' ? 'Ngữ pháp' : practiceType === 'vocab' ? 'Từ vựng' : 'Đọc hiểu'} · {questionCount} câu</strong>
                <small>Khoảng {Math.max(2, Math.round(questionCount * 0.8))} phút</small>
              </div>
              <Button
                type="button"
                variant={practiceType === 'grammar' ? 'yellow' : 'primary'}
                className="h-12 w-full md:min-w-64 md:w-auto text-base font-black"
                disabled={mutation.isPending}
                onClick={startPractice}
              >
                🏋️ Bắt đầu luyện tập
              </Button>
            </aside>
          </div>}
        </>
      )}

      {mutation.isError && <Toast message="Không thể tải câu hỏi. Vui lòng thử lại." />}
      {testError && <Toast message={testError} onClose={() => setTestError('')} />}

      {/* ĐÃ CÓ BÀI LÀM: Ẩn Form Cấu Hình - Hiển Thị Trang Làm Bài Chuyên Nghiệp */}
      {!mutation.isPending && hasQuestions && (
        <div className="space-y-5">
          {/* FLOATING SIDEBAR NAVIGATION ỐP VÀO MÉP PHẢI MÀN HÌNH */}
          <QuestionSidebar
            total={questions.length}
            answeredIndexes={answeredIndexes}
            currentIndex={activeQuestionIndex}
            onNavigate={setActiveQuestionIndex}
          />

          {/* Thanh Header Chuyên Nghiệp của Màn Hình Làm Bài */}
          <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 border-4 border-bauhaus-foreground bg-white p-4 shadow-hard-lg">
            <div className="flex items-center gap-3">
              <Badge>{level}</Badge>
              <div>
                <h3 className="text-base font-black uppercase text-bauhaus-foreground leading-tight">
                  {mode === 'test' ? '⏱️ Đề Thi Trắc Nghiệm JLPT' : '🏋️ Bài Luyện Tập Trắc Nghiệm'}
                </h3>
                <p className="text-xs font-bold text-gray-600">
                  Đã làm {answeredCount} / {questions.length} câu
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {mode === 'test' && !isTestSubmitted && (
                <CountdownTimer
                  initialSeconds={effectiveTimerMinutes * 60}
                  onTimeUp={handleFinishTest}
                  isPaused={isTestSubmitted}
                />
              )}

              {mode === 'test' && !isTestSubmitted && (
                <button
                  type="button"
                  onClick={handleFinishTest}
                  disabled={isSubmittingTest}
                  className="border-2 border-bauhaus-foreground bg-bauhaus-red px-5 py-2 text-sm font-black text-white shadow-hard transition duration-200 hover:brightness-95 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none disabled:opacity-50"
                >
                  {isSubmittingTest ? 'Đang chấm...' : '📝 Nộp bài thi'}
                </button>
              )}

              {/* Nút Đổi cấu hình / Thoát bài thi về lại màn hình chọn */}
              <button
                type="button"
                onClick={resetPractice}
                className="border-2 border-bauhaus-foreground bg-gray-100 px-3 py-2 text-xs font-bold text-bauhaus-foreground shadow-hard hover:bg-white active:translate-x-[1px] active:translate-y-[1px]"
                title="Quay lại form cấu hình chọn đề khác"
              >
                ⚙️ Đổi đề / Thoát
              </button>
            </div>
          </div>

          {/* Hộp Thống Kê Điểm Sau Khi Nộp Bài ở Test Mode */}
          {mode === 'test' && isTestSubmitted && (
            <div className="border-4 border-emerald-600 bg-emerald-50 p-5 shadow-hard-lg text-emerald-900">
              <h3 className="text-lg font-black uppercase tracking-wide">
                🏆 Kết Quả Bài Thi Trắc Nghiệm {level}
              </h3>
              <p className="mt-1 text-sm font-bold">
                Bạn trả lời đúng <strong>{correctCount} / {questions.length}</strong> câu hỏi ({Math.round((correctCount / questions.length) * 100)}%).
              </p>
              <p className="mt-1 text-xs text-emerald-800">
                Hãy cuộn xuống bên dưới để xem chi tiết từng câu trả lời đúng/sai và lời giải thích chi tiết!
              </p>
            </div>
          )}

          {/* Danh Sách Các Câu Hỏi */}
          <div className="grid gap-5">
            {questions.map((question, index) => (
              <QuestionCard
                key={question.id ?? index}
                question={question}
                questionIndex={index}
                disabledLookup={mode === 'test' && !isTestSubmitted} // Khóa Click-to-Search khi chưa nộp bài ở Test Mode
                hideCheck={mode === 'test'}     // Ẩn nút Kiểm tra riêng khi ở Test Mode
                selectedOption={testSelections[question.id]}
                answerResult={mode === 'test' && isTestSubmitted ? testResults[question.id] : undefined}
                onSelect={(selected) => {
                  if (mode === 'test') {
                    setTestSelections((prev) => ({ ...prev, [question.id]: selected }))
                  }
                  setActiveQuestionIndex(index)
                }}
                onAnswer={(isCorrect) => {
                  if (mode === 'practice') {
                    setAnswers((current) => {
                      const nextAnswers = [...current, isCorrect]
                      if (nextAnswers.length === questions.length) {
                        void savePracticeSubmission(nextAnswers.filter(Boolean).length, questions.length)
                      }
                      return nextAnswers
                    })
                  }
                  setActiveQuestionIndex(index)
                }}
                onCheckAnswer={(questionId, selectedOption) =>
                  answerMutation.mutateAsync({ question_id: questionId, selected_option: selectedOption })
                }
              />
            ))}
          </div>

          {/* Nút Nộp bài ở cuối trang cho Chế độ Kiểm tra */}
          {mode === 'test' && !isTestSubmitted && (
            <div className="flex justify-center pt-4 pb-8">
              <button
                type="button"
                onClick={handleFinishTest}
                disabled={isSubmittingTest}
                className="border-4 border-bauhaus-foreground bg-bauhaus-red px-10 py-3.5 text-lg font-black text-white shadow-hard-lg transition hover:brightness-95 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                {isSubmittingTest ? 'Đang chấm điểm bài thi...' : '📝 Nộp bài thi ngay'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
