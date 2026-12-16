import axios from 'axios'
import { API_BASE_URL } from '../lib/constants'

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
})

api.interceptors.request.use((config) => {
  const token =
    localStorage.getItem('vd_staff_token') || localStorage.getItem('vd_token')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('vd_user')) {
      localStorage.removeItem('vd_token')
      localStorage.removeItem('vd_staff_token')
      localStorage.removeItem('vd_user')
      if (!['/login', '/staff'].includes(window.location.pathname)) {
        window.location.href = '/login'
      }
    }

    return Promise.reject(error)
  }
)

export function getApiErrorMessage(error, fallback = 'Something went wrong.') {
  if (error.response?.data?.message) return error.response.data.message
  if (error.code === 'ECONNABORTED') {
    return 'The server is taking longer than expected. Please try again.'
  }
  if (error.code === 'ERR_NETWORK' || !error.response) {
    return 'Unable to reach the server. Check your connection and try again.'
  }
  return fallback
}

export default api
