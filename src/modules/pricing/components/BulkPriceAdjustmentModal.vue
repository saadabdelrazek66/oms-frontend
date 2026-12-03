<template>
  <Teleport to="body">
    <div v-if="show" class="pricing-modal-overlay" role="dialog" aria-modal="true" @click.self="$emit('close')">
      <div class="pricing-modal-card bulk-modal-card" dir="rtl">
        <header class="modal-header">
          <div class="header-title">
            <span class="header-icon">📈</span>
            <div>
              <h3>التعديل الجماعي للأسعار (Bulk Price Adjustment)</h3>
              <p>تطبيق زيادة أو خصم بنسبة مئوية أو مبلغ ثابت مع معاينة الأسعار الجديدة قبل الاعتماد النهائي</p>
            </div>
          </div>
          <button type="button" class="close-btn" aria-label="إغلاق" @click="$emit('close')">✕</button>
        </header>

        <div class="modal-subtabs">
          <button
            type="button"
            class="subtab-btn"
            :class="{ active: innerTab === 'adjust' }"
            @click="innerTab = 'adjust'"
          >
            <span>⚙️</span> إعداد ومعاينة التعديل
          </button>
          <button
            type="button"
            class="subtab-btn"
            :class="{ active: innerTab === 'logs' }"
            @click="openLogsTab"
          >
            <span>📜</span> سجل التعديلات السابقة
          </button>
        </div>

        <!-- التبويب 1: نموذج التعديل والمعاينة -->
        <div v-if="innerTab === 'adjust'" class="modal-body">
          <div class="form-grid">
            <!-- نوع التعديل -->
            <div class="form-group">
              <label class="form-label required">نوع التعديل السعري</label>
              <select v-model="form.adjustment_type" class="form-select" @change="invalidatePreview">
                <option v-for="opt in adjustmentTypes" :key="opt.value" :value="opt.value">
                  {{ opt.label }}
                </option>
              </select>
              <small v-if="errors.adjustment_type" class="field-error">{{ errors.adjustment_type }}</small>
            </div>

            <!-- القيمة / النسبة -->
            <div class="form-group">
              <div class="label-row">
                <label class="form-label required">
                  {{ isPercentageType ? 'النسبة المئوية (%)' : 'المبلغ الثابت' }}
                </label>
                <div v-if="form.adjustment_type === 'percentage_increase'" class="quick-pct-pills">
                  <button
                    v-for="pct in [5, 10, 15, 20, 25]"
                    :key="pct"
                    type="button"
                    class="pct-pill"
                    :class="{ active: Number(form.adjustment_value) === pct }"
                    @click="setQuickPct(pct)"
                  >
                    +{{ pct }}%
                  </button>
                </div>
              </div>
              <input
                v-model="form.adjustment_value"
                type="number"
                step="0.01"
                min="0.01"
                class="form-input value-input"
                :class="{ 'is-invalid': errors.adjustment_value }"
                :placeholder="isPercentageType ? 'مثال: 15' : 'مثال: 500'"
                @input="invalidatePreview"
              />
              <small v-if="errors.adjustment_value" class="field-error">{{ errors.adjustment_value }}</small>
            </div>

            <!-- نطاق التطبيق -->
            <div class="form-group">
              <label class="form-label required">نطاق الخدمات المستهدفة</label>
              <select v-model="form.scope_type" class="form-select" @change="onScopeChanged">
                <option value="all">جميع الخدمات في الكتالوج</option>
                <option value="category">خدمات تصنيف محدد فقط</option>
                <option value="selected">تحديد خدمات معينة يدوياً</option>
              </select>
            </div>

            <!-- التقريب التجاري -->
            <div class="form-group">
              <label class="form-label">سياسة تقريب الأسعار الجديدة</label>
              <select v-model="form.rounding_mode" class="form-select" @change="invalidatePreview">
                <option v-for="rm in roundingModes" :key="rm.value" :value="rm.value">
                  {{ rm.label }}
                </option>
              </select>
            </div>

            <!-- اختيار التصنيف -->
            <div v-if="form.scope_type === 'category'" class="form-group col-span-2">
              <label class="form-label required">التصنيف المستهدف</label>
              <select
                v-model="form.category_id"
                class="form-select"
                :class="{ 'is-invalid': errors.category_id }"
                @change="invalidatePreview"
              >
                <option value="">اختر التصنيف</option>
                <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                  {{ cat.name }}
                </option>
              </select>
              <small v-if="errors.category_id" class="field-error">{{ errors.category_id }}</small>
            </div>

            <!-- اختيار الخدمات يدوياً -->
            <div v-if="form.scope_type === 'selected'" class="form-group col-span-2 selected-services-box">
              <div class="selected-head">
                <label class="form-label required">اختر الخدمات المطلوب تعديل أسعارها ({{ form.service_ids.length }} محددة)</label>
                <button type="button" class="link-btn" @click="toggleSelectAll">
                  {{ form.service_ids.length === serviceOptions.length ? 'إلغاء تحديد الكل' : 'تحديد الكل' }}
                </button>
              </div>
              <div v-if="loadingOptions" class="options-loading">جارٍ تحميل الخدمات...</div>
              <div v-else class="services-checklist">
                <label v-for="srv in serviceOptions" :key="srv.id" class="check-item">
                  <input
                    v-model="form.service_ids"
                    type="checkbox"
                    :value="srv.id"
                    @change="invalidatePreview"
                  />
                  <span class="srv-name">{{ srv.name }}</span>
                  <span class="srv-cur-price">{{ Number(srv.unit_price).toLocaleString() }} {{ srv.currency }}</span>
                </label>
              </div>
              <small v-if="errors.service_ids" class="field-error">{{ errors.service_ids }}</small>
            </div>

            <!-- فلتر العملة وسبب التعديل -->
            <div class="form-group">
              <label class="form-label">تصفية بعملة محددة (اختياري)</label>
              <select v-model="form.currency" class="form-select" @change="invalidatePreview">
                <option value="">كل العملات</option>
                <option v-for="cur in currencies" :key="cur" :value="cur">{{ cur }}</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">سبب التعديل / ملاحظة التدقيق (اختياري)</label>
              <input
                v-model="form.reason"
                type="text"
                maxlength="500"
                class="form-input"
                placeholder="مثال: تحديث تسعير الربع الأول 2027 بنسبة 15%"
              />
            </div>
          </div>

          <!-- تنبيه مهم بأن الفواتير السابقة لن تتأثر -->
          <div class="immutability-note">
            <span>🛡️</span>
            <span>
              <strong>أمان محاسبي:</strong> تعديل أسعار الكتالوج ينطبق فقط على عروض الأسعار والفواتير الجديدة؛ وتظل جميع العروض والفواتير الصادرة مسبقاً محفوظة بأسعارها الأصلية.
            </span>
          </div>

          <!-- جدول المعاينة الفورية -->
          <div v-if="previewResult" class="preview-section">
            <div class="preview-header">
              <div>
                <h4>معاينة الأسعار الجديدة ({{ previewResult.summary?.affected_count || 0 }} خدمة)</h4>
                <small>{{ previewResult.summary?.adjustment_type_label }} — {{ previewResult.summary?.rounding_mode_label }}</small>
              </div>
              <span class="preview-ready-pill">جاهز للتنفيذ ✓</span>
            </div>

            <div class="preview-table-wrap">
              <table class="preview-table">
                <thead>
                  <tr>
                    <th>الكود</th>
                    <th>الخدمة</th>
                    <th>السعر الحالي</th>
                    <th>السعر الجديد</th>
                    <th>الفرق</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in previewResult.items" :key="row.id">
                    <td class="mono">{{ row.code }}</td>
                    <td class="bold">{{ row.name }}</td>
                    <td class="mono">{{ Number(row.old_price).toLocaleString(undefined, { minimumFractionDigits: 2 }) }} {{ row.currency }}</td>
                    <td class="mono new-price">{{ Number(row.new_price).toLocaleString(undefined, { minimumFractionDigits: 2 }) }} {{ row.currency }}</td>
                    <td class="mono" :class="row.diff >= 0 ? 'diff-up' : 'diff-down'">
                      {{ row.diff >= 0 ? '+' : '' }}{{ Number(row.diff).toLocaleString(undefined, { minimumFractionDigits: 2 }) }} ({{ row.diff_percentage >= 0 ? '+' : '' }}{{ row.diff_percentage }}%)
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- التبويب 2: سجل التعديلات السابقة -->
        <div v-else class="modal-body">
          <div v-if="loadingLogs" class="options-loading">جارٍ تحميل سجل تعديلات الأسعار...</div>
          <div v-else-if="logs.length === 0" class="empty-logs">
            لم يتم تنفيذ أي تعديلات جماعية على الأسعار حتى الآن.
          </div>
          <div v-else class="logs-list">
            <article v-for="log in logs" :key="log.id" class="log-card">
              <div class="log-top">
                <div>
                  <strong>{{ log.reason || 'تعديل جماعي للأسعار' }}</strong>
                  <small>بواسطة: {{ log.creator?.name || 'النظام' }} — {{ log.created_at?.slice(0, 16).replace('T', ' ') }}</small>
                </div>
                <span class="log-badge">{{ log.affected_count }} خدمة</span>
              </div>
              <div class="log-meta">
                <span>القيمة: <strong>{{ log.adjustment_value }}</strong></span>
                <span>التقريب: <strong>{{ roundingLabel(log.rounding_mode) }}</strong></span>
                <span v-if="log.category">التصنيف: <strong>{{ log.category.name }}</strong></span>
              </div>
            </article>
          </div>
        </div>

        <footer class="modal-footer">
          <button type="button" class="btn-cancel" @click="$emit('close')">إغلاق</button>
          <div v-if="innerTab === 'adjust'" class="footer-right-actions">
            <button
              type="button"
              class="btn-preview"
              :disabled="previewing || applying"
              @click="runPreview"
            >
              {{ previewing ? 'جارٍ الحساب...' : '👁️ معاينة الأسعار الجديدة' }}
            </button>
            <button
              type="button"
              class="btn-apply"
              :disabled="!previewResult || applying"
              :title="!previewResult ? 'يرجى إجراء المعاينة أولاً لمراجعة الأسعار الجديدة' : 'اعتماد وتنفيذ التعديل'"
              @click="confirmAndApply"
            >
              {{ applying ? 'جارٍ التطبيق...' : '✓ اعتماد وتطبيق التعديل' }}
            </button>
          </div>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import alertService from '@/services/alertService'
