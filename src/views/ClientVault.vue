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

        <!-- وضع إعادة تعيين الـ PIN باستخدام كلمة المرور + كود الاسترداد -->
        <div v-else-if="showResetPinForm" class="reset-pin-panel">
          <p class="lock-desc">أدخل كلمة مرور حسابك وأحد أكواد الاسترداد لتعيين رمز PIN جديد</p>

          <div v-if="!recoveryMeta.has_recovery_codes" class="reset-no-codes-alert">
            لا توجد أكواد استرداد مفعّلة لهذا الحساب حالياً. يرجى فتح الخزنة بالرمز الحالي ثم توليد أكواد استرداد من إعدادات أمان الخزنة.
          </div>

          <form v-else class="reset-pin-form" novalidate @submit.prevent="submitResetPin">
            <div class="form-group">
              <label>كلمة مرور حسابك الحالية <span class="req-star">*</span></label>
              <input
                v-model="resetForm.current_password"
                type="password"
                autocomplete="current-password"
                placeholder="أدخل كلمة مرور تسجيل الدخول"
                :class="{ 'input-invalid': Boolean(resetErrors.current_password) }"
                @input="resetErrors.current_password = ''"
              />
              <p v-if="resetErrors.current_password" class="field-error">{{ resetErrors.current_password }}</p>
            </div>

            <div class="form-group">
              <label>كود الاسترداد (يُستخدم لمرة واحدة) <span class="req-star">*</span></label>
              <input
                v-model="resetForm.recovery_code"
                type="text"
                dir="ltr"
                style="text-align:left; font-family:monospace; text-transform:uppercase;"
                placeholder="OCTO-XXXX-XXXX"
                :class="{ 'input-invalid': Boolean(resetErrors.recovery_code) }"
                @input="resetErrors.recovery_code = ''"
              />
              <p v-if="resetErrors.recovery_code" class="field-error">{{ resetErrors.recovery_code }}</p>
            </div>

            <div class="dual-fields-row">
              <div class="form-group">
                <label>الـ PIN الجديد (4 أرقام) <span class="req-star">*</span></label>
                <input
                  v-model="resetForm.new_pin"
                  type="password"
                  inputmode="numeric"
                  maxlength="4"
                  placeholder="••••"
                  dir="ltr"
                  :class="{ 'input-invalid': Boolean(resetErrors.new_pin) }"
                  @input="resetForm.new_pin = resetForm.new_pin.replace(/[^0-9]/g, ''); resetErrors.new_pin = ''"
                />
                <p v-if="resetErrors.new_pin" class="field-error">{{ resetErrors.new_pin }}</p>
              </div>

              <div class="form-group">
                <label>تأكيد الـ PIN الجديد <span class="req-star">*</span></label>
                <input
                  v-model="resetForm.new_pin_confirmation"
                  type="password"
                  inputmode="numeric"
                  maxlength="4"
                  placeholder="••••"
                  dir="ltr"
                  :class="{ 'input-invalid': Boolean(resetErrors.new_pin_confirmation) }"
                  @input="resetForm.new_pin_confirmation = resetForm.new_pin_confirmation.replace(/[^0-9]/g, ''); resetErrors.new_pin_confirmation = ''"
                />
                <p v-if="resetErrors.new_pin_confirmation" class="field-error">{{ resetErrors.new_pin_confirmation }}</p>
              </div>
            </div>

            <button type="submit" class="primary-btn unlock-btn" :disabled="loadingReset">
              {{ loadingReset ? 'جارٍ التحقق وإعادة التعيين...' : 'تأكيد إعادة تعيين الـ PIN 🔐' }}
            </button>
          </form>

          <button type="button" class="forgot-pin-link mt-2" @click="closeResetPinPanel">
            → العودة لإدخال رمز الـ PIN
          </button>
        </div>

        <!-- الوضع القياسي: إدخال أو تعيين الـ PIN -->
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

          <button
            v-if="hasPin"
            type="button"
            class="forgot-pin-link"
            @click="openResetPinPanel"
          >
            نسيت رمز الـ PIN؟ إعادة تعيين بكود الاسترداد
          </button>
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
        <div class="topline-actions">
          <button
            v-if="totalCredentialsCount > 0"
            type="button"
            class="export-all-btn"
            :disabled="exportingExcel"
            @click="exportAllClients"
          >
            <svg class="btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <path d="M12 18v-6" />
              <path d="m9 15 3 3 3-3" />
            </svg>
            <span>{{ exportingExcel ? 'جارٍ التجهيز...' : 'تصدير الكل (Excel)' }}</span>
          </button>

          <button
            v-if="clientsWithCredentials.length > 0"
            type="button"
            class="select-mode-btn"
            :class="{ active: selectionMode }"
            @click="toggleSelectionMode"
          >
            <span>{{ selectionMode ? 'إلغاء تحديد العملاء' : 'تحديد عملاء للتصدير' }}</span>
          </button>

          <button
            type="button"
            class="security-settings-btn"
            title="تغيير رمز الـ PIN وأكواد الاسترداد"
            @click="openSecurityModal('change')"
          >
            ⚙️ أمان الـ PIN
          </button>

          <button class="secondary-btn lock-action-btn" type="button" @click="() => lockVault('تم قفل الخزنة يدوياً')">
            قفل الخزنة 🔒
          </button>
        </div>
      </div>

      <!-- تنبيه إذا لم يتم توليد أكواد استرداد بعد أو قاربت على النفاد -->
      <div
        v-if="!recoveryMeta.has_recovery_codes || recoveryMeta.recovery_codes_remaining <= 2"
        class="vault-recovery-banner"
      >
        <div>
          <strong>
            {{
              !recoveryMeta.has_recovery_codes
                ? '⚠️ تنبيه أمني: لا توجد أكواد استرداد مفعلة للخزنة حتى الآن!'
                : `⚠️ متبقي ${recoveryMeta.recovery_codes_remaining} فقط من أكواد استرداد الخزنة.`
            }}
          </strong>
          <span>
            {{
              !recoveryMeta.has_recovery_codes
                ? 'ولّد أكواد الاسترداد الاحتياطية الآن حتى تتمكن من استعادة الـ PIN إذا نسيته مستقبلاً.'
                : 'يُنصح بتجديد مجموعة أكواد استرداد جديدة وحفظها.'
            }}
          </span>
        </div>
        <button type="button" class="banner-action-btn" @click="openSecurityModal('recovery')">
          {{ !recoveryMeta.has_recovery_codes ? 'توليد أكواد الاسترداد الآن' : 'تجديد الأكواد' }}
        </button>
      </div>

      <!-- شريط التحديد المتعدد لتصدير مجموعة عملاء -->
      <div v-if="selectionMode" class="selection-toolbar">
        <div class="selection-summary">
          <strong>تم تحديد {{ selectedClientIds.length }} عميل</strong>
          <span>({{ selectedClientsCredsCount }} حساب للتصدير)</span>
        </div>
        <div class="selection-actions">
          <button type="button" class="sel-tool-btn" @click="selectAllFilteredClients">
            تحديد الكل ({{ filteredExportableClients.length }})
          </button>
          <button
            v-if="selectedClientIds.length > 0"
            type="button"
            class="sel-tool-btn"
            @click="selectedClientIds = []"
          >
            مسح التحديد
          </button>
          <button
            type="button"
            class="sel-export-btn"
            :disabled="selectedClientIds.length === 0 || exportingExcel"
            @click="exportSelectedClients"
          >
            {{ exportingExcel ? 'جارٍ التصدير...' : `تصدير المحدد (${selectedClientIds.length}) Excel` }}
          </button>
        </div>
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
        <div
          v-for="client in filteredClients"
          :key="client.id"
          class="client-vault-card"
          :class="{
            'is-selectable': selectionMode && (client.credentials?.length || 0) > 0,
            'is-selected': selectionMode && isClientSelected(client.id),
          }"
        >
          <div class="cv-header">
            <div class="cv-title">
              <label
                v-if="selectionMode"
                class="card-select-check"
                :title="(client.credentials?.length || 0) > 0 ? 'تحديد العميل للتصدير' : 'لا توجد حسابات مسجلة لهذا العميل'"
                @click.stop
              >
                <input
                  type="checkbox"
                  :checked="isClientSelected(client.id)"
                  :disabled="(client.credentials?.length || 0) === 0"
                  @change="toggleClientSelection(client)"
                />
              </label>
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

          <div
            class="cv-summary-body"
            @click="selectionMode && (client.credentials?.length || 0) > 0 ? toggleClientSelection(client) : openClientAccountsModal(client.id)"
          >
            <div v-if="extractFirstPhone(client) || extractFirstEmail(client)" class="cv-mini-contact">
              <span v-if="extractFirstPhone(client)" dir="ltr">📞 {{ extractFirstPhone(client) }}</span>
              <span v-if="extractFirstEmail(client)" dir="ltr">✉️ {{ extractFirstEmail(client) }}</span>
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
            <button
              v-if="(client.credentials?.length || 0) > 0"
              type="button"
              class="export-client-mini-btn"
              :disabled="exportingExcel"
              title="تصدير جميع حسابات هذا العميل إلى ملف Excel"
              @click="exportSingleClient(client)"
            >
              <svg class="btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 3v12" />
                <path d="m7 10 5 5 5-5" />
                <path d="M5 21h14" />
              </svg>
              <span>Excel</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- مودال حسابات العميل الكاملة بلوجهات المنصات وتفاصيله الشخصية -->
    <ClientAccountsModal
      :client="activeModalClient"
      :vault-pin="savedPin"
      @close="closeClientAccountsModal"
      @add="openCredModal"
      @edit="openCredModal"
      @archive="archiveCred"
      @delete="deleteCred"
      @copy="copyToClipboard"
      @exported="resetInactivityTimer"
    />

    <!-- Modal إضافة/تعديل حساب -->
    
    <Teleport to="body">
      <div v-if="showCredModal" class="modal-overlay" role="presentation" @click.self="closeCredModal">
      <div ref="credModalContent" class="modal-content cred-modal" role="dialog" tabindex="-1" @keydown.esc="closeCredModal" style="width: min(540px, 100%) !important;">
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
              @update:modelValue="onPlatformChange"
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

          <div class="identity-pair-box">
            <div class="identity-pair-hint">
              بيانات الدخول: أدخل <strong>البريد الإلكتروني</strong> أو <strong>اسم المستخدم</strong> (أحدهما مطلوب، والآخر اختياري)
            </div>

            <div class="form-group">
              <label>
                البريد الإلكتروني (الإيميل)
                <span v-if="!hasUsernameInput" class="req-star">*</span>
                <span v-else class="opt-tag">(اختياري)</span>
              </label>
              <input
                v-model="credForm.email"
                type="email"
                dir="ltr"
                style="text-align:left;"
                placeholder="example@domain.com"
                :class="{ 'input-invalid': Boolean(credErrors.email) }"
                @blur="validateIdentityPair('email')"
                @input="onIdentityInput('email')"
              />
              <p v-if="credErrors.email" class="field-error">{{ credErrors.email }}</p>
            </div>

            <div class="form-group mb-0">
              <label>
                اسم المستخدم (Username)
                <span v-if="!hasEmailInput" class="req-star">*</span>
                <span v-else class="opt-tag">(اختياري)</span>
              </label>
              <input
                v-model="credForm.username"
                type="text"
                dir="ltr"
                style="text-align:left;"
                placeholder="@username أو account_name"
                :class="{ 'input-invalid': Boolean(credErrors.username) }"
                @blur="validateIdentityPair('username')"
                @input="onIdentityInput('username')"
              />
              <p v-if="credErrors.username" class="field-error">{{ credErrors.username }}</p>
            </div>
          </div>

          <div class="dual-fields-row">
            <div class="form-group">
              <label>رقم الهاتف المربوط بالحساب <span class="opt-tag">(اختياري)</span></label>
              <input
                v-model="credForm.phone"
                type="tel"
                dir="ltr"
                style="text-align:left;"
                placeholder="+20 101 234 5678"
                :class="{ 'input-invalid': Boolean(credErrors.phone) }"
                @blur="validateField('phone')"
                @input="credErrors.phone && validateField('phone')"
              />
              <p v-if="credErrors.phone" class="field-error">{{ credErrors.phone }}</p>
            </div>

            <div class="form-group">
              <label>الإيميل البديل (الاسترداد) <span class="opt-tag">(اختياري)</span></label>
              <input
                v-model="credForm.backup_email"
                type="email"
                dir="ltr"
                style="text-align:left;"
                placeholder="recovery@domain.com"
                :class="{ 'input-invalid': Boolean(credErrors.backup_email) }"
                @blur="validateField('backup_email')"
                @input="credErrors.backup_email && validateField('backup_email')"
              />
              <p v-if="credErrors.backup_email" class="field-error">{{ credErrors.backup_email }}</p>
            </div>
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
    <!-- نافذة إعدادات أمان الـ PIN وتجديد أكواد الاسترداد -->
    <VaultSecurityModal
      :show="showSecurityModal"
      :initial-tab="securityModalTab"
      :recovery-meta="recoveryMeta"
      @close="showSecurityModal = false"
      @pin-changed="onPinChanged"
      @codes-regenerated="onCodesRegenerated"
    />

    <!-- نافذة عرض وحفظ أكواد الاسترداد لمرة واحدة -->
    <VaultRecoveryCodesModal
      :show="recoveryCodesModal.show"
      :codes="recoveryCodesModal.codes"
      :title="recoveryCodesModal.title"
      :subtitle="recoveryCodesModal.subtitle"
      @close="recoveryCodesModal.show = false"
    />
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
import VaultRecoveryCodesModal from '@/components/VaultRecoveryCodesModal.vue';
import VaultSecurityModal from '@/components/VaultSecurityModal.vue';
import alertService from '@/services/alertService';
import { extractContactList, extractFirstEmail, extractFirstPhone } from '@/utils/contactFormat';
import { downloadVaultExcel, extractBlobApiError } from '@/utils/vaultExport';
import { useQuickArchive } from '@/modules/archive/composables/useQuickArchive';

