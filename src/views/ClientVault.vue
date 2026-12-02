<template>
  <section class="vault-page" dir="rtl">
    <!-- التحقق من الصلاحيات -->
    <div v-if="!isManager" class="unauthorized">
      <div class="icon">🚫</div>
      <h2>غير مصرح بالدخول</h2>
      <p>هذه الصفحة مخصصة لمديري النظام فقط.</p>
    </div>

    <!-- شاشة القفل (Lock Screen) -->
    <div v-else-if="!vaultUnlocked" class="lock-screen">
      <div class="lock-card">
        <div class="lock-icon" :class="{ 'shake': wrongPin }">
          <svg viewBox="0 0 24 24" width="40" height="40" fill="currentColor"><path d="M12 2C9.243 2 7 4.243 7 7v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7c0-2.757-2.243-5-5-5zm-3 8V7c0-1.654 1.346-3 3-3s3 1.346 3 3v3H9zm3 4.5c.828 0 1.5.672 1.5 1.5s-.672 1.5-1.5 1.5-1.5-.672-1.5-1.5.672-1.5 1.5-1.5z"/></svg>
        </div>
        
        <h2>خزنة بيانات العملاء</h2>
        <p v-if="loadingStatus">جارٍ التحقق من حالة الخزنة...</p>
        <div v-else>
          <p class="lock-desc">{{ hasPin ? 'أدخل الرقم السري لفتح الخزنة' : 'قم بتعيين رقم سري جديد (4 أرقام) لحماية الخزنة' }}</p>
          
          <form @submit.prevent="submitPin" class="pin-form">
            <div class="pin-inputs">
              <input type="password" inputmode="numeric" autocomplete="one-time-code" v-model="pinForm" maxlength="4" placeholder="••••" aria-label="الرقم السري للخزنة" required class="pin-box" @input="pinForm = pinForm.replace(/[^0-9]/g, '')" />
            </div>
            <button type="submit" class="primary-btn unlock-btn" :disabled="loadingAction || pinForm.length !== 4">
              {{ loadingAction ? 'جارٍ...' : (hasPin ? 'فتح الخزنة 🔓' : 'تعيين الرمز وحفظ 🔐') }}
            </button>
          </form>
        </div>
      </div>
    </div>

    <!-- واجهة الخزنة بعد الفتح (Unlocked Vault) -->
    <div v-else class="vault-dashboard">
      <div class="page-topline">
        <div>
          <span class="eyebrow" style="color:#ffc480;">مساحة آمنة المشفرة</span>
          <h2>خزنة العملاء (Vault)</h2>
          <p>إدارة حسابات السوشيال ميديا والمنصات الخاصة بعملائك بسرية تامة.</p>
        </div>
        <button class="secondary-btn lock-action-btn" type="button" @click="() => lockVault('تم قفل الخزنة يدوياً')">
          قفل الخزنة 🔒
        </button>
      </div>

      <div class="vault-search-bar">
        <div class="vault-search-input-wrap">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            v-model="clientSearch"
            type="text"
            placeholder="ابحث باسم العميل، رقم الهاتف، الإيميل، أو المنصة..."
          />
          <button v-if="clientSearch" type="button" class="vault-search-clear" @click="clientSearch = ''">×</button>
        </div>
        <span class="vault-clients-total">إجمالي العملاء: {{ filteredClients.length }}</span>
      </div>

      <div v-if="loadingData" class="state-cell"><span class="spinner"></span> جلب البيانات المشفرة...</div>

      <div v-else-if="filteredClients.length === 0" class="state-cell">
        لا توجد نتائج مطابقة للبحث "{{ clientSearch }}".
      </div>

      <div v-else class="clients-grid">
        <!-- كارت العميل المختصر والمنظم -->
        <div v-for="client in filteredClients" :key="client.id" class="client-vault-card">
          <div class="cv-header">
            <div class="cv-title">
              <ClientAvatar
                :logo-url="client.logo_url"
                :name="client.name"
                size="46"
                rounded="13px"
                class="cv-avatar"
              />
              <div>
                <h3>{{ client.name }}</h3>
                <span class="cv-count">
                  {{ client.credentials?.length || 0 }}
                  {{ (client.credentials?.length || 0) === 1 ? 'حساب مسجل' : 'حسابات مسجلة' }}
                </span>
              </div>
            </div>
            <button class="add-cred-btn" type="button" aria-label="إضافة حساب للعميل" @click="openCredModal(client.id)">
              + إضافة
            </button>
          </div>

          <div class="cv-summary-body" @click="openClientAccountsModal(client.id)">
            <div v-if="client.phones?.length || client.emails?.length" class="cv-mini-contact">
              <span v-if="client.phones?.[0]" dir="ltr">📞 {{ client.phones[0] }}</span>
              <span v-if="client.emails?.[0]" dir="ltr">✉️ {{ client.emails[0] }}</span>
            </div>

            <div v-if="getUniquePlatforms(client).length > 0" class="cv-platforms-preview">
              <div
                v-for="plat in getUniquePlatforms(client).slice(0, 6)"
                :key="plat"
                class="cv-platform-chip"
                :title="plat"
              >
                <PlatformLogo :name="plat" :size="24" />
                <span dir="auto">{{ plat }}</span>
              </div>
              <span v-if="getUniquePlatforms(client).length > 6" class="cv-more-chip">
                +{{ getUniquePlatforms(client).length - 6 }} منصات أخرى
              </span>
            </div>
            <div v-else class="cv-empty-summary">
              لا توجد حسابات مسجلة لهذا العميل بعد.
            </div>
          </div>

          <div class="cv-card-footer">
            <button
              type="button"
              class="open-vault-modal-btn"
              @click="openClientAccountsModal(client.id)"
            >
              <span>عرض الحسابات والتفاصيل ({{ client.credentials?.length || 0 }})</span>
              <span aria-hidden="true">←</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- مودال حسابات العميل الكاملة بلوجهات المنصات وتفاصيله الشخصية -->
    <ClientAccountsModal
      :client="activeModalClient"
      @close="closeClientAccountsModal"
      @add="openCredModal"
      @edit="openCredModal"
      @delete="deleteCred"
      @copy="copyToClipboard"
    />

    <!-- Modal إضافة/تعديل حساب -->
    
    <Teleport to="body">
      <div v-if="showCredModal" class="modal-overlay" role="presentation" @click.self="closeCredModal">
      <div ref="credModalContent" class="modal-content cred-modal" role="dialog" tabindex="-1" @keydown.esc="closeCredModal" style="width: min(450px, 100%) !important;">
        <button ref="credModalCloseButton" class="modal-close" type="button" aria-label="إغلاق النافذة" @click="closeCredModal">×</button>
        <div class="modal-icon" style="background: linear-gradient(145deg, #ffc480, #ffb359); color:#12183f;">🔑</div>
        <span class="eyebrow" style="color: #ffc480;">تشفير البيانات</span>
        <h3>{{ isEditing ? 'تعديل بيانات الحساب' : 'إضافة حساب جديد للعميل' }}</h3>
        
        <form class="plan-form mt-2" novalidate @submit.prevent="saveCredential">
          <div class="form-group">
            <label>المنصة <span class="req-star">*</span></label>
            <VaultPlatformSelect
              v-model="credForm.platform"
              :platforms="platforms"
              :creating="creatingPlatform"
              :invalid="Boolean(credErrors.platform)"
              @update:modelValue="validateField('platform')"
              @create-platform="handleCreatePlatform"
            />
            <p v-if="credErrors.platform" class="field-error">{{ credErrors.platform }}</p>
          </div>
          <div class="form-group">
            <label>رابط تسجيل الدخول (اختياري)</label>
            <input
              v-model="credForm.login_url"
              type="url"
              dir="ltr"
              style="text-align:left;"
              placeholder="https://..."
              :class="{ 'input-invalid': Boolean(credErrors.login_url) }"
              @blur="validateField('login_url')"
              @input="credErrors.login_url && validateField('login_url')"
            />
            <p v-if="credErrors.login_url" class="field-error">{{ credErrors.login_url }}</p>
          </div>
          <div class="form-group">
            <label>اسم المستخدم أو الإيميل <span class="req-star">*</span></label>
            <input
              v-model="credForm.username"
              type="text"
              dir="ltr"
              style="text-align:left;"
              placeholder="example@domain.com أو username"
              :class="{ 'input-invalid': Boolean(credErrors.username) }"
              @blur="validateField('username')"
              @input="credErrors.username && validateField('username')"
            />
            <p v-if="credErrors.username" class="field-error">{{ credErrors.username }}</p>
          </div>
          <div class="form-group">
            <label>كلمة المرور (كلمة المرور الفعلية للحساب — تُحفظ مشفرة) <span class="req-star">*</span></label>
            <input
              v-model="credForm.password"
              type="text"
              dir="ltr"
              style="text-align:left; font-family:monospace;"
              placeholder="أدخل كلمة المرور الحالية كما هي..."
              :class="{ 'input-invalid': Boolean(credErrors.password), 'input-warning': !credErrors.password && Boolean(passwordSoftWarning) }"
              @blur="validateField('password')"
              @input="credErrors.password && validateField('password')"
            />
            <p v-if="credErrors.password" class="field-error">{{ credErrors.password }}</p>
            <p v-else-if="passwordSoftWarning" class="field-warning">{{ passwordSoftWarning }}</p>
          </div>
          <div class="form-group">
            <div class="label-with-counter">
              <label class="mb-0">ملاحظات المصادقة (2FA / أرقام احتياطية)</label>
              <span class="char-counter" :class="{ 'over-limit': (credForm.two_factor_notes || '').length > 1000 }">
                {{ (credForm.two_factor_notes || '').length }} / 1000
              </span>
            </div>
            <textarea
              v-model="credForm.two_factor_notes"
              rows="2"
              maxlength="1050"
              placeholder="ملاحظات حول طريقة التخطي..."
              :class="{ 'input-invalid': Boolean(credErrors.two_factor_notes) }"
              @blur="validateField('two_factor_notes')"
              @input="validateField('two_factor_notes')"
            ></textarea>
            <p v-if="credErrors.two_factor_notes" class="field-error">{{ credErrors.two_factor_notes }}</p>
          </div>
          <div class="modal-actions mt-3">
            <button type="button" class="secondary-btn" @click="closeCredModal">إلغاء</button>
            <button type="submit" class="primary-btn" style="background: linear-gradient(110deg, #ffc480, #ffaa42); color:#12183f;" :disabled="loadingAction">
              {{ loadingAction ? 'جارٍ الحفظ...' : 'حفظ مشفر 🔒' }}
            </button>
          </div>
        </form>
      </div>
    </div>
    </Teleport>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue';
