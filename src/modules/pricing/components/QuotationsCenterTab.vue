<template>
  <div class="quotations-pane">
    <!-- مؤشرات مركز عروض الأسعار والفواتير -->
    <div class="stats-strip">
      <div class="stat-card">
        <span class="stat-icon blue">📄</span>
        <div>
          <small>إجمالي المستندات</small>
          <strong>{{ summary.total_count || 0 }}</strong>
        </div>
      </div>

      <div class="stat-card">
        <span class="stat-icon indigo">📋</span>
        <div>
          <small>عروض الأسعار</small>
          <strong>{{ summary.quotations_count || 0 }}</strong>
        </div>
      </div>

      <div class="stat-card">
        <span class="stat-icon emerald">🧾</span>
        <div>
          <small>الفواتير الرسمية</small>
          <strong>{{ summary.invoices_count || 0 }}</strong>
        </div>
      </div>

      <div class="stat-card">
        <span class="stat-icon amber">💎</span>
        <div>
          <small>قيمة المستندات النشطة</small>
          <strong>{{ Number(summary.active_total_amount || 0).toLocaleString() }}</strong>
        </div>
      </div>
    </div>

    <!-- شريط البحث والتصفية والأزرار -->
    <div class="toolbar-card">
      <div class="filters-row">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input
            v-model="filters.search"
            type="text"
            class="filter-input search-input"
            placeholder="بحث برقم العرض، اسم العميل، الشركة، أو الهاتف..."
            @input="onSearchInput"
          />
        </div>

        <select v-model="filters.document_type" class="filter-select" @change="fetchQuotations(1)">
          <option value="">كل المستندات</option>
          <option value="quotation">عروض الأسعار</option>
          <option value="invoice">الفواتير الرسمية</option>
        </select>

        <select v-model="filters.status" class="filter-select" @change="fetchQuotations(1)">
          <option value="">كل الحالات</option>
          <option v-for="st in quotationStatuses" :key="st.value" :value="st.value">
            {{ st.label }}
          </option>
        </select>

        <button v-if="hasActiveFilters" type="button" class="btn-reset" @click="resetFilters">↺ تصفير</button>
      </div>

      <div v-if="can('quotations.create')" class="actions-row">
        <button type="button" class="btn-primary" @click="openBuilder('quotation')">
          <span>＋</span>
          <span>إصدار عرض سعر جديد</span>
        </button>
        <button type="button" class="btn-invoice" @click="openBuilder('invoice')">
          <span>🧾</span>
          <span>إصدار فاتورة رسمية</span>
        </button>
      </div>
    </div>

    <!-- جدول عروض الأسعار والفواتير -->
    <div class="table-card">
      <div v-if="loading" class="loading-box">
        <div class="spinner-lg"></div>
        <span>جارٍ تحميل سجل عروض الأسعار والفواتير...</span>
      </div>

      <div v-else-if="quotations.length === 0" class="empty-state">
        <span class="empty-emoji">📑</span>
        <h4>لا توجد عروض أسعار أو فواتير مسجلة حتى الآن</h4>
        <p>اضغط على "إصدار عرض سعر جديد" لاختيار العميل وإضافة الخدمات وتصدير ملف PDF احترافي بهوية الشركة.</p>
      </div>

      <div v-else class="table-responsive">
        <table class="quotes-table">
          <thead>
            <tr>
              <th>رقم المستند</th>
              <th>النوع</th>
              <th>العميل / الجهة</th>
              <th>تاريخ الإصدار</th>
              <th>البنود</th>
              <th>الإجمالي النهائي</th>
              <th>الحالة</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="q in quotations" :key="q.id">
              <td class="mono bold doc-num-cell">
                <span class="doc-num-code">{{ q.quotation_number }}</span>
                <small v-if="q.converted_from" class="converted-hint">من: {{ q.converted_from.quotation_number }}</small>
              </td>
              <td>
                <span class="doc-pill" :class="q.document_type === 'invoice' ? 'is-inv' : 'is-qt'">
                  {{ q.document_type === 'invoice' ? 'فاتورة' : 'عرض سعر' }}
                </span>
              </td>
              <td>
                <strong class="client-title">{{ q.client_name }}</strong>
                <div class="client-sub">
                  <span v-if="q.client_company">{{ q.client_company }} — </span>
                  <span class="client-origin">{{ q.is_registered_client ? 'عميل نظام' : 'عميل خارجي' }}</span>
                </div>
              </td>
              <td class="mono">
                {{ q.issue_date }}
                <small v-if="q.valid_until" class="valid-sub">صالح حتى: {{ q.valid_until }}</small>
              </td>
              <td>{{ q.items_count || 0 }} خدمة</td>
              <td class="mono total-cell">
                {{ Number(q.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }) }} {{ q.currency }}
              </td>
              <td>
                <select
                  v-if="can('quotations.edit') && q.status !== 'invoiced'"
                  :value="q.status"
                  class="status-select"
                  :class="'st-' + q.status"
                  @change="changeStatus(q, $event.target.value)"
                >
                  <option v-for="st in selectableStatuses" :key="st.value" :value="st.value">
                    {{ st.label }}
                  </option>
                </select>
                <span v-else class="status-badge" :class="'st-' + q.status">
                  {{ q.status_label }}
                </span>
              </td>
              <td>
                <div class="row-actions">
                  <button
                    v-if="canAny(['quotations.view', 'quotations.export'])"
                    type="button"
                    class="act-btn pdf"
                    title="معاينة وتصدير PDF بهوية الشركة"
                    @click="$emit('open-print', q.id)"
                  >
                    📄 PDF
                  </button>

                  <button
                    v-if="can('quotations.edit') && q.status !== 'invoiced'"
                    type="button"
                    class="act-btn edit"
                    title="تعديل"
                    @click="openEditBuilder(q)"
                  >
                    ✏️
                  </button>

                  <button
                    v-if="can('quotations.create') && can('quotations.edit') && q.document_type === 'quotation' && !['invoiced', 'rejected', 'cancelled'].includes(q.status)"
                    type="button"
                    class="act-btn convert"
                    title="تحويل إلى فاتورة رسمية"
                    @click="handleConvertToInvoice(q)"
                  >
                    🧾 تحويل لفاتورة
                  </button>

                  <button
                    v-if="can('quotations.create')"
                    type="button"
                    class="act-btn copy"
                    title="نسخ العرض"
                    @click="handleDuplicate(q)"
                  >
                    📑
                  </button>

                  <button
                    v-if="can('archive.manage')"
                    type="button"
                    class="act-btn archive"
                    title="أرشفة المستند"
                    @click="handleArchive(q)"
                  >
                    🗄️
                  </button>

                  <button
                    v-if="can('quotations.delete')"
                    type="button"
                    class="act-btn delete"
                    title="حذف"
                    @click="handleDelete(q)"
                  >
                    🗑️
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="pagination.last_page > 1" class="pagination-bar">
        <button
          type="button"
          class="page-btn"
          :disabled="pagination.current_page <= 1"
          @click="fetchQuotations(pagination.current_page - 1)"
        >
          السابق
        </button>
        <span class="page-info">صفحة {{ pagination.current_page }} من {{ pagination.last_page }}</span>
        <button
          type="button"
          class="page-btn"
          :disabled="pagination.current_page >= pagination.last_page"
          @click="fetchQuotations(pagination.current_page + 1)"
        >
          التالي
        </button>
      </div>
    </div>

    <QuotationBuilderModal
      :show="showBuilderModal"
      :quotation="selectedQuotation"
      :default-doc-type="builderDefaultDocType"
      :billing-types="billingTypes"
      :currencies="currencies"
      :default-currency="defaultCurrency"
      @close="showBuilderModal = false"
      @saved="onQuotationSaved"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import alertService from '@/services/alertService'
