<template>
  <Teleport to="body">
    <div v-if="show" class="lv-modal-overlay" role="dialog" aria-modal="true" @click.self="$emit('close')">
      <div class="lv-modal-card" dir="rtl">
        <header class="lv-modal-head">
          <div>
            <span class="lv-eyebrow">إعدادات سياسات الإجازات</span>
            <h3>{{ isEdit ? `تعديل نوع الإجازة: ${leaveType?.name}` : 'إضافة نوع إجازة جديد' }}</h3>
          </div>
          <button type="button" class="lv-close-btn" aria-label="إغلاق" @click="$emit('close')">×</button>
        </header>

        <form class="lv-modal-body" novalidate @submit.prevent="handleSubmit">
          <div class="lv-grid-2">
            <div class="lv-field">
              <label>الاسم العربي <span class="req">*</span></label>
              <input
                v-model="form.name"
                type="text"
                maxlength="120"
                placeholder="مثال: إجازة زواج / سنوية"
                :class="{ invalid: Boolean(errors.name) }"
                @input="clearError('name')"
              />
              <small v-if="errors.name" class="lv-error">{{ errors.name }}</small>
            </div>

            <div class="lv-field">
              <label>الكود المرجعي (Code) <span class="req">*</span></label>
              <input
                v-model="form.code"
                type="text"
                dir="ltr"
                maxlength="40"
                :disabled="isEdit"
                placeholder="مثال: marriage_leave"
                :class="{ invalid: Boolean(errors.code) }"
                @input="clearError('code')"
              />
              <small v-if="errors.code" class="lv-error">{{ errors.code }}</small>
              <small v-else class="lv-hint">حروف إنجليزية صغيرة وأرقام و(_) فقط؛ غير قابل للتعديل بعد الإنشاء.</small>
            </div>
          </div>

          <div class="lv-grid-3">
            <div class="lv-field">
              <label>مصدر الخصم <span class="req">*</span></label>
              <select
                v-model="form.deduction_source"
                :disabled="isSystem"
                :class="{ invalid: Boolean(errors.deduction_source) }"
                @change="onSourceChange"
              >
                <option value="independent">رصيد مستقل</option>
                <option value="from_annual">يُخصم من الرصيد السنوي</option>
                <option value="unpaid">بدون أجر (يؤثر على الراتب)</option>
              </select>
              <small v-if="errors.deduction_source" class="lv-error">{{ errors.deduction_source }}</small>
            </div>

            <div class="lv-field">
              <label>الرصيد السنوي الافتراضي (أيام) <span class="req">*</span></label>
              <input
                v-model.number="form.default_annual_days"
                type="number"
                step="0.5"
                min="0"
                max="365"
                :disabled="form.deduction_source === 'unpaid'"
                :class="{ invalid: Boolean(errors.default_annual_days) }"
                @input="clearError('default_annual_days')"
              />
              <small v-if="errors.default_annual_days" class="lv-error">{{ errors.default_annual_days }}</small>
            </div>

            <div class="lv-field">
              <label>لون التمييز</label>
              <div class="lv-color-row">
                <input v-model="form.color" type="color" class="lv-color-picker" />
                <input
                  v-model="form.color"
                  type="text"
                  dir="ltr"
                  maxlength="20"
                  :class="{ invalid: Boolean(errors.color) }"
                  @input="clearError('color')"
                />
              </div>
              <small v-if="errors.color" class="lv-error">{{ errors.color }}</small>
            </div>
          </div>

          <div class="lv-rules-box">
            <h4>ضوابط الإشعار المسبق والمدة</h4>
            <div class="lv-grid-3">
              <div class="lv-field">
                <label>أقل مهلة تقديم مسبقة (أيام)</label>
                <input
                  v-model.number="form.min_notice_days"
                  type="number"
                  min="0"
                  max="90"
                  :class="{ invalid: Boolean(errors.min_notice_days) }"
                  @input="onNoticeChanged"
                />
                <small v-if="errors.min_notice_days" class="lv-error">{{ errors.min_notice_days }}</small>
                <small v-else class="lv-hint">0 = يسمح بالتقديم الفوري في نفس اليوم.</small>
              </div>

              <div class="lv-field">
                <label>السماح بأثر رجعي (أيام ماضية)</label>
                <input
                  v-model.number="form.allow_backdated_days"
                  type="number"
                  min="0"
                  max="60"
                  :disabled="Number(form.min_notice_days || 0) > 0"
                  :class="{ invalid: Boolean(errors.allow_backdated_days) }"
                  @input="clearError('allow_backdated_days')"
                />
                <small v-if="errors.allow_backdated_days" class="lv-error">{{ errors.allow_backdated_days }}</small>
              </div>

              <div class="lv-field">
                <label>الحد الأقصى للطلب المتصل (أيام)</label>
                <input
                  v-model="form.max_consecutive_days"
                  type="number"
                  min="1"
                  max="365"
                  placeholder="بدون حد"
                  :class="{ invalid: Boolean(errors.max_consecutive_days) }"
                  @input="clearError('max_consecutive_days')"
                />
                <small v-if="errors.max_consecutive_days" class="lv-error">{{ errors.max_consecutive_days }}</small>
              </div>
            </div>

            <div class="lv-grid-2" style="margin-top: 10px;">
              <div class="lv-field">
                <label>إلزامية المرفق بعد عدد أيام (اتركه فارغاً إذا لم يشترط)</label>
                <input
                  v-model="form.attachment_after_days"
                  type="number"
                  min="0"
                  max="30"
                  :disabled="form.requires_attachment"
                  placeholder="مثال: 2 للمرضية"
                  :class="{ invalid: Boolean(errors.attachment_after_days) }"
                  @input="clearError('attachment_after_days')"
                />
                <small v-if="errors.attachment_after_days" class="lv-error">{{ errors.attachment_after_days }}</small>
              </div>

              <div class="lv-field">
                <label>أنواع الدوام المؤهلة</label>
                <div class="lv-chips-row">
                  <label v-for="wt in workTypeOptions" :key="wt.value" class="lv-check-chip">
                    <input v-model="form.eligible_work_types" type="checkbox" :value="wt.value" />
                    <span>{{ wt.label }}</span>
                  </label>
                </div>
              </div>
            </div>

            <div class="lv-toggles-row">
              <label class="lv-switch">
                <input v-model="form.is_paid" type="checkbox" :disabled="form.deduction_source === 'unpaid'" />
                <span>إجازة مدفوعة الأجر</span>
              </label>
              <label class="lv-switch">
                <input v-model="form.allow_half_day" type="checkbox" />
                <span>السماح بطلب نصف يوم</span>
              </label>
              <label class="lv-switch">
                <input v-model="form.requires_attachment" type="checkbox" />
                <span>مرفق إلزامي دائماً</span>
              </label>
              <label class="lv-switch">
                <input v-model="form.is_active" type="checkbox" />
                <span>نشط ومتاح للطلبات</span>
              </label>
            </div>
            <small v-if="errors.is_paid" class="lv-error">{{ errors.is_paid }}</small>
          </div>

          <div class="lv-field">
            <label>وصف توضيحي للموظف</label>
            <textarea
              v-model="form.description"
              rows="2"
              maxlength="500"
              placeholder="اشرح قواعد وضوابط هذا النوع للموظفين..."
              :class="{ invalid: Boolean(errors.description) }"
              @input="clearError('description')"
            ></textarea>
            <small v-if="errors.description" class="lv-error">{{ errors.description }}</small>
          </div>

          <footer class="lv-modal-foot">
            <button type="button" class="lv-btn-secondary" @click="$emit('close')">إلغاء</button>
            <button type="submit" class="lv-btn-primary" :disabled="submitting">
              {{ submitting ? 'جارٍ الحفظ...' : (isEdit ? 'حفظ التعديلات' : 'إضافة نوع الإجازة') }}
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
import { leavesApi } from '../api/leavesApi'
import { extractApiErrors, validateLeaveTypeForm } from '../validation/leaveValidator'

