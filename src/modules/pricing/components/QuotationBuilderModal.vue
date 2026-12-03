<template>
  <Teleport to="body">
    <div v-if="show" class="pricing-modal-overlay" role="dialog" aria-modal="true" @click.self="$emit('close')">
      <div class="pricing-modal-card builder-modal-card" dir="rtl">
        <header class="modal-header">
          <div class="header-title">
            <span class="header-icon">🧾</span>
            <div>
              <h3>{{ isEditing ? `تعديل ${form.document_type === 'invoice' ? 'الفاتورة' : 'عرض السعر'} (${quotation?.quotation_number})` : 'إصدار عرض سعر أو فاتورة رسمية جديدة' }}</h3>
              <p>اختر العميل والخدمات المقدمة لإنشاء ملخص تسعيري رسمي قابل للطباعة والتصدير كملف PDF</p>
            </div>
          </div>
          <button type="button" class="close-btn" aria-label="إغلاق" @click="$emit('close')">✕</button>
        </header>

        <form class="builder-form" @submit.prevent="submitForm">
          <div class="builder-layout">
            <!-- العمود الرئيسي (البيانات والخدمات) -->
            <div class="builder-main-col">
              <!-- 1. نوع المستند والبيانات الأساسية -->
              <div class="section-box">
                <div class="doc-type-switch">
                  <button
                    type="button"
                    class="doc-pill"
                    :class="{ active: form.document_type === 'quotation' }"
                    @click="form.document_type = 'quotation'"
                  >
                    📄 عرض سعر رسمي (Quotation)
                  </button>
                  <button
                    type="button"
                    class="doc-pill"
                    :class="{ active: form.document_type === 'invoice' }"
                    @click="form.document_type = 'invoice'"
                  >
                    🧾 فاتورة مطالبة رسمية (Invoice)
                  </button>
                </div>

                <div class="form-grid-3 mt-12">
                  <div class="form-group col-span-3">
                    <label class="form-label">عنوان / موضوع العرض <span class="hint-inline">(اختياري)</span></label>
                    <input
                      v-model="form.title"
                      type="text"
                      maxlength="200"
                      class="form-input"
                      placeholder="مثال: عرض سعر باقة التسويق الرقمي وإنتاج المحتوى — Q1"
                    />
                  </div>

                  <div class="form-group">
                    <label class="form-label required">تاريخ الإصدار</label>
                    <input
                      v-model="form.issue_date"
                      type="date"
                      required
                      class="form-input"
                      :class="{ 'is-invalid': errors.issue_date }"
                    />
                    <small v-if="errors.issue_date" class="field-error">{{ errors.issue_date }}</small>
                  </div>

                  <div class="form-group">
                    <label class="form-label">صالح حتى تاريخ <span class="hint-inline">(اختياري)</span></label>
                    <input
                      v-model="form.valid_until"
                      type="date"
                      class="form-input"
                      :class="{ 'is-invalid': errors.valid_until }"
                    />
                    <small v-if="errors.valid_until" class="field-error">{{ errors.valid_until }}</small>
                  </div>

                  <div class="form-group">
                    <label class="form-label required">العملة</label>
                    <select v-model="form.currency" class="form-select">
                      <option v-for="cur in currencies" :key="cur" :value="cur">{{ cur }}</option>
                    </select>
                  </div>
                </div>
              </div>

              <!-- 2. بيانات العميل (مسجل أو خارجي) -->
              <div class="section-box">
                <div class="section-head-row">
                  <h4>🏢 بيانات العميل المستهدف</h4>
                  <div class="client-mode-toggle">
                    <button
                      type="button"
                      class="mode-btn"
                      :class="{ active: clientMode === 'registered' }"
                      @click="switchClientMode('registered')"
                    >
                      عميل مسجل بالنظام
                    </button>
                    <button
                      type="button"
                      class="mode-btn"
                      :class="{ active: clientMode === 'external' }"
                      @click="switchClientMode('external')"
                    >
                      عميل خارجي / محتمل
                    </button>
                  </div>
                </div>

                <div v-if="clientMode === 'registered'" class="form-grid-2">
                  <div class="form-group col-span-2">
                    <label class="form-label required">اختر العميل</label>
                    <select
                      v-model="form.client_id"
                      class="form-select"
                      :class="{ 'is-invalid': errors.client_id }"
                      @change="onRegisteredClientChange"
                    >
                      <option value="">-- اختر العميل من قائمة النظام --</option>
                      <option v-for="cl in clients" :key="cl.id" :value="cl.id">
                        {{ cl.name }}
                      </option>
                    </select>
                    <small v-if="errors.client_id" class="field-error">{{ errors.client_id }}</small>
                  </div>

                  <div class="form-group">
                    <label class="form-label">الهاتف (اختياري)</label>
                    <input v-model="form.client_phone" type="text" maxlength="50" class="form-input ltr-input" placeholder="+2010..." />
                  </div>
                  <div class="form-group">
                    <label class="form-label">البريد الإلكتروني (اختياري)</label>
                    <input
                      v-model="form.client_email"
                      type="email"
                      maxlength="150"
                      class="form-input ltr-input"
                      :class="{ 'is-invalid': errors.client_email }"
                      placeholder="client@company.com"
                    />
                    <small v-if="errors.client_email" class="field-error">{{ errors.client_email }}</small>
                  </div>
                </div>

                <div v-else class="form-grid-2">
                  <div class="form-group">
                    <label class="form-label required">اسم العميل / المسؤول</label>
                    <input
                      v-model="form.client_name"
                      type="text"
                      maxlength="191"
                      class="form-input"
                      :class="{ 'is-invalid': errors.client_name }"
                      placeholder="مثال: أ. محمد عبد الله"
                    />
                    <small v-if="errors.client_name" class="field-error">{{ errors.client_name }}</small>
                  </div>

                  <div class="form-group">
                    <label class="form-label">اسم الشركة / النشاط</label>
                    <input v-model="form.client_company" type="text" maxlength="191" class="form-input" placeholder="مثال: شركة الرؤية الحديثة" />
                  </div>

                  <div class="form-group">
                    <label class="form-label">رقم الهاتف</label>
                    <input v-model="form.client_phone" type="text" maxlength="50" class="form-input ltr-input" placeholder="+2010..." />
                  </div>

                  <div class="form-group">
                    <label class="form-label">البريد الإلكتروني</label>
                    <input
                      v-model="form.client_email"
                      type="email"
                      maxlength="150"
                      class="form-input ltr-input"
                      :class="{ 'is-invalid': errors.client_email }"
                      placeholder="info@company.com"
                    />
                    <small v-if="errors.client_email" class="field-error">{{ errors.client_email }}</small>
                  </div>

                  <div class="form-group col-span-2">
                    <label class="form-label">العنوان (اختياري)</label>
                    <input v-model="form.client_address" type="text" maxlength="255" class="form-input" placeholder="المدينة / الحي / العنوان" />
                  </div>
                </div>
              </div>

              <!-- 3. اختيار وإضافة الخدمات -->
              <div class="section-box" :class="{ 'box-invalid': errors.items }">
                <div class="section-head-row">
                  <h4>📦 الخدمات والبنود المدرجة ({{ form.items.length }})</h4>
                  <button type="button" class="btn-add-custom" @click="addCustomItem">
                    ＋ إضافة بند مخصص يدوي
                  </button>
                </div>

                <!-- منتقي الخدمات من الكتالوج -->
                <div class="catalog-picker-bar">
                  <select v-model="selectedCatalogServiceId" class="form-select picker-select">
                    <option value="">-- اختر خدمة من كتالوج التسعير لإضافتها فوراً --</option>
                    <option v-for="srv in serviceOptions" :key="srv.id" :value="srv.id">
                      {{ srv.name }} — ({{ Number(srv.unit_price).toLocaleString() }} {{ srv.currency }} / {{ srv.billing_unit_label }})
                    </option>
                  </select>
                  <button
                    type="button"
                    class="btn-insert-service"
                    :disabled="!selectedCatalogServiceId"
                    @click="addServiceFromCatalog"
                  >
                    إضافة للعرض ↙
                  </button>
                </div>

                <small v-if="errors.items" class="field-error block-err">{{ errors.items }}</small>

                <!-- قائمة البنود المضافة -->
                <div v-if="form.items.length === 0" class="empty-items">
                  لم يتم إضافة أي خدمات بعد. اختر خدمة من القائمة بالأعلى أو أضف بنداً مخصصاً.
                </div>

                <div v-else class="quote-items-list">
                  <div v-for="(item, idx) in form.items" :key="idx" class="quote-item-card">
                    <div class="item-card-head">
                      <span class="item-num">بند #{{ idx + 1 }}</span>
                      <span v-if="item.service_code" class="item-code">{{ item.service_code }}</span>
                      <div class="item-head-actions">
                        <span class="item-subtotal">
                          الإجمالي: <strong>{{ (Number(item.quantity || 0) * Number(item.unit_price || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }} {{ form.currency }}</strong>
                        </span>
                        <button type="button" class="remove-item-btn" title="حذف البند" @click="removeItem(idx)">🗑️</button>
                      </div>
                    </div>

                    <div class="item-fields-grid">
                      <div class="form-group name-col">
                        <label class="form-label required">اسم الخدمة / البند</label>
                        <input
                          v-model="item.service_name"
                          type="text"
                          maxlength="191"
                          class="form-input"
                          :class="{ 'is-invalid': errors[`items_${idx}_service_name`] }"
                        />
                      </div>

                      <div class="form-group">
                        <label class="form-label">طبيعة الفوترة</label>
                        <select v-model="item.billing_type" class="form-select">
                          <option v-for="bt in billingTypes" :key="bt.value" :value="bt.value">{{ bt.label }}</option>
                        </select>
                      </div>

                      <div class="form-group">
                        <label class="form-label required">الكمية / المدة</label>
                        <input
                          v-model="item.quantity"
                          type="number"
                          step="0.01"
                          min="0.01"
                          class="form-input"
                          :class="{ 'is-invalid': errors[`items_${idx}_quantity`] }"
                        />
                      </div>

                      <div class="form-group">
                        <label class="form-label required">سعر الوحدة ({{ form.currency }})</label>
                        <input
                          v-model="item.unit_price"
                          type="number"
                          step="0.01"
                          min="0"
                          class="form-input price-val"
                          :class="{ 'is-invalid': errors[`items_${idx}_unit_price`] }"
                        />
                      </div>
                    </div>

                    <!-- تخصيص نقاط المزايا لهذا العرض -->
                    <div class="item-bullets-box">
                      <div class="bullets-box-head">
                        <span>النقاط التفصيلية وما يشمله البند ({{ item.deliverables.length }}):</span>
                        <button type="button" class="add-mini-bullet" @click="addItemBullet(idx)">＋ نقطة</button>
                      </div>
                      <div v-for="(b, bIdx) in item.deliverables" :key="bIdx" class="mini-bullet-row">
                        <span class="dot">•</span>
                        <input
                          v-model="item.deliverables[bIdx]"
                          type="text"
                          maxlength="255"
                          class="form-input mini-input"
                          placeholder="اكتب ميزة أو تفصيل البند..."
                        />
                        <button type="button" class="mini-del-btn" @click="removeItemBullet(idx, bIdx)">✕</button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- 4. الملاحظات والشروط -->
              <div class="section-box">
                <div class="form-grid-2">
                  <div class="form-group">
                    <label class="form-label">ملاحظات للعميل (اختياري)</label>
                    <textarea v-model="form.notes" rows="2" maxlength="3000" class="form-textarea" placeholder="أي توضيحات أو ملاحظات إضافية..."></textarea>
                  </div>
                  <div class="form-group">
                    <label class="form-label">الشروط والأحكام / شروط الدفع (اختياري)</label>
                    <textarea v-model="form.terms_and_conditions" rows="2" maxlength="5000" class="form-textarea" placeholder="مثال: يسري العرض لمدة 14 يوماً، دفعة تعاقد 50%..."></textarea>
                  </div>
                </div>
              </div>
            </div>

            <!-- العمود الجانبي: الملخص المالي الرسمي وحقول الخصم والضريبة -->
            <aside class="builder-summary-col">
              <div class="summary-panel">
                <div class="summary-panel-head">
                  <span>📊 الملخص المالي النهائي</span>
                  <span class="doc-tag">{{ form.document_type === 'invoice' ? 'فاتورة' : 'عرض سعر' }}</span>
                </div>

                <div class="summary-client-chip">
                  <small>موجّه إلى:</small>
                  <strong>{{ resolvedClientDisplayName }}</strong>
                  <span v-if="form.client_company">{{ form.client_company }}</span>
                </div>

                <div class="summary-lines">
                  <div class="s-line">
                    <span>عدد الخدمات / البنود</span>
                    <strong>{{ form.items.length }}</strong>
                  </div>
                  <div class="s-line">
                    <span>المجموع الفرعي</span>
                    <strong>{{ formatMoney(computedSubtotal) }} {{ form.currency }}</strong>
                  </div>
                </div>

                <!-- حقول الخصم الاختيارية -->
                <div class="optional-calc-box">
                  <label class="form-label">الخصم (اختياري)</label>
                  <div class="discount-row">
                    <select v-model="form.discount_type" class="form-select">
                      <option value="none">بدون خصم</option>
                      <option value="percentage">نسبة (%)</option>
                      <option value="fixed">مبلغ ثابت</option>
                    </select>
                    <input
                      v-if="form.discount_type !== 'none'"
                      v-model="form.discount_value"
                      type="number"
                      step="0.01"
                      min="0"
                      class="form-input"
                      :class="{ 'is-invalid': errors.discount_value }"
                      :placeholder="form.discount_type === 'percentage' ? '%' : form.currency"
                    />
                  </div>
                  <small v-if="errors.discount_value" class="field-error">{{ errors.discount_value }}</small>
                  <div v-if="computedDiscount > 0" class="computed-sub-row text-amber">
                    <span>قيمة الخصم المخصومة:</span>
                    <strong>- {{ formatMoney(computedDiscount) }} {{ form.currency }}</strong>
                  </div>
                </div>

                <!-- حقل الضريبة الاختياري -->
                <div class="optional-calc-box">
                  <div class="tax-head">
                    <label class="form-label">ضريبة القيمة المضافة % (اختياري)</label>
                    <div class="quick-tax-pills">
                      <button type="button" class="tax-pill" @click="form.tax_rate = 0">0%</button>
                      <button type="button" class="tax-pill" @click="form.tax_rate = 14">14%</button>
                      <button type="button" class="tax-pill" @click="form.tax_rate = 15">15%</button>
                    </div>
                  </div>
                  <input
                    v-model="form.tax_rate"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    class="form-input"
                    :class="{ 'is-invalid': errors.tax_rate }"
                    placeholder="0"
                  />
                  <small v-if="errors.tax_rate" class="field-error">{{ errors.tax_rate }}</small>
                  <div v-if="computedTax > 0" class="computed-sub-row text-cyan">
                    <span>قيمة الضريبة المضافة:</span>
                    <strong>+ {{ formatMoney(computedTax) }} {{ form.currency }}</strong>
                  </div>
                </div>

                <!-- الإجمالي النهائي -->
                <div class="grand-total-box">
                  <small>الإجمالي النهائي المستحق</small>
                  <strong>{{ formatMoney(computedTotal) }} <span>{{ form.currency }}</span></strong>
                </div>

                <!-- حالة المستند -->
                <div class="form-group">
                  <label class="form-label">حالة المستند عند الحفظ</label>
                  <select v-model="form.status" class="form-select">
                    <option value="draft">مسودة (Draft)</option>
                    <option value="sent">مُرسل للعميل (Sent)</option>
                    <option value="approved">معتمد من العميل (Approved)</option>
                  </select>
                </div>

                <div class="summary-actions">
                  <button type="submit" class="btn-save-quote" :disabled="submitting">
                    {{ submitting ? 'جارٍ الحفظ...' : (isEditing ? 'حفظ التعديلات 💾' : 'حفظ وإصدار المستند ✓') }}
                  </button>
                  <button type="button" class="btn-cancel-quote" @click="$emit('close')">إلغاء</button>
                </div>
              </div>
            </aside>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import alertService from '@/services/alertService'
import { pricingApi } from '../api/pricingApi'
import { extractServerErrors, validateQuotationForm } from '../validation/pricingValidator'

const props = defineProps({
  show: { type: Boolean, default: false },
  quotation: { type: Object, default: null },
  defaultDocType: { type: String, default: 'quotation' },
  billingTypes: { type: Array, default: () => [] },
  currencies: { type: Array, default: () => ['EGP', 'USD', 'SAR', 'AED'] },
  defaultCurrency: { type: String, default: 'EGP' },
})

const emit = defineEmits(['close', 'saved'])

const isEditing = computed(() => Boolean(props.quotation?.id))
const submitting = ref(false)
const errors = ref({})
const clientMode = ref('registered')
const selectedCatalogServiceId = ref('')

const clients = ref([])
const serviceOptions = ref([])

const getLocalDate = (offsetDays = 0) => {
  const d = new Date()
  if (offsetDays) d.setDate(d.getDate() + offsetDays)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const form = reactive({
  document_type: 'quotation',
  status: 'sent',
  title: '',
  client_id: '',
  client_name: '',
  client_company: '',
  client_phone: '',
  client_email: '',
  client_address: '',
  issue_date: getLocalDate(0),
  valid_until: getLocalDate(14),
  currency: 'EGP',
  discount_type: 'none',
  discount_value: 0,
  tax_rate: 0,
  notes: '',
  terms_and_conditions: '1. يسري هذا العرض لمدة 14 يوماً من تاريخ إصداره.\n2. يتم البدء في التنفيذ فور اعتماد العرض وسداد الدفعة المقدمة المتفق عليها.',
  items: [],
})

const resolvedClientDisplayName = computed(() => {
  if (clientMode.value === 'registered') {
    const found = clients.value.find((c) => Number(c.id) === Number(form.client_id))
    return found?.name || form.client_name || 'لم يُختر عميل بعد'
  }
  return form.client_name.trim() || 'لم يُدخل اسم العميل بعد'
})

const computedSubtotal = computed(() =>
  form.items.reduce((acc, it) => acc + Number(it.quantity || 0) * Number(it.unit_price || 0), 0),
)

const computedDiscount = computed(() => {
  const sub = computedSubtotal.value
  const val = Math.max(0, Number(form.discount_value || 0))
  if (form.discount_type === 'percentage') {
    return Math.min(sub, (sub * Math.min(100, val)) / 100)
  }
  if (form.discount_type === 'fixed') {
    return Math.min(sub, val)
  }
  return 0
})

const computedTax = computed(() => {
  const base = Math.max(0, computedSubtotal.value - computedDiscount.value)
  const rate = Math.max(0, Math.min(100, Number(form.tax_rate || 0)))
  return (base * rate) / 100
})

const computedTotal = computed(() =>
  Math.max(0, computedSubtotal.value - computedDiscount.value + computedTax.value),
)

const formatMoney = (val) =>
  Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const loadLookups = async () => {
  try {
    const [clientsRes, servicesRes] = await Promise.allSettled([
      clients.value.length === 0 ? pricingApi.getClientOptions() : Promise.resolve({ data: { data: clients.value } }),
      pricingApi.getServiceOptions(),
    ])
    if (clientsRes.status === 'fulfilled') {
      clients.value = clientsRes.value.data?.data || clientsRes.value.data || []
    }
    if (servicesRes.status === 'fulfilled') {
      serviceOptions.value = servicesRes.value.data?.data || []
    }
  } catch (err) {
    console.error('Failed to load quotation builder lookups:', err)
  }
}

const initForm = async () => {
  errors.value = {}
  selectedCatalogServiceId.value = ''
  await loadLookups()

  if (props.quotation?.id) {
    let q = props.quotation
    if (!Array.isArray(q.items)) {
      try {
        const res = await pricingApi.getQuotation(q.id)
        q = res.data?.data || q
      } catch {
        // fallback to existing prop
      }
    }
    clientMode.value = q.client_id ? 'registered' : 'external'
    form.document_type = q.document_type || 'quotation'
    form.status = q.status || 'draft'
    form.title = q.title || ''
    form.client_id = q.client_id || ''
    form.client_name = q.client_name || ''
    form.client_company = q.client_company || ''
    form.client_phone = q.client_phone || ''
    form.client_email = q.client_email || ''
    form.client_address = q.client_address || ''
    form.issue_date = q.issue_date || getLocalDate(0)
    form.valid_until = q.valid_until || ''
    form.currency = q.currency || props.defaultCurrency || 'EGP'
    form.discount_type = q.discount_type || 'none'
    form.discount_value = Number(q.discount_value || 0)
    form.tax_rate = Number(q.tax_rate || 0)
    form.notes = q.notes || ''
    form.terms_and_conditions = q.terms_and_conditions || ''
    form.items = (q.items || []).map((it) => ({
      pricing_service_id: it.pricing_service_id || null,
      service_name: it.service_name || '',
      service_code: it.service_code || '',
      billing_type: it.billing_type || 'fixed',
      description: it.description || '',
      deliverables: Array.isArray(it.deliverables) ? [...it.deliverables] : [],
      quantity: Number(it.quantity || 1),
      unit_price: Number(it.unit_price || 0),
    }))
  } else {
    clientMode.value = 'registered'
    form.document_type = props.defaultDocType || 'quotation'
    form.status = 'sent'
    form.title = ''
    form.client_id = ''
    form.client_name = ''
    form.client_company = ''
    form.client_phone = ''
    form.client_email = ''
    form.client_address = ''
    form.issue_date = getLocalDate(0)
    form.valid_until = form.document_type === 'quotation' ? getLocalDate(14) : ''
    form.currency = props.defaultCurrency || 'EGP'
    form.discount_type = 'none'
    form.discount_value = 0
    form.tax_rate = 0
    form.notes = ''
    form.terms_and_conditions =
      '1. يسري هذا العرض لمدة 14 يوماً من تاريخ إصداره.\n2. يتم البدء في التنفيذ فور اعتماد العرض وسداد الدفعة المقدمة المتفق عليها.'
    form.items = []
  }
}

watch(() => props.show, (open) => {
  if (open) initForm()
})

const switchClientMode = (mode) => {
  clientMode.value = mode
  errors.value = {}
  if (mode === 'external') {
    form.client_id = ''
  } else {
    form.client_name = ''
    form.client_company = ''
  }
}

const onRegisteredClientChange = () => {
  const c = clients.value.find((cl) => Number(cl.id) === Number(form.client_id))
  if (c) {
    form.client_name = c.name
  }
}

const addServiceFromCatalog = () => {
  const srv = serviceOptions.value.find((s) => Number(s.id) === Number(selectedCatalogServiceId.value))
  if (!srv) return

  form.items.push({
    pricing_service_id: srv.id,
    service_name: srv.name,
    service_code: srv.code || '',
    billing_type: srv.billing_type || 'fixed',
    description: srv.summary || '',
    deliverables: Array.isArray(srv.deliverables) ? [...srv.deliverables] : [],
    quantity: 1,
    unit_price: Number(srv.unit_price || 0),
  })

  if (form.items.length === 1 && srv.currency) {
    form.currency = srv.currency
  }
  selectedCatalogServiceId.value = ''
}

const addCustomItem = () => {
  form.items.push({
    pricing_service_id: null,
    service_name: '',
    service_code: '',
    billing_type: 'fixed',
    description: '',
    deliverables: [''],
    quantity: 1,
    unit_price: 0,
  })
}

const removeItem = (idx) => {
  form.items.splice(idx, 1)
}

const addItemBullet = (itemIdx) => {
  form.items[itemIdx].deliverables.push('')
}

const removeItemBullet = (itemIdx, bulletIdx) => {
  form.items[itemIdx].deliverables.splice(bulletIdx, 1)
}

const submitForm = async () => {
  const clientErrors = validateQuotationForm(form, clientMode.value)
  if (Object.keys(clientErrors).length > 0) {
    errors.value = clientErrors
    alertService.toast(Object.values(clientErrors)[0], 'warning')
    return
  }

  submitting.value = true
  errors.value = {}
  try {
    const payload = {
      document_type: form.document_type,
      status: form.status,
      title: form.title.trim() || null,
      client_id: clientMode.value === 'registered' ? Number(form.client_id) : null,
      client_name: clientMode.value === 'external' ? form.client_name.trim() : null,
      client_company: form.client_company.trim() || null,
      client_phone: form.client_phone.trim() || null,
      client_email: form.client_email.trim() || null,
      client_address: form.client_address.trim() || null,
      issue_date: form.issue_date,
      valid_until: form.valid_until || null,
      currency: form.currency,
      discount_type: form.discount_type || 'none',
      discount_value: form.discount_type === 'none' ? 0 : Number(form.discount_value || 0),
      tax_rate: Number(form.tax_rate || 0),
      notes: form.notes.trim() || null,
      terms_and_conditions: form.terms_and_conditions.trim() || null,
      items: form.items.map((it) => ({
        pricing_service_id: it.pricing_service_id || null,
        service_name: it.service_name.trim(),
        service_code: it.service_code || null,
        billing_type: it.billing_type || 'fixed',
        description: it.description?.trim() || null,
        deliverables: (it.deliverables || []).map((d) => String(d || '').trim()).filter((d) => d !== ''),
        quantity: Number(it.quantity),
        unit_price: Number(it.unit_price),
      })),
    }

    let res
    if (isEditing.value) {
      res = await pricingApi.updateQuotation(props.quotation.id, payload)
      alertService.toast('تم تحديث المستند المالي بنجاح', 'success')
    } else {
      res = await pricingApi.createQuotation(payload)
      alertService.toast('تم إصدار المستند المالي بنجاح', 'success')
    }

    emit('saved', res.data?.data)
    emit('close')
  } catch (err) {
    const parsed = extractServerErrors(err, 'تعذر حفظ عرض السعر / الفاتورة')
    errors.value = parsed.fieldErrors
    alertService.toast(parsed.message, 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.pricing-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: rgba(3, 7, 24, 0.85);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
}

.builder-modal-card {
  width: min(1240px, 97vw);
  max-height: 94vh;
  background: linear-gradient(165deg, #10183b 0%, #090e26 100%);
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.78);
}

.modal-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 22px;
  background: rgba(14, 22, 60, 0.75);
  border-bottom: 1px solid rgba(135, 155, 230, 0.16);
}

.header-title { display: flex; align-items: center; gap: 12px; }
.header-icon { font-size: 22px; }
.header-title h3 { margin: 0; font-size: 16.5px; font-weight: 800; color: #f8fafc; }
.header-title p { margin: 2px 0 0; font-size: 12px; color: #94a3b8; }

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.05);
  color: #cbd5e1;
  cursor: pointer;
}

.builder-form { flex: 1; min-height: 0; display: flex; flex-direction: column; }

.builder-layout {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 340px;
  overflow: hidden;
}

.builder-main-col {
  overflow-y: auto;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.builder-summary-col {
  overflow-y: auto;
  padding: 18px;
  background: rgba(8, 12, 32, 0.72);
  border-right: 1px solid rgba(135, 155, 230, 0.16);
}

.section-box {
  background: rgba(13, 20, 51, 0.7);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 14px;
  padding: 15px;
}

.section-box.box-invalid { border-color: #f43f5e; }

.doc-type-switch { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.doc-pill {
  padding: 10px 14px;
  border-radius: 10px;
  background: rgba(8, 13, 36, 0.7);
  border: 1px solid rgba(135, 155, 230, 0.2);
  color: #94a3b8;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}
.doc-pill.active {
  background: rgba(56, 189, 248, 0.14);
  border-color: #38bdf8;
  color: #f8fafc;
}

.mt-12 { margin-top: 12px; }
.form-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.col-span-3 { grid-column: 1 / -1; }
.col-span-2 { grid-column: 1 / -1; }

.form-group { display: flex; flex-direction: column; gap: 5px; }
.form-label { font-size: 12px; font-weight: 700; color: #cbd5e1; }
.form-label.required::after { content: ' *'; color: #f43f5e; }
.hint-inline { font-size: 11px; color: #64748b; font-weight: 500; }

.form-input, .form-select, .form-textarea {
  background: rgba(8, 13, 36, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 9px;
  padding: 8px 11px;
  color: #f8fafc;
  font-size: 13px;
  outline: none;
}

.is-invalid { border-color: #f43f5e !important; }
.ltr-input { direction: ltr; text-align: left; }
.field-error { color: #fb7185; font-size: 11px; }
.block-err { display: block; margin-bottom: 8px; }

.section-head-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}

.section-head-row h4 { margin: 0; font-size: 14px; font-weight: 800; color: #f8fafc; }

.client-mode-toggle { display: flex; gap: 6px; }
.mode-btn {
  padding: 5px 11px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(135, 155, 230, 0.18);
  color: #94a3b8;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.mode-btn.active { background: rgba(56, 189, 248, 0.16); border-color: #38bdf8; color: #f8fafc; }

.btn-add-custom {
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(135, 155, 230, 0.24);
  color: #e2e8f0;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.catalog-picker-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.picker-select { flex: 1; }
.btn-insert-service {
  background: linear-gradient(135deg, #0ea5e9, #38bdf8);
  color: #081028;
  border: none;
  border-radius: 9px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}
.btn-insert-service:disabled { opacity: 0.4; cursor: not-allowed; }

.empty-items {
  text-align: center;
  padding: 22px;
  border: 1px dashed rgba(135, 155, 230, 0.22);
  border-radius: 10px;
  color: #94a3b8;
  font-size: 13px;
}

.quote-items-list { display: flex; flex-direction: column; gap: 12px; }

.quote-item-card {
  background: rgba(8, 13, 36, 0.72);
  border: 1px solid rgba(135, 155, 230, 0.18);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.item-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid rgba(135, 155, 230, 0.12);
  padding-bottom: 8px;
}
.item-num { font-size: 12px; font-weight: 800; color: #38bdf8; }
.item-code { font-family: monospace; font-size: 11px; color: #94a3b8; background: rgba(255, 255, 255, 0.06); padding: 1px 6px; border-radius: 5px; }
.item-head-actions { margin-right: auto; display: flex; align-items: center; gap: 12px; }
.item-subtotal { font-size: 12.5px; color: #cbd5e1; }
.item-subtotal strong { color: #34d399; }
.remove-item-btn { background: none; border: none; cursor: pointer; font-size: 14px; }

.item-fields-grid {
  display: grid;
  grid-template-columns: 2fr 1.2fr 0.8fr 1fr;
  gap: 10px;
}
.price-val { font-weight: 800; color: #38bdf8; }

.item-bullets-box {
  background: rgba(16, 24, 59, 0.45);
  border-radius: 9px;
  padding: 9px 11px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.bullets-box-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11.5px;
  color: #94a3b8;
  font-weight: 700;
}
.add-mini-bullet {
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.3);
  color: #38bdf8;
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 11px;
  cursor: pointer;
}
.mini-bullet-row { display: flex; align-items: center; gap: 6px; }
.mini-bullet-row .dot { color: #38bdf8; font-weight: 800; }
.mini-input { flex: 1; padding: 5px 9px; font-size: 12px; }
.mini-del-btn { background: none; border: none; color: #fb7185; cursor: pointer; font-size: 12px; }

/* الملخص الجانبي */
.summary-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.summary-panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 800;
  font-size: 14.5px;
  color: #f8fafc;
}
.doc-tag {
  font-size: 11px;
  padding: 2px 9px;
  border-radius: 12px;
  background: rgba(56, 189, 248, 0.14);
  color: #38bdf8;
}

.summary-client-chip {
  background: rgba(16, 24, 59, 0.7);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 10px;
  padding: 10px 12px;
}
.summary-client-chip small { display: block; font-size: 11px; color: #94a3b8; }
.summary-client-chip strong { display: block; font-size: 13.5px; color: #f8fafc; margin-top: 2px; }
.summary-client-chip span { font-size: 11.5px; color: #38bdf8; }

.summary-lines {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 0;
  border-top: 1px solid rgba(135, 155, 230, 0.14);
  border-bottom: 1px solid rgba(135, 155, 230, 0.14);
}
.s-line { display: flex; justify-content: space-between; font-size: 13px; color: #cbd5e1; }

.optional-calc-box {
  background: rgba(13, 20, 51, 0.65);
  border: 1px solid rgba(135, 155, 230, 0.14);
  border-radius: 10px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.discount-row { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
.tax-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; }
.quick-tax-pills { display: flex; gap: 4px; }
.tax-pill {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(135, 155, 230, 0.2);
  color: #cbd5e1;
  border-radius: 5px;
  padding: 1px 6px;
  font-size: 10.5px;
  cursor: pointer;
}

.computed-sub-row { display: flex; justify-content: space-between; font-size: 12px; }
.text-amber { color: #fbbf24; }
.text-cyan { color: #38bdf8; }

.grand-total-box {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.16), rgba(56, 189, 248, 0.14));
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 12px;
  padding: 12px 14px;
}
.grand-total-box small { display: block; font-size: 11.5px; color: #cbd5e1; }
.grand-total-box strong { display: block; font-size: 22px; font-weight: 900; color: #34d399; margin-top: 2px; }
.grand-total-box span { font-size: 13px; color: #e2e8f0; }

.summary-actions { display: flex; flex-direction: column; gap: 8px; margin-top: 4px; }

.btn-save-quote {
  width: 100%;
  padding: 11px;
  border-radius: 10px;
  background: linear-gradient(135deg, #00f2fe, #4facfe);
  border: none;
  color: #081028;
  font-weight: 800;
  font-size: 14px;
  cursor: pointer;
}

.btn-cancel-quote {
  width: 100%;
  padding: 9px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #cbd5e1;
  font-size: 13px;
  cursor: pointer;
}

@media (max-width: 960px) {
  .builder-layout { grid-template-columns: 1fr; overflow-y: auto; }
  .builder-main-col, .builder-summary-col { overflow-y: visible; }
  .item-fields-grid { grid-template-columns: 1fr 1fr; }
}
</style>