import { can, canAny } from '@/utils/permissions'
import { pricingApi } from '../api/pricingApi'
import QuotationBuilderModal from './QuotationBuilderModal.vue'
import { useQuickArchive } from '@/modules/archive/composables/useQuickArchive'

const { archiveItem: quickArchive } = useQuickArchive()

const props = defineProps({
  billingTypes: { type: Array, default: () => [] },
  currencies: { type: Array, default: () => ['EGP', 'USD', 'SAR', 'AED'] },
  defaultCurrency: { type: String, default: 'EGP' },
  quotationStatuses: { type: Array, default: () => [] },
})

const emit = defineEmits(['open-print'])

const loading = ref(false)
const quotations = ref([])
const summary = ref({
  total_count: 0,
  quotations_count: 0,
  invoices_count: 0,
  approved_count: 0,
  active_total_amount: '0.00',
})

const pagination = reactive({
  current_page: 1,
  last_page: 1,
  per_page: 20,
})

const filters = reactive({
  search: '',
  document_type: '',
  status: '',
})

const showBuilderModal = ref(false)
const selectedQuotation = ref(null)
const builderDefaultDocType = ref('quotation')

const hasActiveFilters = computed(() =>
  Boolean(filters.search.trim() || filters.document_type || filters.status),
)

const selectableStatuses = computed(() =>
  props.quotationStatuses.filter((s) => s.value !== 'invoiced'),
)