const props = defineProps({
  show: { type: Boolean, default: false },
  leaveType: { type: Object, default: null },
})

const emit = defineEmits(['close', 'saved'])

const workTypeOptions = [
  { value: 'onsite', label: 'من مقر العمل' },
  { value: 'remote', label: 'عن بُعد' },
  { value: 'per_task', label: 'بالتاسك' },
  { value: 'commission', label: 'بالعمولة' },
]

const defaultForm = () => ({
  code: '',
  name: '',
  description: '',
  color: '#38bdf8',
  deduction_source: 'independent',
  default_annual_days: 7,
  min_notice_days: 0,
  allow_backdated_days: 0,
  max_consecutive_days: null,
  requires_attachment: false,
  attachment_after_days: null,
  counts_weekends: false,
  counts_holidays: false,
  allow_half_day: true,
  is_paid: true,
  eligible_work_types: ['onsite', 'remote'],
  is_active: true,
  sort_order: 10,
})

const form = reactive(defaultForm())
const errors = reactive({})
const submitting = ref(false)

const isEdit = computed(() => Boolean(props.leaveType?.id))
const isSystem = computed(() => Boolean(props.leaveType?.is_system))

const clearError = (key) => {
  delete errors[key]
}

const resetErrors = () => {
  Object.keys(errors).forEach((k) => delete errors[k])
}