import api from '../axios';
import CryptoJS from 'crypto-js';
import ClientAvatar from '@/components/ClientAvatar.vue';
import ClientAccountsModal from '@/components/ClientAccountsModal.vue';
import PlatformLogo from '@/components/PlatformLogo.vue';
import VaultPlatformSelect from '@/components/VaultPlatformSelect.vue';
import alertService from '@/services/alertService';

// إعداد مفتاح التشفير (يجب أن يطابق الباك إند تماماً)
const SECRET_KEY = CryptoJS.enc.Utf8.parse('OctoSpaceSecureVaultKey2026!@#$*');

const userRole = ref(localStorage.getItem('role') || 'employee'); 
const isManager = ref(userRole.value === 'manager');

const hasPin = ref(false);
const vaultUnlocked = ref(false);
const pinForm = ref('');
const savedPin = ref('');
const wrongPin = ref(false);

const clients = ref([]);
const clientSearch = ref('');
const activeClientId = ref(null);
const platforms = ref([]);
const creatingPlatform = ref(false);
const loadingStatus = ref(true);
const loadingAction = ref(false);
const loadingData = ref(false);
const credModalCloseButton = ref(null);

const showCredModal = ref(false);
const isEditing = ref(false);
const editId = ref(null);
const selectedClientId = ref(null);
const credForm = reactive({ platform: '', login_url: '', username: '', password: '', two_factor_notes: '' });
const credErrors = reactive({ platform: '', login_url: '', username: '', password: '', two_factor_notes: '' });

