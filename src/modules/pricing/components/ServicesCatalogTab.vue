<template>
  <div class="catalog-pane">
    <!-- شريط الإحصائيات -->
    <div class="stats-strip">
      <div class="stat-card">
        <span class="stat-icon blue">📦</span>
        <div>
          <small>إجمالي الخدمات المسجلة</small>
          <strong>{{ summary.total_services || 0 }}</strong>
        </div>
      </div>

      <div class="stat-card">
        <span class="stat-icon green">✅</span>
        <div>
          <small>الخدمات المفعلة المتاحة</small>
          <strong>{{ summary.active_services || 0 }}</strong>
        </div>
      </div>

      <div class="stat-card">
        <span class="stat-icon slate">🗂️</span>
        <div>
          <small>تصنيفات الخدمات النشطة</small>
          <strong>{{ summary.categories_count || 0 }}</strong>
        </div>
      </div>
    </div>

    <!-- شريط الأدوات والبحث والتصفية -->
    <div class="toolbar-card">
      <div class="toolbar-header">
        <div class="toolbar-context">
          <div class="toolbar-title-row">
            <h3>تصفية وإدارة الخدمات</h3>
            <span class="results-badge">
              {{ pagination.total }} {{ pagination.total === 1 ? 'خدمة' : 'خدمات' }}
            </span>
          </div>
          <p class="toolbar-subtitle">ابحث بالكود أو الاسم، أو صفِّ حسب التصنيف ونوع التسعير والحالة</p>
        </div>

        <div class="actions-row">
          <button
            v-if="can('pricing.manage')"
            type="button"
            class="btn-secondary"
            @click="$emit('open-categories')"
          >
            <svg class="btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
            </svg>
            <span>تصنيفات الخدمات</span>
          </button>

          <button
            v-if="can('pricing.bulk_adjust')"
            type="button"
            class="btn-amber"
            @click="$emit('open-bulk-adjust')"
          >
            <svg class="btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 17l6-6 4 4 8-8" />
              <path d="M17 7h4v4" />
            </svg>
            <span>تعديل الأسعار جماعياً (+% / مبلغ)</span>
          </button>

          <button
            v-if="can('pricing.manage')"
            type="button"
            class="btn-primary"
            @click="openCreateService"
          >
            <svg class="btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>إضافة خدمة جديدة</span>
          </button>
        </div>
      </div>

      <div class="toolbar-divider" />

      <div class="filters-grid">
        <!-- حقل البحث -->
        <div class="search-box">
          <svg class="search-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            v-model="filters.search"
            type="text"
            class="filter-input search-input"
            placeholder="بحث باسم الخدمة، الكود، أو الوصف..."
            @input="onSearchInput"
          />
          <button
            v-if="filters.search"
            type="button"
            class="clear-search-btn"
            aria-label="مسح البحث"
            @click="clearSearch"
          >
            ✕
          </button>
        </div>

        <!-- التصنيف -->
        <div class="select-wrapper">
          <select v-model="filters.category_id" class="filter-select" @change="fetchServices(1)">
            <option value="">كل التصنيفات</option>
            <option v-for="cat in categories" :key="cat.id" :value="cat.id">
              {{ cat.name }}
            </option>
          </select>
          <svg class="select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>

        <!-- نوع التسعير -->
        <div class="select-wrapper">
          <select v-model="filters.billing_type" class="filter-select" @change="fetchServices(1)">
            <option value="">كل أنواع التسعير</option>
            <option v-for="bt in billingTypes" :key="bt.value" :value="bt.value">
              {{ bt.label }}
            </option>
          </select>
          <svg class="select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>

        <!-- الحالة (تبديل سريع) -->
        <div class="filters-tail">
          <div class="status-segmented" role="group" aria-label="تصفية حسب الحالة">
            <button
              v-for="opt in statusFilterOptions"
              :key="opt.value"
              type="button"
              class="seg-btn"
              :class="{ active: filters.is_active === opt.value }"
              @click="setStatusFilter(opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>

          <button
            v-if="hasActiveFilters"
            type="button"
            class="btn-reset"
            title="إعادة ضبط جميع الفلاتر"
            @click="resetFilters"
          >
            ↺ تصفير
          </button>
        </div>
      </div>
    </div>

    <!-- حالة التحميل -->
    <div v-if="loading" class="loading-box">
      <div class="spinner-lg"></div>
      <span>جارٍ تحميل كتالوج الخدمات والأسعار...</span>
    </div>

    <!-- حالة الفراغ -->
    <div v-else-if="services.length === 0" class="empty-catalog">
      <span class="empty-emoji">🏷️</span>
      <h4>لا توجد خدمات مطابقة في الكتالوج</h4>
      <p>ابدأ بإضافة خدمات الشركة وتفاصيلها النقطية وأسعارها لتستخدمها مباشرة في عروض الأسعار والفواتير.</p>
      <button v-if="can('pricing.manage')" type="button" class="btn-primary" @click="openCreateService">
        ＋ إضافة أول خدمة الآن
      </button>
    </div>

    <!-- شبكة بطاقات الخدمات -->
    <div v-else class="services-grid">
      <article
        v-for="srv in services"
        :key="srv.id"
        class="service-card"
        :class="{ inactive: !srv.is_active }"
      >
        <div class="card-top">
          <div class="card-badges">
            <span class="code-badge">{{ srv.code }}</span>
            <span
              v-if="srv.category"
              class="cat-badge"
              :style="{
                borderColor: srv.category.color || '#38bdf8',
                color: srv.category.color || '#38bdf8',
              }"
            >
              {{ srv.category.name }}
            </span>
            <span v-if="!srv.is_active" class="inactive-badge">معطلة</span>
          </div>

          <span class="billing-pill">{{ srv.billing_type_label }}</span>
        </div>

        <h4 class="service-title">{{ srv.name }}</h4>
        <p v-if="srv.summary" class="service-summary">{{ srv.summary }}</p>

        <!-- السعر -->
        <div class="price-banner">
          <div>
            <small>السعر المعتمد</small>
            <strong class="price-figure">
              {{ Number(srv.unit_price || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}
              <span>{{ srv.currency }}</span>
            </strong>
          </div>
          <span class="unit-label">{{ srv.billing_unit_label }}</span>
        </div>

        <!-- نقاط ما توفره الخدمة -->
        <div class="deliverables-section">
          <div class="deliverables-header">
            <small class="deliverables-title">ما توفره الخدمة ({{ srv.deliverables?.length || 0 }} بنود):</small>
            <button
              v-if="(srv.deliverables?.length || 0) > MAX_CARD_DELIVERABLES"
              type="button"
              class="deliverables-toggle-btn"
              @click="toggleDeliverables(srv.id)"
            >
              {{
                isDeliverablesExpanded(srv.id)
                  ? 'عرض أقل'
                  : `+ عرض المزيد (${srv.deliverables.length - MAX_CARD_DELIVERABLES})`
              }}
            </button>
          </div>
          <ul
            class="deliverables-list"
            :class="{ 'is-expanded': isDeliverablesExpanded(srv.id) }"
          >
            <li v-for="(point, i) in visibleDeliverables(srv)" :key="i">{{ point }}</li>
          </ul>
        </div>

        <!-- تذييل الإجراءات -->
        <footer v-if="can('pricing.manage') || can('archive.manage')" class="card-footer">
          <button v-if="can('pricing.manage')" type="button" class="btn-card edit" @click="openEditService(srv)">
            ✏️ تعديل الخدمة والسعر
          </button>
          <button v-if="can('archive.manage')" type="button" class="btn-card archive" @click="archiveService(srv)">
            🗄️ أرشفة
          </button>
          <button v-if="can('pricing.manage')" type="button" class="btn-card delete" @click="confirmDeleteService(srv)">
            🗑️ حذف
          </button>
        </footer>
      </article>
    </div>

    <!-- ترقيم الصفحات -->
    <div v-if="pagination.last_page > 1" class="pagination-bar">
      <button
        type="button"
        class="page-btn"
        :disabled="pagination.current_page <= 1"
        @click="fetchServices(pagination.current_page - 1)"
      >
        السابق
      </button>
      <span class="page-info">صفحة {{ pagination.current_page }} من {{ pagination.last_page }}</span>
      <button
        type="button"
        class="page-btn"
        :disabled="pagination.current_page >= pagination.last_page"
        @click="fetchServices(pagination.current_page + 1)"
      >
        التالي
      </button>
    </div>

    <ServiceFormModal
      :show="showServiceModal"
      :service="selectedService"
      :categories="categories"
      :billing-types="billingTypes"
      :currencies="currencies"
      :default-currency="defaultCurrency"
      @close="showServiceModal = false"
      @saved="onServiceSaved"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import alertService from '@/services/alertService'
import { can } from '@/utils/permissions'
import { pricingApi } from '../api/pricingApi'
import ServiceFormModal from './ServiceFormModal.vue'
import { useQuickArchive } from '@/modules/archive/composables/useQuickArchive'

const { archiveItem: quickArchive } = useQuickArchive()

const props = defineProps({
  categories: { type: Array, default: () => [] },
  billingTypes: { type: Array, default: () => [] },
  currencies: { type: Array, default: () => ['EGP', 'USD', 'SAR', 'AED'] },
  defaultCurrency: { type: String, default: 'EGP' },
})

const emit = defineEmits(['open-categories', 'open-bulk-adjust', 'services-updated'])

const loading = ref(false)
const services = ref([])
const summary = ref({
  total_services: 0,
  active_services: 0,
  categories_count: 0,
})
const pagination = reactive({
  current_page: 1,
  last_page: 1,
  per_page: 24,
  total: 0,
})

const filters = reactive({
  search: '',
  category_id: '',
  billing_type: '',
  is_active: 'all',
})

const showServiceModal = ref(false)
const selectedService = ref(null)
const MAX_CARD_DELIVERABLES = 3
const expandedDeliverables = reactive({})

const isDeliverablesExpanded = (serviceId) => Boolean(expandedDeliverables[serviceId])

const toggleDeliverables = (serviceId) => {
  expandedDeliverables[serviceId] = !expandedDeliverables[serviceId]
}

const visibleDeliverables = (srv) => {
  const list = Array.isArray(srv?.deliverables) ? srv.deliverables : []
  if (isDeliverablesExpanded(srv.id) || list.length <= MAX_CARD_DELIVERABLES) {
    return list
  }
  return list.slice(0, MAX_CARD_DELIVERABLES)
}

const statusFilterOptions = [
  { value: 'all', label: 'الكل' },
  { value: 'true', label: 'مفعلة' },
  { value: 'false', label: 'معطلة' },
]

const hasActiveFilters = computed(() =>
  Boolean(filters.search.trim() || filters.category_id || filters.billing_type || filters.is_active !== 'all'),
)

const setStatusFilter = (value) => {
  if (filters.is_active === value) return
  filters.is_active = value
  fetchServices(1)
}

const clearSearch = () => {
  clearTimeout(searchDebounce)
  filters.search = ''
  fetchServices(1)
}

let searchDebounce = null
const onSearchInput = () => {
  clearTimeout(searchDebounce)
  searchDebounce = setTimeout(() => {
    fetchServices(1)
  }, 320)
}

const fetchServices = async (page = 1) => {
  loading.value = true
  try {
    const params = { page, per_page: pagination.per_page }
    if (filters.search.trim()) params.search = filters.search.trim()
    if (filters.category_id) params.category_id = filters.category_id
    if (filters.billing_type) params.billing_type = filters.billing_type
    if (filters.is_active && filters.is_active !== 'all') params.is_active = filters.is_active

    const res = await pricingApi.getServices(params)
    const data = res.data?.data
    services.value = data?.data || []
    pagination.current_page = data?.current_page || 1
    pagination.last_page = data?.last_page || 1
    pagination.total = data?.total || 0
    if (data?.summary) {
      summary.value = data.summary
    }
  } catch (err) {
    console.error('Failed to fetch pricing services:', err)
    alertService.toast('تعذر جلب كتالوج الخدمات', 'error')
  } finally {
    loading.value = false
  }
}

const resetFilters = () => {
  filters.search = ''
  filters.category_id = ''
  filters.billing_type = ''
  filters.is_active = 'all'
  fetchServices(1)
}

const openCreateService = () => {
  selectedService.value = null
  showServiceModal.value = true
}

const openEditService = (srv) => {
  selectedService.value = srv
  showServiceModal.value = true
}

const onServiceSaved = () => {
  fetchServices(pagination.current_page)
  emit('services-updated')
}

const archiveService = (srv) => {
  quickArchive({
    moduleKey: 'pricing_services',
    id: srv.id,
    title: srv.name,
    defaultReason: 'أرشفة خدمة من كتالوج التسعير',
    confirmMessage: `هل تريد أرشفة خدمة "${srv.name}"؟ ستختفي من قائمة الخدمات النشطة وبناء عروض الأسعار الجديدة دون التأثير على العروض السابقة.`,
    onSuccess: () => {
      fetchServices(pagination.current_page)
      emit('services-updated')
    },
  })
}

const confirmDeleteService = async (srv) => {
  const confirmed = await alertService.confirm({
    title: 'حذف الخدمة من الكتالوج',
    message: `هل تريد حذف خدمة "${srv.name}"؟ لن تتأثر عروض الأسعار الصادرة مسبقاً.`,
    type: 'danger',
    confirmText: 'نعم، احذف',
  })
  if (!confirmed) return

  try {
    await pricingApi.deleteService(srv.id)
    alertService.toast('تم حذف الخدمة بنجاح', 'success')
    fetchServices(pagination.current_page)
    emit('services-updated')
  } catch (err) {
    alertService.toast(err.response?.data?.message || 'تعذر حذف الخدمة', 'error')
  }
}

onMounted(() => {
  fetchServices(1)
})

defineExpose({
  fetchServices,
})
</script>

<style scoped>
.catalog-pane { display: flex; flex-direction: column; gap: 18px; }

.stats-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  background: rgba(13, 20, 51, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 14px;
}

.stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-size: 20px;
}
.stat-icon.blue { background: rgba(56, 189, 248, 0.14); }
.stat-icon.green { background: rgba(16, 185, 129, 0.14); }
.stat-icon.slate { background: rgba(148, 163, 184, 0.14); }

.stat-card small { display: block; font-size: 12px; color: #94a3b8; }
.stat-card strong { font-size: 22px; font-weight: 800; color: #f8fafc; }

.toolbar-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px 18px;
  background: linear-gradient(180deg, rgba(16, 24, 58, 0.9), rgba(11, 17, 44, 0.92));
  border: 1px solid rgba(135, 155, 230, 0.18);
  border-radius: 16px;
  box-shadow: 0 10px 26px rgba(2, 6, 23, 0.25);
}

.toolbar-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
}

.toolbar-context {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.toolbar-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.toolbar-title-row h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 800;
  color: #f8fafc;
}

.results-badge {
  font-size: 11.5px;
  font-weight: 700;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.28);
  padding: 2px 9px;
  border-radius: 999px;
}