let searchTimer = null
const onSearchInput = () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    fetchQuotations(1)
  }, 320)
}

const fetchQuotations = async (page = 1) => {
  loading.value = true
  try {
    const params = { page, per_page: pagination.per_page }
    if (filters.search.trim()) params.search = filters.search.trim()
    if (filters.document_type) params.document_type = filters.document_type
    if (filters.status) params.status = filters.status

    const res = await pricingApi.getQuotations(params)
    const data = res.data?.data
    quotations.value = data?.data || []
    pagination.current_page = data?.current_page || 1
    pagination.last_page = data?.last_page || 1
    if (data?.summary) summary.value = data.summary
  } catch (err) {
    console.error('Failed to load quotations:', err)
    alertService.toast('تعذر جلب سجل عروض الأسعار والفواتير', 'error')
  } finally {
    loading.value = false
  }
}

const resetFilters = () => {
  filters.search = ''
  filters.document_type = ''
  filters.status = ''
  fetchQuotations(1)
}

const openBuilder = (docType = 'quotation') => {
  selectedQuotation.value = null
  builderDefaultDocType.value = docType
  showBuilderModal.value = true
}

const openEditBuilder = (q) => {
  selectedQuotation.value = q
  builderDefaultDocType.value = q.document_type || 'quotation'
  showBuilderModal.value = true
}

const onQuotationSaved = (saved) => {
  fetchQuotations(pagination.current_page)
  if (saved?.id && canAny(['quotations.view', 'quotations.export'])) {
    setTimeout(async () => {
      const wantPdf = await alertService.confirm({
        title: 'تم حفظ المستند بنجاح! 📄',
        message: `تم إصدار المستند [${saved.quotation_number}] بنجاح.\nهل ترغب في فتح المعاينة الرسمية وتصدير ملف الـ PDF الآن؟`,
        confirmText: 'عرض وتصدير PDF',
        cancelText: 'إغلاق',
        type: 'success',
      })
      if (wantPdf) emit('open-print', saved.id)
    }, 300)
  }
}

const changeStatus = async (q, newStatus) => {
  try {
    await pricingApi.updateQuotationStatus(q.id, newStatus)
    alertService.toast('تم تحديث حالة المستند بنجاح', 'success')
    fetchQuotations(pagination.current_page)
  } catch (err) {
    alertService.toast(err.response?.data?.message || 'تعذر تحديث الحالة', 'error')
    fetchQuotations(pagination.current_page)
  }
}