const { archiveItem: quickArchive } = useQuickArchive();

// إعداد مفتاح التشفير (يجب أن يطابق الباك إند تماماً)
const SECRET_KEY = CryptoJS.enc.Utf8.parse('OctoSpaceSecureVaultKey2026!@#$*');

const userRole = ref(localStorage.getItem('role') || 'employee'); 
const isManager = ref(userRole.value === 'manager');

const hasPin = ref(false);
const vaultUnlocked = ref(false);
const pinForm = ref('');
const savedPin = ref('');
const wrongPin = ref(false);
const showResetPinForm = ref(false);
const loadingReset = ref(false);
const showSecurityModal = ref(false);
const securityModalTab = ref('change');
const recoveryMeta = reactive({
  has_recovery_codes: false,
  recovery_codes_remaining: 0,
  vault_pin_updated_at: null,
  recovery_codes_generated_at: null,
});
const recoveryCodesModal = reactive({
  show: false,
  codes: [],
  title: '',
  subtitle: '',
});
const resetForm = reactive({
  current_password: '',
  recovery_code: '',
  new_pin: '',
  new_pin_confirmation: '',
});
const resetErrors = reactive({
  current_password: '',
  recovery_code: '',
  new_pin: '',
  new_pin_confirmation: '',
});

const clients = ref([]);
const clientSearch = ref('');
const activeClientId = ref(null);
const platforms = ref([]);
const creatingPlatform = ref(false);
const loadingStatus = ref(true);
const loadingAction = ref(false);
const loadingData = ref(false);
const exportingExcel = ref(false);
const selectionMode = ref(false);
const selectedClientIds = ref([]);
const credModalCloseButton = ref(null);

