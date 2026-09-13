import axios from 'axios'

export const apiClient = axios.create({
  baseURL: 'http://localhost:8000',
  timeout: 180000, // Chờ tối đa 180 giây (3 phút) để Ollama hoàn thành sinh JSON
})