import { useMemo, useState } from 'react'
import DOMPurify from 'dompurify'

import type { AnswerableQuestion, GrammarAnswerResult } from '../types/question'

interface QuestionCardProps {
  question: AnswerableQuestion
  onAnswer?: (isCorrect: boolean) => void
  onSelect?: (selectedOption: 'A' | 'B' | 'C' | 'D') => void
  onCheckAnswer?: (questionId: string, selectedOption: 'A' | 'B' | 'C' | 'D') => Promise<GrammarAnswerResult>
  answerResult?: GrammarAnswerResult | null
  hideCheck?: boolean
}

const fallbackExplanation = 'Chưa có giải thích cho câu này.'

export default function QuestionCard({ question, onAnswer, onSelect, onCheckAnswer, answerResult: externalResult, hideCheck = false }: QuestionCardProps) {
  const [selectedKey, setSelectedKey] = useState<'A' | 'B' | 'C' | 'D' | null>(null)
  const [localResult, setLocalResult] = useState<GrammarAnswerResult | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  const [answerError, setAnswerError] = useState(false)
  const result = externalResult ?? localResult
  const questionHtml = useMemo(
    () => DOMPurify.sanitize(question.question_text, { ALLOWED_TAGS: ['u', 'br'] }),
    [question.question_text],
  )

  const handleCheck = async () => {
    if (!selectedKey || isChecking || result) return
    setAnswerError(false)
    setIsChecking(true)
    try {
      const checked = question.correct_option
        ? { is_correct: selectedKey === question.correct_option, correct_option: question.correct_option, explanation: question.explanation }
        : onCheckAnswer
          ? await onCheckAnswer(question.id, selectedKey)
          : null
      if (!checked) return
      setLocalResult(checked)
      onAnswer?.(checked.is_correct)
    } catch {
      setAnswerError(true)
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <article className="rounded-md border border-slate-200 bg-white p-4 shadow-sm" data-testid="question-card">
      <p className="text-base font-semibold text-slate-900" dangerouslySetInnerHTML={{ __html: questionHtml }} />
      <div className="mt-4 grid gap-2">
        {question.options.map((option) => {
          const isSelected = selectedKey === option.option_key
          const isCorrect = Boolean(result) && result?.correct_option === option.option_key
          const isWrongSelection = Boolean(result) && isSelected && !isCorrect
          const stateClass = isCorrect
            ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
            : isWrongSelection
              ? 'border-rose-500 bg-rose-50 text-rose-800'
              : isSelected
                ? 'border-sky-500 bg-sky-50 text-sky-800'
                : 'border-slate-200 bg-white hover:border-emerald-400'
          return (
            <button
              key={option.option_key}
              type="button"
              aria-label={`${option.option_key} ${option.option_text}`}
              disabled={Boolean(result) || isChecking}
              className={`flex min-h-12 items-center gap-3 rounded-md border px-3 py-2 text-left transition ${stateClass}`}
              onClick={() => {
                setSelectedKey(option.option_key)
                onSelect?.(option.option_key)
              }}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-current text-sm font-semibold">{option.option_key}</span>
              <span>{option.option_text}</span>
            </button>
          )
        })}
      </div>

      {!hideCheck && <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          disabled={!selectedKey || isChecking || Boolean(result)}
          onClick={handleCheck}
        >
          {isChecking ? 'Đang kiểm tra...' : 'Kiểm tra'}
        </button>
        {!selectedKey && <span className="text-sm text-slate-500">Vui lòng chọn đáp án</span>}
      </div>}

      {result?.is_correct && <div className="mt-3 rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
        <p className="font-medium">Đúng</p>
        <p className="mt-1">Đáp án đúng: {result.correct_option}</p>
        <p className="mt-1">{result.explanation || fallbackExplanation}</p>
        {result.evidence && <p className="mt-1">Dẫn chứng: {result.evidence}</p>}
      </div>}
      {result && !result.is_correct && <div className="mt-3 rounded bg-rose-50 px-3 py-2 text-sm text-rose-700">
        <p className="font-medium">Sai</p>
        <p className="mt-1">Đáp án đúng: {result.correct_option}</p>
        <p className="mt-1">{result.explanation || fallbackExplanation}</p>
        {result.evidence && <p className="mt-1">Dẫn chứng: {result.evidence}</p>}
      </div>}
      {answerError && <p role="alert" className="mt-3 rounded bg-rose-50 px-3 py-2 text-sm text-rose-700">Không thể chấm đáp án. Vui lòng thử lại.</p>}
    </article>
  )
}
