import api from './api'

export const login = (credentials) => api.post('/auth/login', credentials)

export const register = (details) => api.post('/auth/register', details)

export function saveSession(data, session = 'user') {
  const tokenKey = session === 'staff' ? 'vd_staff_token' : 'vd_token'
  const otherTokenKey = session === 'staff' ? 'vd_token' : 'vd_staff_token'

  localStorage.removeItem(otherTokenKey)
  localStorage.setItem(tokenKey, data.token)
  localStorage.setItem('vd_user', JSON.stringify(data.user))
}

export function clearSession() {
  localStorage.removeItem('vd_token')
  localStorage.removeItem('vd_staff_token')
  localStorage.removeItem('vd_user')
}

export function getSessionToken() {
  return localStorage.getItem('vd_staff_token') || localStorage.getItem('vd_token')
}

export function getSessionUser() {
  try {
    return JSON.parse(localStorage.getItem('vd_user') || 'null')
  } catch {
    return null
  }
}
