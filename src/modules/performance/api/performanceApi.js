import api from '@/axios'

export const performanceApi = {
  getMeta: () => api.get('/performance/meta'),
  getMyPerformance: (params = {}) => api.get('/performance/me', { params }),
  getTeam: (params = {}) => api.get('/performance/team', { params }),
  getEntries: (params = {}) => api.get('/performance/entries', { params }),
  storeManualEntry: (payload) => api.post('/performance/entries/manual', payload),
  waiveEntry: (id, payload) => api.post(`/performance/entries/${id}/waive`, payload),
  getRules: () => api.get('/performance/rules'),
  updateRule: (id, payload) => api.put(`/performance/rules/${id}`, payload),
  getSnapshots: (params = {}) => api.get('/performance/snapshots', { params }),
  generateSnapshots: (payload) => api.post('/performance/snapshots/generate', payload),
  sweepOverdue: () => api.post('/performance/sweep-overdue'),
}