const showCredModal = ref(false);
const isEditing = ref(false);
const editId = ref(null);
const selectedClientId = ref(null);
const credForm = reactive({
  platform: '',
  login_url: '',
  email: '',
  username: '',
  backup_email: '',
  phone: '',
  password: '',
  two_factor_notes: '',
})
const credErrors = reactive({
  platform: '',
  login_url: '',
  email: '',
  username: '',
  backup_email: '',
  phone: '',
  password: '',
  two_factor_notes: '',
})

const PLATFORM_REGEX = /^[\p{L}\p{N}][\p{L}\p{N}\s._\-/&()+]+$/u;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_REGEX = /^[+\d][\d\s\-().]*$/;

const hasEmailInput = computed(() => String(credForm.email || '').trim().length > 0);
const hasUsernameInput = computed(() => String(credForm.username || '').trim().length > 0);

const activeModalClient = computed(() => {
  if (!activeClientId.value) return null;
  return clients.value.find((c) => Number(c.id) === Number(activeClientId.value)) || null;
});

const clientsWithCredentials = computed(() =>
  clients.value.filter((c) => (c.credentials?.length || 0) > 0),
);

const totalCredentialsCount = computed(() =>
  clients.value.reduce((sum, c) => sum + (c.credentials?.length || 0), 0),
);

