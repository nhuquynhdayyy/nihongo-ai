import axios from 'axios'

import { AI_LOADING_DONE, AI_LOADING_START } from '../components/AiLoadingGameModal'

const AI_ENDPOINTS = [
  '/api/grammar/generate-questions',
  '/api/grammar/check-answer',
  '/api/vocab/generate-questions',
  '/api/vocab/check-answer',
  '/api/vocab/ai-enrich',
  '/api/exams/generate',
  '/api/translation/challenge',
  '/api/translation/grade',
  '/api/reading/generate-questions',
]

const isAiEndpoint = (url?: string) => Boolean(url && AI_ENDPOINTS.some((endpoint) => url.includes(endpoint)))

const dispatchAiEvent = (eventName: string) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(eventName))
}

export const apiClient = axios.create({
  baseURL: 'http://localhost:8000',
  timeout: 180000, // Chờ tối đa 180 giây (3 phút) để Ollama hoàn thành sinh JSON
  headers: {
    'Content-Type': 'application/json',
  },
})

// Tự động gắn Token vào header nếu có trong localStorage
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (config.method?.toLowerCase() === 'post' && isAiEndpoint(config.url)) {
    dispatchAiEvent(AI_LOADING_START)
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => {
    if (isAiEndpoint(response.config.url)) dispatchAiEvent(AI_LOADING_DONE)
    return response
  },
  (error) => {
    if (isAiEndpoint(error.config?.url)) dispatchAiEvent(AI_LOADING_DONE)
    return Promise.reject(error)
  },
)
