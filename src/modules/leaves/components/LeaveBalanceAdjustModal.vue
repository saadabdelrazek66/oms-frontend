<template>
  <Teleport to="body">
    <div v-if="show && balance" class="lba-overlay" role="dialog" aria-modal="true" @click.self="$emit('close')">
      <div class="lba-card" dir="rtl">
        <header class="lba-head">
          <div>
            <span class="lba-eyebrow">تسوية وتعديل رصيد الإجازة</span>
            <h3>{{ balance.user?.name }} — {{ balance.leave_type?.name }} ({{ balance.year }})</h3>
          </div>
          <button type="button" class="lba-close" aria-label="إغلاق" @click="$emit('close')">×</button>
        </header>

        <div class="lba-summary-grid">
          <div class="lba-stat">
            <span>المخصص + المرحل</span>
            <strong>{{ Number(balance.allocated_days) + Number(balance.carried_over_days) }}</strong>
          </div>
          <div class="lba-stat">
            <span>تسويات سابقة</span>
            <strong>{{ Number(balance.adjusted_days) }}</strong>
          </div>
          <div class="lba-stat">
            <span>المستخدم + المحجوز</span>
            <strong>{{ Number(balance.used_days) + Number(balance.pending_days) }}</strong>
          </div>
          <div class="lba-stat accent">
            <span>المتاح الآن</span>
            <strong>{{ Number(balance.available_days) }} يوم</strong>
          </div>
        </div>

        <nav class="lba-tabs">
          <button
            type="button"
            class="lba-tab"
            :class="{ active: mode === 'adjust' }"
            @click="mode = 'adjust'"
          >
            إضافة / خصم أيام (تسوية موثقة)
          </button>
          <button
            type="button"
            class="lba-tab"
            :class="{ active: mode === 'allocation' }"
            @click="mode = 'allocation'"
          >
            تعديل المخصص السنوي والمرحل
          </button>
        </nav>

        <form v-if="mode === 'adjust'" class="lba-body" novalidate @submit.prevent="submitAdjust">
          <div class="lba-field">
            <label>عدد الأيام (+ للإضافة أو - للخصم، بنصف يوم كحد أدنى) <span class="req">*</span></label>
            <input
              v-model="adjustForm.days_delta"
              type="number"
              step="0.5"
              min="-365"
              max="365"
              dir="ltr"
              placeholder="مثال: 2 أو -1.5"
              :class="{ invalid: Boolean(errors.days_delta) }"
              @input="delete errors.days_delta"
            />
            <small v-if="errors.days_delta" class="lba-error">{{ errors.days_delta }}</small>
            <small v-else class="lba-hint">
              المتاح المتوقع بعد التسوية:
              <strong>{{ projectedAvailableAdjust }} يوم</strong>
            </small>
          </div>

          <div class="lba-field">
            <label>سبب التسوية (إلزامي لتوثيق دفتر التدقيق) <span class="req">*</span></label>
            <textarea
              v-model="adjustForm.reason"
              rows="3"
              maxlength="500"
              placeholder="مثال: رصيد تعويضي عن عمل يوم جمعة / تسوية خطأ إداري..."
              :class="{ invalid: Boolean(errors.reason) }"
              @input="delete errors.reason"
            ></textarea>
            <small v-if="errors.reason" class="lba-error">{{ errors.reason }}</small>
          </div>

          <footer class="lba-foot">
            <button type="button" class="lba-btn-sec" @click="$emit('close')">تراجع</button>
            <button type="submit" class="lba-btn-pri" :disabled="submitting">
              {{ submitting ? 'جارٍ التنفيذ...' : 'اعتماد التسوية وتوثيقها' }}
            </button>
          </footer>
        </form>

        <form v-else class="lba-body" novalidate @submit.prevent="submitAllocation">
          <div class="lba-dual">
            <div class="lba-field">
              <label>المخصص السنوي الجديد <span class="req">*</span></label>
              <input
                v-model="allocForm.allocated_days"
                type="number"
                step="0.5"
                min="0"
                max="365"
                dir="ltr"
                :class="{ invalid: Boolean(errors.allocated_days) }"
                @input="delete errors.allocated_days"
              />
              <small v-if="errors.allocated_days" class="lba-error">{{ errors.allocated_days }}</small>
            </div>

            <div class="lba-field">
              <label>الرصيد المرحل من العام السابق</label>
              <input
                v-model="allocForm.carried_over_days"
                type="number"
                step="0.5"
                min="0"
                max="365"
                dir="ltr"
                :class="{ invalid: Boolean(errors.carried_over_days) }"
                @input="delete errors.carried_over_days"
              />
              <small v-if="errors.carried_over_days" class="lba-error">{{ errors.carried_over_days }}</small>
            </div>
          </div>

          <div class="lba-field">
            <label>ملاحظة / سبب التعديل</label>
            <input
              v-model="allocForm.reason"
              type="text"
              maxlength="500"
              placeholder="مثال: استكمال 10 سنوات خدمة -> 30 يوماً"
            />
          </div>

          <footer class="lba-foot">
            <button type="button" class="lba-btn-sec" @click="$emit('close')">تراجع</button>
            <button type="submit" class="lba-btn-pri" :disabled="submitting">
              {{ submitting ? 'جارٍ الحفظ...' : 'حفظ المخصص الجديد' }}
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
import {
  extractApiErrors,
  validateBalanceAdjustForm,
  validateBalanceUpdateForm,
} from '../validation/leaveValidator'

