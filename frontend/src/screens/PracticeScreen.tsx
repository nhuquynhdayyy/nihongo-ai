import { useMemo, useState } from 'react'

import QuestionCard from '../components/QuestionCard'
import Toast from '../components/Toast'
import { useCheckGrammarAnswer } from '../hooks/useCheckGrammarAnswer'
import { useGenerateQuestions } from '../hooks/useGenerateQuestions'
import type { AnswerableQuestion } from '../types/question'

type Level = 'N5' | 'N4' | 'N3'
type PracticeType = 'grammar' | 'vocab'
type VocabQuestionType = 'VOCAB_READING' | 'KANJI_IDENTIFY'
type GrammarQuestionType = 'PARTICLE' | 'VERB_FORM'

const endpoints: Record<PracticeType, string> = {
  grammar: '/api/grammar/generate-questions',
  vocab: '/api/vocab/generate-questions',
}

export default function PracticeScreen() {
  const [level, setLevel] = useState<Level>('N5')
  const [practiceType, setPracticeType] = useState<PracticeType>('grammar')
  const [grammarQuestionType, setGrammarQuestionType] = useState<GrammarQuestionType>('PARTICLE')
  const [vocabQuestionType, setVocabQuestionType] = useState<VocabQuestionType>('VOCAB_READING')
  const [answers, setAnswers] = useState<boolean[]>([])
  const endpoint = endpoints[practiceType]
  const params = useMemo(
    () => practiceType === 'grammar'
      ? { level, count: 5, question_type: grammarQuestionType }
      : { level, count: 5, question_type: vocabQuestionType },
    [grammarQuestionType, level, practiceType, vocabQuestionType],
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

  const handleVocabQuestionTypeChange = (nextType: VocabQuestionType) => {
    setVocabQuestionType(nextType)
    resetPractice()
  }

  const handleGrammarQuestionTypeChange = (nextType: GrammarQuestionType) => {
    setGrammarQuestionType(nextType)
    resetPractice()
  }

  const startPractice = () => {
    setAnswers([])
    answerMutation.reset()
    mutation.mutate(params)
  }

  return (
    <section className="space-y-5">
      <div className="grid gap-4 rounded-md border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium text-slate-700">
            Cấp độ
            <select aria-label="Cấp độ" className="h-10 rounded-md border border-slate-300 bg-white px-3 text-slate-900" value={level} onChange={(event) => handleLevelChange(event.target.value as Level)}>
              <option value="N5">N5</option>
              <option value="N4">N4</option>
              <option value="N3">N3</option>
            </select>
          </label>
          <fieldset className="grid gap-1">
            <legend className="text-sm font-medium text-slate-700">Loại bài</legend>
            <div className="flex h-10 rounded-md border border-slate-300 bg-slate-100 p-1">
              <button type="button" className={`rounded px-3 text-sm font-medium ${practiceType === 'grammar' ? 'bg-emerald-600 text-white' : 'text-slate-700'}`} onClick={() => handlePracticeTypeChange('grammar')}>Ngữ pháp</button>
              <button type="button" className={`rounded px-3 text-sm font-medium ${practiceType === 'vocab' ? 'bg-emerald-600 text-white' : 'text-slate-700'}`} onClick={() => handlePracticeTypeChange('vocab')}>Từ vựng</button>
            </div>
          </fieldset>
          {practiceType === 'grammar' && (
            <label className="grid gap-1 text-sm font-medium text-slate-700">
              Dạng ngữ pháp
              <select
                aria-label="Dạng ngữ pháp"
                className="h-10 rounded-md border border-slate-300 bg-white px-3 text-slate-900"
                value={grammarQuestionType}
                onChange={(event) => handleGrammarQuestionTypeChange(event.target.value as GrammarQuestionType)}
              >
                <option value="PARTICLE">Điền trợ từ</option>
                <option value="VERB_FORM">Chia thể động từ</option>
              </select>
            </label>
          )}
          {practiceType === 'vocab' && (
            <label className="grid gap-1 text-sm font-medium text-slate-700">
              Dạng từ vựng
              <select
                aria-label="Dạng từ vựng"
                className="h-10 rounded-md border border-slate-300 bg-white px-3 text-slate-900"
                value={vocabQuestionType}
                onChange={(event) => handleVocabQuestionTypeChange(event.target.value as VocabQuestionType)}
              >
                <option value="VOCAB_READING">Chọn cách đọc Kanji</option>
                <option value="KANJI_IDENTIFY">Chọn Kanji theo cách đọc</option>
              </select>
            </label>
          )}
        </div>
        <button type="button" className="h-10 w-full rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 md:w-auto" disabled={mutation.isPending} onClick={startPractice}>
          {mutation.isPending ? <span className="inline-flex items-center gap-2"><span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />Đang tạo...</span> : 'Bắt đầu luyện tập'}
        </button>
      </div>

      {mutation.isPending && <div role="status" className="flex items-center justify-center gap-3 rounded-md border border-slate-200 bg-white p-6 text-center text-slate-600"><span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" aria-hidden="true" />Đang tải câu hỏi...</div>}
      {mutation.isError && <Toast message="Không thể tải câu hỏi. Vui lòng thử lại." />}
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
              onCheckAnswer={(questionId, selectedOption) => answerMutation.mutateAsync({ question_id: questionId, selected_option: selectedOption })}
            />)}
          </div>
        </div>
      )}
    </section>
  )
}
