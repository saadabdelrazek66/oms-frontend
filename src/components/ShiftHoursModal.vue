<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="visible" class="modal-overlay" @click.self="emit('close')">
        <div class="modal-content shift-modal" dir="rtl">
          <button class="modal-close" type="button" @click="emit('close')">&times;</button>

          <div class="shift-modal-header">
            <span class="shift-icon-box">⏱️</span>
            <div>
              <h3>ترحيل ساعات العمل</h3>
            </div>
          </div>

          <div v-if="item" class="task-summary-box">
            <span class="type-badge">{{ item.type_label }}</span>
            <strong class="target-title">{{ item.title }}</strong>
            <div class="target-hours-info">
              <span>الساعات المتاحة للترحيل: <strong>{{ maxShiftHours }} س</strong></span>
              <span>إجمالي المقدر: <strong>{{ item.total_estimated_hours }} س</strong></span>
            </div>
            <div v-if="maxSelectableDate" class="constraint-note">
              🔒 الحد الأقصى المسموح للترحيل: {{ formatShortArabicDate(maxSelectableDate) }} ({{ maxSelectableDate }})
            </div>
          </div>

          <form @submit.prevent="handleSubmit" class="shift-form">
            <div class="form-group">
              <label>عدد الساعات المراد ترحيلها: <span class="hours-val">{{ form.hours }} ساعة</span></label>
              <div class="hours-stepper-wrap">
                <button
                  type="button"
                  class="stepper-btn"
                  @click="decrementHours"
                  :disabled="form.hours <= 0.25"
                >-</button>
                <input
                  type="number"
                  v-model.number="form.hours"
                  step="0.25"
                  min="0.25"
                  :max="maxShiftHours"
                  class="stepper-val-input"
                />
                <button
                  type="button"
                  class="stepper-btn"
                  @click="incrementHours"
                  :disabled="form.hours >= maxShiftHours"
                >+</button>
              </div>
              <div class="quick-hours-presets">
                <button
                  type="button"
                  class="preset-btn"
                  @click="form.hours = 0.25"
                  :disabled="maxShiftHours < 0.25"
                >15 د</button>
                <button
                  type="button"
                  class="preset-btn"
                  @click="form.hours = 0.5"
                  :disabled="maxShiftHours < 0.5"
                >نصف ساعة</button>
                <button
                  type="button"
                  class="preset-btn"
                  @click="form.hours = 1.0"
                  :disabled="maxShiftHours < 1.0"
                >ساعة واحدة</button>
                <button
                  type="button"
                  class="preset-btn"
                  @click="form.hours = 2.0"
                  :disabled="maxShiftHours < 2.0"
                >ساعتان</button>
                <button
                  type="button"
                  class="preset-btn"
                  @click="form.hours = maxShiftHours"
                >كامل المتاح</button>
              </div>
            </div>

            <div class="form-group">
              <label>التاريخ المراد الترحيل إليه:</label>

              <div v-if="targetDays.length > 0" class="target-days-chips">
                <button
                  v-for="day in targetDays"
                  :key="day.date"
                  type="button"
                  class="target-day-chip"
                  :class="{
                    active: form.to_date === day.date,
                    overloaded: day.is_overloaded,
                    'on-leave': day.is_on_leave,
                    blocked: isDayBeyondMax(day.date)
                  }"
                  :disabled="isDayBeyondMax(day.date)"
                  @click="form.to_date = day.date"
                >
                  <span class="td-title">{{ day.label_ar }}</span>
                  <small class="td-meta">
                    <template v-if="isDayBeyondMax(day.date)">🔒 بعد الموعد</template>
                    <template v-else-if="day.is_on_leave">🏖️ إجازة</template>
                    <template v-else-if="day.is_overloaded">⚠️ ممتلئ ({{ day.total_hours }}/{{ day.max_daily_capacity }} س)</template>
                    <template v-else>متاح {{ day.free_capacity_hours }} س</template>
                  </small>
                </button>
              </div>

              <input
                type="date"
                v-model="form.to_date"
                :min="minSelectableDate"
                :max="maxSelectableDate || undefined"
                required
                class="date-input"
              />

              <div v-if="selectedDayInfo" class="projection-banner" :class="{ warn: projectedHours > selectedDayInfo.max_daily_capacity }">
                <span>
                  📊 الحمل المتوقع ليوم {{ selectedDayInfo.label_ar }}:
                  <strong>{{ projectedHours }} / {{ selectedDayInfo.max_daily_capacity }} س</strong>
                  <template v-if="projectedHours > selectedDayInfo.max_daily_capacity"> (سيتجاوز السعة اليومية)</template>
                </span>
              </div>
              <p v-if="validationError" class="validation-error">{{ validationError }}</p>
            </div>

            <div class="form-group">
              <label>سبب الترحيل (اختياري):</label>
              <input
                type="text"
                v-model="form.reason"
                placeholder="مثال: ضغط عمل، أولوية لمهمة طارئة..."
                class="text-input"
              />
            </div>

            <div class="modal-actions">
              <button type="button" class="cancel-btn" @click="emit('close')">إلغاء</button>
              <button type="submit" class="submit-btn" :disabled="submitting || Boolean(validationError)">
                {{ submitting ? 'جارٍ الترحيل...' : 'تأكيد ترحيل الساعات ⏱️' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { getLocalDateString, formatShortArabicDate } from '@/utils/workloadHelper';

const props = defineProps({
  visible: { type: Boolean, default: false },
  item: { type: Object, default: null },
  defaultToDate: { type: String, default: '' },
  targetDays: { type: Array, default: () => [] },
  submitting: { type: Boolean, default: false },
});

const emit = defineEmits(['close', 'submit']);

const form = ref({
  hours: 1.0,
  to_date: '',
  reason: '',
});

const minSelectableDate = computed(() => getLocalDateString());
const maxShiftHours = computed(() => {
  const raw = Number(props.item?.allocated_hours_today ?? props.item?.overdue_hours ?? 1.0);
  return raw > 0 ? Math.round(raw * 100) / 100 : 1.0;
});
const maxSelectableDate = computed(() => props.item?.publish_date || props.item?.project_end_date || '');

const isDayBeyondMax = (dateStr) => Boolean(maxSelectableDate.value && dateStr > maxSelectableDate.value);

const selectedDayInfo = computed(() =>
  (props.targetDays || []).find((d) => d.date === form.value.to_date) || null
);

const projectedHours = computed(() => {
  if (!selectedDayInfo.value) return 0;
  return Math.round((Number(selectedDayInfo.value.total_hours || 0) + Number(form.value.hours || 0)) * 100) / 100;
});

const validationError = computed(() => {
  const h = Number(form.value.hours || 0);
  if (!Number.isFinite(h) || h < 0.25) return 'الحد الأدنى للترحيل هو 0.25 ساعة (15 دقيقة).';
  if (h > maxShiftHours.value) return `لا يمكن ترحيل أكثر من ${maxShiftHours.value} ساعة.`;
  if (!form.value.to_date) return 'يرجى تحديد تاريخ الترحيل.';
  if (form.value.to_date < minSelectableDate.value) return 'لا يمكن الترحيل إلى تاريخ في الماضي.';
  if (isDayBeyondMax(form.value.to_date)) return `التاريخ المختار يتجاوز الحد الأقصى المسموح (${maxSelectableDate.value}).`;
  return '';
});

watch(
  () => [props.visible, props.item, props.defaultToDate],
  ([isOpen]) => {
    if (isOpen && props.item) {
      form.value = {
        hours: Math.min(1.0, maxShiftHours.value),
        to_date: props.defaultToDate || '',
        reason: '',
      };
    }
  },
  { immediate: true }
);

const incrementHours = () => {
  const next = Math.round((Number(form.value.hours || 0) + 0.25) * 100) / 100;
  form.value.hours = Math.min(maxShiftHours.value, next);
};

const decrementHours = () => {
  const next = Math.round((Number(form.value.hours || 0) - 0.25) * 100) / 100;
  if (next >= 0.25) {
    form.value.hours = next;
  }
};

const handleSubmit = () => {
  if (validationError.value) return;
  emit('submit', {
    hours: Number(form.value.hours),
    to_date: form.value.to_date,
    reason: form.value.reason,
  });
};
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: rgba(4, 7, 27, 0.85);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 16px;
}

.modal-content.shift-modal {
  width: 100%;
  max-width: 480px;
  background: linear-gradient(145deg, #161e56, #0c133a);
  border: 1px solid rgba(146, 160, 233, 0.24);
  border-radius: 24px;
  padding: 26px 28px;
  color: #eef0ff;
  font-family: 'Cairo', sans-serif;
  position: relative;
  box-shadow: 0 25px 70px rgba(0, 0, 0, 0.65);
}

.modal-close {
  position: absolute;
  top: 16px;
  left: 20px;
  background: transparent;
  border: none;
  color: #8c9ac9;
  font-size: 26px;
  cursor: pointer;
}

.shift-modal-header {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 20px;
}

.shift-icon-box {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(125, 232, 220, 0.2), rgba(99, 102, 241, 0.2));
  display: grid;
  place-items: center;
  font-size: 22px;
  border: 1px solid rgba(125, 232, 220, 0.35);
}

.shift-modal-header h3 {
  margin: 0;
  font-size: 18px;
  color: #ffffff;
}

.task-summary-box {
  background: rgba(6, 11, 38, 0.6);
  border: 1px solid rgba(137, 153, 226, 0.16);
  border-radius: 14px;
  padding: 12px 16px;
  margin-bottom: 18px;
}

.task-summary-box .type-badge {
  display: inline-block;
  font-size: 10px;
  font-weight: 800;
  color: #7de8dc;
  background: rgba(125, 232, 220, 0.12);
  padding: 2px 8px;
  border-radius: 6px;
  margin-bottom: 6px;
}

.task-summary-box .target-title {
  display: block;
  font-size: 13px;
  color: #ffffff;
  margin-bottom: 6px;
}

.target-hours-info {
  display: flex;
  gap: 16px;
  font-size: 11px;
  color: #8da0d2;
}

.target-hours-info strong {
  color: #7de8dc;
}

.shift-form .form-group {
  margin-bottom: 16px;
}

.shift-form label {
  display: block;
  font-size: 12px;
  font-weight: 800;
  color: #c5d2ff;
  margin-bottom: 8px;
}

.shift-form .hours-val {
  color: #7de8dc;
}

.hours-stepper-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 220px;
  margin-bottom: 8px;
}

