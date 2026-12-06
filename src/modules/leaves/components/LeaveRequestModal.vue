<template>
  <Teleport to="body">
    <div v-if="show" class="lrm-overlay" role="dialog" aria-modal="true" @click.self="$emit('close')">
      <div class="lrm-card" dir="rtl">
        <header class="lrm-head">
          <div>
            <span class="lrm-eyebrow">الخدمة الذاتية للإجازات</span>
            <h3>تقديم طلب إجازة جديد</h3>
          </div>
          <button type="button" class="lrm-close" aria-label="إغلاق" @click="$emit('close')">×</button>
        </header>

        <form class="lrm-body" novalidate @submit.prevent="submitForm">
          <!-- 1. اختيار نوع الإجازة -->
          <div class="lrm-field">
            <label>نوع الإجازة <span class="req">*</span></label>
            <select
              v-model="form.leave_type_id"
              :class="{ invalid: Boolean(errors.leave_type_id) }"
              @change="onTypeChange"
            >
              <option value="">-- اختر نوع الإجازة --</option>
              <option v-for="b in selectableBalances" :key="b.leave_type_id" :value="b.leave_type_id">
                {{ b.leave_type.name }}
                {{ b.effective_available_days !== null ? `(المتاح: ${Number(b.effective_available_days)} يوم)` : '(بدون حد رصيد)' }}
              </option>
            </select>
            <small v-if="errors.leave_type_id" class="lrm-error">{{ errors.leave_type_id }}</small>
          </div>

          <!-- شريط سياسة وضوابط النوع المختار -->
          <div v-if="selectedType" class="lrm-policy-banner">
            <div class="lrm-policy-row">
              <span v-if="selectedType.min_notice_days > 0" class="policy-tag tag-warn">
                يشترط التقديم قبل الموعد بـ {{ selectedType.min_notice_days }} أيام على الأقل
                (أقرب بداية متاحة: <strong dir="ltr">{{ earliestAllowedDate }}</strong>)
              </span>
              <span v-else class="policy-tag tag-ok">
                متاح للتقديم الفوري
                <template v-if="selectedType.allow_backdated_days > 0">
                  (أو بأثر رجعي حتى {{ selectedType.allow_backdated_days }} يوم)
                </template>
              </span>

              <span v-if="selectedType.max_consecutive_days" class="policy-tag tag-info">
                الحد الأقصى للطلب: {{ selectedType.max_consecutive_days }} أيام متصلة
              </span>

              <span v-if="selectedType.deduction_source === 'from_annual'" class="policy-tag tag-info">
                يُخصم من رصيدك السنوي
              </span>

              <span v-if="selectedType.attachment_after_days !== null" class="policy-tag tag-muted">
                مرفق إلزامي إذا زادت عن {{ selectedType.attachment_after_days }} أيام
              </span>
            </div>
            <p v-if="selectedType.description" class="lrm-policy-desc">{{ selectedType.description }}</p>
          </div>

          <!-- 2. تواريخ البداية والنهاية ونظام نصف اليوم -->
          <div class="lrm-grid-2">
            <div class="lrm-field">
              <label>تاريخ بداية الإجازة <span class="req">*</span></label>
              <input
                v-model="form.start_date"
                type="date"
                :min="minAllowedDateInput"
                :class="{ invalid: Boolean(errors.start_date) }"
                @change="onDatesChanged('start_date')"
              />
              <small v-if="errors.start_date" class="lrm-error">{{ errors.start_date }}</small>
            </div>

            <div class="lrm-field">
              <label>تاريخ نهاية الإجازة <span class="req">*</span></label>
              <input
                v-model="form.end_date"
                type="date"
                :min="form.start_date || minAllowedDateInput"
                :disabled="form.is_half_day"
                :class="{ invalid: Boolean(errors.end_date) }"
                @change="onDatesChanged('end_date')"
              />
              <small v-if="errors.end_date" class="lrm-error">{{ errors.end_date }}</small>
            </div>
          </div>

          <!-- نصف اليوم وتجاوز الإشعار للمدير -->
          <div class="lrm-options-row">
            <label v-if="selectedType?.allow_half_day" class="lrm-check">
              <input v-model="form.is_half_day" type="checkbox" @change="onHalfDayToggle" />
              <span>طلب نصف يوم (0.5 يوم)</span>
            </label>

            <div v-if="form.is_half_day" class="lrm-half-select">
              <select
                v-model="form.half_day_period"
                :class="{ invalid: Boolean(errors.half_day_period) }"
                @change="onDatesChanged('half_day_period')"
              >
                <option value="morning">النصف الأول (صباحاً)</option>
                <option value="afternoon">النصف الثاني (مساءً)</option>
              </select>
            </div>

            <label
              v-if="canOverrideNotice && selectedType && selectedType.min_notice_days > 0"
              class="lrm-check override-check"
            >
              <input v-model="form.notice_override" type="checkbox" @change="triggerPreview" />
              <span>تجاوز مهلة الإشعار المسبق (صلاحية اعتماد)</span>
            </label>
          </div>
          <small v-if="errors.is_half_day" class="lrm-error">{{ errors.is_half_day }}</small>
          <small v-if="errors.half_day_period" class="lrm-error">{{ errors.half_day_period }}</small>

          <!-- 3. بطاقة المعاينة الفورية من السيرفر -->
          <div v-if="previewLoading" class="lrm-preview-loading">
            جارٍ احتساب أيام العمل الفعلية وفق جدول عطلتك...
          </div>
          <div v-else-if="previewResult" class="lrm-preview-box" :class="{ 'has-error': !previewResult.is_valid }">
            <div v-if="previewResult.calculation" class="lrm-calc-row">
              <div class="calc-stat">
                <span>أيام العمل المخصومة</span>
                <strong>{{ Number(previewResult.calculation.working_days_count) }} يوم</strong>
              </div>
              <div class="calc-stat">
                <span>إجمالي المدة الزمنية</span>
                <strong>{{ previewResult.calculation.calendar_days_count }} يوم</strong>
              </div>
              <div v-if="previewResult.balance_impact?.available_before !== null" class="calc-stat">
                <span>الرصيد بعد الخصم</span>
                <strong>
                  {{ Number(previewResult.balance_impact.available_before) }} ←
                  {{ Number(previewResult.balance_impact.available_after) }} يوم
                </strong>
              </div>
            </div>

            <div v-if="previewResult.calculation?.excluded_days_snapshot?.length" class="lrm-excluded-note">
              <strong>الأيام المستبعدة (لم تُخصم من رصيدك):</strong>
              <span>
                {{ previewResult.calculation.excluded_days_snapshot.map((d) => `${d.date} (${d.label})`).join('، ') }}
              </span>
            </div>

            <div v-if="previewResult.warnings?.length" class="lrm-warnings">
              <p v-for="(w, i) in previewResult.warnings" :key="i">⚠️ {{ w }}</p>
            </div>

            <div v-if="!previewResult.is_valid && flattenedPreviewErrors.length" class="lrm-preview-errs">
              <p v-for="(msg, i) in flattenedPreviewErrors" :key="i">• {{ msg }}</p>
            </div>
          </div>

          <!-- 4. السبب والمرفق -->
          <div class="lrm-field">
            <label>سبب طلب الإجازة <span class="req">*</span></label>
            <textarea
              v-model="form.reason"
              rows="3"
              maxlength="1000"
              placeholder="اكتب السبب بوضوح لتسهيل مراجعة الإدارة (5 أحرف على الأقل)..."
              :class="{ invalid: Boolean(errors.reason) }"
              @input="delete errors.reason"
            ></textarea>
            <div class="lrm-meta-line">
              <small v-if="errors.reason" class="lrm-error">{{ errors.reason }}</small>
              <small class="lrm-char-count">{{ String(form.reason || '').length }} / 1000</small>
            </div>
          </div>

          <div class="lrm-field">
            <label>
              مرفق داعم / تقرير طبي
              <span v-if="requiresAttachmentNow" class="req">* (إلزامي لهذه الإجازة)</span>
              <span v-else class="lrm-opt">(اختياري — PDF أو صورة حتى 5MB)</span>
            </label>
            <input
              ref="fileInputRef"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              class="lrm-file-input"
              @change="onFileSelected"
            />
            <small v-if="selectedFileName" class="lrm-file-ok">المرفق المختار: {{ selectedFileName }}</small>
            <small v-if="errors.attachment" class="lrm-error">{{ errors.attachment }}</small>
          </div>

          <footer class="lrm-foot">
            <button type="button" class="lrm-btn-sec" @click="$emit('close')">إلغاء</button>
            <button
              type="submit"
              class="lrm-btn-pri"
              :disabled="submitting || previewLoading || (previewResult && !previewResult.is_valid)"
            >
              {{ submitting ? 'جارٍ إرسال الطلب...' : 'تأكيد وإرسال طلب الإجازة' }}
            </button>
          </footer>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import alertService from '@/services/alertService'
