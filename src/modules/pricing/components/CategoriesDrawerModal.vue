<template>
  <Teleport to="body">
    <div v-if="show" class="pricing-modal-overlay" role="dialog" aria-modal="true" @click.self="$emit('close')">
      <div class="pricing-modal-card cat-modal-card" dir="rtl">
        <header class="modal-header">
          <div class="header-title">
            <span class="header-icon">🗂️</span>
            <div>
              <h3>تصنيفات الخدمات التسعيرية</h3>
              <p>تنظيم باقات وخدمات الشركة في مجموعات واضحة</p>
            </div>
          </div>
          <button type="button" class="close-btn" aria-label="إغلاق" @click="$emit('close')">✕</button>
        </header>

        <div class="modal-body">
          <!-- نموذج إضافة / تعديل تصنيف -->
          <form class="cat-form-box" @submit.prevent="saveCategory">
            <div class="cat-form-grid">
              <div class="form-group">
                <label class="form-label required">{{ editingId ? 'تعديل اسم التصنيف' : 'اسم التصنيف الجديد' }}</label>
                <input
                  v-model="form.name"
                  type="text"
                  maxlength="150"
                  class="form-input"
                  :class="{ 'is-invalid': errors.name }"
                  placeholder="مثال: التسويق الرقمي، تطوير المواقع..."
                />
                <small v-if="errors.name" class="field-error">{{ errors.name }}</small>
              </div>

              <div class="form-group color-group">
                <label class="form-label">لون التمييز</label>
                <div class="color-row">
                  <input v-model="form.color" type="color" class="color-picker" />
                  <input v-model="form.color" type="text" maxlength="20" class="form-input ltr-input" />
                </div>
              </div>
            </div>

            <div class="cat-form-actions">
              <label class="checkbox-inline">
                <input v-model="form.is_active" type="checkbox" />
                <span>مفعّل</span>
              </label>

              <div class="btn-pair">
                <button v-if="editingId" type="button" class="btn-ghost-sm" @click="resetForm">إلغاء التعديل</button>
                <button type="submit" class="btn-primary-sm" :disabled="submitting">
                  {{ submitting ? 'جارٍ الحفظ...' : (editingId ? 'حفظ التعديل' : 'إضافة التصنيف') }}
                </button>
              </div>
            </div>
          </form>

          <!-- قائمة التصنيفات الحالية -->
          <div class="cat-list-section">
            <div v-if="categories.length === 0" class="empty-cats">
              لا توجد تصنيفات مضافة بعد. يمكنك إضافة أول تصنيف من الأعلى.
            </div>
            <div v-else class="cat-rows">
              <div v-for="cat in categories" :key="cat.id" class="cat-row-item">
                <div class="cat-row-info">
                  <span class="cat-dot" :style="{ backgroundColor: cat.color || '#38bdf8' }"></span>
                  <div>
                    <strong>{{ cat.name }}</strong>
                    <small>{{ cat.services_count || 0 }} خدمة — {{ cat.is_active ? 'مفعّل' : 'معطّل' }}</small>
                  </div>
                </div>
                <div class="cat-row-actions">
                  <button type="button" class="action-link edit" @click="startEdit(cat)">تعديل</button>
                  <button type="button" class="action-link delete" @click="removeCategory(cat)">حذف</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import alertService from '@/services/alertService'
import { pricingApi } from '../api/pricingApi'
import { extractServerErrors, validateCategoryForm } from '../validation/pricingValidator'

const props = defineProps({
  show: { type: Boolean, default: false },
  categories: { type: Array, default: () => [] },
})

const emit = defineEmits(['close', 'changed'])

const editingId = ref(null)
const submitting = ref(false)
const errors = ref({})

const form = reactive({
  name: '',
  color: '#0ea5e9',
  is_active: true,
})

const resetForm = () => {
  editingId.value = null
  form.name = ''
  form.color = '#0ea5e9'
  form.is_active = true
  errors.value = {}
}

watch(() => props.show, (open) => {
  if (open) resetForm()
})

const startEdit = (cat) => {
  editingId.value = cat.id
  form.name = cat.name
  form.color = cat.color || '#0ea5e9'
  form.is_active = cat.is_active !== false
  errors.value = {}
}