const filteredClients = computed(() => {
  const q = clientSearch.value.trim().toLowerCase();
  if (!q) return clients.value;
  return clients.value.filter((client) => {
    const nameMatch = String(client.name || '').toLowerCase().includes(q);
    const phoneMatch = extractContactList(client.phones, ['number', 'phone', 'value']).some((p) => p.toLowerCase().includes(q));
    const emailMatch = extractContactList(client.emails, ['email', 'address', 'value']).some((e) => e.toLowerCase().includes(q));
    const credMatch = Array.isArray(client.credentials) && client.credentials.some(
      (c) => String(c.platform || '').toLowerCase().includes(q)
        || String(c.email || '').toLowerCase().includes(q)
        || String(c.username || '').toLowerCase().includes(q)
        || String(c.backup_email || '').toLowerCase().includes(q)
        || String(c.phone || '').toLowerCase().includes(q),
    );
    return nameMatch || phoneMatch || emailMatch || credMatch;
  });
});

const filteredExportableClients = computed(() =>
  filteredClients.value.filter((c) => (c.credentials?.length || 0) > 0),
);

const selectedClientsCredsCount = computed(() => {
  const idSet = new Set(selectedClientIds.value.map(Number));
  return clients.value
    .filter((c) => idSet.has(Number(c.id)))
    .reduce((sum, c) => sum + (c.credentials?.length || 0), 0);
});

const isClientSelected = (clientId) => selectedClientIds.value.includes(Number(clientId));

const toggleSelectionMode = () => {
  selectionMode.value = !selectionMode.value;
  selectedClientIds.value = [];
  resetInactivityTimer();
};

const toggleClientSelection = (client) => {
  if (!client || (client.credentials?.length || 0) === 0) return;
  const id = Number(client.id);
  if (selectedClientIds.value.includes(id)) {
    selectedClientIds.value = selectedClientIds.value.filter((item) => item !== id);
  } else {
    selectedClientIds.value = [...selectedClientIds.value, id];
  }
  resetInactivityTimer();
};

const selectAllFilteredClients = () => {
  selectedClientIds.value = filteredExportableClients.value.map((c) => Number(c.id));
  resetInactivityTimer();
};

const runVaultExport = async (payload, successMessage) => {
  if (exportingExcel.value) return;
  exportingExcel.value = true;
  try {
    await downloadVaultExcel(payload, savedPin.value);
    showToast(successMessage);
  } catch (error) {
    const msg = await extractBlobApiError(error);
    showToast(msg);
  } finally {
    exportingExcel.value = false;
    resetInactivityTimer();
  }
};