.stepper-btn {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: rgba(125, 232, 220, 0.15);
  border: 1px solid rgba(125, 232, 220, 0.35);
  color: #7de8dc;
  font-size: 18px;
  font-weight: 900;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.stepper-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.stepper-val-input {
  flex: 1;
  height: 40px;
  text-align: center;
  font-size: 15px;
  font-weight: 800;
  color: #fff;
  background: rgba(6, 11, 38, 0.6);
  border: 1px solid rgba(145, 160, 230, 0.25);
  border-radius: 10px;
  outline: none;
}

.quick-hours-presets {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.preset-btn {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  color: #a7b6ff;
  padding: 4px 8px;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
}

.preset-btn:hover:not(:disabled) {
  background: rgba(125, 232, 220, 0.15);
  color: #7de8dc;
}

.preset-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.shift-form .date-input,
.shift-form .text-input {
  width: 100%;
  height: 42px;
  padding: 0 14px;
  background: rgba(6, 11, 38, 0.6);
  border: 1px solid rgba(145, 160, 230, 0.25);
  border-radius: 10px;
  color: #fff;
  font-size: 13px;
  outline: none;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 22px;
}

.cancel-btn {
  background: transparent;
  border: 1px solid rgba(137, 153, 226, 0.2);
  color: #8da0d2;
  border-radius: 12px;
  padding: 10px 18px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.submit-btn {
  background: linear-gradient(135deg, #10b981, #059669);
  border: none;
  color: #fff;
  border-radius: 12px;
  padding: 10px 22px;
  font-size: 13px;
  font-weight: 900;
  cursor: pointer;
}

.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.constraint-note {
  margin-top: 8px;
  font-size: 11px;
  font-weight: 700;
  color: #fbbf24;
  background: rgba(251, 191, 36, 0.08);
  border: 1px solid rgba(251, 191, 36, 0.22);
  border-radius: 8px;
  padding: 5px 10px;
}

.target-days-chips {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 8px;
  margin-bottom: 10px;
}

.target-day-chip {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(145, 160, 230, 0.2);
  color: #dbe4ff;
  cursor: pointer;
  text-align: right;
  transition: all 0.16s ease;
}

.target-day-chip:hover:not(:disabled) {
  border-color: rgba(125, 232, 220, 0.55);
  background: rgba(125, 232, 220, 0.09);
}

.target-day-chip.active {
  border-color: #7de8dc;
  background: rgba(125, 232, 220, 0.16);
  box-shadow: 0 0 0 1px rgba(125, 232, 220, 0.35);
}

.target-day-chip.overloaded:not(.active) {
  border-color: rgba(248, 113, 113, 0.35);
}

.target-day-chip.on-leave:not(.active) {
  border-color: rgba(251, 191, 36, 0.35);
}

.target-day-chip.blocked,
.target-day-chip:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.td-title {
  font-size: 11px;
  font-weight: 800;
  color: #fff;
}

.td-meta {
  font-size: 10px;
  color: #7de8dc;
}

.target-day-chip.overloaded .td-meta {
  color: #fca5a5;
}

.target-day-chip.on-leave .td-meta,
.target-day-chip.blocked .td-meta {
  color: #fcd34d;
}

.projection-banner {
  margin-top: 8px;
  padding: 8px 12px;
  border-radius: 9px;
  font-size: 11px;
  color: #a7f3d0;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.25);
}

.projection-banner.warn {
  color: #fecaca;
  background: rgba(239, 68, 68, 0.14);
  border-color: rgba(239, 68, 68, 0.35);
}

.validation-error {
  margin: 8px 0 0;
  font-size: 11px;
  font-weight: 700;
  color: #fca5a5;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 480px) {
  .modal-content.shift-modal {
    padding: 20px 18px;
    border-radius: 18px;
  }
  .target-hours-info {
    flex-wrap: wrap;
    gap: 8px;
  }
  .modal-actions {
    flex-direction: column-reverse;
  }
  .cancel-btn,
  .submit-btn {
    width: 100%;
    text-align: center;
  }
}
</style>
