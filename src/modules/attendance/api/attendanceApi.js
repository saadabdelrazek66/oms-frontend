import api from '@/axios'
import { getDeviceFingerprintPayload } from '../utils/deviceAndGeo'

async function withDeviceHeaders() {
  try {
    const dev = await getDeviceFingerprintPayload()
    if (dev?.device_fingerprint) {
      return { headers: { 'X-Device-Fingerprint': dev.device_fingerprint } }
    }
  } catch {
    // Fallback cleanly without blocking if browser blocks fingerprinting
  }
  return {}
}

export const attendanceApi = {
  getMeta: () => api.get('/attendance/meta'),

  // Employee self-service clock, presence & devices
  getMyStatus: () => api.get('/attendance/my-status'),
  checkIn: (payload) => api.post('/attendance/check-in', payload),
  checkOut: async (payload = {}) => api.post('/attendance/check-out', payload, await withDeviceHeaders()),
  startBreak: async (notes = null) =>
    api.post('/attendance/breaks/start', notes ? { notes } : {}, await withDeviceHeaders()),
  endBreak: async () => api.post('/attendance/breaks/end', {}, await withDeviceHeaders()),
  heartbeat: async (payload) => api.post('/attendance/heartbeat', payload, await withDeviceHeaders()),
  respondPresenceCheck: async (id, payload = {}) =>
    api.post(`/attendance/presence-checks/${id}/respond`, payload, await withDeviceHeaders()),
  submitRegularization: async (id, payload) =>
    api.post(`/attendance/records/${id}/regularize`, payload, await withDeviceHeaders()),
  getMyRecords: (params = {}) => api.get('/attendance/my-records', { params }),
  getMyDevices: () => api.get('/attendance/my-devices'),
  getWebAuthnChallenge: (payload) => api.post('/attendance/webauthn/challenge', payload),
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
  getRecordTimeline: (recordId) => api.get(`/attendance/records/${recordId}/timeline`),
  dispatchPresenceCheck: (recordId) =>
    api.post(`/attendance/records/${recordId}/dispatch-presence-check`),
  getMonthlyReport: (params = {}) => api.get('/attendance/reports/monthly', { params }),
  async exportMonthlyExcel(params = {}) {
    const response = await api.get('/attendance/reports/monthly/export', {
      params,
      responseType: 'blob',
    })
    const disposition = response.headers?.['content-disposition'] || ''
    const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i)
    const fallbackScope = params.user_id ? `employee-${params.user_id}` : 'company'
    const filename = match?.[1] || `attendance-report-${params.month || 'monthly'}-${fallbackScope}.xlsx`
    const blobUrl = URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = blobUrl
    link.setAttribute('download', filename)
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000)
  },

  // Policy & Office IP / GPS settings
  getPolicy: () => api.get('/attendance/policy'),
  updatePolicy: (payload) => api.put('/attendance/policy', payload),
  getLocations: () => api.get('/attendance/locations'),
  createLocation: (payload) => api.post('/attendance/locations', payload),
  updateLocation: (id, payload) => api.put(`/attendance/locations/${id}`, payload),
  deleteLocation: (id) => api.delete(`/attendance/locations/${id}`),
  getMonthLocks: (params = {}) => api.get('/attendance/month-locks', { params }),
  lockMonth: (payload) => api.post('/attendance/month-locks', payload),
  unlockMonth: (month, payload = {}) => api.delete(`/attendance/month-locks/${month}`, { data: payload }),
}
