import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import RubricScore from './RubricScore'

describe('RubricScore', () => {
  it('renders the criterion and score', () => {
    render(<RubricScore name="Grammar" weight={0.35} score={4} comment="Good" />)
    expect(screen.getByText(/Grammar \(35%\)/)).toBeInTheDocument()
    expect(screen.getByText('4/5')).toBeInTheDocument()
  })

  it('handles a zero score without a division error', () => {
    render(<RubricScore name="Grammar" weight={0.35} score={0} comment="" />)
    expect(screen.getByLabelText('Grammar progress').firstElementChild).toHaveStyle({ width: '0%' })
  })
})