const saveCategory = async () => {
  const clientErrors = validateCategoryForm(form)
  if (Object.keys(clientErrors).length > 0) {
    errors.value = clientErrors
    return
  }

  submitting.value = true
  errors.value = {}
  try {
    if (editingId.value) {
      await pricingApi.updateCategory(editingId.value, { ...form })
      alertService.toast('تم تحديث التصنيف بنجاح', 'success')
    } else {
      await pricingApi.createCategory({ ...form })
      alertService.toast('تم إضافة التصنيف بنجاح', 'success')
    }
    resetForm()
    emit('changed')
  } catch (err) {
    const parsed = extractServerErrors(err, 'تعذر حفظ التصنيف')
    errors.value = parsed.fieldErrors
    alertService.toast(parsed.message, 'error')
  } finally {
    submitting.value = false
  }
}

const removeCategory = async (cat) => {
  const confirmed = await alertService.confirm({
    title: 'حذف تصنيف الخدمة',
    message: `هل تريد حذف تصنيف "${cat.name}"؟`,
    type: 'danger',
    confirmText: 'حذف',
  })
  if (!confirmed) return

  try {
    await pricingApi.deleteCategory(cat.id)
    alertService.toast('تم حذف التصنيف بنجاح', 'success')
    emit('changed')
  } catch (err) {
    const parsed = extractServerErrors(err, 'تعذر حذف التصنيف')
    alertService.toast(parsed.message, 'error')
  }
}
</script>

<style scoped>
.pricing-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: rgba(3, 7, 24, 0.8);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.cat-modal-card {
  width: min(560px, 95vw);
  max-height: 88vh;
  background: #0d1433;
  border: 1px solid rgba(135, 155, 230, 0.24);
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  background: rgba(16, 24, 59, 0.85);
  border-bottom: 1px solid rgba(135, 155, 230, 0.16);
}

.header-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-icon { font-size: 22px; }
.header-title h3 { margin: 0; font-size: 16px; font-weight: 800; color: #f8fafc; }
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

.modal-body {
  padding: 18px 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.cat-form-box {
  background: rgba(8, 13, 36, 0.7);
  border: 1px solid rgba(135, 155, 230, 0.18);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cat-form-grid {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: 12px;
}

.form-group { display: flex; flex-direction: column; gap: 6px; }
.form-label { font-size: 12.5px; font-weight: 700; color: #cbd5e1; }
.form-label.required::after { content: ' *'; color: #f43f5e; }

.form-input {
  background: rgba(15, 23, 56, 0.9);
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 8px;
  padding: 9px 12px;
  color: #f8fafc;
  font-size: 13.5px;
  outline: none;
}

.form-input.is-invalid { border-color: #f43f5e; }
.ltr-input { direction: ltr; text-align: left; }
.color-row { display: flex; align-items: center; gap: 8px; }
.color-picker { width: 38px; height: 38px; border: none; background: none; cursor: pointer; padding: 0; }
.field-error { color: #fb7185; font-size: 11.5px; }

.cat-form-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.checkbox-inline { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #cbd5e1; cursor: pointer; }
.btn-pair { display: flex; gap: 8px; }

.btn-primary-sm {
  background: linear-gradient(135deg, #0ea5e9, #38bdf8);
  color: #081028;
  border: none;
  border-radius: 8px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.btn-ghost-sm {
  background: rgba(255, 255, 255, 0.06);
  color: #cbd5e1;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 12.5px;
  cursor: pointer;
}

.cat-rows { display: flex; flex-direction: column; gap: 8px; }

.cat-row-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  background: rgba(16, 24, 59, 0.55);
  border: 1px solid rgba(135, 155, 230, 0.14);
  border-radius: 10px;
}

.cat-row-info { display: flex; align-items: center; gap: 10px; }
.cat-dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
.cat-row-info strong { display: block; font-size: 13.5px; color: #f8fafc; }
.cat-row-info small { font-size: 11.5px; color: #94a3b8; }
.cat-row-actions { display: flex; gap: 10px; }

.action-link { background: none; border: none; cursor: pointer; font-size: 12.5px; font-weight: 700; }
.action-link.edit { color: #38bdf8; }
.action-link.delete { color: #fb7185; }
.empty-cats { text-align: center; padding: 20px; color: #94a3b8; font-size: 13px; }
</style>
