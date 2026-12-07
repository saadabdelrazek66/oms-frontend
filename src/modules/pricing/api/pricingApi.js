import api from '@/axios'
import { getCachedOptions } from '@/utils/optionsCache'

export const pricingApi = {
  getMeta: () => api.get('/pricing/meta'),

  // Categories
  getCategories: (activeOnly = false) =>
    api.get('/pricing/categories', { params: { active_only: activeOnly ? 1 : 0 } }),
  createCategory: (payload) => api.post('/pricing/categories', payload),
  updateCategory: (id, payload) => api.put(`/pricing/categories/${id}`, payload),
  deleteCategory: (id) => api.delete(`/pricing/categories/${id}`),

  // Services Catalog
  getServices: (params = {}) => api.get('/pricing/services', { params }),
  getServiceOptions: () => getCachedOptions('/pricing/services/options'),
  createService: (payload) => api.post('/pricing/services', payload),
  updateService: (id, payload) => api.put(`/pricing/services/${id}`, payload),
  deleteService: (id) => api.delete(`/pricing/services/${id}`),

  // Bulk Price Adjustments
  previewBulkAdjustment: (payload) => api.post('/pricing/adjustments/preview', payload),
  applyBulkAdjustment: (payload) => api.post('/pricing/adjustments/apply', payload),
  getAdjustmentLogs: (params = {}) => api.get('/pricing/adjustments/logs', { params }),

  // Quotations & Invoices
  getQuotations: (params = {}) => api.get('/pricing/quotations', { params }),
  getQuotation: (id) => api.get(`/pricing/quotations/${id}`),
  createQuotation: (payload) => api.post('/pricing/quotations', payload),
  updateQuotation: (id, payload) => api.put(`/pricing/quotations/${id}`, payload),
  updateQuotationStatus: (id, status) => api.patch(`/pricing/quotations/${id}/status`, { status }),
  duplicateQuotation: (id) => api.post(`/pricing/quotations/${id}/duplicate`),
  convertToInvoice: (id) => api.post(`/pricing/quotations/${id}/convert-to-invoice`),
  deleteQuotation: (id) => api.delete(`/pricing/quotations/${id}`),

  // Shared Lookups
  getClientOptions: () => getCachedOptions('/clients/options'),
  getPublicSettings: () => api.get('/settings/public'),
}