const handleDuplicate = async (q) => {
  try {
    await pricingApi.duplicateQuotation(q.id)
    alertService.toast('تم إنشاء نسخة جديدة بنجاح', 'success')
    fetchQuotations(1)
  } catch (err) {
    alertService.toast(err.response?.data?.message || 'تعذر نسخ المستند', 'error')
  }
}

const handleConvertToInvoice = async (q) => {
  const confirmed = await alertService.confirm({
    title: 'تحويل عرض السعر إلى فاتورة رسمية',
    message: `سيتم تحويل عرض السعر [${q.quotation_number}] للعميل (${q.client_name}) إلى فاتورة رسمية في نفس السجل بدون إنشاء صف مكرر. هل تريد المتابعة؟`,
    type: 'info',
    confirmText: 'نعم، حوّل إلى فاتورة',
  })
  if (!confirmed) return

  try {
    const res = await pricingApi.convertToInvoice(q.id)
    alertService.toast('تم تحويل عرض السعر إلى فاتورة رسمية بنجاح', 'success')
    fetchQuotations(1)
    if (res.data?.data?.id) {
      emit('open-print', res.data.data.id)
    }
  } catch (err) {
    alertService.toast(err.response?.data?.message || 'تعذر التحويل إلى فاتورة', 'error')
  }
}

const handleArchive = (q) => {
  quickArchive({
    moduleKey: 'quotations',
    id: q.id,
    title: q.quotation_number ? `${q.quotation_number} (${q.title})` : q.title,
    defaultReason: 'أرشفة يدوية من مركز عروض الأسعار',
    confirmMessage: `هل تريد أرشفة المستند رقم [${q.quotation_number}]؟ سيُنقل إلى الأرشيف ويمكنك استعادته لاحقاً دون حذف بياناته.`,
    onSuccess: () => {
      fetchQuotations(pagination.current_page)
    },
  })
}

const handleDelete = async (q) => {
  const confirmed = await alertService.confirm({
    title: 'حذف المستند',
    message: `هل تريد حذف المستند رقم [${q.quotation_number}]؟`,
    type: 'danger',
    confirmText: 'نعم، احذف',
  })
  if (!confirmed) return

  try {
    await pricingApi.deleteQuotation(q.id)
    alertService.toast('تم حذف المستند بنجاح', 'success')
    fetchQuotations(pagination.current_page)
  } catch (err) {
    alertService.toast(err.response?.data?.message || 'تعذر حذف المستند', 'error')
  }
}

onMounted(() => {
  fetchQuotations(1)
})

defineExpose({
  fetchQuotations,
})
</script>

<style scoped>
.quotations-pane { display: flex; flex-direction: column; gap: 18px; }

