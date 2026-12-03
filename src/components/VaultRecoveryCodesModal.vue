<template>
  <Teleport to="body">
    <div v-if="show" class="vrc-overlay" role="dialog" aria-modal="true" aria-label="أكواد استرداد الخزنة">
      <div class="vrc-card" dir="rtl">
        <div class="vrc-header">
          <div class="vrc-badge">🔐 أمان الخزنة</div>
          <h3>{{ title || 'احفظ أكواد استرداد الخزنة الآن' }}</h3>
          <p>
            {{
              subtitle ||
              'تظهر هذه الأكواد مرة واحدة فقط. احتفظ بها في مكان آمن خارج النظام؛ يمكنك استخدام كل كود لمرة واحدة فقط لإعادة تعيين رمز الـ PIN عند نسيانه.'
            }}
          </p>
        </div>

        <div class="vrc-codes-grid">
          <div v-for="(code, idx) in codes" :key="code" class="vrc-code-chip">
            <span class="vrc-code-idx">{{ idx + 1 }}.</span>
            <code class="vrc-code-val" dir="ltr">{{ code }}</code>
          </div>
        </div>

        <div class="vrc-tools-row">
          <button type="button" class="vrc-tool-btn" @click="copyAllCodes">
            📋 نسخ جميع الأكواد
          </button>
          <button type="button" class="vrc-tool-btn is-download" @click="downloadCodesTxt">
            💾 تنزيل كملف (.txt)
          </button>
        </div>

        <label class="vrc-confirm-check">
          <input v-model="savedAck" type="checkbox" />
          <span>أؤكد أنني قمت بنسخ أو تنزيل أكواد الاسترداد وحفظها في مكان آمن</span>
        </label>

        <button
          type="button"
          class="vrc-done-btn"
          :disabled="!savedAck"
          @click="closeModal"
        >
          تم الحفظ والمتابعة
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch } from 'vue'
import alertService from '@/services/alertService'

const props = defineProps({
  show: { type: Boolean, default: false },
  codes: { type: Array, default: () => [] },
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
})

const emit = defineEmits(['close'])

const savedAck = ref(false)

watch(
  () => props.show,
  (visible) => {
    if (visible) {
      savedAck.value = false
    }
  },
)

const buildCodesText = () => {
  const header = [
    'Octo Media OMS — Client Vault Recovery Codes',
    `Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
    'Keep these single-use recovery codes in a safe offline place.',
    '------------------------------------------------------------',
  ]
  const lines = (props.codes || []).map((c, idx) => `${idx + 1}. ${c}`)
  return [...header, ...lines].join('\n')
}

const copyAllCodes = async () => {
  try {
    await navigator.clipboard.writeText((props.codes || []).join('\n'))
    alertService.smartToast('تم نسخ جميع أكواد الاسترداد بنجاح.')
  } catch {
    alertService.smartToast('تعذر النسخ التلقائي؛ يرجى استخدام زر التنزيل.')
  }
}

const downloadCodesTxt = () => {
  const blob = new Blob([buildCodesText()], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `vault_recovery_codes_${new Date().toISOString().slice(0, 10)}.txt`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1200)
  alertService.smartToast('تم تنزيل ملف أكواد الاسترداد بنجاح.')
}

const closeModal = () => {
  if (!savedAck.value) return
  emit('close')
}
</script>

<style scoped>
.vrc-overlay {
  position: fixed;
  inset: 0;
  z-index: 10020;
  background: rgba(4, 7, 27, 0.88);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 18px;
}

.vrc-card {
  width: min(500px, 100%);
  background: linear-gradient(145deg, #171d52, #0d143a);
  border: 1px solid rgba(255, 196, 128, 0.34);
  border-radius: 20px;
  padding: 26px;
  box-shadow: 0 25px 70px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vrc-badge {
  display: inline-block;
  font-size: 11.5px;
  font-weight: 800;
  color: #ffc480;
  background: rgba(255, 196, 128, 0.12);
  border: 1px solid rgba(255, 196, 128, 0.3);
  border-radius: 999px;
  padding: 4px 12px;
  margin-bottom: 8px;
}

.vrc-header h3 {
  margin: 0 0 6px;
  font-size: 20px;
  font-weight: 800;
  color: #ffffff;
}

.vrc-header p {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: #cbd5e1;
}

.vrc-codes-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  background: rgba(6, 11, 37, 0.72);
  border: 1px solid rgba(145, 160, 230, 0.2);
  border-radius: 14px;
  padding: 14px;
}

.vrc-code-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 9px;
  background: rgba(15, 22, 61, 0.85);
  border: 1px solid rgba(137, 153, 226, 0.22);
}

.vrc-code-idx {
  font-size: 12px;
  font-weight: 700;
  color: #64748b;
}

.vrc-code-val {
  font-family: 'JetBrains Mono', monospace;
  font-size: 13px;
  font-weight: 800;
  color: #ffc480;
  letter-spacing: 0.6px;
}

.vrc-tools-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.vrc-tool-btn {
  min-height: 42px;
  border-radius: 10px;
  border: 1px solid rgba(145, 160, 230, 0.28);
  background: rgba(255, 255, 255, 0.06);
  color: #e2e8f0;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.vrc-tool-btn:hover {
  background: rgba(255, 255, 255, 0.12);
}

.vrc-tool-btn.is-download {
  background: rgba(16, 185, 129, 0.14);
  border-color: rgba(16, 185, 129, 0.36);
  color: #34d399;
}

.vrc-confirm-check {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(255, 196, 128, 0.08);
  border: 1px solid rgba(255, 196, 128, 0.25);
  font-size: 12.5px;
  font-weight: 700;
  color: #fde68a;
  cursor: pointer;
}

.vrc-confirm-check input {
  width: 17px;
  height: 17px;
  accent-color: #ffc480;
  flex-shrink: 0;
}

.vrc-done-btn {
  min-height: 46px;
  border: 0;
  border-radius: 11px;
  background: linear-gradient(110deg, #ffc480, #ffaa42);
  color: #12183f;
  font-family: inherit;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.vrc-done-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 520px) {
  .vrc-codes-grid,
  .vrc-tools-row {
    grid-template-columns: 1fr;
  }
}
</style>