const exportAllClients = () =>
  runVaultExport({ scope: 'all' }, 'تم تصدير جميع حسابات العملاء في ملف Excel بنجاح.');

const exportSingleClient = (client) => {
  if (!client || (client.credentials?.length || 0) === 0) {
    showToast('لا توجد حسابات مسجلة لهذا العميل لتصديرها.');
    return;
  }
  runVaultExport(
    { scope: 'clients', client_ids: [Number(client.id)] },
    `تم تصدير حسابات العميل (${client.name}) بنجاح.`,
  );
};

const exportSelectedClients = () => {
  if (selectedClientIds.value.length === 0) {
    showToast('يرجى تحديد عميل واحد على الأقل.');
    return;
  }
  runVaultExport(
    { scope: 'clients', client_ids: selectedClientIds.value },
    `تم تصدير حسابات (${selectedClientIds.value.length}) عميل في ملف Excel بنجاح.`,
  );
};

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
  credErrors.email = '';
  credErrors.username = '';
  credErrors.backup_email = '';
  credErrors.phone = '';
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
  const emailVal = String(credForm.email || '').trim();
  const usernameVal = String(credForm.username || '').trim();
  const targetClient = clients.value.find((c) => Number(c.id) === Number(selectedClientId.value));
  const pNorm = String(credForm.platform || '').trim().replace(/\s+/g, ' ').toLowerCase();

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
  } else if (field === 'email') {
    if (!emailVal) {
      credErrors.email = !usernameVal
        ? 'يرجى إدخال البريد الإلكتروني أو اسم المستخدم على الأقل.'
        : '';
    } else if (/\s/.test(emailVal) || !EMAIL_REGEX.test(emailVal)) {
      credErrors.email = 'صيغة البريد الإلكتروني غير صحيحة (مثال: name@domain.com).';
    } else if (emailVal.length > 255) {
      credErrors.email = 'البريد الإلكتروني طويل جداً (الحد الأقصى 255 حرفاً).';
    } else {
      const eNorm = emailVal.toLowerCase();
      const hasDup = (targetClient?.credentials || []).some((item) => {
        if (isEditing.value && Number(item.id) === Number(editId.value)) return false;
        return String(item.platform || '').trim().toLowerCase() === pNorm
          && String(item.email || '').trim().toLowerCase() === eNorm;
      });
      credErrors.email = hasDup
        ? 'هذا البريد الإلكتروني مسجل بالفعل على نفس المنصة لهذا العميل.'
        : '';
    }
  } else if (field === 'username') {
    const nonSpaceLen = usernameVal.replace(/\s+/g, '').length;
    if (!usernameVal) {
      credErrors.username = !emailVal
        ? 'يرجى إدخال اسم المستخدم أو البريد الإلكتروني على الأقل.'
        : '';
    } else if (/[\r\n]/.test(usernameVal)) {
      credErrors.username = 'اسم المستخدم لا يمكن أن يحتوي على أسطر جديدة.';
    } else if (nonSpaceLen < 2) {
      credErrors.username = 'اسم المستخدم يجب أن يحتوي على حرفين حقيقيين على الأقل.';
    } else if (usernameVal.length > 255) {
      credErrors.username = 'اسم المستخدم طويل جداً (الحد الأقصى 255 حرفاً).';
    } else if (usernameVal.includes('@') && !EMAIL_REGEX.test(usernameVal)) {
      credErrors.username = 'صيغة البريد الإلكتروني غير صحيحة (مثال: name@domain.com).';
    } else {
      const uNorm = usernameVal.toLowerCase();
      const hasDup = (targetClient?.credentials || []).some((item) => {
        if (isEditing.value && Number(item.id) === Number(editId.value)) return false;
        return String(item.platform || '').trim().toLowerCase() === pNorm
          && String(item.username || '').trim().toLowerCase() === uNorm;
      });
      credErrors.username = hasDup
        ? 'اسم المستخدم هذا مسجل بالفعل على نفس المنصة لهذا العميل.'
        : '';
    }
  } else if (field === 'backup_email') {
    const val = String(credForm.backup_email || '').trim();
    if (!val) {
      credErrors.backup_email = '';
    } else if (val.length > 255) {
      credErrors.backup_email = 'الإيميل البديل طويل جداً (الحد الأقصى 255 حرفاً).';
    } else if (/\s/.test(val) || !EMAIL_REGEX.test(val)) {
      credErrors.backup_email = 'صيغة الإيميل البديل غير صحيحة (مثال: recovery@domain.com).';
    } else if (emailVal && val.toLowerCase() === emailVal.toLowerCase()) {
      credErrors.backup_email = 'الإيميل البديل لا يمكن أن يكون مطابقاً للبريد الإلكتروني الأساسي.';
    } else {
      credErrors.backup_email = '';
    }
  } else if (field === 'phone') {
    const val = String(credForm.phone || '').trim().replace(/\s+/g, ' ');
    const digitsOnly = val.replace(/\D/g, '');
    if (!val) {
      credErrors.phone = '';
    } else if (val.length > 30) {
      credErrors.phone = 'رقم الهاتف طويل جداً (الحد الأقصى 30 حرفاً).';
    } else if (!PHONE_CHARS_REGEX.test(val) || digitsOnly.length < 7 || digitsOnly.length > 20) {
      credErrors.phone = 'رقم الهاتف غير صالح (يجب أن يحتوي على 7 إلى 20 رقماً دون أحرف).';
    } else {
      credErrors.phone = '';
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

const validateIdentityPair = (primaryField) => {
  validateField(primaryField);
  const sibling = primaryField === 'email' ? 'username' : 'email';
  if (credErrors[sibling] || !credForm[sibling]) {
    validateField(sibling);
  }
  if (primaryField === 'email' && (credErrors.backup_email || credForm.backup_email)) {
    validateField('backup_email');
  }
};

const onIdentityInput = (field) => {
  const sibling = field === 'email' ? 'username' : 'email';
  if (credErrors[field] || credErrors[sibling]) {
    validateIdentityPair(field);
  } else if (field === 'email' && (credErrors.backup_email || credForm.backup_email)) {
    validateField('backup_email');
  }
};

const onPlatformChange = () => {
  validateField('platform');
  if (credForm.email || credErrors.email) validateField('email');
  if (credForm.username || credErrors.username) validateField('username');
};

const validateAllFields = () => {
  ['platform', 'login_url', 'email', 'username', 'backup_email', 'phone', 'password', 'two_factor_notes'].forEach(validateField);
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
    hasPin.value = Boolean(res.data?.has_pin);
    recoveryMeta.has_recovery_codes = Boolean(res.data?.has_recovery_codes);
    recoveryMeta.recovery_codes_remaining = Number(res.data?.recovery_codes_remaining || 0);
    recoveryMeta.vault_pin_updated_at = res.data?.vault_pin_updated_at || null;
    recoveryMeta.recovery_codes_generated_at = res.data?.recovery_codes_generated_at || null;
  } catch (error) {
    showToast('خطأ في الاتصال بالخادم.');
  } finally {
    loadingStatus.value = false;
  }
};

const clearResetForm = () => {
  resetForm.current_password = '';
  resetForm.recovery_code = '';
  resetForm.new_pin = '';
  resetForm.new_pin_confirmation = '';
  resetErrors.current_password = '';
  resetErrors.recovery_code = '';
  resetErrors.new_pin = '';
  resetErrors.new_pin_confirmation = '';
};

const openResetPinPanel = () => {
  clearResetForm();
  showResetPinForm.value = true;
};

const closeResetPinPanel = () => {
  clearResetForm();
  showResetPinForm.value = false;
};

const openSecurityModal = (tab = 'change') => {
  securityModalTab.value = tab;
  showSecurityModal.value = true;
  resetInactivityTimer();
};

const onPinChanged = ({ newPin, vault_pin_updated_at }) => {
  if (newPin) {
    savedPin.value = newPin;
  }
  if (vault_pin_updated_at) {
    recoveryMeta.vault_pin_updated_at = vault_pin_updated_at;
  }
  resetInactivityTimer();
};

const onCodesRegenerated = ({ codes, remaining, generated_at }) => {
  recoveryMeta.recovery_codes_remaining = Number(remaining || 0);
  recoveryMeta.has_recovery_codes = recoveryMeta.recovery_codes_remaining > 0;
  recoveryMeta.recovery_codes_generated_at = generated_at || recoveryMeta.recovery_codes_generated_at;
  if (Array.isArray(codes) && codes.length > 0) {
    recoveryCodesModal.codes = codes;
    recoveryCodesModal.title = 'أكواد الاسترداد الجديدة جاهزة';
    recoveryCodesModal.subtitle = 'تم إبطال جميع الأكواد السابقة. احفظ هذه الأكواد الجديدة الآن لأنها لن تُعرض مجدداً.';
    recoveryCodesModal.show = true;
  }
  resetInactivityTimer();
};

const submitResetPin = async () => {
  resetErrors.current_password = resetForm.current_password ? '' : 'يرجى إدخال كلمة مرور حسابك الحالية.';
  resetErrors.recovery_code = resetForm.recovery_code.trim().length >= 6
    ? ''
    : 'يرجى إدخال كود الاسترداد بصيغة صحيحة (مثال: OCTO-XXXX-XXXX).';
  resetErrors.new_pin = /^\d{4}$/.test(resetForm.new_pin)
    ? ''
    : 'الـ PIN الجديد يجب أن يتكون من 4 أرقام.';
  resetErrors.new_pin_confirmation =
    resetForm.new_pin_confirmation === resetForm.new_pin && resetForm.new_pin_confirmation.length === 4
      ? ''
      : 'تأكيد رمز الـ PIN الجديد غير متطابق.';

  if (Object.values(resetErrors).some(Boolean)) {
    return;
  }

  loadingReset.value = true;
  try {
    const res = await api.post('/vault/reset-pin', {
      current_password: resetForm.current_password,
      recovery_code: resetForm.recovery_code.trim().toUpperCase(),
      new_pin: resetForm.new_pin,
      new_pin_confirmation: resetForm.new_pin_confirmation,
    });
    recoveryMeta.recovery_codes_remaining = Number(res.data?.recovery_codes_remaining ?? 0);
    recoveryMeta.has_recovery_codes = recoveryMeta.recovery_codes_remaining > 0;
    recoveryMeta.vault_pin_updated_at = res.data?.vault_pin_updated_at || recoveryMeta.vault_pin_updated_at;
    showToast(res.data?.message || 'تمت إعادة تعيين رمز الخزنة بنجاح.');
    closeResetPinPanel();
    pinForm.value = '';
  } catch (error) {
    const apiErrors = error.response?.data?.errors;
    if (apiErrors && typeof apiErrors === 'object') {
      for (const [k, msgs] of Object.entries(apiErrors)) {
        if (k in resetErrors && Array.isArray(msgs) && msgs[0]) {
          resetErrors[k] = msgs[0];
        }
      }
    }
    showToast(error.response?.data?.message || 'تعذر إعادة تعيين رمز الخزنة.');
  } finally {
    loadingReset.value = false;
  }
};

const submitPin = async () => {
  if (pinForm.value.length !== 4) return;
  loadingAction.value = true;
  wrongPin.value = false;

  try {
    if (hasPin.value) {
      const res = await api.post('/vault/verify-pin', { pin: pinForm.value });
      savedPin.value = pinForm.value;
      vaultUnlocked.value = true;
      pinForm.value = '';
      if (typeof res.data?.has_recovery_codes === 'boolean') {
        recoveryMeta.has_recovery_codes = res.data.has_recovery_codes;
        recoveryMeta.recovery_codes_remaining = Number(res.data.recovery_codes_remaining || 0);
      }
      setupActivityListeners(); // تفعيل مراقبة النشاط بعد الفتح
      fetchVaultClients();
      fetchVaultPlatforms();
    } else {
      const res = await api.post('/vault/setup-pin', { pin: pinForm.value });
      showToast('تم حفظ الرقم السري بنجاح!');
      hasPin.value = true;
      pinForm.value = '';
      recoveryMeta.has_recovery_codes = true;
      recoveryMeta.recovery_codes_remaining = Number(res.data?.recovery_codes_remaining || 6);
      if (Array.isArray(res.data?.recovery_codes) && res.data.recovery_codes.length > 0) {
        recoveryCodesModal.codes = res.data.recovery_codes;
        recoveryCodesModal.title = 'احفظ أكواد استرداد الخزنة الآن';
        recoveryCodesModal.subtitle = 'تم إعداد رمز الخزنة بنجاح. احتفظ بهذه الأكواد في مكان آمن لاستخدامها إذا نسيت رمز الـ PIN مستقبلاً.';
        recoveryCodesModal.show = true;
      }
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
      platform: cred.platform,
      login_url: cred.login_url || '',
      email: cred.email || '',
      username: cred.username || '',
      backup_email: cred.backup_email || '',
      phone: cred.phone || '',
      password: cred.password,
      two_factor_notes: cred.two_factor_notes || '',
    });
  } else {
    isEditing.value = false;
    editId.value = null;
    Object.assign(credForm, {
      platform: '',
      login_url: '',
      email: '',
      username: '',
      backup_email: '',
      phone: '',
      password: '',
      two_factor_notes: '',
    });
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
    email: String(credForm.email || '').trim() || null,
    username: String(credForm.username || '').trim() || null,
    backup_email: String(credForm.backup_email || '').trim() || null,
    phone: String(credForm.phone || '').trim().replace(/\s+/g, ' ') || null,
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

const archiveCred = (cred, client) => {
  quickArchive({
    moduleKey: 'client_credentials',
    id: cred.id,
    title: `${cred.platform}${client?.name ? ` (${client.name})` : ''}`,
    defaultReason: 'أرشفة حساب من خزنة العملاء',
    confirmMessage: `هل تريد أرشفة حساب "${cred.platform}"؟ سيتم نقله إلى الأرشيف المركزي مع إخفاء كلمة المرور وبيانات الدخول بالكامل، ويمكنك استعادته لاحقاً.`,
    onSuccess: () => {
      fetchVaultClients();
    },
  });
  resetInactivityTimer();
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
  selectionMode.value = false;
  selectedClientIds.value = [];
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
.forgot-pin-link {
  background: transparent;
  border: 0;
  color: #ffc480;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  margin-top: 14px;
  padding: 6px 10px;
  text-decoration: underline;
  text-underline-offset: 4px;
  transition: color 0.15s ease;
}
.forgot-pin-link:hover { color: #fde68a; }
.reset-pin-panel { text-align: right; }
.reset-pin-panel .lock-desc { text-align: center; margin-bottom: 16px; }
.reset-pin-form .form-group { margin-bottom: 14px; }
.reset-no-codes-alert {
  background: rgba(244, 63, 94, 0.12);
  border: 1px solid rgba(244, 63, 94, 0.32);
  color: #fda4af;
  border-radius: 11px;
  padding: 13px;
  font-size: 13px;
  line-height: 1.6;
  text-align: center;
}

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

.topline-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.btn-svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.export-all-btn,
.select-mode-btn {
  min-height: 44px;
  padding: 0 16px;
  border-radius: 10px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.14s ease;
}

.export-all-btn {
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.38);
  color: #34d399;
}

.export-all-btn:hover:not(:disabled) {
  background: rgba(16, 185, 129, 0.25);
  border-color: rgba(16, 185, 129, 0.6);
  transform: translateY(-1px);
}

.export-all-btn:disabled {
  opacity: 0.55;
  cursor: wait;
}

.select-mode-btn {
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.32);
  color: #38bdf8;
}

.select-mode-btn:hover,
.select-mode-btn.active {
  background: rgba(56, 189, 248, 0.22);
  border-color: rgba(56, 189, 248, 0.55);
}

.security-settings-btn {
  min-height: 44px;
  padding: 0 15px;
  border-radius: 10px;
  background: rgba(255, 196, 128, 0.12);
  border: 1px solid rgba(255, 196, 128, 0.34);
  color: #ffc480;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.security-settings-btn:hover {
  background: rgba(255, 196, 128, 0.22);
  border-color: rgba(255, 196, 128, 0.56);
}

.vault-recovery-banner {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 13px 18px;
  margin-bottom: 18px;
  border-radius: 14px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.38);
  color: #fde68a;
}

.vault-recovery-banner strong {
  display: block;
  font-size: 13.5px;
  margin-bottom: 2px;
}

.vault-recovery-banner span {
  font-size: 12px;
  color: #fcd34d;
  opacity: 0.92;
}

.banner-action-btn {
  min-height: 36px;
  padding: 0 14px;
  border-radius: 9px;
  border: 1px solid rgba(255, 196, 128, 0.5);
  background: linear-gradient(110deg, #ffc480, #ffaa42);
  color: #12183f;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
}

.selection-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 13px 18px;
  margin-bottom: 18px;
  border-radius: 14px;
  background: rgba(14, 28, 66, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.35);
  box-shadow: 0 10px 26px rgba(2, 6, 23, 0.3);
}

.selection-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  color: #f8fafc;
}

