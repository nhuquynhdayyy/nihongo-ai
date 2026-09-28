import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import TranslationResultModal from './TranslationResultModal'

const result = { grammar_score: 4, vocab_score: 4, meaning_score: 4, naturalness_score: 4, error_analysis: 'Good', suggested_sentence: 'Suggested', total_score: 8 }

describe('TranslationResultModal', () => {
  it('renders four rubric criteria and the total', () => {
    render(<TranslationResultModal isOpen result={result} onClose={() => {}} />)
    expect(screen.getAllByText(/Ngữ pháp/)[0]).toBeInTheDocument()
    expect(screen.getAllByText(/Từ vựng/)[0]).toBeInTheDocument()
    expect(screen.getAllByText(/Ngữ nghĩa/)[0]).toBeInTheDocument()
    expect(screen.getAllByText(/Độ tự nhiên/)[0]).toBeInTheDocument()
    expect(screen.getByText((_, el) => el?.textContent?.trim() === '8 / 10')).toBeInTheDocument()
  })

  it('closes through the callback', async () => {
    const onClose = vi.fn()
    render(<TranslationResultModal isOpen result={result} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('renders the mock score shape, errors, and native suggestion', () => {
    render(<TranslationResultModal
      isOpen
      result={{
        scores: { grammar: 60, vocabulary: 85, meaning: 80, naturalness: 70 },
        overall_score: 74,
        errors: [{ type: 'particle', found: 'を', correction: 'で', explanation: 'Phương tiện dùng trợ từ で.' }],
        native_suggestion: '図書館へ行きました。',
      }}
      onClose={() => {}}
    />)

    expect(screen.getByText((_, el) => el?.textContent?.trim() === '74 / 100')).toBeInTheDocument()
    expect(screen.getAllByText('Phương tiện dùng trợ từ で.').length).toBeGreaterThan(0)
    expect(screen.getByText('図書館へ行きました。')).toBeInTheDocument()
  })
})