.toolbar-subtitle {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
}

.toolbar-divider {
  height: 1px;
  background: rgba(135, 155, 230, 0.12);
}

.filters-grid {
  display: grid;
  grid-template-columns: minmax(250px, 1.7fr) minmax(160px, 1fr) minmax(175px, 1fr) auto;
  gap: 10px;
  align-items: center;
}

.search-box {
  position: relative;
  width: 100%;
}

.search-svg {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  width: 16px;
  height: 16px;
  color: #64748b;
  pointer-events: none;
}

.clear-search-btn {
  position: absolute;
  left: 9px;
  top: 50%;
  transform: translateY(-50%);
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: none;
  background: rgba(148, 163, 184, 0.14);
  color: #cbd5e1;
  font-size: 11px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s ease, color 0.15s ease;
}

.clear-search-btn:hover {
  background: rgba(244, 63, 94, 0.22);
  color: #fda4af;
}

.select-wrapper {
  position: relative;
  width: 100%;
}

.select-chevron {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  width: 15px;
  height: 15px;
  color: #94a3b8;
  pointer-events: none;
}

.filter-input,
.filter-select {
  width: 100%;
  height: 40px;
  background: rgba(8, 13, 36, 0.88);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 10px;
  color: #f1f5f9;
  font-size: 13px;
  font-weight: 600;
  outline: none;
  transition: border-color 0.16s ease, box-shadow 0.16s ease, background 0.16s ease;
}