.selection-summary span {
  font-size: 12.5px;
  color: #94a3b8;
}

.selection-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sel-tool-btn,
.sel-export-btn {
  min-height: 36px;
  padding: 0 14px;
  border-radius: 9px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}

.sel-tool-btn {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(148, 163, 184, 0.25);
  color: #e2e8f0;
}

.sel-tool-btn:hover {
  background: rgba(255, 255, 255, 0.12);
}

.sel-export-btn {
  background: linear-gradient(135deg, #10b981, #059669);
  border: 1px solid rgba(52, 211, 153, 0.45);
  color: #ffffff;
  font-weight: 800;
}

.sel-export-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.card-select-check {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.card-select-check input {
  width: 18px;
  height: 18px;
  accent-color: #10b981;
  cursor: pointer;
}

.client-vault-card.is-selectable {
  cursor: pointer;
}

.client-vault-card.is-selected {
  border-color: rgba(16, 185, 129, 0.65) !important;
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.2);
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
  display: flex;
  align-items: center;
  gap: 8px;
}

.open-vault-modal-btn {
  flex: 1;
  min-width: 0;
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

.export-client-mini-btn {
  min-height: 44px;
  padding: 0 13px;
  border-radius: 11px;
  border: 1px solid rgba(16, 185, 129, 0.36);
  background: rgba(16, 185, 129, 0.12);
  color: #34d399;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  transition: background 0.16s ease, border-color 0.16s ease;
}

.export-client-mini-btn:hover:not(:disabled) {
  background: rgba(16, 185, 129, 0.24);
  border-color: rgba(16, 185, 129, 0.6);
}

.export-client-mini-btn:disabled {
  opacity: 0.55;
  cursor: wait;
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
.opt-tag { color: #8995c1; font-size: 11.5px; font-weight: 600; margin-right: 4px; }
.identity-pair-box {
  background: rgba(8, 13, 36, 0.55);
  border: 1px solid rgba(135, 155, 230, 0.18);
  border-radius: 12px;
  padding: 12px 14px 14px;
  margin-bottom: 18px;
}
.identity-pair-hint {
  font-size: 12px;
  color: #cbd5e1;
  margin-bottom: 12px;
  line-height: 1.5;
}
.identity-pair-hint strong { color: #ffc480; }
.dual-fields-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.mb-0 { margin-bottom: 0 !important; }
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
  .dual-fields-row { grid-template-columns: 1fr; gap: 0; }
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