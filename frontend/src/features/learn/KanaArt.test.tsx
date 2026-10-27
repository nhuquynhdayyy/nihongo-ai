import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { KanaArt } from './KanaArt'

describe('KanaArt', () => {
  it('renders direct emoji art', () => {
    render(<KanaArt character="あ" size="sm" />)
    expect(screen.getByRole('img')).toHaveAttribute('src', '/kana-art/emoji/1f99f.svg')
  })

  it('renders nothing when a character has no art or group', () => {
    const { container } = render(<KanaArt character="ん" />)
    expect(container.firstChild).toBeNull()
  })

  it('renders a shared voiced diagram with a base caption', () => {
    render(<KanaArt character="が" category="Âm đục" />)
    expect(screen.getByRole('img')).toHaveAttribute('src', '/kana-art/diagram/dakuten.svg')
    expect(screen.getByText('か + ゛')).toBeInTheDocument()
  })

  it('hides a broken image without leaving a frame', () => {
    const { container } = render(<KanaArt character="ね" />)
    fireEvent.error(screen.getByRole('img'))
    expect(container.firstChild).toBeNull()
  })
})
