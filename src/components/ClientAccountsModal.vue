<template>
  <Teleport to="body">
    <div v-if="client" class="cam-overlay" role="presentation" @click.self="$emit('close')">
      <div
        ref="dialogRef"
        class="cam-modal"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        dir="rtl"
        @keydown.esc="$emit('close')"
      >
        <button class="cam-close" type="button" aria-label="إغلاق النافذة" @click="$emit('close')">×</button>

        <!-- Client Personal Details Header -->
        <div class="cam-header">
          <div class="cam-client-identity">
            <ClientAvatar
              :logo-url="client.logo_url"
              :name="client.name"
              size="58"
              rounded="16px"
              class="cam-avatar"
            />
            <div class="cam-client-info">
              <div class="cam-title-row">
                <h3>{{ client.name }}</h3>
                <span class="cam-count-pill">
                  {{ credentialsList.length }} {{ credentialsList.length === 1 ? 'حساب' : 'حسابات' }}
                </span>
              </div>

              <div v-if="clientPhones.length || clientEmails.length" class="cam-personal-details">
                <button
                  v-for="(phone, i) in clientPhones"
                  :key="`ph-${i}`"
                  type="button"
                  class="cam-contact-chip"
                  title="اضغط لنسخ رقم الهاتف"
                  @click="$emit('copy', phone, 'تم نسخ رقم هاتف العميل')"
                >
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
                    <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.01l-2.2 2.2z" />
                  </svg>
                  <span dir="ltr">{{ phone }}</span>
                </button>

                <button
                  v-for="(email, i) in clientEmails"
                  :key="`em-${i}`"
                  type="button"
                  class="cam-contact-chip"
                  title="اضغط لنسخ البريد الإلكتروني للعميل"
                  @click="$emit('copy', email, 'تم نسخ البريد الإلكتروني للعميل')"
                >
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
                    <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
                  </svg>
                  <span dir="ltr">{{ email }}</span>
                </button>
              </div>
              <p v-else class="cam-subtitle">لا توجد بيانات تواصل مسجلة في بطاقة العميل.</p>
            </div>
          </div>

          <div class="cam-header-actions">
            <button
              v-if="credentialsList.length > 0"
              type="button"
              class="cam-export-all-btn"
              :disabled="exporting"
              title="تصدير جميع حسابات هذا العميل في ملف Excel"
              @click="exportAllClientCredentials"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 3v12" />
                <path d="m7 10 5 5 5-5" />
                <path d="M5 21h14" />
              </svg>
              <span>{{ exporting ? 'جارٍ التصدير...' : 'تصدير الكل (Excel)' }}</span>
            </button>

            <button type="button" class="cam-add-btn" @click="$emit('add', client.id)">
              <span>+ إضافة حساب جديد</span>
            </button>
          </div>
        </div>

        <!-- Search & Filter Bar inside Client Modal -->
        <div v-if="credentialsList.length > 0" class="cam-toolbar">
          <div class="cam-search-box">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input
              v-model="accountSearch"
              type="text"
              placeholder="ابحث داخل حسابات العميل بالمنصة أو اسم المستخدم أو الملاحظات..."
            />
            <button
              v-if="accountSearch"
              type="button"
              class="cam-search-clear"
              aria-label="مسح البحث"
              @click="accountSearch = ''"
            >
              ×
            </button>
          </div>
          <div class="cam-toolbar-meta">
            <span class="cam-results-hint">
              عرض {{ filteredCredentials.length }} من {{ credentialsList.length }}
            </span>
            <button
              type="button"
              class="cam-select-toggle"
              :class="{ active: selectAccountsMode }"
              @click="toggleSelectAccountsMode"
            >
              {{ selectAccountsMode ? 'إلغاء التحديد' : 'تحديد حسابات للتصدير' }}
            </button>
          </div>
        </div>

        <!-- Bar for exporting hand-picked accounts -->
        <div v-if="selectAccountsMode && credentialsList.length > 0" class="cam-selection-bar">
          <span class="cam-sel-count">
            تم تحديد <strong>{{ selectedCredIds.length }}</strong> من {{ credentialsList.length }} حساب
          </span>
          <div class="cam-sel-actions">
            <button type="button" class="cam-sel-tool" @click="selectAllFilteredCreds">
              تحديد الكل ({{ filteredCredentials.length }})
            </button>
            <button
              v-if="selectedCredIds.length > 0"
              type="button"
              class="cam-sel-tool"
              @click="selectedCredIds = []"
            >
              مسح
            </button>
            <button
              type="button"
              class="cam-sel-export"
              :disabled="selectedCredIds.length === 0 || exporting"
              @click="exportSelectedCredentials"
            >
              {{ exporting ? 'جارٍ التصدير...' : `تصدير المحددة (${selectedCredIds.length}) Excel` }}
            </button>
          </div>
        </div>

        <!-- Body: Accounts Grid -->
        <div class="cam-body">
          <div v-if="credentialsList.length === 0" class="cam-empty">
            <div class="cam-empty-icon">🔐</div>
            <h4>لا توجد حسابات مسجلة لهذا العميل بعد</h4>
            <p>يمكنك إضافة حسابات السوشيال ميديا، الاستضافة، المتجر أو البريد الإلكتروني بشكل مشفر وآمن.</p>
            <button type="button" class="cam-add-btn mt-2" @click="$emit('add', client.id)">
              + إضافة أول حساب للعميل
            </button>
          </div>

          <div v-else-if="filteredCredentials.length === 0" class="cam-empty">
            <h4>لا توجد حسابات تطابق "{{ accountSearch }}"</h4>
            <button type="button" class="cam-reset-btn mt-2" @click="accountSearch = ''">إعادة عرض الكل</button>
          </div>

          <div v-else class="cam-accounts-grid">
            <article
              v-for="cred in filteredCredentials"
              :key="cred.id"
              class="cam-cred-card"
              :class="{
                'is-selectable': selectAccountsMode,
                'is-selected': selectAccountsMode && isCredSelected(cred.id),
              }"
            >
              <div class="cam-cred-top">
                <div class="cam-cred-brand">
                  <label
                    v-if="selectAccountsMode"
                    class="cam-cred-checkbox"
                    title="تحديد الحساب للتصدير"
                  >
                    <input
                      type="checkbox"
                      :checked="isCredSelected(cred.id)"
                      @change="toggleCredSelection(cred.id)"
                    />
                  </label>
                  <PlatformLogo :name="cred.platform" :size="40" />
                  <div class="cam-cred-heading">
                    <h4 dir="auto">{{ cred.platform }}</h4>
                    <a
                      v-if="cred.login_url"
                      :href="cred.login_url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="cam-login-link"
                    >
                      <span>فتح صفحة الدخول ↗</span>
                    </a>
                  </div>
                </div>

                <div class="cam-cred-actions">
                  <button
                    type="button"
                    class="cam-icon-btn edit"
                    title="تعديل بيانات الحساب"
                    aria-label="تعديل"
                    @click="$emit('edit', client.id, cred)"
                  >
                    ✎
                  </button>
                  <button
                    v-if="can('archive.manage') && can('vault.manage')"
                    type="button"
                    class="cam-icon-btn archive"
                    title="نقل الحساب إلى الأرشيف (بدون كشف كلمة المرور)"
                    aria-label="أرشفة"
                    @click="$emit('archive', cred, client)"
                  >
                    🗄️
                  </button>
                  <button
                    type="button"
                    class="cam-icon-btn delete"
                    title="حذف الحساب"
                    aria-label="حذف"
                    @click="$emit('delete', cred.id)"
                  >
                    🗑️
                  </button>
                </div>
              </div>

              <div class="cam-cred-fields">
                <div v-if="cred.email" class="cam-field-row">
                  <span class="cam-field-label">البريد الإلكتروني</span>
                  <div class="cam-field-val-wrap">
                    <span class="cam-field-val" dir="ltr" :title="cred.email">{{ cred.email }}</span>
                    <button
                      type="button"
                      class="cam-copy-btn"
                      @click="$emit('copy', cred.email, 'تم نسخ البريد الإلكتروني')"
                    >
                      نسخ
                    </button>
                  </div>
                </div>

                <div v-if="cred.username" class="cam-field-row">
                  <span class="cam-field-label">اسم المستخدم</span>
                  <div class="cam-field-val-wrap">
                    <span class="cam-field-val" dir="ltr" :title="cred.username">{{ cred.username }}</span>
                    <button
                      type="button"
                      class="cam-copy-btn"
                      @click="$emit('copy', cred.username, 'تم نسخ اسم المستخدم')"
                    >
                      نسخ
                    </button>
                  </div>
                </div>

                <div v-if="cred.phone" class="cam-field-row">
                  <span class="cam-field-label">الهاتف المربوط</span>
                  <div class="cam-field-val-wrap">
                    <span class="cam-field-val" dir="ltr" :title="cred.phone">{{ cred.phone }}</span>
                    <button
                      type="button"
                      class="cam-copy-btn"
                      @click="$emit('copy', cred.phone, 'تم نسخ رقم الهاتف المربوط')"
                    >
                      نسخ
                    </button>
                  </div>
                </div>

                <div v-if="cred.backup_email" class="cam-field-row">
                  <span class="cam-field-label">الإيميل البديل</span>
                  <div class="cam-field-val-wrap">
                    <span class="cam-field-val" dir="ltr" :title="cred.backup_email">{{ cred.backup_email }}</span>
                    <button
                      type="button"
                      class="cam-copy-btn"
                      @click="$emit('copy', cred.backup_email, 'تم نسخ الإيميل البديل')"
                    >
                      نسخ
                    </button>
                  </div>
                </div>

                <div class="cam-field-row">
                  <span class="cam-field-label">كلمة المرور</span>
                  <div class="cam-field-val-wrap">
                    <span class="cam-field-val pwd" dir="ltr">
                      {{ isRevealed(cred.id) ? cred.password : '••••••••••' }}
                    </span>
                    <button
                      type="button"
                      class="cam-reveal-btn"
                      :title="isRevealed(cred.id) ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'"
                      @click="toggleReveal(cred.id)"
                    >
                      {{ isRevealed(cred.id) ? '🙈' : '👁️' }}
                    </button>
                    <button
                      type="button"
                      class="cam-copy-btn pwd-copy"
                      @click="$emit('copy', cred.password, 'تم نسخ كلمة المرور السريّة')"
                    >
                      نسخ الباسورد
                    </button>
                  </div>
                </div>

                <div v-if="cred.two_factor_notes" class="cam-notes-box">
                  <span class="cam-notes-label">2FA / ملاحظات:</span>
                  <p class="cam-notes-text">{{ cred.two_factor_notes }}</p>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import ClientAvatar from '@/components/ClientAvatar.vue'