const PLATFORM_REGEX = /^[\p{L}\p{N}][\p{L}\p{N}\s._\-/&()+]+$/u;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const activeModalClient = computed(() => {
  if (!activeClientId.value) return null;
  return clients.value.find((c) => Number(c.id) === Number(activeClientId.value)) || null;
});

const filteredClients = computed(() => {
  const q = clientSearch.value.trim().toLowerCase();
  if (!q) return clients.value;
  return clients.value.filter((client) => {
    const nameMatch = String(client.name || '').toLowerCase().includes(q);
    const phoneMatch = Array.isArray(client.phones) && client.phones.some((p) => String(p || '').toLowerCase().includes(q));
    const emailMatch = Array.isArray(client.emails) && client.emails.some((e) => String(e || '').toLowerCase().includes(q));
    const credMatch = Array.isArray(client.credentials) && client.credentials.some(
      (c) => String(c.platform || '').toLowerCase().includes(q) || String(c.username || '').toLowerCase().includes(q),
    );
    return nameMatch || phoneMatch || emailMatch || credMatch;
  });
});

const getUniquePlatforms = (client) => {
  const seen = new Set();
  const list = [];
  for (const cred of client?.credentials || []) {
    const raw = String(cred?.platform || '').trim();
    const key = raw.toLowerCase();
    if (raw && !seen.has(key)) {
      seen.add(key);
      list.push(raw);
    }
  }
  return list;
};

const openClientAccountsModal = (clientId) => {
  activeClientId.value = clientId;
  resetInactivityTimer();
};

const closeClientAccountsModal = () => {
  activeClientId.value = null;
  resetInactivityTimer();
};

const clearCredErrors = () => {
  credErrors.platform = '';
  credErrors.login_url = '';
  credErrors.username = '';
  credErrors.password = '';
  credErrors.two_factor_notes = '';
};

const passwordSoftWarning = computed(() => {
  const raw = String(credForm.password || '');
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (trimmed.length <= 3) {
    const unit = trimmed.length === 1 ? 'حرف واحد' : trimmed.length === 2 ? 'حرفين' : '3 أحرف';
    return `⚠️ تنبيه: كلمة المرور قصيرة جداً (${unit} فقط). هل أنت متأكد أن ده باسورد صحيح؟`;
  }

  if (raw !== trimmed) {
    return '⚠️ تنبيه: كلمة المرور تحتوي على مسافة في البداية أو النهاية — تأكد أنها مقصودة.';
  }

  return '';
});

const validateField = (field) => {
  if (field === 'platform') {
    const val = String(credForm.platform || '').trim().replace(/\s+/g, ' ');
    if (!val) {
      credErrors.platform = 'يرجى اختيار أو إدخال اسم المنصة.';
    } else if (val.length < 2) {
      credErrors.platform = 'اسم المنصة يجب ألا يقل عن حرفين.';
    } else if (val.length > 50) {
      credErrors.platform = 'اسم المنصة يتجاوز الحد الأقصى (50 حرفاً).';
    } else if (!PLATFORM_REGEX.test(val)) {
      credErrors.platform = 'اسم المنصة يجب أن يبدأ بحرف أو رقم ولا يحتوي على رموز غير صالحة.';
    } else {
      credErrors.platform = '';
    }
  } else if (field === 'login_url') {
    const val = String(credForm.login_url || '').trim();
    if (!val) {
      credErrors.login_url = '';
    } else if (val.length > 500) {
      credErrors.login_url = 'الرابط طويل جداً (الحد الأقصى 500 حرف).';
    } else {
      try {
        const parsed = new URL(val);
        const host = parsed.hostname || '';
        const isHttp = parsed.protocol === 'http:' || parsed.protocol === 'https:';
        const isValidHost = host.includes('.') || host.toLowerCase() === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
        if (!isHttp || !isValidHost) {
          credErrors.login_url = 'أدخل رابطاً صالحاً يبدأ بـ http:// أو https:// مثل https://example.com';
        } else {
          credErrors.login_url = '';
        }
      } catch {
        credErrors.login_url = 'صيغة رابط تسجيل الدخول غير صالحة (يجب أن يبدأ بـ http:// أو https://).';
      }
    }
  } else if (field === 'username') {
    const val = String(credForm.username || '').trim();
    const nonSpaceLen = val.replace(/\s+/g, '').length;
    if (!val) {
      credErrors.username = 'اسم المستخدم أو البريد الإلكتروني مطلوب.';
    } else if (/[\r\n]/.test(val)) {
      credErrors.username = 'اسم المستخدم لا يمكن أن يحتوي على أسطر جديدة.';
    } else if (nonSpaceLen < 3) {
      credErrors.username = 'اسم المستخدم أو الإيميل يجب ألا يقل عن 3 أحرف حقيقية.';
    } else if (val.length > 255) {
      credErrors.username = 'اسم المستخدم طويل جداً (الحد الأقصى 255 حرفاً).';
    } else if (val.includes('@') && !EMAIL_REGEX.test(val)) {
      credErrors.username = 'صيغة البريد الإلكتروني غير صحيحة (مثال: name@domain.com).';
    } else {
      const targetClient = clients.value.find((c) => Number(c.id) === Number(selectedClientId.value));
      const pNorm = String(credForm.platform || '').trim().replace(/\s+/g, ' ').toLowerCase();
      const uNorm = val.toLowerCase();
      const hasDup = (targetClient?.credentials || []).some((item) => {
        if (isEditing.value && Number(item.id) === Number(editId.value)) return false;
        return String(item.platform || '').trim().toLowerCase() === pNorm
          && String(item.username || '').trim().toLowerCase() === uNorm;
      });
      credErrors.username = hasDup
        ? 'هذا الحساب (نفس المنصة ونفس اسم المستخدم) مسجل بالفعل لهذا العميل.'
        : '';
    }
  } else if (field === 'password') {
    const raw = String(credForm.password || '');
    if (!raw || raw.trim() === '') {
      credErrors.password = raw.length > 0
        ? 'كلمة المرور لا يمكن أن تتكون من مسافات فارغة فقط.'
        : 'يرجى إدخال كلمة المرور الخاصة بالحساب.';
    } else if (raw.length > 1000) {
      credErrors.password = 'كلمة المرور تتجاوز الحد الأقصى المسموح به (1000 حرف).';
    } else {
      credErrors.password = '';
    }
  } else if (field === 'two_factor_notes') {
    const val = String(credForm.two_factor_notes || '');
    if (val.trim().length > 1000) {
      credErrors.two_factor_notes = 'ملاحظات المصادقة تتجاوز الحد الأقصى المسموح به (1000 حرف).';
    } else {
      credErrors.two_factor_notes = '';
    }
  }
};

