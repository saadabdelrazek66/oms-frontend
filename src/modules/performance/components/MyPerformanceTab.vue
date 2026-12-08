<template>
  <div class="perf-stack" dir="rtl">
    <!-- Filters Header -->
    <section class="perf-card">
      <div class="perf-filter-bar">
        <div class="filter-group">
          <label>الشهر</label>
          <input v-model="filters.month" type="month" class="perf-input" @change="fetchMyData(1)" />
        </div>
        <div class="filter-group">
          <label>نوع العمل</label>
          <select v-model="filters.source_type" class="perf-input" @change="fetchMyData(1)">
            <option value="">الكل</option>
            <option v-for="st in meta.source_types" :key="st.value" :value="st.value">
              {{ st.label }}
            </option>
          </select>
        </div>
        <div class="filter-group">
          <label>الحالة</label>
          <select v-model="filters.status" class="perf-input" @change="fetchMyData(1)">
            <option value="">الكل</option>
            <option v-for="es in meta.entry_statuses" :key="es.value" :value="es.value">
              {{ es.label }}
            </option>
          </select>
        </div>
        <label class="perf-check-pill">
          <input v-model="filters.only_displaced" type="checkbox" @change="fetchMyData(1)" />
          <span>حركات مراعى بها التشفيت فقط</span>
        </label>
      </div>
    </section>

    <!-- Summary KPIs -->
    <section class="perf-kpi-grid">
      <div class="perf-kpi-card highlight">
        <span class="kpi-label">صافي نقاط الشهر</span>
        <strong class="kpi-val" :class="summary.net_points >= 0 ? 'pos' : 'neg'">
          {{ summary.net_points > 0 ? '+' : '' }}{{ summary.net_points }}
        </strong>
        <span class="tier-pill" :class="`tier-${summary.tier?.key || 'neutral'}`">
          {{ summary.tier?.label || 'بدون تقييمات بعد' }}
        </span>
      </div>

      <div class="perf-kpi-card">
        <span class="kpi-label">نسبة الالتزام بالمواعيد</span>
        <strong class="kpi-val">{{ summary.on_time_rate }}%</strong>
        <small class="muted-txt">
          في الموعد: {{ summary.on_time_count }} • متأخر: {{ summary.late_count }}
        </small>
      </div>

      <div class="perf-kpi-card">
        <span class="kpi-label">المكافآت والخصومات</span>
        <strong class="kpi-val">
          <span class="pos">+{{ summary.earned_points }}</span>
          <span class="sep">/</span>
          <span class="neg">-{{ summary.deducted_points }}</span>
        </strong>
        <small v-if="summary.waived_points > 0" class="muted-txt">
          تم إعفاء {{ summary.waived_points }} نقطة إدارياً
        </small>
        <small v-else class="muted-txt">{{ summary.entries_count }} حركة مسجلة</small>
      </div>

      <div class="perf-kpi-card">
        <span class="kpi-label">حماية التشفيت والرصيد الكلي</span>
        <strong class="kpi-val">{{ summary.lifetime_points }}</strong>
        <small class="muted-txt">
          {{ summary.displaced_protected_count }} حركة طُبق عليها موعد التشفيت العادل
        </small>
      </div>
    </section>

    <!-- Points Ledger -->
    <section class="perf-card">
      <div class="section-header">
        <div>
          <h3>دفتر النقاط التفصيلي</h3>
          <p>كل حركة موثقة بالموعد الأصلي والموعد العادل بعد التشفيت أو الإجازات المعتمدة.</p>
        </div>
      </div>

      <div v-if="loading" class="empty-box">جارٍ تحميل سجل النقاط...</div>
      <div v-else-if="!entriesData.data?.length" class="empty-box">
        لا توجد حركات نقاط مسجلة ضمن هذه الفلاتر.
      </div>
      <div v-else class="table-wrap">
        <table class="perf-table">
          <thead>
            <tr>
              <th>التاريخ</th>
              <th>المصدر</th>
              <th>السبب والتفاصيل</th>
              <th>المواعيد والتشفيت</th>
              <th>النقاط</th>
              <th>الحالة</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entry in entriesData.data" :key="entry.id">
              <td dir="ltr" class="nowrap">{{ formatDateOnly(entry.work_date) }}</td>
              <td>
                <span class="source-pill">{{ sourceLabel(entry.source_type) }}</span>
              </td>
              <td>
                <div class="reason-txt">{{ entry.reason_ar }}</div>
                <small v-if="entry.waived_reason" class="waive-note">
                  سبب الإعفاء: {{ entry.waived_reason }}
                  <template v-if="entry.waived_by?.name">({{ entry.waived_by.name }})</template>
                </small>
              </td>
              <td>
                <template v-if="entry.effective_deadline">
                  <div class="deadline-line">
                    <span>العادل:</span>
                    <strong dir="ltr">{{ formatDateTime(entry.effective_deadline) }}</strong>
                  </div>
                  <small v-if="entry.completed_at" class="muted-txt" dir="ltr">
                    التسليم: {{ formatDateTime(entry.completed_at) }}
                  </small>
                  <div v-if="entry.is_displaced_snapshot" class="shift-badge" :title="entry.shift_notes || ''">
                    مُرحّل بالتشفيت
                  </div>
                </template>
                <span v-else class="muted-txt">—</span>
              </td>
              <td>
                <strong class="points-num" :class="entry.points >= 0 ? 'pos' : 'neg'">
                  {{ entry.points > 0 ? '+' : '' }}{{ entry.points }}
                </strong>
              </td>
              <td>
                <span class="status-pill" :class="`st-${entry.status}`">
                  {{ statusLabel(entry.status) }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <AppPagination
        v-if="entriesData.total > 0"
        :current-page="entriesData.current_page || 1"
        :last-page="entriesData.last_page || 1"
        :total="entriesData.total || 0"
        item-label="حركة"
        :disabled="loading"
        @change="fetchMyData"
      />
    </section>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import { performanceApi } from '../api/performanceApi'

const props = defineProps({
  meta: {
    type: Object,
    default: () => ({ source_types: [], entry_statuses: [], rule_categories: [] }),
  },
})

const currentMonth = new Date().toISOString().slice(0, 7)

const loading = ref(false)
const filters = reactive({
  month: currentMonth,
  source_type: '',
  status: '',
  only_displaced: false,
})

const summary = ref({
  month: currentMonth,
  net_points: 0,
  earned_points: 0,
  deducted_points: 0,
  waived_points: 0,
  entries_count: 0,
  on_time_count: 0,
  late_count: 0,
  on_time_rate: 100,
  displaced_protected_count: 0,
  lifetime_points: 0,
  tier: { key: 'neutral', label: 'بدون تقييمات بعد' },
})

const entriesData = ref({ data: [], current_page: 1, last_page: 1, total: 0 })

const fetchMyData = async (page = 1) => {
  loading.value = true
  try {
    const params = { month: filters.month, page }
    if (filters.source_type) params.source_type = filters.source_type
    if (filters.status) params.status = filters.status
    if (filters.only_displaced) params.only_displaced = 1

    const res = await performanceApi.getMyPerformance(params)
    const payload = res.data?.data
    if (payload?.summary) summary.value = payload.summary
    if (payload?.entries) entriesData.value = payload.entries
  } catch (err) {
    console.error('Error fetching personal performance:', err)
  } finally {
    loading.value = false
  }
}

const sourceLabel = (val) =>
  props.meta?.source_types?.find((item) => item.value === val)?.label || val

const statusLabel = (val) =>
  props.meta?.entry_statuses?.find((item) => item.value === val)?.label || val

const formatDateOnly = (val) => (val ? String(val).slice(0, 10) : '—')
const formatDateTime = (val) => {
  if (!val) return '—'
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 16)
  return d.toLocaleString('en-GB', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

onMounted(() => {
  fetchMyData(1)
})
</script>
