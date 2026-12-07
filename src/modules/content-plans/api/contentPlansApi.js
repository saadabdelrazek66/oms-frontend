import api from '@/axios'
import { getCachedOptions, invalidateOptionsCache } from '@/utils/optionsCache'

export const contentPlansApi = {
  list(paramsString) {
    return api.get(`/content-plans?${paramsString}`)
  },
  show(id) {
    return api.get(`/content-plans/${id}`)
  },
  async create(payload) {
    const res = await api.post('/content-plans', payload)
    invalidateOptionsCache('/content-plans/options')
    return res
  },
  async update(id, payload) {
    const res = await api.put(`/content-plans/${id}`, payload)
    invalidateOptionsCache('/content-plans/options')
    return res
  },
  async remove(id) {
    const res = await api.delete(`/content-plans/${id}`)
    invalidateOptionsCache('/content-plans/options')
    return res
  },
  async duplicate(id, payload) {
    const res = await api.post(`/content-plans/${id}/duplicate`, payload)
    invalidateOptionsCache('/content-plans/options')
    return res
  },
  approve(id) {
    return api.post(`/content-plans/${id}/approve`)
  },
  reject(id, notes) {
    return api.post(`/content-plans/${id}/reject`, { notes })
  },
  toggleClientApproval(id) {
    return api.post(`/content-plans/${id}/client-approval`)
  },
  submitReview(id, payload) {
    return api.post(`/content-plans/${id}/submit-review`, payload)
  },
  finalDelivery(id, payload) {
    return api.post(`/content-plans/${id}/final-delivery`, payload)
  },
  addFollowUp(planId, formData) {
    return api.post(`/content-plans/${planId}/follow-ups`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  updateFollowUp(followUpId, formData) {
    return api.post(`/follow-ups/${followUpId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  deleteFollowUp(followUpId) {
    return api.delete(`/follow-ups/${followUpId}`)
  },
  fetchUsers() {
    return getCachedOptions('/users/options')
  },
  fetchPlanCategories() {
    return getCachedOptions('/plan-categories/options')
  },
  fetchClients() {
    return getCachedOptions('/clients/options', { params: { with_group_links: 1 } })
  },
}