import { pricingApi } from '../api/pricingApi'
import { extractServerErrors, validateBulkAdjustmentForm } from '../validation/pricingValidator'

const props = defineProps({
  show: { type: Boolean, default: false },
  categories: { type: Array, default: () => [] },
  currencies: { type: Array, default: () => ['EGP', 'USD', 'SAR', 'AED'] },
  adjustmentTypes: { type: Array, default: () => [] },
  roundingModes: { type: Array, default: () => [] },
})

const emit = defineEmits(['close', 'applied'])

const innerTab = ref('adjust')
const previewing = ref(false)
const applying = ref(false)
const previewResult = ref(null)
const errors = ref({})

const serviceOptions = ref([])
const loadingOptions = ref(false)
const logs = ref([])
const loadingLogs = ref(false)

const form = reactive({
  adjustment_type: 'percentage_increase',
  adjustment_value: '15',
  rounding_mode: 'none',
  scope_type: 'all',
  category_id: '',
  service_ids: [],
  currency: '',
  include_inactive: false,
  reason: '',
})

const isPercentageType = computed(() =>
  ['percentage_increase', 'percentage_decrease'].includes(form.adjustment_type),
)

const invalidatePreview = () => {
  previewResult.value = null
  errors.value = {}
}

const setQuickPct = (pct) => {
  form.adjustment_value = String(pct)
  invalidatePreview()
}

