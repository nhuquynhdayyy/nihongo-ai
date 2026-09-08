import { useState } from 'react'

import FuriganaToggle from '../components/FuriganaToggle'
import QuestionCard from '../components/QuestionCard'
import QuestionNavigator from '../components/QuestionNavigator'
import ReadingPanel from '../components/ReadingPanel'
import { useGenerateQuestions } from '../hooks/useGenerateQuestions'
import type { ExamGenerateResponse, ReadingExamData } from '../types/reading'

interface ReadingExamScreenProps {
  data?: ReadingExamData
}

export default function ReadingExamScreen({ data }: ReadingExamScreenProps) {
  const [showFurigana, setShowFurigana] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answeredIndexes, setAnsweredIndexes] = useState<number[]>([])
  const mutation = useGenerateQuestions<ExamGenerateResponse>('/api/exams/generate')
  const activeData = data ?? (mutation.data ? { questions: mutation.data.questions, passage: mutation.data.passage } : undefined)

  if (!activeData) {
    return (
      <section className="rounded-md border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold">Đọc hiểu</h2>
        <p className="mt-2 text-slate-600">Tải một đề đọc hiểu từ backend để bắt đầu.</p>
        <button type="button" className="mt-4 rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white disabled:bg-slate-300" disabled={mutation.isPending} onClick={() => mutation.mutate({ jlpt_level: 'N4', skill_type: 'READING', num_questions: 5 })}>
          {mutation.isPending ? 'Đang tải...' : 'Tải bài đọc'}
        </button>
        {mutation.isError && <p role="alert" className="mt-3 text-rose-700">Không thể tải bài đọc.</p>}
      </section>
    )
  }

  const question = activeData.questions[currentIndex]
  const passage = activeData.passage

  return (
    <section className="grid gap-5 md:grid-cols-2">
      <div className="space-y-3 md:sticky md:top-4 md:self-start">
        <div className="flex justify-end"><FuriganaToggle enabled={showFurigana} onToggle={() => setShowFurigana((value) => !value)} /></div>
        <ReadingPanel title={passage?.title} cleanText={passage?.clean_text ?? passage?.clean_content ?? 'Nội dung bài đọc chưa được backend trả về.'} rawHtml={passage?.raw_html ?? ''} furiganaOn={showFurigana} />
      </div>
      <aside className="grid gap-4">
        <QuestionNavigator total={activeData.questions.length} currentIndex={currentIndex} answeredIndexes={answeredIndexes} onNavigate={setCurrentIndex} />
        <QuestionCard question={question} onAnswer={() => setAnsweredIndexes((current) => [...new Set([...current, currentIndex])])} />
      </aside>
    </section>
  )
}
