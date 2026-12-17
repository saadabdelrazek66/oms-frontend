<template>
  <Teleport to="body">
    <Transition name="gpa-slide">
      <aside
        v-if="pendingCheck && !isInlineAlertMounted"
        class="global-presence-alert"
        role="alertdialog"
        aria-live="assertive"
        dir="rtl"
      >
        <div class="gpa-header">
          <div class="gpa-title-row">
            <span class="gpa-pulse-dot" aria-hidden="true"></span>
            <strong>تحقق تواجد عشوائي مباشر</strong>
            <span class="gpa-timer-pill">{{ formattedCountdown }}</span>
          </div>
          <div class="gpa-utility-btns">
            <button
              type="button"
              class="gpa-mini-btn"
              @click="playChimeTest"
              title="إعادة تشغيل صوت التنبيه"
            >
              🔊
            </button>
            <button
              v-if="needsPrompt"
              type="button"
              class="gpa-mini-btn gpa-notif-btn"
              @click="requestBrowserPermission"
              title="تفعيل إشعارات سطح المكتب"
            >
              🔔 تفعيل الإشعارات
            </button>
          </div>
        </div>

        <p class="gpa-desc">
          النظام يطلب تأكيد تواجدك الفعلي أثناء الشيفت. يرجى كتابة الرمز الظاهر في الصورة:
        </p>

        <div v-if="pendingCheck.challenge_svg_data_uri" class="gpa-svg-wrap">
          <img
            :src="pendingCheck.challenge_svg_data_uri"
            alt="رمز تأكيد التواجد المرئي"
            class="gpa-svg-img"
            draggable="false"
          />
          <span v-if="(pendingCheck.failed_attempts ?? 0) > 0" class="gpa-attempts-hint">
            محاولات متبقية: {{ Math.max(0, (pendingCheck.max_attempts ?? 5) - pendingCheck.failed_attempts) }}
          </span>
        </div>

        <div class="gpa-actions">
          <div class="gpa-input-wrap">
            <input
              v-model="challengeInput"
              type="text"
              autocomplete="off"
              class="gpa-input"
              :class="{ 'is-error': challengeError }"
              placeholder="اكتب الرمز من الصورة"
              maxlength="12"
              @input="challengeError = ''"
              @keyup.enter="submitCheck"
            />
            <span v-if="challengeError" class="gpa-error">{{ challengeError }}</span>
          </div>
          <button
            type="button"
            class="gpa-submit-btn"
            :disabled="submitting || pendingCheckSecondsLeft === 0"
            @click="submitCheck"
          >
            {{ submitting ? 'جارٍ التأكيد...' : 'تأكيد التواجد الآن' }}
          </button>
        </div>
      </aside>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch } from 'vue'
import alertService from '@/services/alertService'
import { useBrowserNotifications } from '@/modules/subscriptions/composables/useBrowserNotifications'
import { useAttendanceMonitor } from '../composables/useAttendanceMonitor'

const {
  pendingCheck,
  pendingCheckSecondsLeft,
  formattedCountdown,
  isInlineAlertMounted,
  respondToActiveCheck,
  playPresenceAlertChime,
} = useAttendanceMonitor()

const { needsPrompt, requestPermission } = useBrowserNotifications()

const challengeInput = ref('')
const challengeError = ref('')
const submitting = ref(false)

watch(
  () => pendingCheck.value?.id,
  () => {
    challengeInput.value = ''
    challengeError.value = ''
  },
  { immediate: true }
)

const playChimeTest = () => {
  playPresenceAlertChime()
}

const requestBrowserPermission = async () => {
  const result = await requestPermission()
  if (result === 'granted') {
    alertService.success('تم تفعيل إشعارات سطح المكتب لتنبيهات التواجد بنجاح 🔔')
  }
}

const submitCheck = async () => {
  if (!pendingCheck.value || submitting.value) return
  submitting.value = true
  challengeError.value = ''
  const result = await respondToActiveCheck(challengeInput.value)
  submitting.value = false

  if (result.ok) {
    alertService.success(result.message)
  } else {
    if (result.fieldError) {
      challengeError.value = result.fieldError
    }
    alertService.error(result.message)
  }
}
</script>

<style scoped>
.global-presence-alert {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 99990;
  width: min(560px, calc(100vw - 28px));
  background: linear-gradient(140deg, rgba(120, 53, 15, 0.94), rgba(15, 23, 42, 0.98));
  border: 1.5px solid rgba(245, 158, 11, 0.72);
  border-radius: 16px;
  padding: 14px 18px;
  box-shadow: 0 22px 55px rgba(0, 0, 0, 0.7), 0 0 28px rgba(245, 158, 11, 0.25);
  backdrop-filter: blur(12px);
  color: #f8fafc;
  font-family: 'Cairo', sans-serif;
}

.gpa-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.gpa-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #fef3c7;
  font-size: 14px;
}

.gpa-pulse-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #f59e0b;
  box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.28);
  flex-shrink: 0;
}

.gpa-timer-pill {
  background: rgba(245, 158, 11, 0.28);
  color: #fde68a;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
}

.gpa-utility-btns {
  display: flex;
  align-items: center;
  gap: 6px;
}

.gpa-mini-btn {
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #fef3c7;
  border-radius: 8px;
  padding: 3px 8px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.gpa-mini-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

.gpa-desc {
  margin: 8px 0 10px;
  font-size: 12.5px;
  color: #e2e8f0;
}

.gpa-svg-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.gpa-svg-img {
  height: 54px;
  border-radius: 10px;
  user-select: none;
  pointer-events: none;
}

.gpa-attempts-hint {
  font-size: 11.5px;
  color: #fca5a5;
  font-weight: 700;
}

.gpa-actions {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex-wrap: wrap;
}

.gpa-input-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.gpa-input {
  width: 145px;
  height: 38px;
  text-align: center;
  letter-spacing: 2px;
  font-weight: 800;
  text-transform: uppercase;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.35);
  border-radius: 9px;
  color: #fff;
  outline: none;
}

.gpa-input.is-error {
  border-color: #f87171;
}

.gpa-error {
  font-size: 11px;
  color: #fca5a5;
  font-weight: 700;
}

.gpa-submit-btn {
  flex: 1;
  min-width: 150px;
  height: 38px;
  border: none;
  border-radius: 9px;
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: #0f172a;
  font-family: inherit;
  font-size: 13px;
  font-weight: 900;
  cursor: pointer;
}

.gpa-submit-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.gpa-slide-enter-active,
.gpa-slide-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.gpa-slide-enter-from,
.gpa-slide-leave-to {
  opacity: 0;
  transform: translate(-50%, -14px);
}
</style>
