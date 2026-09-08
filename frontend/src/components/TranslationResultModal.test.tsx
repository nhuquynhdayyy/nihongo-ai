import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import TranslationResultModal from './TranslationResultModal'

const result = { grammar_score: 4, vocab_score: 4, meaning_score: 4, naturalness_score: 4, error_analysis: 'Good', suggested_sentence: 'Suggested', total_score: 8 }

describe('TranslationResultModal', () => {
  it('renders four rubric criteria and the total', () => {
    render(<TranslationResultModal isOpen result={result} onClose={() => {}} />)
    expect(screen.getByText(/Ngữ pháp/)).toBeInTheDocument()
    expect(screen.getByText(/Từ vựng/)).toBeInTheDocument()
    expect(screen.getByText(/Ngữ nghĩa/)).toBeInTheDocument()
    expect(screen.getByText(/Độ tự nhiên/)).toBeInTheDocument()
    expect(screen.getByText('8/10')).toBeInTheDocument()
  })

  it('closes through the callback', async () => {
    const onClose = vi.fn()
    render(<TranslationResultModal isOpen result={result} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
