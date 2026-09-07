import { useMemo, useState } from 'react'
import DOMPurify from 'dompurify'

import QuestionCard from '../components/QuestionCard'
import type { ReadingExamData } from '../types/reading'

const sampleReadingData: ReadingExamData = {
  passage: {
    title: '駅前の新しい店',
    clean_text:
      '先週、駅前に新しい店がオープンしました。店員さんはとても親切で、多くの人が便利になったと言っています。',
    raw_html:
      '<p><ruby>先週<rt>せんしゅう</rt></ruby>、<ruby>駅前<rt>えきまえ</rt></ruby>に新しい店がオープンしました。</p>',
  },
  questions: [
    {
      id: 'reading-1',
      question_text: '新しい店はどこにできましたか。',
      question_type: 'READING_COMPREHENSION',
      correct_option: 'B',
      explanation: '文章に「駅前に」とあります。',
      options: [
        { option_key: 'A', option_text: '学校の近く' },
        { option_key: 'B', option_text: '駅前' },
        { option_key: 'C', option_text: '公園の中' },
        { option_key: 'D', option_text: '図書館の前' },
      ],
    },
  ],
}

interface ReadingExamScreenProps {
  data?: ReadingExamData
}

export default function ReadingExamScreen({ data = sampleReadingData }: ReadingExamScreenProps) {
  const [showFurigana, setShowFurigana] = useState(false)
  const cleanText = data.passage.clean_text ?? data.passage.clean_content ?? ''
  const sanitizedHtml = useMemo(() => DOMPurify.sanitize(data.passage.raw_html), [data.passage.raw_html])

  return (
    <section className="grid gap-5 md:grid-cols-2">
      <article className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">{data.passage.title}</h2>
          <button
            type="button"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            onClick={() => setShowFurigana((value) => !value)}
          >
            {showFurigana ? 'Ẩn Furigana' : 'Hiện Furigana'}
          </button>
        </div>

        {showFurigana ? (
          <div
            data-testid="reading-raw-html"
            className="prose mt-4 max-w-none leading-8 text-slate-800"
            dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
          />
        ) : (
          <p className="mt-4 whitespace-pre-line leading-8 text-slate-800">{cleanText}</p>
        )}
      </article>

      <aside className="grid gap-4">
        {data.questions.map((question, index) => (
          <QuestionCard key={question.id ?? index} question={question} />
        ))}
      </aside>
    </section>
  )
}