.stats-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 15px 18px;
  background: rgba(13, 20, 51, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 14px;
}
.stat-icon { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; font-size: 20px; }
.stat-icon.blue { background: rgba(56, 189, 248, 0.14); }
.stat-icon.indigo { background: rgba(129, 140, 248, 0.14); }
.stat-icon.emerald { background: rgba(16, 185, 129, 0.14); }
.stat-icon.amber { background: rgba(245, 158, 11, 0.14); }
.stat-card small { display: block; font-size: 12px; color: #94a3b8; }
.stat-card strong { font-size: 20px; font-weight: 800; color: #f8fafc; }

.toolbar-card {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  background: rgba(13, 20, 51, 0.8);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 14px;
}

.filters-row { display: flex; flex-wrap: wrap; gap: 10px; flex: 1; align-items: center; }
.search-box { position: relative; min-width: 240px; flex: 1; max-width: 340px; }
.search-icon { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); font-size: 14px; pointer-events: none; }
.filter-input, .filter-select {
  background: rgba(8, 13, 36, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 9px;
  padding: 8px 12px;
  color: #f1f5f9;
  font-size: 13px;
  outline: none;
}
.search-input { width: 100%; padding-right: 36px; }
.btn-reset { background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.14); color: #cbd5e1; border-radius: 9px; padding: 8px 12px; font-size: 12.5px; cursor: pointer; }

.actions-row { display: flex; flex-wrap: wrap; gap: 10px; }
.btn-primary, .btn-invoice {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border-radius: 10px;
  padding: 9px 16px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  border: none;
}
.btn-primary { background: linear-gradient(135deg, #00f2fe, #4facfe); color: #081028; }
.btn-invoice { background: rgba(16, 185, 129, 0.16); border: 1px solid rgba(16, 185, 129, 0.36); color: #34d399; }

.table-card {
  background: rgba(13, 20, 51, 0.82);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 16px;
  overflow: hidden;
}

.loading-box, .empty-state {
  text-align: center;
  padding: 46px 20px;
  color: #94a3b8;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.empty-emoji { font-size: 36px; }
.empty-state h4 { margin: 0; color: #f8fafc; }
.spinner-lg { width: 30px; height: 30px; border: 3px solid rgba(56, 189, 248, 0.2); border-top-color: #38bdf8; border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.table-responsive { overflow-x: auto; }

.quotes-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.quotes-table th, .quotes-table td {
  padding: 12px 14px;
  border-bottom: 1px solid rgba(135, 155, 230, 0.12);
  text-align: right;
}
.quotes-table th { background: rgba(8, 13, 36, 0.7); color: #94a3b8; font-weight: 700; font-size: 12px; }

.mono { font-family: monospace; }
.bold { font-weight: 800; color: #38bdf8; }
.doc-num-cell { min-width: 155px; white-space: nowrap; }
.doc-num-code {
  display: inline-block;
  direction: ltr;
  unicode-bidi: isolate;
  white-space: nowrap;
}
.converted-hint, .valid-sub { display: block; font-size: 11px; color: #94a3b8; font-weight: 500; font-family: 'Cairo', sans-serif; }
.client-title { display: block; color: #f8fafc; font-size: 13.5px; }
.client-sub { font-size: 11.5px; color: #94a3b8; }
.client-origin { color: #38bdf8; }
.total-cell { font-weight: 800; color: #34d399; white-space: nowrap; }

.doc-pill { font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 12px; white-space: nowrap; display: inline-block; }
.doc-pill.is-qt { background: rgba(56, 189, 248, 0.14); color: #38bdf8; }
.doc-pill.is-inv { background: rgba(16, 185, 129, 0.14); color: #34d399; }

.status-select, .status-badge {
  border-radius: 8px;
  padding: 4px 8px;
  font-size: 11.5px;
  font-weight: 700;
  border: 1px solid rgba(135, 155, 230, 0.25);
  background: rgba(8, 13, 36, 0.9);
  color: #e2e8f0;
}
.st-approved, .st-invoiced { color: #34d399; border-color: rgba(16, 185, 129, 0.35); }
.st-sent { color: #38bdf8; border-color: rgba(56, 189, 248, 0.35); }
.st-rejected, .st-cancelled { color: #fb7185; border-color: rgba(244, 63, 94, 0.35); }

.row-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.act-btn {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(135, 155, 230, 0.2);
  color: #e2e8f0;
  border-radius: 7px;
  padding: 4px 9px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.act-btn.pdf { background: rgba(56, 189, 248, 0.14); border-color: rgba(56, 189, 248, 0.32); color: #38bdf8; }
.act-btn.convert { background: rgba(16, 185, 129, 0.14); border-color: rgba(16, 185, 129, 0.32); color: #34d399; }
.act-btn.delete { color: #fb7185; }

.pagination-bar { display: flex; justify-content: center; align-items: center; gap: 14px; padding: 14px; }
.page-btn { background: rgba(16, 24, 59, 0.85); border: 1px solid rgba(135, 155, 230, 0.24); color: #e2e8f0; border-radius: 8px; padding: 6px 14px; cursor: pointer; }
.page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.page-info { font-size: 13px; color: #94a3b8; }
</style>
