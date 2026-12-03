<template>
  <Teleport to="body">
    <div v-if="show" class="pricing-modal-overlay" role="dialog" aria-modal="true" @click.self="$emit('close')">
      <div class="pricing-modal-card" dir="rtl">
        <header class="modal-header">
          <div class="header-title">
            <span class="header-icon">🏷️</span>
            <div>
              <h3>{{ isEditing ? 'تعديل بيانات وسعر الخدمة' : 'إضافة خدمة جديدة للكتالوج' }}</h3>
              <p>حدّد السعر الأساسي واكتب تفاصيل وما توفره الخدمة على هيئة نقاط واضحة للعملاء</p>
            </div>
          </div>
          <button type="button" class="close-btn" aria-label="إغلاق" @click="$emit('close')">✕</button>
        </header>

        <form class="modal-form" @submit.prevent="submitForm">
          <div class="modal-body">
            <div class="form-grid">
              <!-- اسم الخدمة -->
              <div class="form-group col-span-2">
                <label class="form-label required">اسم الخدمة / الباقة</label>
                <input
                  v-model="form.name"
                  type="text"
                  maxlength="191"
                  class="form-input"
                  :class="{ 'is-invalid': errors.name }"
                  placeholder="مثال: باقة إدارة حسابات التواصل الاجتماعي المتكاملة"
                />
                <small v-if="errors.name" class="field-error">{{ errors.name }}</small>
              </div>

              <!-- التصنيف -->
              <div class="form-group">
                <label class="form-label">تصنيف الخدمة</label>
                <select v-model="form.category_id" class="form-select">
                  <option :value="null">بدون تصنيف</option>
                  <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                    {{ cat.name }}
                  </option>
                </select>
                <small v-if="errors.category_id" class="field-error">{{ errors.category_id }}</small>
              </div>

              <!-- الكود المرجعي -->
              <div class="form-group">
                <label class="form-label">كود الخدمة <span class="hint-inline">(يولّد تلقائياً إذا تُرك فارغاً)</span></label>
                <input
                  v-model="form.code"
                  type="text"
                  maxlength="40"
                  class="form-input ltr-input"
                  :class="{ 'is-invalid': errors.code }"
                  placeholder="SRV-001"
                />
                <small v-if="errors.code" class="field-error">{{ errors.code }}</small>
              </div>

              <!-- نوع التسعير -->
              <div class="form-group">
                <label class="form-label required">طبيعة التسعير</label>
                <select v-model="form.billing_type" class="form-select" :class="{ 'is-invalid': errors.billing_type }">
                  <option v-for="bt in billingTypes" :key="bt.value" :value="bt.value">
                    {{ bt.label }}
                  </option>
                </select>
                <small v-if="errors.billing_type" class="field-error">{{ errors.billing_type }}</small>
              </div>

              <!-- السعر الأساسي والعملة -->
              <div class="form-group">
                <label class="form-label required">سعر الخدمة الأساسي</label>
                <div class="price-currency-row">
                  <input
                    v-model="form.unit_price"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="999999999.99"
                    class="form-input price-input"
                    :class="{ 'is-invalid': errors.unit_price }"
                    placeholder="0.00"
                  />
                  <select v-model="form.currency" class="form-select currency-select">
                    <option v-for="cur in currencies" :key="cur" :value="cur">{{ cur }}</option>
                  </select>
                </div>
                <small v-if="errors.unit_price" class="field-error">{{ errors.unit_price }}</small>
              </div>

              <!-- وصف مختصر -->
              <div class="form-group col-span-2">
                <label class="form-label">نبذة تعريفية مختصرة <span class="hint-inline">(اختياري)</span></label>
                <textarea
                  v-model="form.summary"
                  rows="2"
                  maxlength="2000"
                  class="form-textarea"
                  placeholder="وصف مختصر يوضح الهدف من الخدمة ونطاقها العام..."
                ></textarea>
              </div>

              <!-- محرر النقاط التفصيلية (Deliverables) -->
              <div class="form-group col-span-2 deliverables-editor-box" :class="{ 'box-invalid': errors.deliverables }">
                <div class="deliverables-head">
                  <div>
                    <label class="form-label required">ما توفره الخدمة (نقاط ومزايا الخدمة)</label>
                    <small class="deliverables-sub">تظهر هذه النقاط بوضوح داخل عروض الأسعار والفواتير الصادرة للعملاء</small>
                  </div>
                  <button type="button" class="add-bullet-btn" @click="addBullet">
                    <span>＋</span> إضافة نقطة
                  </button>
                </div>

                <div class="bullets-list">
                  <div v-for="(bullet, idx) in form.deliverables" :key="idx" class="bullet-row">
                    <span class="bullet-index">{{ idx + 1 }}.</span>
                    <input
                      v-model="form.deliverables[idx]"
                      type="text"
                      maxlength="255"
                      class="form-input bullet-input"
                      placeholder="مثال: تصميم 12 منشوراً احترافياً شهرياً متوافقاً مع الهوية..."
                      @keydown.enter.prevent="addBullet"
                    />
                    <div class="bullet-controls">
                      <button
                        type="button"
                        class="ctrl-btn"
                        :disabled="idx === 0"
                        title="تحريك لأعلى"
                        @click="moveBullet(idx, -1)"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        class="ctrl-btn"
                        :disabled="idx === form.deliverables.length - 1"
                        title="تحريك لأسفل"
                        @click="moveBullet(idx, 1)"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        class="ctrl-btn danger"
                        :disabled="form.deliverables.length <= 1"
                        title="حذف النقطة"
                        @click="removeBullet(idx)"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                </div>
                <small v-if="errors.deliverables" class="field-error">{{ errors.deliverables }}</small>
              </div>

              <!-- الترتيب والحالة -->
              <div class="form-group">
                <label class="form-label">ترتيب العرض</label>
                <input v-model.number="form.sort_order" type="number" min="0" max="99999" class="form-input" />
              </div>

              <div class="form-group">
                <label class="form-label">حالة الخدمة</label>
                <select v-model="form.is_active" class="form-select">
                  <option :value="true">مفعلة ومتاحة في عروض الأسعار</option>
                  <option :value="false">معطلة مؤقتاً</option>
                </select>
              </div>
            </div>
          </div>

          <footer class="modal-footer">
            <button type="button" class="btn-cancel" @click="$emit('close')">إلغاء</button>
            <button type="submit" class="btn-save" :disabled="submitting">
              <span v-if="submitting" class="spinner-inline"></span>
              <span>{{ isEditing ? 'حفظ تعديلات الخدمة' : 'حفظ وإضافة الخدمة' }}</span>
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
import { pricingApi } from '../api/pricingApi'
import { extractServerErrors, validateServiceForm } from '../validation/pricingValidator'

