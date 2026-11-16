import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { getProgress, setProgress, updateProgress, useLearnedWords } from './progressStore'

describe('progressStore', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('user_profile', JSON.stringify({ id: 'user-1' }))
  })

  it('scopes progress by user and supports get/set/update', () => {
    expect(getProgress('streak', 0)).toBe(0)
    setProgress('streak', 2)
    expect(getProgress('streak', 0)).toBe(2)
    expect(updateProgress('streak', (value) => value + 1, 0)).toBe(3)
    expect(localStorage.getItem('nihongo:progress:user-1:streak')).toBe('3')
  })

  it('falls back safely for malformed stored JSON', () => {
    localStorage.setItem('nihongo:progress:user-1:bad', '{')
    expect(getProgress('bad', ['fallback'])).toEqual(['fallback'])
    localStorage.setItem('user_profile', '{')
    setProgress('anonymous-key', true)
    expect(getProgress('anonymous-key', false)).toBe(true)
  })

  it('tracks learned ids, toggles ids and updates subscribers', () => {
    const { result } = renderHook(() => useLearnedWords('N5', 'g1', 3))
    expect(result.current.count).toBe(0)
    act(() => result.current.toggle('w1'))
    expect(result.current.isLearned('w1')).toBe(true)
    act(() => result.current.setMany(['w2', 'w3'], true))
    expect(result.current.learnedIds).toEqual(['w1', 'w2', 'w3'])
    act(() => result.current.setMany(['w2'], false))
    expect(result.current.isLearned('w2')).toBe(false)
  })
})
