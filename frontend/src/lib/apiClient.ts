import axios from 'axios'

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
  return config
})