import { can } from '@/utils/permissions'
import { leavesApi } from '../api/leavesApi'
import { extractApiErrors, validateLeaveRequestForm } from '../validation/leaveValidator'

const props = defineProps({
  show: { type: Boolean, default: false },
  balances: { type: Array, default: () => [] },
})

const emit = defineEmits(['close', 'submitted'])

const canOverrideNotice = computed(() => can('leaves.approve'))

const formatDate = (d) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const form = reactive({
  leave_type_id: '',
  start_date: '',
  end_date: '',
  is_half_day: false,
  half_day_period: 'morning',
  reason: '',
  notice_override: false,
})

const errors = reactive({})
const attachmentFile = ref(null)
const selectedFileName = ref('')
const fileInputRef = ref(null)
const previewResult = ref(null)
const previewLoading = ref(false)
const submitting = ref(false)

const selectableBalances = computed(() =>
  (props.balances || []).filter((b) => b.leave_type)
)

const selectedBalance = computed(() =>
  selectableBalances.value.find((b) => Number(b.leave_type_id) === Number(form.leave_type_id)) || null
)

const selectedType = computed(() => selectedBalance.value?.leave_type || null)

const earliestAllowedDate = computed(() => {
  const minNotice = Number(selectedType.value?.min_notice_days || 0)
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + minNotice)
  return formatDate(d)
})

