import api from './api'

export const getStats = () => api.get('/admin/stats')
export const listDepartments = () => api.get('/admin/departments')
export const listUsers = () => api.get('/admin/users')
export const createUser = (user) => api.post('/admin/users', user)
export const updateUser = (userId, changes) =>
  api.patch(`/admin/users/${userId}`, changes)
export const listAuditLogs = () => api.get('/admin/audit-logs')
export const listRoutingRules = () => api.get('/admin/routing-rules')
export const createRoutingRule = (rule) => api.post('/admin/routing-rules', rule)
export const deleteRoutingRule = (ruleId) =>
  api.delete(`/admin/routing-rules/${ruleId}`)
export const createDepartment = (department) =>
  api.post('/admin/departments', department)