import PlatformLogo from '@/components/PlatformLogo.vue'
import alertService from '@/services/alertService'
import { extractContactList } from '@/utils/contactFormat'
import { downloadVaultExcel, extractBlobApiError } from '@/utils/vaultExport'
import { usePermissions } from '@/composables/usePermissions'

const props = defineProps({
  client: {
    type: Object,
    default: null,
  },
  vaultPin: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['close', 'add', 'edit', 'archive', 'delete', 'copy', 'exported'])
const { can } = usePermissions()

const dialogRef = ref(null)
const accountSearch = ref('')
const revealedIds = reactive({})
const selectAccountsMode = ref(false)
const selectedCredIds = ref([])
const exporting = ref(false)

const credentialsList = computed(() => props.client?.credentials || [])

const clientPhones = computed(() => {
  return extractContactList(props.client?.phones, ['number', 'phone', 'value'])
})

const clientEmails = computed(() => {
  return extractContactList(props.client?.emails, ['email', 'address', 'value'])
})

const filteredCredentials = computed(() => {
  const q = accountSearch.value.trim().toLowerCase()
  if (!q) return credentialsList.value
  return credentialsList.value.filter((cred) => {
    return (
      String(cred.platform || '').toLowerCase().includes(q) ||
      String(cred.email || '').toLowerCase().includes(q) ||
      String(cred.username || '').toLowerCase().includes(q) ||
      String(cred.backup_email || '').toLowerCase().includes(q) ||
      String(cred.phone || '').toLowerCase().includes(q) ||
      String(cred.two_factor_notes || '').toLowerCase().includes(q)
    )
  })
})

const isRevealed = (id) => Boolean(revealedIds[id])
const toggleReveal = (id) => {
  revealedIds[id] = !revealedIds[id]
}

const isCredSelected = (id) => selectedCredIds.value.includes(Number(id))

const toggleSelectAccountsMode = () => {
  selectAccountsMode.value = !selectAccountsMode.value
  selectedCredIds.value = []
}

const toggleCredSelection = (credId) => {
  const id = Number(credId)
  if (selectedCredIds.value.includes(id)) {
    selectedCredIds.value = selectedCredIds.value.filter((item) => item !== id)
  } else {
    selectedCredIds.value = [...selectedCredIds.value, id]
  }
}

const selectAllFilteredCreds = () => {
  selectedCredIds.value = filteredCredentials.value.map((c) => Number(c.id))
}

const executeModalExport = async (payload, successMsg) => {
  if (exporting.value || !props.client) return
  exporting.value = true
  try {
    await downloadVaultExcel(payload, props.vaultPin)
    alertService.smartToast(successMsg)
    emit('exported')
  } catch (err) {
    const msg = await extractBlobApiError(err)
    alertService.smartToast(msg)
  } finally {
    exporting.value = false
  }
}

const exportAllClientCredentials = () => {
  if (!props.client || credentialsList.value.length === 0) return
  executeModalExport(
    { scope: 'clients', client_ids: [Number(props.client.id)] },
    `تم تصدير جميع حسابات العميل (${props.client.name}) بنجاح.`,
  )
}

const exportSelectedCredentials = () => {
  if (!props.client || selectedCredIds.value.length === 0) return
  executeModalExport(
    {
      scope: 'credentials',
      client_id: Number(props.client.id),
      credential_ids: selectedCredIds.value,
    },
    `تم تصدير (${selectedCredIds.value.length}) حساب محدد للعميل (${props.client.name}) بنجاح.`,
  )
}

watch(
  () => props.client?.id,
  async (newId) => {
    accountSearch.value = ''
    selectAccountsMode.value = false
    selectedCredIds.value = []
    Object.keys(revealedIds).forEach((k) => delete revealedIds[k])
    if (newId) {
      await nextTick()
      dialogRef.value?.focus({ preventScroll: true })
    }
  },
)
</script>

<style scoped>
.cam-overlay {
  position: fixed;
  inset: 0 !important;
  z-index: 9990 !important;
  background: rgba(4, 7, 27, 0.86);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 20px;
  overflow-y: auto;
}

.cam-modal {
  position: relative;
  width: min(940px, 100%);
  max-height: calc(100dvh - 40px);
  background: linear-gradient(145deg, #161c4e, #0c1235);
  border: 1px solid rgba(146, 160, 233, 0.24);
  border-radius: 22px;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  outline: none;
}

.cam-close {
  position: absolute;
  top: 14px;
  left: 16px;
  width: 40px;
  height: 40px;
  border: 1px solid rgba(146, 160, 233, 0.2);
  border-radius: 10px;
  background: rgba(6, 11, 37, 0.45);
  color: #aeb8df;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
  display: grid;
  place-items: center;
  z-index: 2;
}

.cam-close:hover {
  color: #fff;
  border-color: rgba(255, 196, 128, 0.45);
}

.cam-header {
  padding: 22px 24px 18px 66px;
  background: rgba(8, 13, 41, 0.55);
  border-bottom: 1px solid rgba(137, 153, 226, 0.16);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.cam-client-identity {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  flex: 1;
}

.cam-avatar {
  flex-shrink: 0;
}

.cam-client-info {
  min-width: 0;
  flex: 1;
}

.cam-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.cam-title-row h3 {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  color: #fff;
}

.cam-count-pill {
  background: rgba(255, 196, 128, 0.14);
  border: 1px solid rgba(255, 196, 128, 0.35);
  color: #ffc480;
  font-size: 12px;
  font-weight: 700;
  padding: 2px 10px;
  border-radius: 999px;
}

.cam-personal-details {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.cam-contact-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 8px;
  background: rgba(145, 160, 230, 0.12);
  border: 1px solid rgba(145, 160, 230, 0.22);
  color: #dbe2ff;
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}

.cam-contact-chip:hover {
  background: rgba(255, 196, 128, 0.16);
  border-color: rgba(255, 196, 128, 0.42);
  color: #ffc480;
}

.cam-subtitle {
  margin: 6px 0 0;
  font-size: 12px;
  color: #818cb9;
}

.cam-add-btn {
  border: 0;
  border-radius: 11px;
  background: linear-gradient(110deg, #ffc480, #ffaa42);
  color: #12183f;
  padding: 11px 16px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.16s ease, filter 0.16s ease;
}

.cam-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cam-export-all-btn {
  min-height: 40px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid rgba(16, 185, 129, 0.38);
  background: rgba(16, 185, 129, 0.14);
  color: #34d399;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  transition: background 0.16s ease, border-color 0.16s ease;
}

.cam-export-all-btn:hover:not(:disabled) {
  background: rgba(16, 185, 129, 0.24);
  border-color: rgba(16, 185, 129, 0.6);
}

.cam-export-all-btn:disabled {
  opacity: 0.55;
  cursor: wait;
}

.cam-add-btn:hover {
  transform: translateY(-1px);
  filter: brightness(1.06);
}

.cam-toolbar-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.cam-select-toggle {
  min-height: 34px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid rgba(56, 189, 248, 0.34);
  background: rgba(56, 189, 248, 0.12);
  color: #38bdf8;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.cam-select-toggle:hover,
.cam-select-toggle.active {
  background: rgba(56, 189, 248, 0.24);
  border-color: rgba(56, 189, 248, 0.58);
}

.cam-selection-bar {
  padding: 10px 24px;
  background: rgba(14, 28, 66, 0.9);
  border-bottom: 1px solid rgba(56, 189, 248, 0.28);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.cam-sel-count {
  font-size: 12.5px;
  color: #cbd5e1;
}

.cam-sel-count strong {
  color: #34d399;
}

.cam-sel-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cam-sel-tool,
.cam-sel-export {
  min-height: 34px;
  padding: 0 12px;
  border-radius: 8px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.cam-sel-tool {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(148, 163, 184, 0.26);
  color: #e2e8f0;
}

.cam-sel-export {
  background: linear-gradient(135deg, #10b981, #059669);
  border: 1px solid rgba(52, 211, 153, 0.48);
  color: #ffffff;
  font-weight: 800;
}

.cam-sel-export:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.cam-cred-checkbox {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.cam-cred-checkbox input {
  width: 17px;
  height: 17px;
  accent-color: #10b981;
  cursor: pointer;
}

.cam-cred-card.is-selected {
  border-color: rgba(16, 185, 129, 0.68);
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.18);
}

.cam-toolbar {
  padding: 12px 24px;
  background: rgba(6, 11, 37, 0.35);
  border-bottom: 1px solid rgba(137, 153, 226, 0.12);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.cam-search-box {
  position: relative;
  flex: 1;
  min-width: 240px;
  display: flex;
  align-items: center;
  color: #8995c1;
}

.cam-search-box svg {
  position: absolute;
  right: 12px;
  pointer-events: none;
}

.cam-search-box input {
  width: 100%;
  min-height: 40px;
  padding: 8px 36px 8px 34px;
  border: 1px solid rgba(145, 160, 230, 0.24);
  border-radius: 10px;
  background: rgba(6, 11, 37, 0.65);
  color: #eef0ff;
  font-family: inherit;
  font-size: 13px;
  outline: none;
}

.cam-search-box input:focus {
  border-color: #ffc480;
}

.cam-search-clear {
  position: absolute;
  left: 8px;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 50%;
  background: rgba(145, 160, 230, 0.16);
  color: #dbe2ff;
  cursor: pointer;
  font-size: 15px;
  display: grid;
  place-items: center;
}

.cam-results-hint {
  font-size: 12px;
  color: #8995c1;
  font-weight: 600;
}

.cam-body {
  padding: 20px 24px 24px;
  overflow-y: auto;
  flex: 1;
}

.cam-accounts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 390px), 1fr));
  gap: 14px;
}

.cam-cred-card {
  background: rgba(6, 11, 37, 0.55);
  border: 1px solid rgba(145, 160, 230, 0.16);
  border-radius: 14px;
  padding: 15px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: border-color 0.18s ease, transform 0.18s ease;
}

.cam-cred-card:hover {
  border-color: rgba(255, 196, 128, 0.35);
}

.cam-cred-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px dashed rgba(145, 160, 230, 0.16);
}

.cam-cred-brand {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.cam-cred-heading {
  min-width: 0;
}

.cam-cred-heading h4 {
  margin: 0;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cam-login-link {
  display: inline-block;
  margin-top: 3px;
  font-size: 11px;
  color: #7de8dc;
  text-decoration: none;
}

.cam-login-link:hover {
  text-decoration: underline;
}

.cam-cred-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.cam-icon-btn {
  width: 34px;
  height: 34px;
  border: 1px solid rgba(145, 160, 230, 0.16);
  border-radius: 8px;
  background: rgba(15, 22, 61, 0.5);
  cursor: pointer;
  display: grid;
  place-items: center;
  font-size: 14px;
}

.cam-icon-btn.edit {
  color: #8fc9ff;
}

.cam-icon-btn.archive {
  color: #fbbf24;
}

.cam-icon-btn.delete {
  color: #ff9bad;
}

.cam-icon-btn:hover {
  background: rgba(255, 255, 255, 0.08);
}

.cam-cred-fields {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.cam-field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.cam-field-label {
  font-size: 12px;
  color: #8995c1;
  flex-shrink: 0;
}

.cam-field-val-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  justify-content: flex-end;
  flex: 1;
}

.cam-field-val {
  color: #e4e8ff;
  font-family: monospace;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cam-field-val.pwd {
  color: #ffc480;
}

.cam-reveal-btn,
.cam-copy-btn {
  border: 1px solid rgba(145, 160, 230, 0.24);
  background: rgba(145, 160, 230, 0.1);
  color: #eef0ff;
  border-radius: 7px;
  padding: 5px 9px;
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
}

.cam-copy-btn.pwd-copy {
  background: rgba(255, 196, 128, 0.16);
  border-color: rgba(255, 196, 128, 0.34);
  color: #ffc480;
}

.cam-copy-btn.pwd-copy:hover {
  background: #ffc480;
  color: #12183f;
}

.cam-notes-box {
  background: rgba(0, 0, 0, 0.24);
  border: 1px solid rgba(145, 160, 230, 0.12);
  border-radius: 8px;
  padding: 8px 10px;
}

.cam-notes-label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  color: #9ba7d8;
  margin-bottom: 3px;
}

.cam-notes-text {
  margin: 0;
  font-size: 12px;
  color: #d7ddf7;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
}

.cam-empty {
  text-align: center;
  padding: 40px 20px;
  color: #9aa5d0;
}

.cam-empty-icon {
  font-size: 42px;
  margin-bottom: 10px;
}

.cam-empty h4 {
  margin: 0 0 6px;
  color: #fff;
  font-size: 16px;
}

.cam-empty p {
  margin: 0;
  font-size: 13px;
  color: #818cb9;
}

.cam-reset-btn {
  border: 1px solid rgba(145, 160, 230, 0.3);
  background: transparent;
  color: #dbe2ff;
  border-radius: 8px;
  padding: 8px 14px;
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
}

@media (max-width: 640px) {
  .cam-overlay {
    padding: 10px;
  }

  .cam-header {
    padding: 18px 16px 16px 56px;
  }

  .cam-toolbar,
  .cam-body {
    padding-inline: 14px;
  }

  .cam-field-row {
    flex-direction: column;
    align-items: flex-start;
  }

  .cam-field-val-wrap {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