const props = defineProps({
  show: { type: Boolean, default: false },
  service: { type: Object, default: null },
  categories: { type: Array, default: () => [] },
  billingTypes: { type: Array, default: () => [] },
  currencies: { type: Array, default: () => ['EGP', 'USD', 'SAR', 'AED'] },
  defaultCurrency: { type: String, default: 'EGP' },
})

const emit = defineEmits(['close', 'saved'])

const isEditing = computed(() => Boolean(props.service?.id))
const submitting = ref(false)
const errors = ref({})

const form = reactive({
  name: '',
  category_id: null,
  code: '',
  billing_type: 'fixed',
  unit_price: '',
  currency: 'EGP',
  summary: '',
  deliverables: [''],
  sort_order: 0,
  is_active: true,
})

const initForm = () => {
  errors.value = {}
  if (props.service) {
    form.name = props.service.name || ''
    form.category_id = props.service.category_id ?? null
    form.code = props.service.code || ''
    form.billing_type = props.service.billing_type || 'fixed'
    form.unit_price = props.service.unit_price ?? ''
    form.currency = props.service.currency || props.defaultCurrency || 'EGP'
    form.summary = props.service.summary || ''
    form.deliverables = Array.isArray(props.service.deliverables) && props.service.deliverables.length > 0
      ? [...props.service.deliverables]
      : ['']
    form.sort_order = Number(props.service.sort_order || 0)
    form.is_active = props.service.is_active !== false
  } else {
    form.name = ''
    form.category_id = null
    form.code = ''
    form.billing_type = props.billingTypes[0]?.value || 'fixed'
    form.unit_price = ''
    form.currency = props.defaultCurrency || 'EGP'
    form.summary = ''
    form.deliverables = ['']
    form.sort_order = 0
    form.is_active = true
  }
}

watch(() => props.show, (open) => {
  if (open) initForm()
})

const addBullet = () => {
  if (form.deliverables.length >= 30) {
    alertService.toast('الحد الأقصى 30 نقطة تفصيلية للخدمة الواحدة.', 'warning')
    return
  }
  form.deliverables.push('')
}

const removeBullet = (idx) => {
  if (form.deliverables.length <= 1) return
  form.deliverables.splice(idx, 1)
}

const moveBullet = (idx, direction) => {
  const target = idx + direction
  if (target < 0 || target >= form.deliverables.length) return
  const temp = form.deliverables[idx]
  form.deliverables[idx] = form.deliverables[target]
  form.deliverables[target] = temp
}

