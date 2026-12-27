import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemriseDbSession } from './MemriseDbSession'
import { startLearningSession } from './learningApi'

vi.mock('./learningApi', () => ({
  newLearningClientKey: vi.fn(() => 'client-key'),
  saveMnemonic: vi.fn(),
  startLearningSession: vi.fn(),
  submitLearningAnswer: vi.fn(),
}))

const start = vi.mocked(startLearningSession)

describe('MemriseDbSession', () => {
  beforeEach(() => vi.clearAllMocks())

  it('asks unauthenticated users to sign in without creating a session', () => {
    const onClose = vi.fn()
    render(<MemriseDbSession level="N5" groupId="g1" isLoggedIn={false} onClose={onClose} />)
    expect(screen.getByRole('button')).toBeInTheDocument()
    expect(start).not.toHaveBeenCalled()
  })

  it('shows the loading state while a session is being created', () => {
    start.mockReturnValue(new Promise(() => undefined) as never)
    render(<MemriseDbSession level="N5" groupId="g1" isLoggedIn onClose={vi.fn()} />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(start).toHaveBeenCalledWith('N5', 'g1', 'client-key')
  })

  it('shows a retryable error when session creation fails', async () => {
    start.mockRejectedValue({ response: { status: 423 } })
    render(<MemriseDbSession level="N5" groupId="g1" isLoggedIn onClose={vi.fn()} />)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getAllByRole('button').length).toBeGreaterThanOrEqual(2)
  })
})