const minAllowedDateInput = computed(() => {
  if (!selectedType.value) return ''
  if (form.notice_override && canOverrideNotice.value) return ''
  const minNotice = Number(selectedType.value.min_notice_days || 0)
  if (minNotice > 0) return earliestAllowedDate.value
  const backdated = Number(selectedType.value.allow_backdated_days || 0)
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - backdated)
  return formatDate(d)
})

const requiresAttachmentNow = computed(() => {
  if (previewResult.value) return Boolean(previewResult.value.requires_attachment_now)
  return Boolean(selectedType.value?.requires_attachment)
})

const flattenedPreviewErrors = computed(() => {
  if (!previewResult.value?.errors) return []
  return Object.values(previewResult.value.errors).flat()
})

const clearErrors = () => Object.keys(errors).forEach((k) => delete errors[k])

let previewTimer = null
const triggerPreview = () => {
  clearTimeout(previewTimer)
  if (!form.leave_type_id || !form.start_date || !form.end_date) {
    previewResult.value = null
    return
  }
  if (form.end_date < form.start_date) {
    previewResult.value = null
    return
  }
  previewTimer = setTimeout(async () => {
    previewLoading.value = true
    try {
      const res = await leavesApi.previewRequest({
        leave_type_id: Number(form.leave_type_id),
        start_date: form.start_date,
        end_date: form.end_date,
        is_half_day: Boolean(form.is_half_day),
        half_day_period: form.is_half_day ? form.half_day_period : null,
        notice_override: Boolean(form.notice_override),
      })
      previewResult.value = res.data?.data || null
    } catch (err) {
      const parsed = extractApiErrors(err)
      Object.assign(errors, parsed.fieldErrors)
      previewResult.value = null
    } finally {
      previewLoading.value = false
    }
  }, 220)
}

