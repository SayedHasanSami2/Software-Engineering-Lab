import api from './api'

export const getPublicMap = () => api.get('/public/map')

export const trackComplaint = (referenceCode) =>
  api.get(`/public/track/${encodeURIComponent(referenceCode)}`)