watch(
  () => [props.show, props.leaveType],
  ([visible]) => {
    if (!visible) return
    resetErrors()
    if (props.leaveType) {
      Object.assign(form, {
        ...defaultForm(),
        ...props.leaveType,
        max_consecutive_days: props.leaveType.max_consecutive_days ?? null,
        attachment_after_days: props.leaveType.attachment_after_days ?? null,
        eligible_work_types: Array.isArray(props.leaveType.eligible_work_types)
          ? [...props.leaveType.eligible_work_types]
          : ['onsite', 'remote'],
      })
    } else {
      Object.assign(form, defaultForm())
    }
  },
  { immediate: true }
)

const onSourceChange = () => {
  clearError('deduction_source')
  clearError('is_paid')
  clearError('default_annual_days')
  if (form.deduction_source === 'unpaid') {
    form.is_paid = false
    form.default_annual_days = 0
  } else {
    form.is_paid = true
  }
}

const onNoticeChanged = () => {
  clearError('min_notice_days')
  clearError('allow_backdated_days')
  if (Number(form.min_notice_days || 0) > 0) {
    form.allow_backdated_days = 0
  }
}

const handleSubmit = async () => {
  resetErrors()
  const localErrors = validateLeaveTypeForm(form, isEdit.value, isSystem.value)
  if (Object.keys(localErrors).length > 0) {
    Object.assign(errors, localErrors)
    return
  }

  const payload = {
    name: String(form.name).trim(),
    description: form.description ? String(form.description).trim() : null,
    color: form.color || '#38bdf8',
    deduction_source: form.deduction_source,
    default_annual_days: Number(form.default_annual_days || 0),
    min_notice_days: Number(form.min_notice_days || 0),
    allow_backdated_days: Number(form.allow_backdated_days || 0),
    max_consecutive_days: form.max_consecutive_days === '' || form.max_consecutive_days === null ? null : Number(form.max_consecutive_days),
    requires_attachment: Boolean(form.requires_attachment),
    attachment_after_days: form.attachment_after_days === '' || form.attachment_after_days === null ? null : Number(form.attachment_after_days),
    counts_weekends: Boolean(form.counts_weekends),
    counts_holidays: Boolean(form.counts_holidays),
    allow_half_day: Boolean(form.allow_half_day),
    is_paid: Boolean(form.is_paid),
    eligible_work_types: form.eligible_work_types,
    is_active: Boolean(form.is_active),
    sort_order: Number(form.sort_order || 10),
  }
  if (!isEdit.value) {
    payload.code = String(form.code).trim().toLowerCase()
  }

  submitting.value = true
  try {
    if (isEdit.value) {
      await leavesApi.updateType(props.leaveType.id, payload)
      alertService.toast('تم تحديث إعدادات نوع الإجازة بنجاح', 'success')
    } else {
      await leavesApi.createType(payload)
      alertService.toast('تمت إضافة نوع الإجازة بنجاح', 'success')
    }
    emit('saved')
    emit('close')
  } catch (err) {
    const parsed = extractApiErrors(err, 'تعذر حفظ نوع الإجازة.')
    Object.assign(errors, parsed.fieldErrors)
    alertService.toast(parsed.message, 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.lv-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: rgba(3, 7, 24, 0.78);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 20px;
}

.lv-modal-card {
  width: min(740px, 100%);
  max-height: 92vh;
  overflow-y: auto;
  background: #0d1433;
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 16px;
  color: #f8fafc;
}

.lv-modal-head {
  padding: 16px 20px;
  border-bottom: 1px solid rgba(135, 155, 230, 0.16);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.lv-eyebrow {
  display: block;
  font-size: 11px;
  color: #38bdf8;
  font-weight: 700;
}

.lv-modal-head h3 {
  margin: 2px 0 0;
  font-size: 17px;
}

.lv-close-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: transparent;
  color: #94a3b8;
  font-size: 20px;
  cursor: pointer;
}

.lv-modal-body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.lv-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.lv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.lv-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.lv-field label {
  font-size: 12.5px;
  font-weight: 600;
  color: #cbd5e1;
}

.req {
  color: #f43f5e;
}

.lv-field input,
.lv-field select,
.lv-field textarea {
  background: rgba(8, 14, 40, 0.8);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 9px;
  padding: 8px 11px;
  color: #f8fafc;
  font-size: 13px;
  outline: none;
}

.lv-field input:focus,
.lv-field select:focus,
.lv-field textarea:focus {
  border-color: #38bdf8;
}

.lv-field input.invalid,
.lv-field select.invalid,
.lv-field textarea.invalid {
  border-color: #f43f5e;
  box-shadow: 0 0 0 2px rgba(244, 63, 94, 0.16);
}

.lv-field input:disabled,
.lv-field select:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.lv-error {
  font-size: 11.5px;
  color: #fb7185;
  font-weight: 600;
}

.lv-hint {
  font-size: 11px;
  color: #64748b;
}

.lv-color-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.lv-color-picker {
  width: 42px;
  height: 36px;
  padding: 2px !important;
  flex-shrink: 0;
}

.lv-rules-box {
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 12px;
  padding: 14px;
}

.lv-rules-box h4 {
  margin: 0 0 10px;
  font-size: 13px;
  color: #7dd3fc;
}

.lv-chips-row,
.lv-toggles-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 4px;
}

.lv-toggles-row {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(148, 163, 184, 0.12);
  gap: 16px;
}

.lv-check-chip,
.lv-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #e2e8f0;
  cursor: pointer;
}

.lv-modal-foot {
  padding-top: 12px;
  border-top: 1px solid rgba(135, 155, 230, 0.14);
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.lv-btn-secondary {
  padding: 9px 16px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: transparent;
  color: #cbd5e1;
  cursor: pointer;
  font-weight: 600;
}

.lv-btn-primary {
  padding: 9px 18px;
  border-radius: 9px;
  border: none;
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #081229;
  font-weight: 700;
  cursor: pointer;
}

.lv-btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 700px) {
  .lv-grid-2,
  .lv-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