watch(
  () => props.show,
  (visible) => {
    if (!visible) return
    clearErrors()
    previewResult.value = null
    attachmentFile.value = null
    selectedFileName.value = ''
    if (fileInputRef.value) fileInputRef.value.value = ''

    const firstId = selectableBalances.value[0]?.leave_type_id || ''
    form.leave_type_id = firstId
    form.is_half_day = false
    form.half_day_period = 'morning'
    form.reason = ''
    form.notice_override = false

    const minNotice = Number(selectedType.value?.min_notice_days || 0)
    const d = new Date()
    d.setDate(d.getDate() + minNotice)
    const initialDate = formatDate(d)
    form.start_date = initialDate
    form.end_date = initialDate
    triggerPreview()
  },
  { immediate: true }
)

const onTypeChange = () => {
  clearErrors()
  form.notice_override = false
  if (!selectedType.value?.allow_half_day) {
    form.is_half_day = false
  }
  const minNotice = Number(selectedType.value?.min_notice_days || 0)
  if (minNotice > 0 && form.start_date && form.start_date < earliestAllowedDate.value) {
    form.start_date = earliestAllowedDate.value
    if (form.end_date < form.start_date) {
      form.end_date = form.start_date
    }
  }
  triggerPreview()
}

const onDatesChanged = (field) => {
  delete errors[field]
  if (form.is_half_day && form.start_date) {
    form.end_date = form.start_date
  } else if (field === 'start_date' && form.end_date && form.end_date < form.start_date) {
    form.end_date = form.start_date
  }
  triggerPreview()
}

const onHalfDayToggle = () => {
  delete errors.is_half_day
  delete errors.half_day_period
  if (form.is_half_day && form.start_date) {
    form.end_date = form.start_date
  }
  triggerPreview()
}

const onFileSelected = (evt) => {
  delete errors.attachment
  const file = evt.target?.files?.[0] || null
  attachmentFile.value = file
  selectedFileName.value = file ? file.name : ''
}

