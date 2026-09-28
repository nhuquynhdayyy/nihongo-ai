import DOMPurify from 'dompurify'
import ClickToLookup from './VocabLookup/ClickToLookup'

interface ReadingPanelProps {
  title?: string
  cleanText: string
  rawHtml: string
  furiganaOn: boolean
  evidence?: string
  disabledLookup?: boolean
}

function highlightPlainText(text: string, evidence?: string) {
  const normalizedEvidence = evidence?.replace(/\s*\[(?:cite|citation):?\s*[^\]]+\]\s*$/i, '').trim()
  if (!normalizedEvidence) return text
  const parts = text.split(normalizedEvidence)
  if (parts.length === 1) return text
  return parts.flatMap((part, index) => index === parts.length - 1
    ? [part]
    : [part, <mark key={`${normalizedEvidence}-${index}`} className="bg-amber-200 px-1 font-bold text-slate-950">{normalizedEvidence}</mark>])
}

function highlightHtml(html: string, evidence?: string) {
  const safeHtml = DOMPurify.sanitize(html)
  const normalizedEvidence = evidence?.replace(/\s*\[(?:cite|citation):?\s*[^\]]+\]\s*$/i, '').trim()
  if (!normalizedEvidence || typeof document === 'undefined') return safeHtml
  const parsed = new DOMParser().parseFromString(safeHtml, 'text/html')
  const walker = parsed.createTreeWalker(parsed.body, NodeFilter.SHOW_TEXT)
  let node: Node | null = walker.nextNode()
  while (node) {
    const textNode = node as Text
    const index = textNode.data.indexOf(normalizedEvidence)
    if (index >= 0 && textNode.parentNode) {
      const mark = parsed.createElement('mark')
      mark.className = 'reading-evidence bg-amber-200 px-1 font-bold text-slate-950'
      mark.textContent = normalizedEvidence
      textNode.parentNode.insertBefore(parsed.createTextNode(textNode.data.slice(0, index)), textNode)
      textNode.parentNode.insertBefore(mark, textNode)
      textNode.parentNode.insertBefore(parsed.createTextNode(textNode.data.slice(index + normalizedEvidence.length)), textNode)
      textNode.parentNode.removeChild(textNode)
      break
    }
    node = walker.nextNode()
  }
  return DOMPurify.sanitize(parsed.body.innerHTML)
}

export default function ReadingPanel({
  title = 'Bài đọc',
  cleanText,
  rawHtml,
  furiganaOn,
  evidence,
  disabledLookup = false,
}: ReadingPanelProps) {
  const hasValidHtml = Boolean(rawHtml && rawHtml.trim().length > 0)
  const safeHtml = hasValidHtml ? highlightHtml(rawHtml, evidence) : ''

  return (
    <ClickToLookup disabled={disabledLookup}>
      <article className="rounded-none border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
        <h2 className="text-lg font-semibold text-bauhaus-foreground">{title}</h2>
        {furiganaOn && hasValidHtml ? (
          <div
            data-testid="reading-raw-html"
            className="prose mt-4 max-w-none leading-[2.6rem] text-bauhaus-foreground"
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        ) : (
          <p className="mt-4 whitespace-pre-line leading-8 text-bauhaus-foreground">{highlightPlainText(cleanText, evidence)}</p>
        )}
      </article>
    </ClickToLookup>
  )
}