const loadServiceOptions = async () => {
  if (serviceOptions.value.length > 0) return
  loadingOptions.value = true
  try {
    const res = await pricingApi.getServiceOptions()
    serviceOptions.value = res.data?.data || []
  } catch {
    alertService.toast('تعذر جلب قائمة الخدمات للاختيار', 'error')
  } finally {
    loadingOptions.value = false
  }
}

const onScopeChanged = () => {
  invalidatePreview()
  if (form.scope_type === 'selected') {
    loadServiceOptions()
  }
}

const toggleSelectAll = () => {
  invalidatePreview()
  if (form.service_ids.length === serviceOptions.value.length) {
    form.service_ids = []
  } else {
    form.service_ids = serviceOptions.value.map((s) => s.id)
  }
}

const buildPayload = () => ({
  adjustment_type: form.adjustment_type,
  adjustment_value: Number(form.adjustment_value),
  rounding_mode: form.rounding_mode || 'none',
  scope_type: form.scope_type,
  category_id: form.scope_type === 'category' ? Number(form.category_id) : null,
  service_ids: form.scope_type === 'selected' ? form.service_ids : null,
  currency: form.currency || null,
  include_inactive: Boolean(form.include_inactive),
  reason: form.reason.trim() || null,
})

const runPreview = async () => {
  const clientErrors = validateBulkAdjustmentForm(form)
  if (Object.keys(clientErrors).length > 0) {
    errors.value = clientErrors
    alertService.toast(Object.values(clientErrors)[0], 'warning')
    return
  }

  previewing.value = true
  errors.value = {}
  try {
    const res = await pricingApi.previewBulkAdjustment(buildPayload())
    previewResult.value = res.data?.data || null
  } catch (err) {
    const parsed = extractServerErrors(err, 'تعذر حساب معاينة الأسعار')
    errors.value = parsed.fieldErrors
    alertService.toast(parsed.message, 'error')
  } finally {
    previewing.value = false
  }
}