.filter-input:focus,
.filter-select:focus {
  border-color: #38bdf8;
  box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.14);
  background: rgba(8, 13, 36, 1);
}

.search-input {
  padding: 0 38px 0 34px;
}

.search-input::placeholder {
  color: #64748b;
}

.filter-select {
  appearance: none;
  -webkit-appearance: none;
  padding: 0 13px 0 32px;
  cursor: pointer;
}

.filters-tail {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-segmented {
  display: inline-flex;
  align-items: center;
  height: 40px;
  padding: 3px;
  background: rgba(8, 13, 36, 0.88);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 10px;
  gap: 3px;
}

.seg-btn {
  height: 32px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: #94a3b8;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.seg-btn:hover {
  color: #e2e8f0;
  background: rgba(255, 255, 255, 0.05);
}

.seg-btn.active {
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(56, 189, 248, 0.34);
  color: #38bdf8;
}

.btn-reset {
  height: 40px;
  padding: 0 13px;
  background: rgba(244, 63, 94, 0.1);
  border: 1px solid rgba(244, 63, 94, 0.28);
  color: #fda4af;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.btn-reset:hover {
  background: rgba(244, 63, 94, 0.18);
  border-color: rgba(244, 63, 94, 0.45);
}

.actions-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 9px;
}

.btn-svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.btn-primary,
.btn-secondary,
.btn-amber {
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border-radius: 10px;
  padding: 0 15px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.14s ease, box-shadow 0.16s ease, background 0.16s ease, border-color 0.16s ease;
}