const validateAllFields = () => {
  ['platform', 'login_url', 'username', 'password', 'two_factor_notes'].forEach(validateField);
  return !Object.values(credErrors).some(Boolean);
};

// --- نظام مراقبة الخمول والقفل التلقائي ---
let inactivityTimeout = null;
const INACTIVITY_LIMIT = 10 * 60 * 1000; // 10 دقائق بالملي ثانية

const resetInactivityTimer = () => {
  if (inactivityTimeout) clearTimeout(inactivityTimeout);
  if (vaultUnlocked.value) {
    inactivityTimeout = setTimeout(() => {
      lockVault('تم قفل الخزنة تلقائياً لأسباب أمنية (عدم نشاط)');
    }, INACTIVITY_LIMIT);
  }
};

const setupActivityListeners = () => {
  window.addEventListener('mousemove', resetInactivityTimer);
  window.addEventListener('keydown', resetInactivityTimer);
  window.addEventListener('scroll', resetInactivityTimer);
  window.addEventListener('click', resetInactivityTimer);
  resetInactivityTimer();
};

const removeActivityListeners = () => {
  window.removeEventListener('mousemove', resetInactivityTimer);
  window.removeEventListener('keydown', resetInactivityTimer);
  window.removeEventListener('scroll', resetInactivityTimer);
  window.removeEventListener('click', resetInactivityTimer);
  if (inactivityTimeout) clearTimeout(inactivityTimeout);
};

// --- دالة فك التشفير ---
const decryptPayload = (encryptedBase64, ivBase64) => {
  try {
    const iv = CryptoJS.enc.Base64.parse(ivBase64);
    const decrypted = CryptoJS.AES.decrypt(encryptedBase64, SECRET_KEY, {
      iv: iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7
    });
    const decryptedText = decrypted.toString(CryptoJS.enc.Utf8);
    return JSON.parse(decryptedText);
  } catch (error) {
    console.error('فشل في فك تشفير البيانات:', error);
    return [];
  }
};

const showToast = (message) => alertService.smartToast(message);
const getInitials = (name = '') => name.trim().split(' ').slice(0, 2).map(word => word[0]).join('').toUpperCase();

const checkVaultStatus = async () => {
  if (!isManager.value) return;
  try {
    const res = await api.get('/vault/status');
    hasPin.value = res.data.has_pin;
  } catch (error) {
    showToast('خطأ في الاتصال بالخادم.');
  } finally {
    loadingStatus.value = false;
  }
};

const submitPin = async () => {
  if (pinForm.value.length !== 4) return;
  loadingAction.value = true;
  wrongPin.value = false;

  try {
    if (hasPin.value) {
      await api.post('/vault/verify-pin', { pin: pinForm.value });
      savedPin.value = pinForm.value; 
      vaultUnlocked.value = true;
      pinForm.value = '';
      setupActivityListeners(); // تفعيل مراقبة النشاط بعد الفتح
      fetchVaultClients();
      fetchVaultPlatforms();
    } else {
      await api.post('/vault/setup-pin', { pin: pinForm.value });
      showToast('تم حفظ الرقم السري بنجاح!');
      hasPin.value = true;
      pinForm.value = '';
    }
  } catch (error) {
    wrongPin.value = true;
    showToast(error.response?.data?.message || 'الرقم السري خاطئ');
    setTimeout(() => { wrongPin.value = false; pinForm.value = ''; }, 600);
  } finally {
    loadingAction.value = false;
  }
};

const getVaultConfig = () => {
  return { headers: { 'X-Vault-Pin': savedPin.value } };
};

const fetchVaultPlatforms = async () => {
  try {
    const res = await api.get('/vault/platforms');
    platforms.value = res.data?.data || [];
  } catch (error) {
    console.error('Error fetching vault platforms:', error);
  }
};

const handleCreatePlatform = async (name) => {
  creatingPlatform.value = true;
  try {
    const res = await api.post('/vault/platforms', { name }, getVaultConfig());
    const added = res.data?.data;
    if (added) {
      const exists = platforms.value.some((p) => p.name.toLowerCase() === added.name.toLowerCase());
      if (!exists) {
        platforms.value.push(added);
      }
      credForm.platform = added.name;
      showToast(res.data?.already_exists ? 'تم اختيار المنصة من القائمة.' : `تمت إضافة "${added.name}" إلى القائمة.`);
    }
  } catch (error) {
    showToast(error.response?.data?.message || 'تعذر إضافة المنصة.');
  } finally {
    creatingPlatform.value = false;
    resetInactivityTimer();
  }
};

