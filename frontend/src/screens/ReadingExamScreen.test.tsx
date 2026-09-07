import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import ReadingExamScreen from './ReadingExamScreen'

const data = {
  passage: {
    title: 'Sample passage',
    clean_text: 'Clean reading text.',
    raw_html: '<p><ruby>町<rt>まち</rt></ruby>です<script>alert(1)</script></p>',
  },
  questions: [{
    id: 'q1', question_text: 'Where?', question_type: 'READING_COMPREHENSION', correct_option: 'A' as const,
    options: [
      { id: 'a', option_key: 'A' as const, option_text: 'Here' },
      { id: 'b', option_key: 'B' as const, option_text: 'There' },
      { id: 'c', option_key: 'C' as const, option_text: 'Away' },
      { id: 'd', option_key: 'D' as const, option_text: 'Home' },
    ],
  }],
}

const renderWithQueryClient = (ui: ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>)

describe('ReadingExamScreen', () => {
  it('shows clean text and sanitizes furigana HTML', async () => {
    renderWithQueryClient(<ReadingExamScreen data={data} />)
    expect(screen.getByText('Clean reading text.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Hiện Furigana' }))
    expect(screen.getByTestId('reading-raw-html').querySelector('ruby')).toBeInTheDocument()
    expect(screen.queryByText('alert(1)')).not.toBeInTheDocument()
  })

  it('renders navigator and one current question', () => {
    renderWithQueryClient(<ReadingExamScreen data={data} />)
    expect(screen.getAllByRole('button', { name: /Câu/ })).toHaveLength(1)
    expect(screen.getByTestId('question-card')).toBeInTheDocument()
  })
})
