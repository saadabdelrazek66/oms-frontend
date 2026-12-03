<template>
  <Teleport to="body">
    <div
      v-if="show"
      class="quotation-print-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="معاينة وتصدير المستند الرسمي"
      @click.self="$emit('close')"
    >
      <div class="quotation-print-shell" dir="rtl">
        <!-- شريط أدوات المعاينة (لا يظهر في ملف الـ PDF) -->
        <header class="preview-toolbar">
          <div class="toolbar-info">
            <span class="toolbar-doc-code" v-if="quotation">
              {{ quotation.quotation_number }}
            </span>
            <div class="toolbar-titles">
              <h3>معاينة وثيقة {{ quotation?.document_type_label || 'عرض السعر / الفاتورة' }}</h3>
              <p>يتم تصدير المستند بصيغة PDF بمقاس A4 بالخط الرسمي وهوية الشركة</p>
            </div>
          </div>

          <div class="toolbar-actions">
            <button
              type="button"
              class="btn-toolbar-secondary"
              :disabled="loading"
              @click="loadQuotation"
            >
              تحديث البيانات
            </button>

            <button
              v-if="canExport"
              type="button"
              class="btn-toolbar-primary"
              :disabled="loading || !quotation"
              @click="handlePrint"
            >
              طباعة / حفظ PDF
            </button>

            <button
              type="button"
              class="btn-toolbar-close"
              aria-label="إغلاق"
              @click="$emit('close')"
            >
              ✕
            </button>
          </div>
        </header>

        <!-- جسم المعاينة -->
        <div class="preview-desk">
          <div v-if="loading" class="preview-state-box">
            <div class="preview-spinner" />
            <p>جاري تجهيز الوثيقة الرسمية...</p>
          </div>

          <div v-else-if="loadError" class="preview-state-box is-error">
            <p>{{ loadError }}</p>
            <button type="button" class="btn-toolbar-secondary" @click="loadQuotation">
              إعادة المحاولة
            </button>
          </div>

          <!-- الوثيقة الرسمية بمقاس A4 -->
          <div
            v-else-if="quotation"
            id="official-quotation-paper"
            class="official-quotation-paper"
          >
            <div class="doc-top-rule" />

            <!-- ترويسة الشركة والمستند -->
            <div class="doc-header">
              <div class="brand-identity">
                <div class="brand-logo-frame">
                  <img
                    :src="companyInfo.logo_url || '/logo.png'"
                    :alt="companyInfo.name || 'شعار الشركة'"
                  />
                </div>
                <div class="brand-text-block">
                  <h1 class="company-title">{{ companyInfo.name || 'Octo Media' }}</h1>
                  <p v-if="companyInfo.tagline" class="company-tagline">{{ companyInfo.tagline }}</p>

                  <div class="company-legal-line">
                    <span v-if="companyInfo.commercial_reg" class="legal-item">
                      <strong>س.ت:</strong> {{ companyInfo.commercial_reg }}
                    </span>
                    <span v-if="companyInfo.tax_number" class="legal-item">
                      <strong>ب.ض:</strong> {{ companyInfo.tax_number }}
                    </span>
                    <span v-if="companyInfo.phone" class="legal-item">
                      <strong>هاتف:</strong> <span class="num-mono">{{ companyInfo.phone }}</span>
                    </span>
                    <span v-if="companyInfo.email" class="legal-item">
                      <strong>بريد:</strong> <span class="num-mono">{{ companyInfo.email }}</span>
                    </span>
                    <span v-if="companyInfo.address" class="legal-item">
                      <strong>العنوان:</strong> {{ companyInfo.address }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="doc-badge-box">
                <div class="doc-type-en">{{ quotation.document_type_en || 'QUOTATION' }}</div>
                <div class="doc-type-ar">{{ quotation.document_type_label }}</div>
                <div class="doc-number-mono">{{ quotation.quotation_number }}</div>
                <div class="doc-status-line">الحالة: {{ quotation.status_label }}</div>
              </div>
            </div>

            <!-- بيانات العميل وتفاصيل الإصدار -->
            <div class="meta-parties-grid">
              <div class="party-box">
                <h4 class="party-box-title">بيانات العميل / الجهة المستلمة</h4>
                <div class="party-name">{{ quotation.client_name }}</div>
                <div v-if="quotation.client_company" class="party-sub">
                  {{ quotation.client_company }}
                </div>
                <div v-if="quotation.client_phone" class="party-detail-row">
                  <strong>رقم الهاتف:</strong>
                  <span class="num-mono">{{ quotation.client_phone }}</span>
                </div>
                <div v-if="quotation.client_email" class="party-detail-row">
                  <strong>البريد الإلكتروني:</strong>
                  <span class="num-mono">{{ quotation.client_email }}</span>
                </div>
                <div v-if="quotation.client_address" class="party-detail-row">
                  <strong>العنوان:</strong>
                  <span>{{ quotation.client_address }}</span>
                </div>
              </div>

              <div class="party-box">
                <h4 class="party-box-title">بيانات الوثيقة المرجعية</h4>
                <div class="party-detail-row">
                  <strong>تاريخ الإصدار:</strong>
                  <span class="num-mono">{{ quotation.issue_date }}</span>
                </div>
                <div v-if="quotation.valid_until" class="party-detail-row">
                  <strong>صالح حتى:</strong>
                  <span class="num-mono">{{ quotation.valid_until }}</span>
                </div>
                <div class="party-detail-row">
                  <strong>العملة المعتمدة:</strong>
                  <span class="num-mono">{{ quotation.currency }}</span>
                </div>
                <div v-if="quotation.converted_from?.quotation_number" class="party-detail-row">
                  <strong>مرجع العرض:</strong>
                  <span class="num-mono">{{ quotation.converted_from.quotation_number }}</span>
                </div>
                <div v-if="quotation.creator?.name" class="party-detail-row">
                  <strong>مُعد الوثيقة:</strong>
                  <span>{{ quotation.creator.name }}</span>
                </div>
              </div>
            </div>

            <!-- عنوان الموضوع / الباقة -->
            <div v-if="quotation.title" class="subject-banner">
              <div>
                <span class="subject-label">الموضوع:</span>
                <span class="subject-value">{{ quotation.title }}</span>
              </div>
            </div>

            <!-- جدول الخدمات والتفاصيل النقطية -->
            <table class="items-table">
              <thead>
                <tr>
                  <th class="col-num">م</th>
                  <th>الخدمة ونطاق التسليمات</th>
                  <th class="col-qty">الكمية</th>
                  <th class="col-price">سعر الوحدة</th>
                  <th class="col-total">الإجمالي</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(item, idx) in quotation.items || []" :key="item.id || idx">
                  <td class="col-num num-mono">{{ idx + 1 }}</td>
                  <td>
                    <div class="item-head">
                      <span class="item-title">{{ item.service_name }}</span>
                      <span v-if="item.service_code" class="item-meta-tag num-mono">
                        {{ item.service_code }}
                      </span>
                      <span v-if="item.billing_unit_label" class="item-meta-tag">
                        {{ item.billing_unit_label }}
                      </span>
                    </div>
                    <p v-if="item.description" class="item-desc">{{ item.description }}</p>
                    <ul v-if="Array.isArray(item.deliverables) && item.deliverables.length" class="item-deliverables">
                      <li v-for="(point, pIdx) in item.deliverables" :key="pIdx">
                        {{ point }}
                      </li>
                    </ul>
                  </td>
                  <td class="col-qty num-mono">{{ formatQty(item.quantity) }}</td>
                  <td class="col-price">
                    <span class="num-mono">{{ formatMoney(item.unit_price) }}</span>
                    <span class="unit-sub">{{ quotation.currency }}</span>
                  </td>
                  <td class="col-total">
                    <span class="num-mono">{{ formatMoney(item.line_total) }}</span>
                    <span class="unit-sub">{{ quotation.currency }}</span>
                  </td>
                </tr>
              </tbody>
            </table>

            <!-- الملخص المالي والتفقيط والشروط -->
            <div class="summary-split">
              <div>
                <div v-if="quotation.total_amount_words" class="tafqeet-card">
                  <span class="tafqeet-label">إجمالي القيمة بالحروف (التفقيط)</span>
                  <div class="tafqeet-value">فقط {{ quotation.total_amount_words }} لا غير</div>
                </div>

                <div v-if="quotation.notes" class="notes-card">
                  <h5 class="notes-title">ملاحظات</h5>
                  <p class="notes-body">{{ quotation.notes }}</p>
                </div>

                <div v-if="quotation.terms_and_conditions" class="notes-card">
                  <h5 class="notes-title">الشروط والأحكام</h5>
                  <p class="notes-body">{{ quotation.terms_and_conditions }}</p>
                </div>
              </div>

              <div>
                <table class="totals-table">
                  <tbody>
                    <tr>
                      <td class="t-label">المجموع الفرعي</td>
                      <td class="t-val num-mono">
                        {{ formatMoney(quotation.subtotal) }} {{ quotation.currency }}
                      </td>
                    </tr>
                    <tr v-if="hasDiscount">
                      <td class="t-label">
                        الخصم
                        <span v-if="quotation.discount_type === 'percentage'">
                          ({{ formatPercent(quotation.discount_value) }}%)
                        </span>
                      </td>
                      <td class="t-val num-mono">
                        -{{ formatMoney(quotation.discount_amount) }} {{ quotation.currency }}
                      </td>
                    </tr>
                    <tr v-if="hasTax">
                      <td class="t-label">
                        الضريبة ({{ formatPercent(quotation.tax_rate) }}%)
                      </td>
                      <td class="t-val num-mono">
                        +{{ formatMoney(quotation.tax_amount) }} {{ quotation.currency }}
                      </td>
                    </tr>
                    <tr class="grand-total">
                      <td class="t-label">الإجمالي النهائي</td>
                      <td class="t-val num-mono">
                        {{ formatMoney(quotation.total_amount) }} {{ quotation.currency }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- التوقيعات والاعتماد -->
            <div class="doc-signatures">
              <div class="sign-col">
                <div class="sign-title">إعداد واعتماد {{ companyInfo.name || 'الشركة' }}</div>
                <div class="sign-person">{{ quotation.creator?.name || '' }}</div>
                <div class="sign-line">التوقيع والختم الرسمي</div>
              </div>

              <div class="sign-col">
                <div class="sign-title">موافقة وتوقيع العميل</div>
                <div class="sign-person">{{ quotation.client_name }}</div>
                <div class="sign-line">الاسم / التوقيع / التاريخ</div>
              </div>
            </div>

            <!-- تذييل الصفحة -->
            <footer class="doc-footer-strip">
              <span>{{ companyInfo.name || 'Octo Media' }}</span>
              <span v-if="companyInfo.commercial_reg">سجل تجاري: {{ companyInfo.commercial_reg }}</span>
              <span v-if="companyInfo.tax_number">بطاقة ضريبية: {{ companyInfo.tax_number }}</span>
              <span>وثيقة صادرة إلكترونياً من نظام الإدارة</span>
            </footer>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { can } from '@/utils/permissions'
import { pricingApi } from '../api/pricingApi'
import { printQuotationDocument } from '../utils/quotationPrint'

const props = defineProps({
  show: {
    type: Boolean,
    default: false,
  },
  quotationId: {
    type: Number,
    default: null,
  },
})

const emit = defineEmits(['close'])

const loading = ref(false)
const loadError = ref('')
const quotation = ref(null)

const canExport = computed(() => can('quotations.export'))
const companyInfo = computed(() => quotation.value?.company || {})

const hasDiscount = computed(() => {
  if (!quotation.value) return false
  return quotation.value.discount_type !== 'none' && Number(quotation.value.discount_amount || 0) > 0
})

const hasTax = computed(() => {
  if (!quotation.value) return false
  return Number(quotation.value.tax_rate || 0) > 0
})

const formatMoney = (value) => {
  const num = Number(value || 0)
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

const formatQty = (value) => {
  const num = Number(value || 0)
  return Number.isInteger(num) ? String(num) : num.toFixed(2)
}

const formatPercent = (value) => {
  const num = Number(value || 0)
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, '')
}

const loadQuotation = async () => {
  if (!props.quotationId) return
  loading.value = true
  loadError.value = ''
  try {
    const res = await pricingApi.getQuotation(props.quotationId)
    quotation.value = res.data?.data || null
  } catch (err) {
    loadError.value = err?.response?.data?.message || 'تعذر تحميل بيانات الوثيقة، يرجى المحاولة مجدداً.'
  } finally {
    loading.value = false
  }
}

const handlePrint = () => {
  if (!quotation.value) return
  const docTitle = `${quotation.value.document_type_label || 'وثيقة'} - ${quotation.value.quotation_number}`
  printQuotationDocument({
    elementId: 'official-quotation-paper',
    title: docTitle,
  })
}

const onKeydown = (e) => {
  if (e.key === 'Escape' && props.show) {
    emit('close')
  }
}

watch(
  () => [props.show, props.quotationId],
  ([visible, id]) => {
    if (visible && id) {
      window.addEventListener('keydown', onKeydown)
      loadQuotation()
    } else {
      window.removeEventListener('keydown', onKeydown)
      if (!visible) {
        quotation.value = null
        loadError.value = ''
      }
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@500;700&display=swap');

.quotation-print-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(2, 6, 23, 0.8);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.quotation-print-shell {
  width: 100%;
  max-width: 920px;
  max-height: 94vh;
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.55);
}

.preview-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 14px 20px;
  background: #1e293b;
  border-bottom: 1px solid #334155;
  flex-wrap: wrap;
}

.toolbar-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar-doc-code {
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  font-weight: 700;
  color: #f8fafc;
  background: #334155;
  border: 1px solid #475569;
  border-radius: 6px;
  padding: 4px 10px;
  direction: ltr;
}

.toolbar-titles h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 800;
  color: #f8fafc;
}

.toolbar-titles p {
  margin: 2px 0 0;
  font-size: 12px;
  color: #94a3b8;
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-toolbar-primary,
.btn-toolbar-secondary,
.btn-toolbar-close {
  border-radius: 8px;
  font-family: 'Cairo', sans-serif;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.btn-toolbar-primary {
  background: #f8fafc;
  color: #0f172a;
  border: 1px solid #f8fafc;
  padding: 8px 16px;
}

.btn-toolbar-primary:hover:not(:disabled) {
  background: #e2e8f0;
}

.btn-toolbar-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-toolbar-secondary {
  background: transparent;
  color: #cbd5e1;
  border: 1px solid #475569;
  padding: 8px 14px;
}

.btn-toolbar-secondary:hover:not(:disabled) {
  background: #334155;
  color: #ffffff;
}

.btn-toolbar-close {
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #0f172a;
  color: #94a3b8;
  border: 1px solid #334155;
}

.btn-toolbar-close:hover {
  color: #ffffff;
  border-color: #64748b;
}

.preview-desk {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  background: #334155;
}

.preview-state-box {
  background: #1e293b;
  color: #e2e8f0;
  border: 1px solid #475569;
  border-radius: 10px;
  padding: 48px 24px;
  text-align: center;
  max-width: 460px;
  margin: 40px auto;
}

.preview-state-box.is-error {
  border-color: #ef4444;
  color: #fecaca;
}

.preview-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #475569;
  border-top-color: #f8fafc;
  border-radius: 50%;
  margin: 0 auto 12px;
  animation: qprint-spin 0.8s linear infinite;
}

@keyframes qprint-spin {
  to {
    transform: rotate(360deg);
  }
}

/* تنسيق الورقة البيضاء الرسمية المطابق تماماً للـ PDF */
.official-quotation-paper {
  width: 100%;
  max-width: 794px;
  margin: 0 auto;
  background: #ffffff;
  color: #0f172a;
  font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
  font-size: 12px;
  line-height: 1.55;
  padding: 26px 30px;
  border-radius: 4px;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
}

.doc-top-rule {
  height: 3px;
  background: #0f172a;
  margin-bottom: 14px;
}

.doc-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid #cbd5e1;
  margin-bottom: 14px;
}

.brand-identity {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.brand-logo-frame {
  width: 56px;
  height: 56px;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  padding: 4px;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.brand-logo-frame img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.brand-text-block {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.company-title {
  margin: 0;
  font-size: 17px;
  font-weight: 900;
  color: #0f172a;
  line-height: 1.25;
}

.company-tagline {
  margin: 0;
  font-size: 11px;
  font-weight: 600;
  color: #475569;
}

.company-legal-line {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 5px;
  font-size: 10.5px;
  color: #334155;
}

.legal-item strong {
  color: #0f172a;
  font-weight: 700;
}

.doc-badge-box {
  border: 1.5px solid #0f172a;
  background: #f8fafc;
  border-radius: 4px;
  padding: 8px 14px;
  min-width: 210px;
  text-align: left;
}

.doc-type-en {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: #475569;
}

.doc-type-ar {
  font-size: 16px;
  font-weight: 900;
  color: #0f172a;
  line-height: 1.2;
  margin-top: 1px;
}

.doc-number-mono {
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  font-weight: 700;
  color: #0f172a;
  margin-top: 4px;
  direction: ltr;
  unicode-bidi: isolate;
}

.doc-status-line {
  font-size: 10px;
  font-weight: 700;
  color: #334155;
  margin-top: 2px;
}

.meta-parties-grid {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 12px;
  margin-bottom: 14px;
}

.party-box {
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  padding: 10px 12px;
  background: #ffffff;
}

.party-box-title {
  font-size: 10.5px;
  font-weight: 800;
  color: #475569;
  border-bottom: 1px solid #e2e8f0;
  padding-bottom: 4px;
  margin: 0 0 7px;
}

.party-name {
  font-size: 13.5px;
  font-weight: 800;
  color: #0f172a;
  margin: 0 0 2px;
}

.party-sub {
  font-size: 11px;
  font-weight: 600;
  color: #334155;
  margin: 0 0 5px;
}

.party-detail-row {
  display: flex;
  gap: 6px;
  font-size: 11px;
  color: #334155;
  margin-bottom: 2px;
}

.party-detail-row strong {
  color: #0f172a;
  min-width: 78px;
  font-weight: 700;
}

.subject-banner {
  border: 1px solid #cbd5e1;
  border-right: 3px solid #0f172a;
  background: #f8fafc;
  border-radius: 4px;
  padding: 7px 12px;
  margin-bottom: 14px;
}

.subject-label {
  font-size: 10.5px;
  font-weight: 700;
  color: #475569;
  margin-left: 6px;
}

.subject-value {
  font-size: 12.5px;
  font-weight: 800;
  color: #0f172a;
}

.items-table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 14px;
  border: 1px solid #cbd5e1;
}

.items-table th {
  background: #f1f5f9;
  color: #0f172a;
  font-size: 11px;
  font-weight: 800;
  text-align: right;
  padding: 8px 10px;
  border-bottom: 1.5px solid #0f172a;
  border-left: 1px solid #cbd5e1;
  white-space: nowrap;
}

.items-table th.col-num,
.items-table td.col-num {
  text-align: center;
  width: 36px;
}

.items-table th.col-qty,
.items-table td.col-qty {
  text-align: center;
  width: 68px;
}

.items-table th.col-price,
.items-table td.col-price,
.items-table th.col-total,
.items-table td.col-total {
  text-align: left;
  width: 112px;
}

.items-table td {
  padding: 9px 10px;
  vertical-align: top;
  border-bottom: 1px solid #e2e8f0;
  border-left: 1px solid #e2e8f0;
  color: #0f172a;
}

.items-table tbody tr:last-child td {
  border-bottom: none;
}

.item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  margin-bottom: 3px;
}

.item-title {
  font-size: 12.5px;
  font-weight: 800;
  color: #0f172a;
}

.item-meta-tag {
  font-size: 9.5px;
  font-weight: 700;
  color: #475569;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 3px;
  padding: 0 5px;
}

.item-desc {
  margin: 2px 0 4px;
  font-size: 11px;
  color: #475569;
}

.item-deliverables {
  margin: 4px 0 0;
  padding-right: 16px;
  padding-left: 0;
  list-style-type: disc;
}

.item-deliverables li {
  font-size: 11px;
  color: #1e293b;
  line-height: 1.5;
  margin-bottom: 1.5px;
}

.num-mono {
  font-family: 'JetBrains Mono', monospace;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  direction: ltr;
  unicode-bidi: isolate;
  white-space: nowrap;
}

.unit-sub {
  display: block;
  font-family: 'Cairo', sans-serif;
  font-size: 9px;
  font-weight: 600;
  color: #64748b;
  direction: rtl;
}

.summary-split {
  display: grid;
  grid-template-columns: 1.2fr 0.8fr;
  gap: 16px;
  align-items: start;
  margin-bottom: 16px;
}

.tafqeet-card {
  border: 1px solid #cbd5e1;
  border-right: 3px solid #0f172a;
  background: #f8fafc;
  border-radius: 4px;
  padding: 8px 12px;
  margin-bottom: 10px;
}

.tafqeet-label {
  font-size: 10px;
  font-weight: 800;
  color: #475569;
  display: block;
  margin-bottom: 2px;
}

.tafqeet-value {
  font-size: 12px;
  font-weight: 800;
  color: #0f172a;
}

.notes-card {
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  padding: 8px 11px;
  margin-bottom: 8px;
  background: #ffffff;
}

.notes-title {
  font-size: 10.5px;
  font-weight: 800;
  color: #0f172a;
  margin: 0 0 3px;
}

.notes-body {
  margin: 0;
  font-size: 11px;
  color: #334155;
  white-space: pre-line;
  line-height: 1.5;
}

.totals-table {
  width: 100%;
  border-collapse: collapse;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  overflow: hidden;
}

.totals-table td {
  padding: 7px 11px;
  border-bottom: 1px solid #e2e8f0;
  font-size: 11.5px;
}

.totals-table td.t-label {
  color: #334155;
  font-weight: 700;
}

.totals-table td.t-val {
  text-align: left;
  color: #0f172a;
}

.totals-table tr.grand-total td {
  background: #f1f5f9;
  border-top: 2px solid #0f172a;
  border-bottom: none;
  padding: 10px 11px;
  font-size: 13.5px;
  font-weight: 900;
  color: #0f172a;
}

.doc-signatures {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 28px;
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid #cbd5e1;
}

.sign-col {
  text-align: center;
  padding: 0 12px;
}

.sign-title {
  font-size: 11px;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 28px;
}

.sign-person {
  font-size: 11.5px;
  font-weight: 700;
  color: #334155;
  margin-bottom: 4px;
  min-height: 16px;
}

.sign-line {
  border-top: 1px dashed #94a3b8;
  padding-top: 4px;
  font-size: 10px;
  color: #64748b;
}

.doc-footer-strip {
  margin-top: 14px;
  padding-top: 8px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 9.5px;
  color: #64748b;
}

@media (max-width: 720px) {
  .preview-desk {
    padding: 12px;
  }

  .official-quotation-paper {
    padding: 16px;
  }

  .doc-header,
  .meta-parties-grid,
  .summary-split,
  .doc-signatures {
    grid-template-columns: 1fr;
    flex-direction: column;
  }
}
</style>
