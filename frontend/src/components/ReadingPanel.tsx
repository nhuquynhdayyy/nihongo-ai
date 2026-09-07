import DOMPurify from 'dompurify'

interface ReadingPanelProps {
  title?: string
  cleanText: string
  rawHtml: string
  furiganaOn: boolean
}

export default function ReadingPanel({ title = 'Bài đọc', cleanText, rawHtml, furiganaOn }: ReadingPanelProps) {
  const safeHtml = DOMPurify.sanitize(rawHtml)

  return (
    <article className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {furiganaOn ? (
        <div
          data-testid="reading-raw-html"
          className="prose mt-4 max-w-none leading-8 text-slate-800"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />
      ) : (
        <p className="mt-4 whitespace-pre-line leading-8 text-slate-800">{cleanText}</p>
      )}
    </article>
  )
}