const fetchVaultClients = async () => {
  loadingData.value = true;
  try {
    const res = await api.get('/vault/clients', getVaultConfig());
    if (res.data.encrypted) {
      clients.value = decryptPayload(res.data.payload, res.data.iv);
    } else {
      clients.value = res.data.data;
    }
  } catch (error) {
    showToast('تعذر جلب البيانات. ربما انتهت الجلسة.');
    lockVault('انتهت صلاحية الجلسة، يرجى إعادة الفتح');
  } finally {
    loadingData.value = false;
  }
};

const openCredModal = (clientId, cred = null) => {
  selectedClientId.value = clientId;
  if (platforms.value.length === 0) {
    fetchVaultPlatforms();
  }
  if (cred) {
    isEditing.value = true;
    editId.value = cred.id;
    Object.assign(credForm, { 
      platform: cred.platform, login_url: cred.login_url || '', 
      username: cred.username, password: cred.password, 
      two_factor_notes: cred.two_factor_notes || '' 
    });
  } else {
    isEditing.value = false;
    editId.value = null;
    Object.assign(credForm, { platform: '', login_url: '', username: '', password: '', two_factor_notes: '' });
  }
  clearCredErrors();
  showCredModal.value = true;
  resetInactivityTimer();
};

const closeCredModal = () => {
  showCredModal.value = false;
  clearCredErrors();
  resetInactivityTimer();
};

watch([showCredModal, activeClientId], async ([credOpen, accountsId]) => {
  document.body.classList.toggle('modal-is-open', Boolean(credOpen || accountsId));
  if (credOpen) {
    await nextTick();
    credModalCloseButton.value?.focus({ preventScroll: true });
  }
});

const saveCredential = async () => {
  if (!validateAllFields()) {
    const firstMsg = Object.values(credErrors).find(Boolean);
    showToast(firstMsg || 'يرجى مراجعة الحقول غير الصحيحة.');
    return;
  }

  const trimmedPassword = String(credForm.password || '').trim();
  if (trimmedPassword.length <= 3) {
    const lenLabel = trimmedPassword.length === 1 ? 'حرف واحد' : trimmedPassword.length === 2 ? 'حرفين' : '3 أحرف';
    const confirmedShort = await alertService.confirm({
      title: 'تأكيد كلمة المرور القصيرة',
      message: `لقد أدخلت كلمة مرور قصيرة جداً (${lenLabel} فقط). هل أنت متأكد أن ده باسورد صحيح بالفعل؟`,
      type: 'warning',
      confirmText: 'نعم، الباسورد صحيح واحفظه',
      cancelText: 'مراجعة وتعديل',
    });
    if (!confirmedShort) {
      return;
    }
  }

  const payload = {
    platform: String(credForm.platform || '').trim().replace(/\s+/g, ' '),
    login_url: String(credForm.login_url || '').trim() || null,
    username: String(credForm.username || '').trim(),
    password: String(credForm.password || ''),
    two_factor_notes: String(credForm.two_factor_notes || '').trim() || null,
  };

  loadingAction.value = true;
  try {
    if (isEditing.value) {
      await api.put(`/vault/credentials/${editId.value}`, payload, getVaultConfig());
      showToast('تم تحديث البيانات بنجاح.');
    } else {
      await api.post(`/vault/clients/${selectedClientId.value}/credentials`, payload, getVaultConfig());
      showToast('تمت إضافة الحساب بنجاح.');
    }
    closeCredModal();
    fetchVaultClients();
    fetchVaultPlatforms();
  } catch (error) {
    const apiErrors = error.response?.data?.errors;
    if (apiErrors && typeof apiErrors === 'object') {
      for (const [key, messages] of Object.entries(apiErrors)) {
        if (key in credErrors && Array.isArray(messages) && messages.length > 0) {
          credErrors[key] = messages[0];
        }
      }
    }
    showToast(error.response?.data?.message || 'حدث خطأ أثناء الحفظ.');
  } finally {
    loadingAction.value = false;
    resetInactivityTimer();
  }
};

const deleteCred = async (id) => {
  const confirmed = await alertService.confirm({
    title: 'تأكيد حذف الحساب',
    message: 'هل أنت متأكد من رغبتك في حذف بيانات هذا الحساب نهائياً من خزنة العملاء؟',
    type: 'danger',
    confirmText: 'نعم، احذف',
    cancelText: 'إلغاء'
  });
  if (!confirmed) return;

  try {
    await api.delete(`/vault/credentials/${id}`, getVaultConfig());
    showToast('تم حذف الحساب بنجاح.');
    fetchVaultClients();
  } catch (error) {
    showToast('حدث خطأ أثناء الحذف.');
  }
  resetInactivityTimer();
};

const copyToClipboard = async (text, successMsg) => {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch (err) {
    showToast('فشل النسخ التلقائي.');
  }
  resetInactivityTimer();
};

const lockVault = (msg = '') => {
  vaultUnlocked.value = false;
  activeClientId.value = null;
  savedPin.value = '';
  clients.value = [];
  clientSearch.value = '';
  removeActivityListeners();
  if (msg) showToast(msg);
};

onMounted(() => {
  checkVaultStatus();
});

