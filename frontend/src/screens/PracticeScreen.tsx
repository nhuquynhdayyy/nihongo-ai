import { useMemo, useState } from 'react'

import QuestionCard from '../components/QuestionCard'
import Button from '../components/Button'
import Badge from '../components/Badge'
import Toast from '../components/Toast'
import { useCheckGrammarAnswer } from '../hooks/useCheckGrammarAnswer'
import { useGenerateQuestions } from '../hooks/useGenerateQuestions'
import type { AnswerableQuestion } from '../types/question'

type Level = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'
type PracticeType = 'grammar' | 'vocab'

type VocabQuestionType =
  | 'VOCAB_READING'
  | 'KANJI_IDENTIFY'
  | 'WORD_FORMATION'
  | 'VOCAB_CONTEXT'
  | 'SYNONYM_REPLACE'
  | 'VOCAB_USAGE'

type GrammarQuestionType =
  | 'ALL'
  | 'GRAMMAR_SELECTION'
  | 'SENTENCE_ORDER'
  | 'GRAMMAR_PASSAGE'

const endpoints: Record<PracticeType, string> = {
  grammar: '/api/grammar/generate-questions',
  vocab: '/api/vocab/generate-questions',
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

export default function PracticeScreen() {
  const [level, setLevel] = useState<Level>('N3')
  const [practiceType, setPracticeType] = useState<PracticeType>('grammar')
  const [grammarQuestionType, setGrammarQuestionType] = useState<GrammarQuestionType>('ALL')
  const [vocabQuestionType, setVocabQuestionType] = useState<string>('ALL')
  const [questionCount, setQuestionCount] = useState<number>(5)
  const [answers, setAnswers] = useState<boolean[]>([])

  const endpoint = endpoints[practiceType]
  const params = useMemo(
    () =>
      practiceType === 'grammar'
        ? { level, count: questionCount, question_type: grammarQuestionType }
        : { level, count: questionCount, question_type: vocabQuestionType },
    [grammarQuestionType, level, practiceType, questionCount, vocabQuestionType],
  )

  const mutation = useGenerateQuestions(endpoint)
  const answerMutation = useCheckGrammarAnswer(
    practiceType === 'grammar' ? '/api/grammar/check-answer' : '/api/vocab/check-answer',
  )
  const questions = (mutation.data ?? []) as AnswerableQuestion[]
  const answeredCount = answers.length
  const correctCount = answers.filter(Boolean).length

  const resetPractice = () => {
    setAnswers([])
    mutation.reset()
    answerMutation.reset()
  }

  const handleLevelChange = (nextLevel: Level) => {
    setLevel(nextLevel)
    resetPractice()
  }

  const handlePracticeTypeChange = (nextType: PracticeType) => {
    setPracticeType(nextType)
    resetPractice()
  }

  const startPractice = () => {
    setAnswers([])
    answerMutation.reset()
    mutation.mutate(params)
  }

  return (
    <section className="space-y-5">
      <div className="grid gap-5 border-2 border-bauhaus-foreground bg-white p-4 shadow-hard md:grid-cols-[minmax(0,1fr)_auto] md:border-4 md:p-6 md:shadow-hard-lg md:items-end">
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {/* Cấp độ */}
          <label className="grid gap-2 text-sm font-bold text-bauhaus-foreground">
            <span className="flex items-center justify-between gap-2">
              Cấp độ <Badge>{level}</Badge>
            </span>
            <select
              aria-label="Cấp độ"
              className="bauhaus-focus h-12 rounded-none border-2 border-bauhaus-foreground bg-white px-3 font-bold text-bauhaus-foreground"
              value={level}
              onChange={(event) => handleLevelChange(event.target.value as Level)}
            >
              <option value="N5">N5</option>
              <option value="N4">N4</option>
              <option value="N3">N3</option>
              <option value="N2">N2</option>
              <option value="N1">N1</option>
            </select>
          </label>

          {/* Loại bài */}
          <fieldset className="grid gap-1">
            <legend className="text-sm font-bold text-bauhaus-foreground">Loại bài</legend>
            <div className="flex h-12 border-2 border-bauhaus-foreground bg-bauhaus-muted p-1">
              <button
                type="button"
                className={`bauhaus-focus flex-1 px-3 text-sm font-bold transition duration-200 ${
                  practiceType === 'grammar'
                    ? 'border-2 border-bauhaus-foreground bg-amber-500 text-white shadow-hard'
                    : 'text-bauhaus-foreground hover:bg-white'
                }`}
                onClick={() => handlePracticeTypeChange('grammar')}
              >
                Ngữ pháp
              </button>
              <button
                type="button"
                className={`bauhaus-focus flex-1 px-3 text-sm font-bold transition duration-200 ${
                  practiceType === 'vocab'
                    ? 'border-2 border-bauhaus-foreground bg-bauhaus-blue text-white shadow-hard'
                    : 'text-bauhaus-foreground hover:bg-white'
                }`}
                onClick={() => handlePracticeTypeChange('vocab')}
              >
                Từ vựng
              </button>
            </div>
          </fieldset>

          {/* Dạng ngữ pháp */}
          {practiceType === 'grammar' && (
            <label className="grid gap-2 text-sm font-bold text-bauhaus-foreground">
              Dạng ngữ pháp
              <select
                aria-label="Dạng ngữ pháp"
                className="bauhaus-focus h-12 rounded-none border-2 border-bauhaus-foreground bg-white px-3 font-bold text-bauhaus-foreground"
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
            <label className="grid gap-2 text-sm font-bold text-bauhaus-foreground">
              Dạng từ vựng
              <select
                aria-label="Dạng từ vựng"
                className="bauhaus-focus h-12 rounded-none border-2 border-bauhaus-foreground bg-white px-3 font-bold text-bauhaus-foreground"
                value={vocabQuestionType}
                onChange={(event) => {
                  setVocabQuestionType(event.target.value)
                  resetPractice()
                }}
              >
                {VOCAB_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Số lượng câu hỏi */}
          <label className="grid gap-2 text-sm font-bold text-bauhaus-foreground">
            Số lượng câu
            <select
              aria-label="Số lượng câu"
              className="bauhaus-focus h-12 rounded-none border-2 border-bauhaus-foreground bg-white px-3 font-bold text-bauhaus-foreground"
              value={questionCount}
              onChange={(event) => {
                setQuestionCount(Number(event.target.value))
                resetPractice()
              }}
            >
              <option value={5}>5 câu</option>
              <option value={10}>10 câu</option>
              <option value={15}>15 câu</option>
            </select>
          </label>
        </div>

        <Button
          type="button"
          variant={practiceType === 'grammar' ? 'yellow' : 'primary'}
          className="h-12 w-full md:min-w-52 md:w-auto"
          disabled={mutation.isPending}
          onClick={startPractice}
        >
          {mutation.isPending ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />
              Đang tải đề...
            </span>
          ) : (
            'Bắt đầu luyện tập'
          )}
        </Button>
      </div>

      {mutation.isPending && (
        <div role="status" className="flex items-center justify-center gap-3 rounded-none border-2 border-bauhaus-foreground bg-white p-6 text-center text-bauhaus-foreground">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-bauhaus-blue border-t-transparent" aria-hidden="true" />
          Đang tải câu hỏi từ cơ sở dữ liệu...
        </div>
      )}

      {mutation.isError && <Toast message="Không thể tải câu hỏi. Vui lòng thử lại." />}

      {!mutation.isPending && mutation.data && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4 text-sm font-bold text-bauhaus-foreground">
            <span>Câu {Math.min(answeredCount + 1, questions.length)} / {questions.length}</span>
            <span className="text-emerald-700">Đúng: {correctCount}</span>
            <span className="text-rose-700">Sai: {answeredCount - correctCount}</span>
            <span>Tỷ lệ đúng: {answeredCount ? Math.round((correctCount / answeredCount) * 100) : 0}%</span>
          </div>

          <div className="grid gap-4">
            {questions.map((question, index) => (
              <QuestionCard
                key={question.id ?? index}
                question={question}
                onAnswer={(isCorrect) => setAnswers((current) => [...current, isCorrect])}
                onCheckAnswer={(questionId, selectedOption) =>
                  answerMutation.mutateAsync({ question_id: questionId, selected_option: selectedOption })
                }
              />
            ))}
          </div>
        </div>
      )}
    </section>
  )
} 