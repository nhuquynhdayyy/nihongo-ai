import { useMemo, useState } from 'react'

import QuestionCard from '../components/QuestionCard'
import { useCheckGrammarAnswer } from '../hooks/useCheckGrammarAnswer'
import { useGenerateQuestions } from '../hooks/useGenerateQuestions'
import type { AnswerableQuestion } from '../types/question'

type Level = 'N5' | 'N4' | 'N3'
type PracticeType = 'grammar' | 'vocab'

const endpoints: Record<PracticeType, string> = {
  grammar: '/api/grammar/generate-questions',
  vocab: '/api/vocab/generate-questions',
}

export default function PracticeScreen() {
  const [level, setLevel] = useState<Level>('N5')
  const [practiceType, setPracticeType] = useState<PracticeType>('grammar')
  const [answers, setAnswers] = useState<boolean[]>([])
  const endpoint = endpoints[practiceType]
  const params = useMemo(() => ({ level, count: 5 }), [level])
  const mutation = useGenerateQuestions(endpoint)
  const answerMutation = useCheckGrammarAnswer()
  const questions = (mutation.data ?? []) as AnswerableQuestion[]
  const answeredCount = answers.length
  const correctCount = answers.filter(Boolean).length

  const startPractice = () => {
    setAnswers([])
    mutation.mutate(params)
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-4 rounded-md border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-end md:justify-between">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium text-slate-700">
            Cấp độ
            <select aria-label="Cấp độ" className="h-10 rounded-md border border-slate-300 bg-white px-3 text-slate-900" value={level} onChange={(event) => setLevel(event.target.value as Level)}>
              <option value="N5">N5</option>
              <option value="N4">N4</option>
              <option value="N3">N3</option>
            </select>
          </label>
          <fieldset className="grid gap-1">
            <legend className="text-sm font-medium text-slate-700">Loại bài</legend>
            <div className="flex h-10 rounded-md border border-slate-300 bg-slate-100 p-1">
              <button type="button" className={`rounded px-3 text-sm font-medium ${practiceType === 'grammar' ? 'bg-emerald-600 text-white' : 'text-slate-700'}`} onClick={() => setPracticeType('grammar')}>Ngữ pháp</button>
              <button type="button" className={`rounded px-3 text-sm font-medium ${practiceType === 'vocab' ? 'bg-emerald-600 text-white' : 'text-slate-700'}`} onClick={() => setPracticeType('vocab')}>Từ vựng</button>
            </div>
          </fieldset>
        </div>
        <button type="button" className="h-10 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300" disabled={mutation.isPending} onClick={startPractice}>
          {mutation.isPending ? 'Đang tạo...' : 'Bắt đầu luyện tập'}
        </button>
      </div>

      {mutation.isPending && <div role="status" className="rounded-md border border-slate-200 bg-white p-6 text-center text-slate-600">Đang tải câu hỏi...</div>}
      {mutation.isError && <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-4 text-rose-700">Không thể tải câu hỏi. Vui lòng thử lại.</div>}
      {!mutation.isPending && mutation.data && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4 text-sm text-slate-600">
            <span>Câu {Math.min(answeredCount + 1, questions.length)} / {questions.length}</span>
            <span>Đúng: {correctCount}</span>
            <span>Sai: {answeredCount - correctCount}</span>
            <span>Tỷ lệ đúng: {answeredCount ? Math.round((correctCount / answeredCount) * 100) : 0}%</span>
          </div>
          <div className="grid gap-4">
            {questions.map((question, index) => <QuestionCard
              key={question.id ?? index}
              question={question}
              onAnswer={(isCorrect) => setAnswers((current) => [...current, isCorrect])}
              onCheckAnswer={practiceType === 'grammar' ? (questionId, selectedOption) => answerMutation.mutateAsync({ question_id: questionId, selected_option: selectedOption }) : undefined}
            />)}
          </div>
        </div>
      )}
    </section>
  )
}
