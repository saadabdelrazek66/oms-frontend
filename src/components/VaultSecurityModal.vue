<template>
  <Teleport to="body">
    <div v-if="show" class="vsm-overlay" role="dialog" aria-modal="true" aria-label="أمان الخزنة ورمز الـ PIN" @click.self="$emit('close')">
      <div class="vsm-card" dir="rtl" @keydown.esc="$emit('close')">
        <header class="vsm-header">
          <div>
            <span class="vsm-eyebrow">حماية خزنة العملاء</span>
            <h3>إعدادات رمز الـ PIN وأكواد الاسترداد</h3>
          </div>
          <button type="button" class="vsm-close" aria-label="إغلاق" @click="$emit('close')">×</button>
        </header>

        <nav class="vsm-tabs" aria-label="أقسام الأمان">
          <button
            type="button"
            class="vsm-tab"
            :class="{ active: activeTab === 'change' }"
            @click="activeTab = 'change'"
          >
            🔑 تغيير رمز الـ PIN
          </button>
          <button
            type="button"
            class="vsm-tab"
            :class="{ active: activeTab === 'recovery' }"
            @click="activeTab = 'recovery'"
          >
            🛡️ أكواد الاسترداد
            <span
              class="vsm-count-pill"
              :class="{
                'is-empty': Number(recoveryMeta.recovery_codes_remaining || 0) === 0,
                'is-low': Number(recoveryMeta.recovery_codes_remaining || 0) > 0 && Number(recoveryMeta.recovery_codes_remaining || 0) <= 2,
              }"
            >
              {{ recoveryMeta.recovery_codes_remaining || 0 }}
            </span>
          </button>
        </nav>

        <!-- تبويب 1: تغيير رمز الـ PIN -->
        <form v-if="activeTab === 'change'" class="vsm-body" novalidate @submit.prevent="submitChangePin">
          <p class="vsm-hint">
            لتغيير رمز الدخول إلى الخزنة، يلزم إدخال كلمة مرور حسابك الحالية مع الرمز القديم للتأكيد.
          </p>

          <div class="vsm-field">
            <label>كلمة مرور حسابك الحالية <span class="req">*</span></label>
            <input
              v-model="changeForm.current_password"
              type="password"
              autocomplete="current-password"
              placeholder="أدخل كلمة مرور تسجيل الدخول"
              :class="{ invalid: Boolean(changeErrors.current_password) }"
              @input="changeErrors.current_password = ''"
            />
            <small v-if="changeErrors.current_password" class="vsm-error">{{ changeErrors.current_password }}</small>
          </div>

          <div class="vsm-field">
            <label>رمز الـ PIN الحالي (4 أرقام) <span class="req">*</span></label>
            <input
              v-model="changeForm.current_pin"
              type="password"
              inputmode="numeric"
              maxlength="4"
              dir="ltr"
              placeholder="••••"
              :class="{ invalid: Boolean(changeErrors.current_pin) }"
              @input="changeForm.current_pin = changeForm.current_pin.replace(/[^0-9]/g, ''); changeErrors.current_pin = ''"
            />
            <small v-if="changeErrors.current_pin" class="vsm-error">{{ changeErrors.current_pin }}</small>
          </div>

          <div class="vsm-dual">
            <div class="vsm-field">
              <label>رمز الـ PIN الجديد <span class="req">*</span></label>
              <input
                v-model="changeForm.new_pin"
                type="password"
                inputmode="numeric"
                maxlength="4"
                dir="ltr"
                placeholder="••••"
                :class="{ invalid: Boolean(changeErrors.new_pin) }"
                @input="changeForm.new_pin = changeForm.new_pin.replace(/[^0-9]/g, ''); changeErrors.new_pin = ''"
              />
              <small v-if="changeErrors.new_pin" class="vsm-error">{{ changeErrors.new_pin }}</small>
            </div>

            <div class="vsm-field">
              <label>تأكيد الـ PIN الجديد <span class="req">*</span></label>
              <input
                v-model="changeForm.new_pin_confirmation"
                type="password"
                inputmode="numeric"
                maxlength="4"
                dir="ltr"
                placeholder="••••"
                :class="{ invalid: Boolean(changeErrors.new_pin_confirmation) }"
                @input="changeForm.new_pin_confirmation = changeForm.new_pin_confirmation.replace(/[^0-9]/g, ''); changeErrors.new_pin_confirmation = ''"
              />
              <small v-if="changeErrors.new_pin_confirmation" class="vsm-error">{{ changeErrors.new_pin_confirmation }}</small>
            </div>
          </div>

          <div class="vsm-actions">
            <button type="button" class="vsm-btn-cancel" @click="$emit('close')">إغلاق</button>
            <button type="submit" class="vsm-btn-primary" :disabled="submitting">
              {{ submitting ? 'جارٍ الحفظ...' : 'تحديث رمز الـ PIN 🔐' }}
            </button>
          </div>
        </form>

        <!-- تبويب 2: أكواد الاسترداد الاحتياطية -->
        <form v-else class="vsm-body" novalidate @submit.prevent="submitRegenerateCodes">
          <div
            class="vsm-status-card"
            :class="{
              'is-empty': Number(recoveryMeta.recovery_codes_remaining || 0) === 0,
              'is-warn': Number(recoveryMeta.recovery_codes_remaining || 0) > 0 && Number(recoveryMeta.recovery_codes_remaining || 0) <= 2,
            }"
          >
            <strong>
              {{
                Number(recoveryMeta.recovery_codes_remaining || 0) === 0
                  ? '⚠️ لا توجد أكواد استرداد مفعلة حالياً'
                  : `الأكواد الصالحة المتبقية: ${recoveryMeta.recovery_codes_remaining} كود`
              }}
            </strong>
            <p>
              {{
                Number(recoveryMeta.recovery_codes_remaining || 0) === 0
                  ? 'قم بتوليد 6 أكواد استرداد الآن وحفظها في مكان آمن لاستخدامها إذا نسيت رمز الـ PIN مستقبلاً.'
                  : 'تُستخدم هذه الأكواد لمرة واحدة فقط لإعادة تعيين الـ PIN عند نسيانه. توليد مجموعة جديدة يُلغي أي أكواد سابقة فوراً.'
              }}
            </p>
          </div>

          <div class="vsm-field">
            <label>كلمة مرور حسابك الحالية للتأكيد <span class="req">*</span></label>
            <input
              v-model="regenPassword"
              type="password"
              autocomplete="current-password"
              placeholder="أدخل كلمة مرور تسجيل الدخول"
              :class="{ invalid: Boolean(regenError) }"
              @input="regenError = ''"
            />
            <small v-if="regenError" class="vsm-error">{{ regenError }}</small>
          </div>

          <div class="vsm-actions">
            <button type="button" class="vsm-btn-cancel" @click="$emit('close')">إغلاق</button>
            <button type="submit" class="vsm-btn-primary" :disabled="submitting">
              {{
                submitting
                  ? 'جارٍ التوليد...'
                  : (Number(recoveryMeta.recovery_codes_remaining || 0) > 0
                    ? 'تجديد 6 أكواد استرداد جديدة'
                    : 'توليد 6 أكواد استرداد الآن')
              }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import api from '../axios'
import alertService from '@/services/alertService'

const props = defineProps({
  show: { type: Boolean, default: false },
  initialTab: { type: String, default: 'change' },
  recoveryMeta: {
    type: Object,
    default: () => ({
      has_recovery_codes: false,
      recovery_codes_remaining: 0,
      vault_pin_updated_at: null,
      recovery_codes_generated_at: null,
    }),
  },
})

const emit = defineEmits(['close', 'pin-changed', 'codes-regenerated'])

const activeTab = ref('change')
const submitting = ref(false)

const changeForm = reactive({
  current_password: '',
  current_pin: '',
  new_pin: '',
  new_pin_confirmation: '',
})
const changeErrors = reactive({
  current_password: '',
  current_pin: '',
  new_pin: '',
  new_pin_confirmation: '',
})

const regenPassword = ref('')
const regenError = ref('')

const resetState = () => {
  changeForm.current_password = ''
  changeForm.current_pin = ''
  changeForm.new_pin = ''
  changeForm.new_pin_confirmation = ''
  changeErrors.current_password = ''
  changeErrors.current_pin = ''
  changeErrors.new_pin = ''
  changeErrors.new_pin_confirmation = ''
  regenPassword.value = ''
  regenError.value = ''
}

watch(
  () => [props.show, props.initialTab],
  ([visible, tab]) => {
    if (visible) {
      resetState()
      activeTab.value = tab === 'recovery' ? 'recovery' : 'change'
    }
  },
)

const submitChangePin = async () => {
  changeErrors.current_password = changeForm.current_password
    ? ''
    : 'يرجى إدخال كلمة مرور حسابك الحالية.'
  changeErrors.current_pin = /^\d{4}$/.test(changeForm.current_pin)
    ? ''
    : 'رمز الـ PIN الحالي يجب أن يتكون من 4 أرقام.'
  changeErrors.new_pin = /^\d{4}$/.test(changeForm.new_pin)
    ? (changeForm.new_pin === changeForm.current_pin ? 'رمز الـ PIN الجديد يجب أن يختلف عن الرمز الحالي.' : '')
    : 'رمز الـ PIN الجديد يجب أن يتكون من 4 أرقام.'
  changeErrors.new_pin_confirmation =
    changeForm.new_pin_confirmation === changeForm.new_pin && changeForm.new_pin_confirmation.length === 4
      ? ''
      : 'تأكيد رمز الـ PIN الجديد غير متطابق.'

  if (Object.values(changeErrors).some(Boolean)) return

  submitting.value = true
  try {
    const res = await api.post('/vault/change-pin', {
      current_password: changeForm.current_password,
      current_pin: changeForm.current_pin,
      new_pin: changeForm.new_pin,
      new_pin_confirmation: changeForm.new_pin_confirmation,
    })
    alertService.smartToast(res.data?.message || 'تم تغيير رمز الخزنة بنجاح.')
    emit('pin-changed', {
      newPin: changeForm.new_pin,
      vault_pin_updated_at: res.data?.vault_pin_updated_at || null,
    })
    emit('close')
  } catch (err) {
    const apiErrors = err.response?.data?.errors
    if (apiErrors && typeof apiErrors === 'object') {
      for (const [k, msgs] of Object.entries(apiErrors)) {
        if (k in changeErrors && Array.isArray(msgs) && msgs[0]) {
          changeErrors[k] = msgs[0]
        }
      }
    }
    alertService.smartToast(err.response?.data?.message || 'تعذر تغيير رمز الـ PIN.')
  } finally {
    submitting.value = false
  }
}

const submitRegenerateCodes = async () => {
  regenError.value = regenPassword.value ? '' : 'يرجى إدخال كلمة مرور حسابك الحالية للتأكيد.'
  if (regenError.value) return

  submitting.value = true
  try {
    const res = await api.post('/vault/recovery-codes/regenerate', {
      current_password: regenPassword.value,
    })
    alertService.smartToast(res.data?.message || 'تم توليد أكواد استرداد جديدة.')
    emit('codes-regenerated', {
      codes: res.data?.recovery_codes || [],
      remaining: Number(res.data?.recovery_codes_remaining || 0),
      generated_at: res.data?.recovery_codes_generated_at || null,
    })
    emit('close')
  } catch (err) {
    regenError.value =
      err.response?.data?.errors?.current_password?.[0] ||
      err.response?.data?.message ||
      'تعذر توليد أكواد الاسترداد.'
    alertService.smartToast(regenError.value)
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.vsm-overlay {
  position: fixed;
  inset: 0;
  z-index: 10010;
  background: rgba(4, 7, 27, 0.86);
  backdrop-filter: blur(7px);
  display: grid;
  place-items: center;
  padding: 18px;
}

.vsm-card {
  width: min(500px, 100%);
  background: linear-gradient(145deg, #171d52, #0d143a);
  border: 1px solid rgba(145, 160, 230, 0.25);
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 25px 70px rgba(0, 0, 0, 0.5);
}

.vsm-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
}

.vsm-eyebrow {
  display: block;
  font-size: 11.5px;
  font-weight: 700;
  color: #ffc480;
  margin-bottom: 4px;
}

.vsm-header h3 {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  color: #ffffff;
}

.vsm-close {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  border: 1px solid rgba(145, 160, 230, 0.2);
  background: rgba(255, 255, 255, 0.05);
  color: #cbd5e1;
  font-size: 22px;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.vsm-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 5px;
  background: rgba(6, 11, 37, 0.65);
  border: 1px solid rgba(145, 160, 230, 0.16);
  border-radius: 12px;
  margin-bottom: 18px;
}

.vsm-tab {
  min-height: 40px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: #94a3b8;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
}

.vsm-tab.active {
  background: rgba(255, 196, 128, 0.14);
  border-color: rgba(255, 196, 128, 0.34);
  color: #ffc480;
}

.vsm-count-pill {
  font-size: 11px;
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.16);
  color: #34d399;
}

.vsm-count-pill.is-low {
  background: rgba(245, 158, 11, 0.18);
  color: #fbbf24;
}

.vsm-count-pill.is-empty {
  background: rgba(244, 63, 94, 0.18);
  color: #fda4af;
}

.vsm-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vsm-hint {
  margin: 0;
  font-size: 12.5px;
  color: #cbd5e1;
  line-height: 1.6;
}

.vsm-dual {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.vsm-field label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 700;
  color: #c7cde8;
}

.req {
  color: #ff678b;
}

.vsm-field input {
  width: 100%;
  min-height: 44px;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px solid rgba(145, 160, 230, 0.24);
  background: rgba(6, 11, 37, 0.6);
  color: #ffffff;
  font-family: inherit;
  font-size: 14px;
  outline: none;
}

.vsm-field input:focus {
  border-color: #ffc480;
}

.vsm-field input.invalid {
  border-color: rgba(255, 103, 139, 0.85);
}

.vsm-error {
  display: block;
  margin-top: 5px;
  font-size: 12px;
  color: #ff8fa4;
  font-weight: 600;
}

.vsm-status-card {
  padding: 14px;
  border-radius: 12px;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.28);
  color: #a7f3d0;
}

.vsm-status-card.is-warn {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.34);
  color: #fde68a;
}

.vsm-status-card.is-empty {
  background: rgba(244, 63, 94, 0.12);
  border-color: rgba(244, 63, 94, 0.34);
  color: #fecdd3;
}

.vsm-status-card strong {
  display: block;
  font-size: 13.5px;
  margin-bottom: 4px;
}

.vsm-status-card p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  opacity: 0.92;
}

.vsm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
}

.vsm-btn-cancel,
.vsm-btn-primary {
  min-height: 44px;
  padding: 0 18px;
  border-radius: 10px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.vsm-btn-cancel {
  background: transparent;
  border: 1px solid rgba(145, 160, 230, 0.26);
  color: #cbd5e1;
}

.vsm-btn-primary {
  background: linear-gradient(110deg, #ffc480, #ffaa42);
  border: 0;
  color: #12183f;
}

.vsm-btn-primary:disabled {
  opacity: 0.55;
  cursor: wait;
}

@media (max-width: 520px) {
  .vsm-dual,
  .vsm-tabs {
    grid-template-columns: 1fr;
  }
}
</style>
