import api from './api'

export const listDepartments = () => api.get('/departments')
