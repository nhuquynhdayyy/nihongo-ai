import { describe, expect, it, vi } from 'vitest'

import { apiClient } from './apiClient'

describe('apiClient', () => {
  it('creates an axios instance', () => {
    expect(apiClient).toBeDefined()
  })

  it('uses the backend baseURL', () => {
    expect(apiClient.defaults.baseURL).toBe('http://localhost:8000')
  })

  it('returns mocked response from get request', async () => {
    const mockedResponse = { data: { status: 'ok' } }
    const spy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce(mockedResponse)

    const response = await apiClient.get('/api/exams/generate')

    expect(response.data).toEqual({ status: 'ok' })
    expect(spy).toHaveBeenCalledWith('/api/exams/generate')
  })
})
