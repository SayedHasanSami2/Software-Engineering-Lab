import api from './api'

export const listComplaints = () => api.get('/complaints')
export const getComplaint = (complaintId) =>
  api.get(`/complaints/${complaintId}`)
export const createComplaint = (complaint) => api.post('/complaints', complaint)
export const updateComplaintStatus = (complaintId, status) =>
  api.patch(`/complaints/${complaintId}/status`, status)
export const assignComplaint = (complaintId, departmentId) =>
  api.patch(`/complaints/${complaintId}/assign`, {
    department_id: departmentId,
  })
export const uploadComplaintEvidence = (complaintId, evidence) =>
  api.post(`/complaints/${complaintId}/evidence`, evidence, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