const submitForm = async () => {
  const clientErrors = validateServiceForm(form)
  if (Object.keys(clientErrors).length > 0) {
    errors.value = clientErrors
    alertService.toast(Object.values(clientErrors)[0], 'warning')
    return
  }

  submitting.value = true
  errors.value = {}
  try {
    const payload = {
      name: form.name.trim(),
      category_id: form.category_id || null,
      code: form.code.trim() || null,
      billing_type: form.billing_type,
      unit_price: Number(form.unit_price),
      currency: form.currency,
      summary: form.summary.trim() || null,
      deliverables: form.deliverables.map((d) => String(d || '').trim()).filter((d) => d !== ''),
      sort_order: Number(form.sort_order || 0),
      is_active: Boolean(form.is_active),
    }

    let res
    if (isEditing.value) {
      res = await pricingApi.updateService(props.service.id, payload)
      alertService.toast('تم تحديث الخدمة وسعرها بنجاح', 'success')
    } else {
      res = await pricingApi.createService(payload)
      alertService.toast('تم إضافة الخدمة إلى كتالوج التسعير بنجاح', 'success')
    }

    emit('saved', res.data?.data)
    emit('close')
  } catch (err) {
    const parsed = extractServerErrors(err, 'تعذر حفظ بيانات الخدمة')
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
  background: rgba(3, 7, 24, 0.82);
  backdrop-filter: blur(7px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.pricing-modal-card {
  width: min(720px, 96vw);
  max-height: 92vh;
  background: linear-gradient(165deg, #10183b 0%, #0a0f29 100%);
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 18px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.72);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 22px;
  border-bottom: 1px solid rgba(135, 155, 230, 0.16);
  background: rgba(14, 22, 60, 0.65);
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

.modal-form {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px 22px;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.col-span-2 { grid-column: 1 / -1; }
.form-group { display: flex; flex-direction: column; gap: 6px; }
.form-label { font-size: 12.5px; font-weight: 700; color: #cbd5e1; }
.form-label.required::after { content: ' *'; color: #f43f5e; }
.hint-inline { font-size: 11px; color: #64748b; font-weight: 500; }

.form-input, .form-select, .form-textarea {
  background: rgba(8, 14, 40, 0.72);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 10px;
  padding: 9px 12px;
  color: #f8fafc;
  font-size: 13.5px;
  outline: none;
}

.form-input:focus, .form-select:focus, .form-textarea:focus {
  border-color: #38bdf8;
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.15);
}

.is-invalid { border-color: #f43f5e !important; }
.ltr-input { direction: ltr; text-align: left; }

.price-currency-row {
  display: grid;
  grid-template-columns: 1fr 96px;
  gap: 8px;
}

.price-input {
  font-weight: 800;
  color: #38bdf8;
}

.deliverables-editor-box {
  background: rgba(8, 14, 40, 0.55);
  border: 1px solid rgba(135, 155, 230, 0.2);
  border-radius: 12px;
  padding: 14px;
}

.deliverables-editor-box.box-invalid {
  border-color: #f43f5e;
}

.deliverables-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
}

.deliverables-sub {
  display: block;
  font-size: 11.5px;
  color: #94a3b8;
  margin-top: 2px;
}

.add-bullet-btn {
  flex-shrink: 0;
  background: rgba(56, 189, 248, 0.14);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.32);
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}

.bullets-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bullet-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bullet-index {
  width: 22px;
  font-size: 12px;
  font-weight: 700;
  color: #94a3b8;
  text-align: center;
}

.bullet-input { flex: 1; }

.bullet-controls {
  display: flex;
  gap: 4px;
}

.ctrl-btn {
  width: 28px;
  height: 32px;
  border-radius: 7px;
  border: 1px solid rgba(135, 155, 230, 0.2);
  background: rgba(255, 255, 255, 0.05);
  color: #cbd5e1;
  cursor: pointer;
  font-size: 12px;
}

.ctrl-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.ctrl-btn.danger { color: #fb7185; border-color: rgba(244, 63, 94, 0.25); }

.field-error { color: #fb7185; font-size: 11.5px; margin-top: 2px; }

.modal-footer {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 22px;
  border-top: 1px solid rgba(135, 155, 230, 0.15);
  background: rgba(14, 22, 60, 0.45);
}

.btn-cancel {
  padding: 9px 18px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #cbd5e1;
  cursor: pointer;
  font-size: 13px;
}

.btn-save {
  padding: 9px 22px;
  border-radius: 9px;
  background: linear-gradient(135deg, #00f2fe, #4facfe);
  border: none;
  color: #081028;
  font-weight: 800;
  font-size: 13.5px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.spinner-inline {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(8, 16, 40, 0.3);
  border-top-color: #081028;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 640px) {
  .form-grid { grid-template-columns: 1fr; }
}
</style>