const submitForm = async () => {
  clearErrors()
  const localErrors = validateLeaveRequestForm(form, selectedType.value, {
    allowNoticeOverride: Boolean(form.notice_override && canOverrideNotice.value),
    requiresAttachmentNow: requiresAttachmentNow.value,
    attachmentFile: attachmentFile.value,
  })

  if (Object.keys(localErrors).length > 0) {
    Object.assign(errors, localErrors)
    return
  }

  const fd = new FormData()
  fd.append('leave_type_id', String(form.leave_type_id))
  fd.append('start_date', form.start_date)
  fd.append('end_date', form.end_date)
  fd.append('is_half_day', form.is_half_day ? '1' : '0')
  if (form.is_half_day) {
    fd.append('half_day_period', form.half_day_period)
  }
  fd.append('reason', String(form.reason).trim())
  if (form.notice_override && canOverrideNotice.value) {
    fd.append('notice_override', '1')
  }
  if (attachmentFile.value) {
    fd.append('attachment', attachmentFile.value)
  }

  submitting.value = true
  try {
    await leavesApi.submitRequest(fd)
    alertService.toast('تم تقديم طلب الإجازة وحجز الرصيد المبدئي بنجاح', 'success')
    emit('submitted')
    emit('close')
  } catch (err) {
    const parsed = extractApiErrors(err, 'تعذر تقديم طلب الإجازة.')
    Object.assign(errors, parsed.fieldErrors)
    alertService.toast(parsed.message, 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.lrm-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: rgba(3, 7, 24, 0.78);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 20px;
}

.lrm-card {
  width: min(680px, 100%);
  max-height: 92vh;
  overflow-y: auto;
  background: #0d1433;
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 16px;
  color: #f8fafc;
}

.lrm-head {
  padding: 16px 20px;
  border-bottom: 1px solid rgba(135, 155, 230, 0.14);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.lrm-eyebrow {
  font-size: 11px;
  color: #38bdf8;
  font-weight: 700;
}

.lrm-head h3 {
  margin: 2px 0 0;
  font-size: 17px;
}

.lrm-close {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: transparent;
  color: #94a3b8;
  font-size: 20px;
  cursor: pointer;
}

.lrm-body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.lrm-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.lrm-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.lrm-field label {
  font-size: 12.5px;
  font-weight: 600;
  color: #cbd5e1;
}

.req {
  color: #f43f5e;
}

.lrm-opt {
  font-size: 11px;
  color: #64748b;
  font-weight: 500;
}

.lrm-field input,
.lrm-field select,
.lrm-field textarea {
  background: rgba(8, 14, 40, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 9px;
  padding: 8px 11px;
  color: #f8fafc;
  font-size: 13px;
  outline: none;
}

.lrm-field input.invalid,
.lrm-field select.invalid,
.lrm-field textarea.invalid {
  border-color: #f43f5e;
}

.lrm-policy-banner {
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 10px;
  padding: 10px 12px;
}

.lrm-policy-row {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.policy-tag {
  padding: 3px 9px;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 600;
}

.tag-warn {
  background: rgba(245, 158, 11, 0.14);
  color: #fbbf24;
}

.tag-ok {
  background: rgba(16, 185, 129, 0.14);
  color: #34d399;
}

.tag-info {
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
}

.tag-muted {
  background: rgba(148, 163, 184, 0.14);
  color: #cbd5e1;
}

.lrm-policy-desc {
  margin: 7px 0 0;
  font-size: 11.5px;
  color: #94a3b8;
}

.lrm-options-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

.lrm-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: #e2e8f0;
  cursor: pointer;
}

.override-check {
  color: #fbbf24;
}

.lrm-half-select select {
  background: rgba(8, 14, 40, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 8px;
  padding: 5px 10px;
  color: #f8fafc;
  font-size: 12px;
}

.lrm-preview-loading {
  padding: 12px;
  border-radius: 10px;
  background: rgba(56, 189, 248, 0.08);
  color: #7dd3fc;
  font-size: 12.5px;
  text-align: center;
}

.lrm-preview-box {
  background: rgba(16, 185, 129, 0.07);
  border: 1px solid rgba(16, 185, 129, 0.28);
  border-radius: 11px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.lrm-preview-box.has-error {
  background: rgba(244, 63, 94, 0.08);
  border-color: rgba(244, 63, 94, 0.32);
}

.lrm-calc-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
}

.calc-stat span {
  display: block;
  font-size: 11px;
  color: #94a3b8;
}

.calc-stat strong {
  font-size: 14px;
  color: #f8fafc;
}

.lrm-excluded-note {
  font-size: 11.5px;
  color: #cbd5e1;
  line-height: 1.5;
}

.lrm-excluded-note strong {
  color: #7dd3fc;
  margin-left: 5px;
}

.lrm-warnings p {
  margin: 0;
  font-size: 11.5px;
  color: #fbbf24;
}

.lrm-preview-errs p {
  margin: 0;
  font-size: 12px;
  color: #fda4af;
  font-weight: 600;
}

.lrm-meta-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.lrm-char-count {
  font-size: 11px;
  color: #64748b;
  margin-right: auto;
}

.lrm-file-input {
  padding: 7px !important;
  font-size: 12px !important;
}

.lrm-file-ok {
  font-size: 11.5px;
  color: #34d399;
}

.lrm-error {
  font-size: 11.5px;
  color: #fb7185;
  font-weight: 600;
}

.lrm-foot {
  padding-top: 10px;
  border-top: 1px solid rgba(135, 155, 230, 0.14);
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.lrm-btn-sec {
  padding: 9px 16px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: transparent;
  color: #cbd5e1;
  cursor: pointer;
}

.lrm-btn-pri {
  padding: 9px 18px;
  border-radius: 9px;
  border: none;
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #081229;
  font-weight: 700;
  cursor: pointer;
}

.lrm-btn-pri:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

@media (max-width: 640px) {
  .lrm-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