const confirmAndApply = async () => {
  if (!previewResult.value) return
  const count = previewResult.value.summary?.affected_count || 0
  const confirmed = await alertService.confirm({
    title: 'تأكيد تعديل الأسعار الجماعي',
    message: `سيتم تحديث أسعار (${count}) خدمة في الكتالوج بشكل فوري مع تسجيل الحركة في سجل التدقيق. هل تريد المتابعة؟`,
    type: 'warning',
    confirmText: 'نعم، اعتمد الأسعار الجديدة',
  })
  if (!confirmed) return

  applying.value = true
  try {
    const res = await pricingApi.applyBulkAdjustment(buildPayload())
    alertService.toast(res.data?.message || 'تم تطبيق التعديل الجماعي بنجاح', 'success')
    emit('applied')
    emit('close')
  } catch (err) {
    const parsed = extractServerErrors(err, 'تعذر تطبيق التعديل الجماعي')
    errors.value = parsed.fieldErrors
    alertService.toast(parsed.message, 'error')
  } finally {
    applying.value = false
  }
}

const openLogsTab = async () => {
  innerTab.value = 'logs'
  loadingLogs.value = true
  try {
    const res = await pricingApi.getAdjustmentLogs({ per_page: 20 })
    logs.value = res.data?.data?.data || []
  } catch {
    alertService.toast('تعذر تحميل سجل التعديلات', 'error')
  } finally {
    loadingLogs.value = false
  }
}

const roundingLabel = (mode) => {
  const found = props.roundingModes.find((r) => r.value === mode)
  return found ? found.label : mode
}

watch(() => props.show, (open) => {
  if (open) {
    innerTab.value = 'adjust'
    previewResult.value = null
    errors.value = {}
    serviceOptions.value = []
    form.adjustment_type = props.adjustmentTypes[0]?.value || 'percentage_increase'
    form.adjustment_value = '15'
    form.rounding_mode = 'none'
    form.scope_type = 'all'
    form.category_id = ''
    form.service_ids = []
    form.currency = ''
    form.reason = ''
  }
})
</script>