.btn-primary {
  background: linear-gradient(135deg, #0ea5e9, #0284c7);
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(14, 165, 233, 0.26);
}

.btn-primary:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(14, 165, 233, 0.36);
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(135, 155, 230, 0.24);
  color: #e2e8f0;
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(135, 155, 230, 0.42);
}

.btn-amber {
  background: rgba(245, 158, 11, 0.13);
  border: 1px solid rgba(245, 158, 11, 0.36);
  color: #fbbf24;
}

.btn-amber:hover {
  background: rgba(245, 158, 11, 0.22);
  border-color: rgba(245, 158, 11, 0.56);
}

@media (max-width: 1120px) {
  .filters-grid {
    grid-template-columns: 1fr 1fr;
  }

  .search-box {
    grid-column: 1 / -1;
  }

  .filters-tail {
    grid-column: 1 / -1;
    justify-content: space-between;
  }
}

@media (max-width: 680px) {
  .filters-grid {
    grid-template-columns: 1fr;
  }

  .actions-row {
    width: 100%;
  }

  .actions-row > button {
    flex: 1;
  }
}

.loading-box, .empty-catalog {
  text-align: center;
  padding: 48px 20px;
  background: rgba(13, 20, 51, 0.65);
  border: 1px dashed rgba(135, 155, 230, 0.22);
  border-radius: 16px;
  color: #94a3b8;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.empty-emoji { font-size: 36px; }
.empty-catalog h4 { margin: 0; color: #f8fafc; font-size: 17px; }
.empty-catalog p { margin: 0; font-size: 13.5px; max-width: 460px; }

.spinner-lg {
  width: 30px;
  height: 30px;
  border: 3px solid rgba(56, 189, 248, 0.2);
  border-top-color: #38bdf8;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }

.services-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 16px;
}

.service-card {
  background: linear-gradient(165deg, rgba(16, 24, 59, 0.92), rgba(10, 15, 41, 0.95));
  border: 1px solid rgba(135, 155, 230, 0.18);
  border-radius: 16px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: transform 0.16s ease, border-color 0.16s ease;
}

.service-card:hover {
  transform: translateY(-2px);
  border-color: rgba(56, 189, 248, 0.4);
}

.service-card.inactive { opacity: 0.68; }

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.card-badges { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }

.code-badge {
  font-family: monospace;
  font-size: 11px;
  font-weight: 700;
  color: #94a3b8;
  background: rgba(255, 255, 255, 0.06);
  padding: 2px 8px;
  border-radius: 6px;
}

.cat-badge {
  font-size: 11px;
  font-weight: 700;
  border: 1px solid;
  padding: 2px 8px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
}

.inactive-badge {
  font-size: 11px;
  font-weight: 700;
  color: #fb7185;
  background: rgba(244, 63, 94, 0.14);
  padding: 2px 8px;
  border-radius: 6px;
}

.billing-pill {
  font-size: 11px;
  font-weight: 700;
  color: #cbd5e1;
  background: rgba(148, 163, 184, 0.12);
  padding: 3px 9px;
  border-radius: 8px;
  white-space: nowrap;
}

.service-title {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: #ffffff;
  line-height: 1.4;
}

.service-summary {
  margin: 0;
  font-size: 12.5px;
  color: #94a3b8;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.price-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.22);
  border-radius: 10px;
}

.price-banner small { display: block; font-size: 11px; color: #94a3b8; }
.price-figure { font-size: 19px; font-weight: 900; color: #38bdf8; }
.price-figure span { font-size: 12.5px; font-weight: 700; color: #cbd5e1; }
.unit-label { font-size: 11.5px; font-weight: 700; color: #38bdf8; }

.deliverables-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: rgba(8, 13, 36, 0.55);
  border: 1px solid rgba(135, 155, 230, 0.12);
  border-radius: 10px;
  padding: 10px 12px;
  min-height: 112px;
}

.deliverables-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.deliverables-title {
  display: block;
  font-size: 11.5px;
  font-weight: 700;
  color: #cbd5e1;
}

.deliverables-toggle-btn {
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.28);
  color: #38bdf8;
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.deliverables-toggle-btn:hover {
  background: rgba(56, 189, 248, 0.22);
  border-color: rgba(56, 189, 248, 0.5);
}

.deliverables-list {
  margin: 0;
  padding: 0 18px 0 4px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12.5px;
  color: #cbd5e1;
  line-height: 1.45;
  max-height: 92px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(148, 163, 184, 0.35) transparent;
}

.deliverables-list.is-expanded {
  max-height: 175px;
}

.deliverables-list li {
  word-break: break-word;
}

.deliverables-list::-webkit-scrollbar {
  width: 5px;
}

.deliverables-list::-webkit-scrollbar-thumb {
  background: rgba(148, 163, 184, 0.35);
  border-radius: 999px;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 10px;
  border-top: 1px solid rgba(135, 155, 230, 0.12);
}

.btn-card {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 6px;
}

.btn-card.edit { color: #38bdf8; }
.btn-card.edit:hover { background: rgba(56, 189, 248, 0.12); }
.btn-card.delete { color: #fb7185; }
.btn-card.delete:hover { background: rgba(244, 63, 94, 0.12); }

.pagination-bar {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 14px;
  padding-top: 6px;
}

.page-btn {
  background: rgba(16, 24, 59, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.24);
  color: #e2e8f0;
  border-radius: 8px;
  padding: 6px 14px;
  cursor: pointer;
}

.page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.page-info { font-size: 13px; color: #94a3b8; }
</style>