onBeforeUnmount(() => {
  removeActivityListeners();
  document.body.classList.remove('modal-is-open');
});
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&display=swap');
:global(*) { box-sizing:border-box; } :global(body) { margin:0; font-family:'Cairo',sans-serif; background:#04071b; color:#edf0ff; }
.vault-page { min-height:100%; font-family:'Cairo',sans-serif; padding-bottom: 50px; }
.unauthorized { text-align: center; margin-top: 20vh; } .unauthorized .icon { font-size: 50px; margin-bottom: 15px; } .unauthorized p { color: #818cb9; }

/* شاشة القفل (Lock Screen) */
.lock-screen { display: grid; place-items: center; min-height: 80vh; }
.lock-card { background: linear-gradient(145deg,#171d52,#0d143a); border: 1px solid rgba(146,160,233,.2); border-radius: 20px; padding: 40px; text-align: center; width: 100%; max-width: 400px; box-shadow: 0 25px 70px rgba(0,0,0,.4); }
.lock-icon { width: 80px; height: 80px; background: rgba(255,196,128,.1); color: #ffc480; border-radius: 50%; display: grid; place-items: center; margin: 0 auto 20px; border: 2px solid rgba(255,196,128,.3); }
.lock-desc { color: #818cb9; font-size: 12px; margin-bottom: 25px; }
.pin-form { display: flex; flex-direction: column; gap: 20px; }
.pin-box { background: rgba(6,11,37,.6); border: 2px solid rgba(145,160,230,.3); border-radius: 12px; color: #fff; font-size: 28px; text-align: center; padding: 10px; letter-spacing: 15px; outline: none; transition: 0.3s; width: 100%; font-family: monospace; }
.pin-box:focus { border-color: #ffc480; box-shadow: 0 0 15px rgba(255,196,128,.2); }
.unlock-btn { background: linear-gradient(110deg, #ffc480, #ffaa42) !important; color: #12183f !important; font-size: 14px !important; padding: 12px !important; width: 100%; border-radius: 12px !important; border: 0; font-weight: 800; cursor: pointer; transition: transform .2s; }
.unlock-btn:hover:not(:disabled) { transform: translateY(-2px); filter: brightness(1.06); }
.unlock-btn:disabled { opacity: 0.6; cursor: wait; }

@keyframes shake { 0%, 100% { transform: translateX(0); } 20%, 60% { transform: translateX(-10px); } 40%, 80% { transform: translateX(10px); } }
.shake { animation: shake 0.5s; color: #ff678b; border-color: rgba(255,103,139,.4); background: rgba(255,103,139,.1); }

/* واجهة الخزنة */
.page-topline { display:flex; align-items:flex-end; justify-content:space-between; gap:20px; margin-bottom:30px; }
.eyebrow { font-size:10px; font-weight:700; letter-spacing:.7px; } .page-topline h2 { margin:7px 0 3px; font-size:28px; } .page-topline p { margin:0; color:#818cb9; font-size:12px; }
.secondary-btn { min-height:43px; padding:0 18px; border:1px solid rgba(143,157,226,.2); border-radius:10px; color:#aab4dc; background:transparent; font:inherit; font-size:11px; cursor:pointer; }
.lock-action-btn { color: #ff9bad !important; border-color: rgba(255,103,139,.3) !important; background: rgba(255,103,139,.08) !important; }

.clients-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 20px; }
.client-vault-card { background: rgba(15,22,61,.65); border: 1px solid rgba(137,153,226,.15); border-radius: 16px; overflow: hidden; }
.cv-header { display: flex; justify-content: space-between; align-items: center; padding: 15px 20px; background: rgba(10,16,47,.35); border-bottom: 1px solid rgba(137,153,226,.1); }
.cv-title { display: flex; align-items: center; gap: 12px; }
.cv-avatar { width: 36px; height: 36px; border-radius: 10px; background: linear-gradient(145deg, #ffc480, #ffaa42); color: #12183f; display: grid; place-items: center; font-weight: bold; font-size: 12px; }
.cv-title h3 { margin: 0; font-size: 13px; color: #fff; } .cv-count { font-size: 10px; color: #7782b0; }
.add-cred-btn { background: rgba(255,196,128,.1); border: 1px solid rgba(255,196,128,.3); color: #ffc480; border-radius: 8px; padding: 5px 10px; font-size: 10px; cursor: pointer; transition: 0.2s; font-family: inherit; } .add-cred-btn:hover { background: rgba(255,196,128,.2); }

.cv-body { padding: 15px; display: flex; flex-direction: column; gap: 12px; max-height: 400px; overflow-y: auto; }
.cred-item { background: rgba(6,11,37,.4); border: 1px solid rgba(145,160,230,.1); border-radius: 12px; padding: 12px; }
.cred-main { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px dashed rgba(145,160,230,.15); padding-bottom: 8px; }
.cred-platform { color: #fff; font-size: 12px; } 
.cred-actions { display: flex; gap: 5px; }
.icon-btn { background: transparent; border: none; cursor: pointer; font-size: 12px; padding: 3px; border-radius: 4px; } .edit-icon { color: #8fc9ff; } .delete-icon { color: #ff9bad; } .icon-btn:hover { background: rgba(255,255,255,.05); }

.cred-details { display: flex; flex-direction: column; gap: 8px; }
.data-row { display: flex; justify-content: space-between; align-items: center; font-size: 11px; }
.data-label { color: #7782b0; width: 95px; flex-shrink: 0; }
.data-val-group { display: flex; align-items: center; gap: 8px; justify-content: flex-end; flex-grow: 1; overflow: hidden; }
.data-val { color: #d9ddf5; font-family: monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; direction: ltr; }
.pwd { color: #ffc480; letter-spacing: 2px; }
.notes { font-family: 'Cairo', sans-serif; white-space: normal; text-align: left; direction: rtl; font-size: 10px; color: #aeb6d7; background: rgba(0,0,0,.2); padding: 5px; border-radius: 4px; }
.copy-btn { background: rgba(145,160,230,.1); border: 1px solid rgba(145,160,230,.2); color: #fff; border-radius: 6px; padding: 3px 6px; cursor: pointer; font-size: 10px; transition: 0.2s; font-family: inherit; flex-shrink: 0; }
.copy-pwd { background: rgba(255,196,128,.15); border-color: rgba(255,196,128,.3); color: #ffc480; } .copy-pwd:hover { background: #ffc480; color: #12183f; }
.cred-link { color: #7de8dc; text-decoration: none; background: rgba(125,232,220,.1); padding: 2px 6px; border-radius: 4px; font-size: 9px; }

/* Modal Styles */
.modal-overlay { position:fixed;   display:grid; place-items:center; padding:18px; overflow-y:auto; background:rgba(4,7,27,.85); backdrop-filter:blur(7px);        inset: 0 !important; z-index: 9999 !important; }
.modal-content { max-height:calc(100vh - 40px); overflow-y:auto; position:relative; padding:28px; border:1px solid rgba(146,160,233,.2); border-radius:20px; background:linear-gradient(145deg,#171d52,#0d143a); box-shadow:0 25px 70px rgba(0,0,0,.4); width: 100%; }
.modal-close { position:absolute; top:12px; left:16px; border:0; color:#8994c2; background:transparent; font-size:25px; cursor:pointer; }
.modal-icon { width:42px; height:42px; display:grid; place-items:center; margin-bottom:12px; border-radius:12px; font-size:21px; }
.modal-content h3 { margin:7px 0 2px; font-size:21px; color:#fff; }
.form-group { margin-bottom:13px; } .form-group label { display:block; margin-bottom:6px; color:#b8c0e2; font-size:10px; }
.form-group input, .form-group textarea { width:100%; min-height:42px; padding:10px 11px; border:1px solid rgba(145,160,230,.2); border-radius:9px; outline:0; color:#eef0ff; background:rgba(6,11,37,.46); font:inherit; font-size:11px; }
.form-group input:focus, .form-group textarea:focus { border-color:#ffc480; box-shadow:0 0 0 3px rgba(255,196,128,.08); }
.modal-actions { display:flex; justify-content:flex-start; gap:9px; }
.primary-btn { display:inline-flex; align-items:center; justify-content:center; gap:7px; min-height:43px; padding:0 17px; border:0; border-radius:11px; font:inherit; font-size:11px; font-weight:800; cursor:pointer; transition:.2s; }
.primary-btn:hover:not(:disabled) { transform:translateY(-2px); filter:brightness(1.06); } .primary-btn:disabled { opacity:.6; cursor:wait; }
.state-cell { text-align:center; padding: 40px; color: #7d89b6; } .spinner { display:inline-block; width:15px; height:15px; margin-left:7px; vertical-align:middle; border:2px solid rgba(125,232,220,.25); border-top-color:#7de8dc; border-radius:50%; animation:spin .7s linear infinite; } @keyframes spin { to { transform:rotate(360deg); } }
.toast-message { position:fixed; left:25px; bottom:25px; z-index:200; padding:12px 17px; border:1px solid rgba(255,196,128,.22); border-radius:10px; color:#ffc480; background:#182552; box-shadow:0 12px 30px rgba(0,0,0,.3); font-size:11px; } .toast-enter-active,.toast-leave-active { transition:.25s; } .toast-enter-from,.toast-leave-to { opacity:0; transform:translateY(10px); }
.mt-2 { margin-top: 15px; } .mt-3 { margin-top: 20px; }
@media (max-width:720px) { .page-topline { flex-direction: column; align-items: flex-start; } .lock-action-btn { width: 100%; } .clients-grid { grid-template-columns: 1fr; } }
</style>

<style scoped>
:global(body.modal-is-open) { overflow: hidden; }

/* Readability and proportional typography */
.vault-page { min-width: 0; }
.page-topline > div { min-width: 0; }
.eyebrow { display: inline-block; font-size: 12px !important; line-height: 1.5; letter-spacing: .35px; }
.page-topline h2 { font-size: clamp(26px, 2.5vw, 32px) !important; line-height: 1.25; font-weight: 800; }
.page-topline p { font-size: 14px !important; line-height: 1.7; }
.primary-btn, .secondary-btn { min-height: 48px; padding-inline: 19px; font-size: 14px !important; }

/* Lock screen */
.lock-screen { min-height: min(80vh, 720px); padding: 24px 0; }
.lock-card { width: min(440px, 100%); padding: clamp(26px, 5vw, 42px); }
.lock-card h2 { margin: 0 0 10px; color: #f5f6ff; font-size: clamp(22px, 4vw, 28px); line-height: 1.35; }
.lock-card > p, .lock-desc { font-size: 14px !important; line-height: 1.7; }
.lock-icon { width: 88px; height: 88px; margin-bottom: 22px; }
.pin-form { gap: 22px; }
.pin-box { min-height: 58px; padding: 10px 14px; font-size: 30px; letter-spacing: 12px; }
.unlock-btn { min-height: 50px; font-size: 15px !important; }

/* Vault search bar & compact summary cards */
.vault-search-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.vault-search-input-wrap {
  position: relative;
  flex: 1;
  min-width: min(100%, 280px);
  display: flex;
  align-items: center;
  color: #8995c1;
}

.vault-search-input-wrap svg {
  position: absolute;
  right: 14px;
  pointer-events: none;
}

.vault-search-input-wrap input {
  width: 100%;
  min-height: 46px;
  padding: 10px 42px 10px 38px;
  border: 1px solid rgba(145, 160, 230, 0.22);
  border-radius: 12px;
  background: rgba(15, 22, 61, 0.72);
  color: #eef0ff;
  font-family: inherit;
  font-size: 14px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.vault-search-input-wrap input:focus {
  border-color: #ffc480;
  box-shadow: 0 0 0 3px rgba(255, 196, 128, 0.08);
}

.vault-search-clear {
  position: absolute;
  left: 10px;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 50%;
  background: rgba(145, 160, 230, 0.16);
  color: #dbe2ff;
  font-size: 16px;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.vault-clients-total {
  font-size: 13px;
  font-weight: 700;
  color: #ffc480;
  background: rgba(255, 196, 128, 0.1);
  border: 1px solid rgba(255, 196, 128, 0.25);
  padding: 8px 14px;
  border-radius: 999px;
}

.clients-grid {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: 20px;
}

.client-vault-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.client-vault-card:hover {
  border-color: rgba(255, 196, 128, 0.35);
  transform: translateY(-2px);
}

.cv-header { gap: 12px; padding: 17px 20px; }
.cv-title { min-width: 0; }
.cv-title > div:last-child { min-width: 0; }
.cv-title h3 { overflow: hidden; font-size: 16px !important; line-height: 1.45; text-overflow: ellipsis; white-space: nowrap; }
.cv-count { font-size: 12px !important; line-height: 1.5; }
.cv-avatar { width: 46px; height: 46px; flex: 0 0 46px; font-size: 14px; }
.add-cred-btn { min-height: 40px; flex: 0 0 auto; padding: 0 12px; font-size: 13px !important; font-weight: 700; }

.cv-summary-body {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  cursor: pointer;
}

.cv-mini-contact {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  font-size: 12px;
  color: #9ba7d8;
}

.cv-platforms-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cv-platform-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 10px 5px 6px;
  border-radius: 10px;
  background: rgba(6, 11, 37, 0.65);
  border: 1px solid rgba(145, 160, 230, 0.16);
  color: #e4e8ff;
  font-size: 12px;
  font-weight: 600;
  max-width: 100%;
}

.cv-platform-chip span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cv-more-chip {
  display: inline-flex;
  align-items: center;
  padding: 5px 11px;
  border-radius: 10px;
  background: rgba(255, 196, 128, 0.12);
  border: 1px dashed rgba(255, 196, 128, 0.38);
  color: #ffc480;
  font-size: 12px;
  font-weight: 700;
}

.cv-empty-summary {
  padding: 14px;
  border-radius: 10px;
  background: rgba(6, 11, 37, 0.35);
  border: 1px dashed rgba(145, 160, 230, 0.16);
  color: #818cb9;
  font-size: 13px;
  text-align: center;
}

.cv-card-footer {
  padding: 12px 20px 18px;
  border-top: 1px solid rgba(137, 153, 226, 0.1);
}

.open-vault-modal-btn {
  width: 100%;
  min-height: 44px;
  border: 1px solid rgba(255, 196, 128, 0.32);
  border-radius: 11px;
  background: rgba(255, 196, 128, 0.1);
  color: #ffc480;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: background 0.16s ease, color 0.16s ease;
}

.open-vault-modal-btn:hover {
  background: linear-gradient(110deg, #ffc480, #ffaa42);
  color: #12183f;
}

/* Credential modal */
.modal-overlay { padding: 20px;        inset: 0 !important; z-index: 9999 !important; }
.modal-content { max-height: calc(100dvh - 40px); padding: 30px; }
.cred-modal { width: min(500px, 100%) !important; }
.modal-content h3 { font-size: 24px !important; line-height: 1.35; }
.form-group { margin-bottom: 18px; }
.form-group label { margin-bottom: 8px; color: #c7cde8; font-size: 14px !important; line-height: 1.5; }
.form-group input, .form-group textarea { min-height: 48px; padding: 10px 13px; font-size: 14px !important; line-height: 1.6; }
.form-group textarea { min-height: 110px; }
.req-star { color: #ff678b; font-weight: 700; }
.input-invalid { border-color: rgba(255, 103, 139, 0.85) !important; box-shadow: 0 0 0 3px rgba(255, 103, 139, 0.14) !important; }
.input-warning { border-color: rgba(255, 196, 128, 0.8) !important; box-shadow: 0 0 0 3px rgba(255, 196, 128, 0.14) !important; }
.field-error { margin: 6px 0 0; font-size: 12px; color: #ff8fa4; font-weight: 600; line-height: 1.5; }
.field-warning { margin: 6px 0 0; font-size: 12px; color: #ffc480; font-weight: 600; line-height: 1.5; background: rgba(255, 196, 128, 0.08); border: 1px solid rgba(255, 196, 128, 0.25); border-radius: 7px; padding: 6px 10px; }
.label-with-counter { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
.label-with-counter label { margin-bottom: 0 !important; }
.char-counter { font-size: 11px; color: #8995c1; font-family: monospace; }
.char-counter.over-limit { color: #ff8fa4; font-weight: 700; }
.modal-close { width: 44px; height: 44px; display: grid; place-items: center; padding: 0; font-size: 28px; }
.modal-actions { gap: 10px; }

.state-cell { min-height: 120px; display: grid; place-items: center; padding: 32px 20px; color: #9aa5d0; font-size: 14px !important; line-height: 1.6; }
.toast-message { max-width: min(420px, calc(100vw - 40px)); padding: 14px 18px; font-size: 14px !important; line-height: 1.6; }

.modal-close:focus-visible, button:focus-visible, a:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid #ffc480; outline-offset: 2px; }

@media (max-width: 720px) {
  .page-topline { align-items: stretch; flex-direction: column; gap: 18px; }
  .lock-screen { min-height: 72vh; padding: 14px 0; }
  .lock-card { padding: 26px 18px; }
  .page-topline .lock-action-btn { width: 100%; }
  .cv-header { align-items: flex-start; flex-direction: column; }
  .cv-title { width: 100%; }
  .add-cred-btn { width: 100%; }
  .data-row { flex-direction: column; gap: 6px; }
  .data-label { width: auto; flex-basis: auto; }
  .data-val-group { width: 100%; justify-content: flex-start; }
  .modal-overlay { padding: 12px;        inset: 0 !important; z-index: 9999 !important; }
  .modal-content { max-height: calc(100dvh - 24px); padding: 25px 18px 20px; border-radius: 16px; }
  .modal-actions { flex-direction: column-reverse; }
  .modal-actions .primary-btn, .modal-actions .secondary-btn { width: 100%; }
  .flex-upload-group { align-items: stretch; flex-direction: column; }
}

@media (max-width: 390px) {
  .lock-card { padding-inline: 14px; }
  .pin-box { font-size: 26px; letter-spacing: 9px; }
  .cv-body { padding: 12px; }
  .cred-item { padding: 12px; }
  .modal-content { padding-inline: 15px; }
}

@media (prefers-reduced-motion: reduce) {
  .unlock-btn, .add-cred-btn, .icon-btn, .toast-enter-active, .toast-leave-active { transition: none !important; }
  .shake { animation: none; }
  .spinner { animation-duration: 1.5s; }
}
</style>