<style scoped>
.pricing-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: rgba(3, 7, 24, 0.82);
  backdrop-filter: blur(7px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.bulk-modal-card {
  width: min(860px, 96vw);
  max-height: 92vh;
  background: linear-gradient(165deg, #10183b 0%, #0a0f29 100%);
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 18px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.72);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 22px;
  border-bottom: 1px solid rgba(135, 155, 230, 0.16);
  background: rgba(14, 22, 60, 0.65);
}

.header-title { display: flex; align-items: center; gap: 12px; }
.header-icon { font-size: 22px; }
.header-title h3 { margin: 0; font-size: 16.5px; font-weight: 800; color: #f8fafc; }
.header-title p { margin: 2px 0 0; font-size: 12px; color: #94a3b8; }

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.05);
  color: #cbd5e1;
  cursor: pointer;
}

.modal-subtabs {
  display: flex;
  gap: 8px;
  padding: 10px 22px;
  background: rgba(8, 13, 36, 0.55);
  border-bottom: 1px solid rgba(135, 155, 230, 0.14);
}

.subtab-btn {
  background: none;
  border: 1px solid transparent;
  color: #94a3b8;
  padding: 7px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.subtab-btn.active {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.35);
  color: #f8fafc;
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 18px 22px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.col-span-2 { grid-column: 1 / -1; }
.form-group { display: flex; flex-direction: column; gap: 6px; }
.label-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
.form-label { font-size: 12.5px; font-weight: 700; color: #cbd5e1; }
.form-label.required::after { content: ' *'; color: #f43f5e; }

.quick-pct-pills { display: flex; gap: 5px; }
.pct-pill {
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.28);
  color: #fbbf24;
  border-radius: 6px;
  padding: 2px 7px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.pct-pill.active { background: #f59e0b; color: #081028; }

.form-input, .form-select {
  background: rgba(8, 14, 40, 0.72);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 10px;
  padding: 9px 12px;
  color: #f8fafc;
  font-size: 13.5px;
  outline: none;
}

.value-input { font-weight: 800; color: #fbbf24; }
.is-invalid { border-color: #f43f5e !important; }
.field-error { color: #fb7185; font-size: 11.5px; }

.selected-services-box {
  background: rgba(8, 13, 36, 0.65);
  border: 1px solid rgba(135, 155, 230, 0.18);
  border-radius: 12px;
  padding: 12px;
}

.selected-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.link-btn { background: none; border: none; color: #38bdf8; cursor: pointer; font-size: 12px; font-weight: 700; }

.services-checklist {
  max-height: 170px;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 8px;
}

.check-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  background: rgba(16, 24, 59, 0.6);
  border: 1px solid rgba(135, 155, 230, 0.14);
  border-radius: 8px;
  font-size: 12.5px;
  cursor: pointer;
}
.srv-name { flex: 1; color: #e2e8f0; }
.srv-cur-price { color: #38bdf8; font-weight: 700; font-size: 11.5px; }

.immutability-note {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.25);
  border-radius: 10px;
  font-size: 12.5px;
  color: #a7f3d0;
}

.preview-section {
  background: rgba(8, 13, 36, 0.72);
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 12px;
  overflow: hidden;
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgba(56, 189, 248, 0.08);
  border-bottom: 1px solid rgba(56, 189, 248, 0.18);
}

.preview-header h4 { margin: 0; font-size: 14px; color: #f8fafc; }
.preview-header small { color: #94a3b8; font-size: 11.5px; }
.preview-ready-pill { font-size: 11.5px; font-weight: 700; color: #34d399; background: rgba(16, 185, 129, 0.14); padding: 3px 10px; border-radius: 20px; }

.preview-table-wrap { max-height: 240px; overflow-y: auto; }

.preview-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}

.preview-table th, .preview-table td {
  padding: 9px 12px;
  border-bottom: 1px solid rgba(135, 155, 230, 0.12);
  text-align: right;
}

.preview-table th { background: rgba(16, 24, 59, 0.9); color: #94a3b8; font-weight: 700; position: sticky; top: 0; }
.mono { font-family: monospace; }
.bold { font-weight: 700; color: #f8fafc; }
.new-price { color: #38bdf8; font-weight: 800; }
.diff-up { color: #34d399; font-weight: 700; }
.diff-down { color: #fb7185; font-weight: 700; }

.logs-list { display: flex; flex-direction: column; gap: 10px; }
.log-card {
  background: rgba(8, 13, 36, 0.72);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 10px;
  padding: 12px 14px;
}
.log-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 6px; }
.log-top strong { display: block; color: #f8fafc; font-size: 13.5px; }
.log-top small { color: #94a3b8; font-size: 11.5px; }
.log-badge { background: rgba(56, 189, 248, 0.14); color: #38bdf8; font-size: 11.5px; font-weight: 700; padding: 2px 9px; border-radius: 12px; }
.log-meta { display: flex; gap: 16px; flex-wrap: wrap; font-size: 12px; color: #94a3b8; }
.log-meta strong { color: #e2e8f0; }

.options-loading, .empty-logs { text-align: center; padding: 24px; color: #94a3b8; font-size: 13px; }

.modal-footer {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 14px 22px;
  border-top: 1px solid rgba(135, 155, 230, 0.15);
  background: rgba(14, 22, 60, 0.45);
}

.footer-right-actions { display: flex; gap: 10px; }

.btn-cancel {
  padding: 9px 16px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #cbd5e1;
  cursor: pointer;
  font-size: 13px;
}

.btn-preview {
  padding: 9px 16px;
  border-radius: 9px;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #38bdf8;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.btn-apply {
  padding: 9px 20px;
  border-radius: 9px;
  background: linear-gradient(135deg, #10b981, #34d399);
  border: none;
  color: #052e16;
  font-weight: 800;
  font-size: 13.5px;
  cursor: pointer;
}

.btn-apply:disabled, .btn-preview:disabled { opacity: 0.45; cursor: not-allowed; }

@media (max-width: 640px) {
  .form-grid { grid-template-columns: 1fr; }
}
</style>
