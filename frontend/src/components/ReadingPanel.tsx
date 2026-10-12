import React, { useMemo } from 'react'
import DOMPurify from 'dompurify'
import ClickToLookup from './VocabLookup/ClickToLookup'
import type { EvidenceSpan } from '../types/reading'

interface ReadingPanelProps {
  title?: string
  cleanText: string
  rawHtml: string
  furiganaOn: boolean
  evidence?: string
  evidenceSpans?: EvidenceSpan[]
  disabledLookup?: boolean
}

function cleanEvidenceString(evidence?: string): string[] {
  if (!evidence) return []
  const raw = evidence.replace(/\s*\[(?:cite\vert{}citation):?\s*[^\]]+\]\s*$/i, '').trim()
  if (!raw) return []
  // Hỗ trợ cả 2 chuẩn phân tách câu dẫn chứng: " ／ " hoặc xuống dòng
  return raw
    .split(/\s*／\s*|\n+/)
    .map((s) => s.replace(/^[【「]/, '').replace(/[】」]$/, '').trim())
    .filter(Boolean)
}

function highlightPlainText(text: string, evidence?: string, evidenceSpans?: EvidenceSpan[]) {
  if (!text) return text

  // 1. Nếu có offset chính xác từ BERT
  if (evidenceSpans && evidenceSpans.length > 0) {
    const sorted = [...evidenceSpans].sort((a, b) => a.start - b.start)
    const elements: React.ReactNode[] = []
    let cursor = 0

    sorted.forEach((span, i) => {
      if (span.start > cursor) {
        elements.push(text.slice(cursor, span.start))
      }
      elements.push(
        <mark
          key={`span-${i}`}
          className="reading-evidence rounded bg-[#ffe066] px-1 py-0.5 font-bold text-slate-950 shadow-sm"
          title={`Độ tin cậy: ${Math.round(span.score * 100)}%`}
        >
          {text.slice(span.start, span.end)}
        </mark>
      )
      cursor = Math.max(cursor, span.end)
    })

    if (cursor < text.length) {
      elements.push(text.slice(cursor))
    }
    return elements
  }

  // 2. Fallback: Bôi vàng theo chuỗi ký tự dẫn chứng
  const segments = cleanEvidenceString(evidence)
  if (segments.length === 0) return text

  const escapedRegex = segments.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  try {
    const parts = text.split(new RegExp(`(${escapedRegex})`, 'g'))
    return parts.map((part, index) => {
      const isHit = segments.some((seg) => seg === part)
      if (isHit) {
        return (
          <mark
            key={`txt-hit-${index}`}
            className="reading-evidence rounded bg-[#ffe066] px-1 py-0.5 font-bold text-slate-950 shadow-sm"
          >
            {part}
          </mark>
        )
      }
      return part
    })
  } catch {
    return text
  }
}

function highlightHtml(html: string, evidence?: string) {
  const safeHtml = DOMPurify.sanitize(html)
  const segments = cleanEvidenceString(evidence)
  if (segments.length === 0 || typeof document === 'undefined') return safeHtml

  const parsed = new DOMParser().parseFromString(safeHtml, 'text/html')

  segments.forEach((seg) => {
    const walker = parsed.createTreeWalker(parsed.body, NodeFilter.SHOW_TEXT)
    let node: Node | null = walker.nextNode()
    while (node) {
      const textNode = node as Text
      const index = textNode.data.indexOf(seg)
      if (index >= 0 && textNode.parentNode) {
        const mark = parsed.createElement('mark')
        mark.className = 'reading-evidence rounded bg-[#ffe066] px-1 py-0.5 font-bold text-slate-950 shadow-sm'
        mark.textContent = seg
        textNode.parentNode.insertBefore(parsed.createTextNode(textNode.data.slice(0, index)), textNode)
        textNode.parentNode.insertBefore(mark, textNode)
        textNode.parentNode.insertBefore(parsed.createTextNode(textNode.data.slice(index + seg.length)), textNode)
        textNode.parentNode.removeChild(textNode)
        break
      }
      node = walker.nextNode()
    }
  })

  return DOMPurify.sanitize(parsed.body.innerHTML)
}

export default function ReadingPanel({
  title = 'Bài đọc',
  cleanText,
  rawHtml,
  furiganaOn,
  evidence,
  evidenceSpans = [],
  disabledLookup = false,
}: ReadingPanelProps) {
  const hasValidHtml = Boolean(rawHtml && rawHtml.trim().length > 0)
  const safeHtml = useMemo(
    () => (hasValidHtml ? highlightHtml(rawHtml, evidence) : ''),
    [hasValidHtml, rawHtml, evidence]
  )

  const highlightedText = useMemo(
    () => highlightPlainText(cleanText, evidence, evidenceSpans),
    [cleanText, evidence, evidenceSpans]
  )

  return (
    <ClickToLookup disabled={disabledLookup}>
      <article className="rounded-none border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
        <h2 className="text-lg font-semibold text-bauhaus-foreground">{title}</h2>
        {furiganaOn && hasValidHtml ? (
          <div
            data-testid="reading-raw-html"
            className="prose mt-4 max-w-none leading-[2.6rem] text-bauhaus-foreground font-jp"
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        ) : (
          <p className="mt-4 whitespace-pre-line leading-8 text-bauhaus-foreground font-jp">
            {highlightedText}
          </p>
        )}
      </article>
    </ClickToLookup>
  )
}