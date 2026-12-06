import api from '@/axios'

export const leavesApi = {
  getMeta: () => api.get('/leaves/meta'),

  // Self-service schedule & balances
  getMyBalances: (year) => api.get('/leaves/my-balances', { params: { year } }),
  getMySchedule: () => api.get('/leaves/my-schedule'),

  // Leave types & rules
  getTypes: (activeOnly = false) =>
    api.get('/leaves/types', { params: { active_only: activeOnly ? 1 : 0 } }),
  createType: (payload) => api.post('/leaves/types', payload),
  updateType: (id, payload) => api.put(`/leaves/types/${id}`, payload),
  deleteType: (id) => api.delete(`/leaves/types/${id}`),

  // Public holidays
  getHolidays: (year = null) =>
    api.get('/leaves/holidays', { params: year ? { year } : {} }),
  createHoliday: (payload) => api.post('/leaves/holidays', payload),
  updateHoliday: (id, payload) => api.put(`/leaves/holidays/${id}`, payload),
  deleteHoliday: (id) => api.delete(`/leaves/holidays/${id}`),

  // Dynamic department & employee weekend schedules
  getDepartmentSchedules: () => api.get('/leaves/schedules/departments'),
  updateDepartmentSchedule: (id, weekendDays) =>
    api.put(`/leaves/schedules/departments/${id}`, { weekend_days: weekendDays }),
  getEmployeeSchedules: (params = {}) => api.get('/leaves/schedules/employees', { params }),
  updateEmployeeSchedule: (id, weekendDays) =>
    api.put(`/leaves/schedules/employees/${id}`, { weekend_days: weekendDays }),

  // Employee balances & ledger
  getBalances: (params = {}) => api.get('/leaves/balances', { params }),
  initializeYearBalances: (payload) => api.post('/leaves/balances/initialize', payload),
  updateBalance: (id, payload) => api.put(`/leaves/balances/${id}`, payload),
  adjustBalance: (id, payload) => api.post(`/leaves/balances/${id}/adjust`, payload),
  getLedgers: (params = {}) => api.get('/leaves/balances/ledgers', { params }),

  // Requests & approvals & calendar
  previewRequest: (payload) => api.post('/leaves/requests/preview', payload),
  getMyRequests: (params = {}) => api.get('/leaves/my-requests', { params }),
  getTeamRequests: (params = {}) => api.get('/leaves/requests', { params }),
  getRequest: (id) => api.get(`/leaves/requests/${id}`),
  submitRequest: (formData) =>
    api.post('/leaves/requests', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  approveRequest: (id) => api.post(`/leaves/requests/${id}/approve`),
  rejectRequest: (id, rejectionReason) =>
    api.post(`/leaves/requests/${id}/reject`, { rejection_reason: rejectionReason }),
  cancelRequest: (id, cancellationReason = null) =>
    api.post(`/leaves/requests/${id}/cancel`, cancellationReason ? { cancellation_reason: cancellationReason } : {}),
  getCalendar: (params = {}) => api.get('/leaves/calendar', { params }),
}
