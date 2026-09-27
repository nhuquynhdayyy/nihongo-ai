import { describe, expect, it } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'

import VocabLookupScreen from './VocabLookupScreen'

describe('VocabLookupScreen', () => {
  it('renders the lookup form', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <VocabLookupScreen />
      </QueryClientProvider>,
    )

    expect(screen.getByLabelText('Tìm từ vựng')).toBeInTheDocument()
    expect(screen.getByText('Chọn một từ từ gợi ý để xem chi tiết.')).toBeInTheDocument()
  })
})
