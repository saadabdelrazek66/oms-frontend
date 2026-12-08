<template>
  <section class="perf-card" dir="rtl">
    <div class="section-header">
      <div>
        <h3>قواعد وأوزان النقاط</h3>
        <p>تحكم كامل في قيمة النقاط وفترة السماح لكل قاعدة مع الاحتفاظ بعدالة التشفيت.</p>
      </div>
    </div>

    <div v-if="loading" class="empty-box">جارٍ تحميل القواعد...</div>
    <div v-else class="table-wrap">
      <table class="perf-table">
        <thead>
          <tr>
            <th>القاعدة</th>
            <th>التصنيف</th>
            <th>النقاط</th>
            <th>السماح (دقيقة)</th>
            <th>الحالة</th>
            <th>حفظ</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="rule in rules" :key="rule.id">
            <td>
              <strong>{{ rule.name_ar }}</strong>
              <div class="muted-txt">{{ rule.description_ar }}</div>
            </td>
            <td>
              <span class="source-pill">{{ categoryLabel(rule.category) }}</span>
            </td>
            <td>
              <input v-model.number="rule.points" type="number" class="perf-input num-sm" />
            </td>
            <td>
              <input v-model.number="rule.grace_minutes" type="number" min="0" class="perf-input num-sm" />
            </td>
            <td>
              <label class="switch-lbl">
                <input v-model="rule.is_active" type="checkbox" />
                <span>{{ rule.is_active ? 'مفعلة' : 'معطلة' }}</span>
              </label>
            </td>
            <td>
              <button
                type="button"
                class="perf-primary-btn btn-sm"
                :disabled="savingId === rule.id"
                @click="saveRule(rule)"
              >
                {{ savingId === rule.id ? 'جارٍ الحفظ...' : 'حفظ' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import alertService from '@/services/alertService'
import { performanceApi } from '../api/performanceApi'

const props = defineProps({
  meta: {
    type: Object,
    default: () => ({ source_types: [], entry_statuses: [], rule_categories: [] }),
  },
})

const loading = ref(false)
const savingId = ref(null)
const rules = ref([])

const categoryLabel = (val) =>
  props.meta?.rule_categories?.find((c) => c.value === val)?.label || val

const fetchRules = async () => {
  loading.value = true
  try {
    const res = await performanceApi.getRules()
    rules.value = (res.data?.data || []).map((r) => ({ ...r }))
  } catch (err) {
    console.error('Error loading rules:', err)
  } finally {
    loading.value = false
  }
}

const saveRule = async (rule) => {
  savingId.value = rule.id
  try {
    await performanceApi.updateRule(rule.id, {
      points: Number(rule.points),
      grace_minutes: Number(rule.grace_minutes || 0),
      is_active: Boolean(rule.is_active),
    })
    alertService.success('تم تحديث القاعدة بنجاح')
  } catch (err) {
    alertService.error(err.response?.data?.message || 'تعذر حفظ القاعدة')
  } finally {
    savingId.value = null
  }
}

onMounted(fetchRules)
</script>