const props = defineProps({
  show: { type: Boolean, default: false },
  balance: { type: Object, default: null },
})

const emit = defineEmits(['close', 'saved'])

const mode = ref('adjust')
const submitting = ref(false)
const errors = reactive({})

const adjustForm = reactive({
  days_delta: '',
  reason: '',
})

const allocForm = reactive({
  allocated_days: '0',
  carried_over_days: '0',
  reason: '',
})

const resetErrors = () => Object.keys(errors).forEach((k) => delete errors[k])

watch(
  () => [props.show, props.balance],
  ([visible, bal]) => {
    if (!visible || !bal) return
    resetErrors()
    mode.value = 'adjust'
    adjustForm.days_delta = ''
    adjustForm.reason = ''
    allocForm.allocated_days = String(Number(bal.allocated_days || 0))
    allocForm.carried_over_days = String(Number(bal.carried_over_days || 0))
    allocForm.reason = ''
  },
  { immediate: true }
)

const projectedAvailableAdjust = computed(() => {
  if (!props.balance) return '0.00'
  const currentAvail = Number(props.balance.available_days || 0)
  const delta = Number(adjustForm.days_delta || 0)
  if (Number.isNaN(delta)) return currentAvail.toFixed(2)
  return (currentAvail + delta).toFixed(2)
})

const submitAdjust = async () => {
  resetErrors()
  const localErrors = validateBalanceAdjustForm(adjustForm, props.balance)
  if (Object.keys(localErrors).length > 0) {
    Object.assign(errors, localErrors)
    return
  }

  submitting.value = true
  try {
    await leavesApi.adjustBalance(props.balance.id, {
      days_delta: Number(adjustForm.days_delta),
      reason: String(adjustForm.reason).trim(),
    })
    alertService.toast('تمت تسوية الرصيد وتوثيقها في سجل التدقيق', 'success')
    emit('saved')
    emit('close')
  } catch (err) {
    const parsed = extractApiErrors(err, 'تعذر تنفيذ التسوية.')
    Object.assign(errors, parsed.fieldErrors)
    alertService.toast(parsed.message, 'error')
  } finally {
    submitting.value = false
  }
}

const submitAllocation = async () => {
  resetErrors()
  const localErrors = validateBalanceUpdateForm(allocForm, props.balance)
  if (Object.keys(localErrors).length > 0) {
    Object.assign(errors, localErrors)
    return
  }

  submitting.value = true
  try {
    await leavesApi.updateBalance(props.balance.id, {
      allocated_days: Number(allocForm.allocated_days),
      carried_over_days: Number(allocForm.carried_over_days),
      reason: allocForm.reason ? String(allocForm.reason).trim() : null,
    })
    alertService.toast('تم تحديث مخصص الرصيد بنجاح', 'success')
    emit('saved')
    emit('close')
  } catch (err) {
    const parsed = extractApiErrors(err, 'تعذر تحديث الرصيد.')
    Object.assign(errors, parsed.fieldErrors)
    alertService.toast(parsed.message, 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.lba-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: rgba(3, 7, 24, 0.78);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 20px;
}

.lba-card {
  width: min(560px, 100%);
  background: #0d1433;
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 16px;
  color: #f8fafc;
  overflow: hidden;
}

.lba-head {
  padding: 16px 20px;
  border-bottom: 1px solid rgba(135, 155, 230, 0.14);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.lba-eyebrow {
  font-size: 11px;
  color: #38bdf8;
  font-weight: 700;
}

.lba-head h3 {
  margin: 2px 0 0;
  font-size: 16px;
}

.lba-close {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: transparent;
  color: #94a3b8;
  font-size: 19px;
  cursor: pointer;
}

.lba-summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding: 12px 20px;
  background: rgba(8, 14, 40, 0.65);
}

.lba-stat {
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(148, 163, 184, 0.12);
  border-radius: 10px;
  padding: 8px 10px;
  text-align: center;
}

.lba-stat span {
  display: block;
  font-size: 10.5px;
  color: #94a3b8;
}

.lba-stat strong {
  font-size: 14px;
  color: #f8fafc;
}

.lba-stat.accent strong {
  color: #38bdf8;
}

.lba-tabs {
  display: flex;
  gap: 8px;
  padding: 12px 20px 0;
}

.lba-tab {
  flex: 1;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(15, 23, 42, 0.55);
  color: #94a3b8;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.lba-tab.active {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.45);
  color: #7dd3fc;
}

.lba-body {
  padding: 16px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.lba-dual {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.lba-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.lba-field label {
  font-size: 12.5px;
  font-weight: 600;
  color: #cbd5e1;
}

.req {
  color: #f43f5e;
}

.lba-field input,
.lba-field textarea {
  background: rgba(8, 14, 40, 0.8);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 9px;
  padding: 8px 11px;
  color: #f8fafc;
  font-size: 13px;
  outline: none;
}

.lba-field input.invalid,
.lba-field textarea.invalid {
  border-color: #f43f5e;
}

.lba-error {
  font-size: 11.5px;
  color: #fb7185;
  font-weight: 600;
}

.lba-hint {
  font-size: 11.5px;
  color: #94a3b8;
}

.lba-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 8px;
}

.lba-btn-sec {
  padding: 8px 15px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: transparent;
  color: #cbd5e1;
  cursor: pointer;
}

.lba-btn-pri {
  padding: 8px 16px;
  border-radius: 8px;
  border: none;
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #081229;
  font-weight: 700;
  cursor: pointer;
}

.lba-btn-pri:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
