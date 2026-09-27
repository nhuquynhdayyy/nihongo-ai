import { useMemo, useState } from 'react'
import DOMPurify from 'dompurify'

import ClickToLookup from './VocabLookup/ClickToLookup'
import type { AnswerableQuestion, GrammarAnswerResult } from '../types/question'

interface QuestionCardProps {
  question: AnswerableQuestion
  questionIndex?: number
  onAnswer?: (isCorrect: boolean) => void
  onSelect?: (selectedOption: 'A' | 'B' | 'C' | 'D') => void
  onCheckAnswer?: (questionId: string, selectedOption: 'A' | 'B' | 'C' | 'D') => Promise<GrammarAnswerResult>
  answerResult?: GrammarAnswerResult | null
  selectedOption?: 'A' | 'B' | 'C' | 'D'
  hideCheck?: boolean
  disabledLookup?: boolean
}

const fallbackExplanation = 'Chưa có giải thích cho câu này.'

export default function QuestionCard({
  question,
  questionIndex,
  onAnswer,
  onSelect,
  onCheckAnswer,
  answerResult: externalResult,
  selectedOption,
  hideCheck = false,
  disabledLookup = false,
}: QuestionCardProps) {
  const [selectedKey, setSelectedKey] = useState<'A' | 'B' | 'C' | 'D' | null>(null)
  const [localResult, setLocalResult] = useState<GrammarAnswerResult | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  const [answerError, setAnswerError] = useState(false)
  const result = externalResult ?? localResult
  const answeredKey = selectedKey ?? selectedOption ?? result?.selected_option
  const selectedOptionText = question.options.find((option) => option.option_key === answeredKey)?.option_text
  const correctOptionText = question.options.find((option) => option.option_key === result?.correct_option)?.option_text
  const isGrammarQuestion = question.question_type === 'GRAMMAR_CHOICE'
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
        ? {
            is_correct: selectedKey === question.correct_option,
            selected_option: selectedKey,
            correct_option: question.correct_option,
            explanation: question.explanation,
          }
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

  const cardId = questionIndex !== undefined ? `question-card-${questionIndex}` : `question-card-${question.id}`

  return (
    <ClickToLookup disabled={disabledLookup}>
      <article id={cardId} className="border-2 border-bauhaus-foreground bg-white p-4 shadow-hard md:border-4 md:p-6 md:shadow-hard-lg" data-testid="question-card">
        <p className="font-jp text-base font-bold leading-relaxed text-bauhaus-foreground md:text-lg" dangerouslySetInnerHTML={{ __html: questionHtml }} />
        <div className="mt-4 grid gap-2">
          {question.options.map((option) => {
            const isSelected = answeredKey === option.option_key
            const isCorrect = Boolean(result) && result?.correct_option === option.option_key
            const isWrongSelection = Boolean(result) && isSelected && !isCorrect
            const stateClass = isCorrect
              ? 'border-bauhaus-blue bg-bauhaus-blue text-white'
              : isWrongSelection
                ? 'border-bauhaus-red bg-bauhaus-red text-white'
                : isSelected
                  ? isGrammarQuestion
                    ? 'border-bauhaus-foreground bg-bauhaus-yellow text-bauhaus-foreground shadow-hard'
                    : 'border-bauhaus-blue bg-blue-50 text-bauhaus-foreground'
                  : 'border-2 border-bauhaus-foreground bg-white hover:bg-bauhaus-muted'

            const optionHtml = DOMPurify.sanitize(option.option_text, { ALLOWED_TAGS: ['u', 'br'] })

            return (
              <button
                key={option.option_key}
                type="button"
                aria-label={`${option.option_key} ${option.option_text}`}
                disabled={Boolean(result) || isChecking}
                className={`bauhaus-focus flex min-h-14 items-center gap-3 border-2 px-3 py-2 text-left font-jp transition duration-200 ease-out ${stateClass}`}
                onClick={() => {
                  setSelectedKey(option.option_key)
                  onSelect?.(option.option_key)
                }}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center border-2 border-current text-sm font-black">{option.option_key}</span>
                <span dangerouslySetInnerHTML={{ __html: optionHtml }} />
              </button>
            )
          })}
        </div>

        {!hideCheck && <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={`bauhaus-focus border-2 border-bauhaus-foreground px-4 py-2 text-sm font-bold shadow-hard transition duration-200 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 ${isGrammarQuestion ? 'bg-bauhaus-yellow text-bauhaus-foreground' : 'bg-bauhaus-blue text-white'}`}
            disabled={!selectedKey || isChecking || Boolean(result)}
            onClick={handleCheck}
          >
            {isChecking ? 'Đang kiểm tra...' : 'Kiểm tra'}
          </button>
          {!selectedKey && <span className="text-sm text-bauhaus-foreground">Vui lòng chọn đáp án</span>}
        </div>}

        {result?.is_correct && <div className="mt-4 border-t-4 border-bauhaus-blue bg-blue-50 px-3 py-3 text-sm text-bauhaus-foreground">
          <p className="font-medium">Đúng</p>
          <p className="mt-1">
            Bạn đã chọn: {answeredKey}
            {selectedOptionText ? (
              <> - <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(selectedOptionText, { ALLOWED_TAGS: ['u', 'br'] }) }} /></>
            ) : ''}
          </p>
          <p className="mt-1">Vì sao đúng: {result.explanation || fallbackExplanation}</p>
          {result.evidence && <p className="mt-1">Dẫn chứng: {result.evidence}</p>}
        </div>}

        {result && !result.is_correct && <div className="mt-4 border-t-4 border-bauhaus-red bg-red-50 px-3 py-3 text-sm text-bauhaus-foreground">
          <p className="font-medium">Sai</p>
          <p className="mt-1 font-medium">
            Bạn đã chọn: {answeredKey}
            {selectedOptionText ? (
              <> - <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(selectedOptionText, { ALLOWED_TAGS: ['u', 'br'] }) }} /></>
            ) : ''}
          </p>
          <p className="mt-1">Vì sao sai: Lựa chọn này không phù hợp với ngữ cảnh của câu hỏi.</p>
          <p className="mt-1 font-medium text-bauhaus-blue">
            Đáp án đúng: {result.correct_option}
            {correctOptionText ? (
              <> - <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(correctOptionText, { ALLOWED_TAGS: ['u', 'br'] }) }} /></>
            ) : ''}
          </p>
          <p className="mt-1">Vì sao đúng: {result.explanation || fallbackExplanation}</p>
          {result.evidence && <p className="mt-1">Dẫn chứng: {result.evidence}</p>}
        </div>}

        {answerError && <p role="alert" className="mt-3 border-t-4 border-bauhaus-foreground bg-red-50 px-3 py-2 text-sm text-bauhaus-red">Không thể chấm đáp án. Vui lòng thử lại.</p>}
      </article>
    </ClickToLookup>
  )
}