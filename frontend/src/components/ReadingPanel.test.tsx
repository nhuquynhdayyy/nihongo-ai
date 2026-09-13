import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import ReadingPanel from './ReadingPanel'

describe('ReadingPanel', () => {
  it('renders clean text when furigana is off', () => {
    render(<ReadingPanel cleanText="Clean" rawHtml="<p>Raw</p>" furiganaOn={false} />)
    expect(screen.getByText('Clean')).toBeInTheDocument()
    expect(screen.queryByText('Raw')).not.toBeInTheDocument()
  })

  it('sanitizes raw HTML when furigana is on', () => {
    render(<ReadingPanel cleanText="Clean" rawHtml="<ruby>町<rt>まち</rt></ruby><script>alert(1)</script>" furiganaOn />)
    expect(screen.getByText('まち')).toBeInTheDocument()
    expect(screen.queryByText('alert(1)')).not.toBeInTheDocument()
  })

  it('highlights the evidence in the clean passage', () => {
    render(<ReadingPanel cleanText="First evidence sentence. Other text." rawHtml="<p>First evidence sentence. Other text.</p>" evidence="evidence sentence" furiganaOn={false} />)
    const highlight = screen.getByText('evidence sentence')
    expect(highlight.tagName).toBe('MARK')
    expect(highlight).toHaveClass('font-bold')
  })
})
