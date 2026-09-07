import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import FuriganaToggle from './FuriganaToggle'

describe('FuriganaToggle', () => {
  it('toggles through the callback', async () => {
    const onToggle = vi.fn()
    render(<FuriganaToggle enabled={false} onToggle={onToggle} />)
    await userEvent.click(screen.getByRole('button', { name: 'Hiện Furigana' }))
    expect(onToggle).toHaveBeenCalledOnce()
  })
})
