import { useMemo, useState } from 'react'
import DOMPurify from 'dompurify'

import type { AnswerableQuestion } from '../types/question'

interface QuestionCardProps {
  question: AnswerableQuestion
  onAnswer?: (isCorrect: boolean) => void
}

export default function QuestionCard({ question, onAnswer }: QuestionCardProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const questionHtml = useMemo(
    () => DOMPurify.sanitize(question.question_text, { ALLOWED_TAGS: ['u', 'br'] }),
    [question.question_text],
  )

  const selectedIsCorrect = useMemo(() => {
    if (!selectedKey || !question.correct_option) {
      return null
    }
    return selectedKey === question.correct_option
  }, [question.correct_option, selectedKey])

  const handleSelect = (optionKey: string) => {
    if (selectedKey) {
      return
    }

    setSelectedKey(optionKey)
    if (question.correct_option) {
      onAnswer?.(optionKey === question.correct_option)
    }
  }

  return (
    <article className="rounded-md border border-slate-200 bg-white p-4 shadow-sm" data-testid="question-card">
      <p
        className="text-base font-semibold text-slate-900"
        dangerouslySetInnerHTML={{ __html: questionHtml }}
      />
      <div className="mt-4 grid gap-2">
        {question.options.map((option) => {
          const isSelected = selectedKey === option.option_key
          const isCorrect = question.correct_option === option.option_key
          const stateClass = !selectedKey
            ? 'border-slate-200 bg-white hover:border-emerald-400'
            : isCorrect
              ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
              : isSelected
                ? 'border-rose-500 bg-rose-50 text-rose-800'
                : 'border-slate-200 bg-slate-50 text-slate-500'

          return (
            <button
              key={option.option_key}
              type="button"
              aria-label={`${option.option_key} ${option.option_text}`}
              disabled={Boolean(selectedKey)}
              className={`flex min-h-12 items-center gap-3 rounded-md border px-3 py-2 text-left transition ${stateClass}`}
              onClick={() => handleSelect(option.option_key)}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-current text-sm font-semibold">
                {option.option_key}
              </span>
              <span>{option.option_text}</span>
            </button>
          )
        })}
      </div>

      {selectedIsCorrect === true && (
        <p className="mt-3 rounded bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">Đúng</p>
      )}
      {selectedIsCorrect === false && (
        <div className="mt-3 rounded bg-rose-50 px-3 py-2 text-sm text-rose-700">
          <p className="font-medium">Sai</p>
          {question.explanation && <p className="mt-1">{question.explanation}</p>}
        </div>
      )}
      {selectedKey && selectedIsCorrect === null && (
        <p className="mt-3 rounded bg-slate-100 px-3 py-2 text-sm text-slate-600">Đã chọn {selectedKey}</p>
      )}
    </article>
  )
}
