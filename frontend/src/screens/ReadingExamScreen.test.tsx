import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import ReadingExamScreen from './ReadingExamScreen'
import type { ReadingExamData } from '../types/reading'

const data: ReadingExamData = {
  passage: {
    title: 'Bài đọc mẫu',
    clean_text: 'これはきれいな町です。',
    raw_html: '<p><ruby>町<rt>まち</rt></ruby>です。<script>window.hacked=true</script></p>',
  },
  questions: [
    {
      id: 'q1',
      question_text: '町はどうですか。',
      question_type: 'READING_COMPREHENSION',
      correct_option: 'A',
      options: [
        { option_key: 'A', option_text: 'きれい' },
        { option_key: 'B', option_text: '古い' },
        { option_key: 'C', option_text: '遠い' },
        { option_key: 'D', option_text: '寒い' },
      ],
    },
    {
      id: 'q2',
      question_text: 'これは何ですか。',
      question_type: 'READING_COMPREHENSION',
      correct_option: 'B',
      options: [
        { option_key: 'A', option_text: '人' },
        { option_key: 'B', option_text: '町' },
        { option_key: 'C', option_text: '車' },
        { option_key: 'D', option_text: '本' },
      ],
    },
  ],
}

describe('ReadingExamScreen', () => {
  it('renders clean text by default without ruby markup', () => {
    render(<ReadingExamScreen data={data} />)

    expect(screen.getByText('これはきれいな町です。')).toBeInTheDocument()
    expect(screen.queryByTestId('reading-raw-html')).not.toBeInTheDocument()
  })

  it('toggles to raw html with furigana', async () => {
    const user = userEvent.setup()
    render(<ReadingExamScreen data={data} />)

    await user.click(screen.getByRole('button', { name: 'Hiện Furigana' }))

    expect(screen.getByTestId('reading-raw-html').querySelector('ruby')).toBeInTheDocument()
    expect(screen.getByText('まち')).toBeInTheDocument()
  })

  it('toggles back to clean text', async () => {
    const user = userEvent.setup()
    render(<ReadingExamScreen data={data} />)

    await user.click(screen.getByRole('button', { name: 'Hiện Furigana' }))
    await user.click(screen.getByRole('button', { name: 'Ẩn Furigana' }))

    expect(screen.getByText('これはきれいな町です。')).toBeInTheDocument()
    expect(screen.queryByTestId('reading-raw-html')).not.toBeInTheDocument()
  })

  it('renders question cards in right column', () => {
    render(<ReadingExamScreen data={data} />)

    expect(screen.getAllByTestId('question-card')).toHaveLength(2)
  })

  it('removes script from raw html before rendering', async () => {
    const user = userEvent.setup()
    render(<ReadingExamScreen data={data} />)

    await user.click(screen.getByRole('button', { name: 'Hiện Furigana' }))

    expect(screen.getByTestId('reading-raw-html').querySelector('script')).not.toBeInTheDocument()
    expect(screen.queryByText('window.hacked=true')).not.toBeInTheDocument()
  })
})
