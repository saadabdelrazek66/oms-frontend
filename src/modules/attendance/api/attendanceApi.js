import api from '@/axios'

export const attendanceApi = {
  getMeta: () => api.get('/attendance/meta'),

  // Employee self-service clock, presence & devices
  getMyStatus: () => api.get('/attendance/my-status'),
  checkIn: (payload) => api.post('/attendance/check-in', payload),
  checkOut: () => api.post('/attendance/check-out'),
  startBreak: (notes = null) =>
    api.post('/attendance/breaks/start', notes ? { notes } : {}),
  endBreak: () => api.post('/attendance/breaks/end'),
  heartbeat: (payload) => api.post('/attendance/heartbeat', payload),
  respondPresenceCheck: (id, payload = {}) =>
    api.post(`/attendance/presence-checks/${id}/respond`, payload),
  submitRegularization: (id, payload) =>
    api.post(`/attendance/records/${id}/regularize`, payload),
  getMyRecords: (params = {}) => api.get('/attendance/my-records', { params }),
  getMyDevices: () => api.get('/attendance/my-devices'),
  registerWebAuthn: (deviceId, payload) =>
    api.post(`/attendance/my-devices/${deviceId}/webauthn`, payload),

  // Manager / Team Lead monitoring, reviews & reports
  getTeamLive: (params = {}) => api.get('/attendance/team/live', { params }),
  getTeamRecords: (params = {}) => api.get('/attendance/team/records', { params }),
  getReviewsSummary: () => api.get('/attendance/reviews/summary'),
  getDevices: (params = {}) => api.get('/attendance/devices', { params }),
  approveDevice: (id) => api.post(`/attendance/devices/${id}/approve`),
  revokeDevice: (id) => api.post(`/attendance/devices/${id}/revoke`),
  getFraudFlags: (params = {}) => api.get('/attendance/fraud-flags', { params }),
  resolveFraudFlag: (id, resolutionNote = null) =>
    api.post(`/attendance/fraud-flags/${id}/resolve`, resolutionNote ? { resolution_note: resolutionNote } : {}),
  resolveRecord: (id, payload) => api.post(`/attendance/records/${id}/resolve`, payload),
  dispatchPresenceCheck: (recordId) =>
    api.post(`/attendance/records/${recordId}/dispatch-presence-check`),
  getMonthlyReport: (params = {}) => api.get('/attendance/reports/monthly', { params }),

  // Policy & Office IP / GPS settings
  getPolicy: () => api.get('/attendance/policy'),
  updatePolicy: (payload) => api.put('/attendance/policy', payload),
}
