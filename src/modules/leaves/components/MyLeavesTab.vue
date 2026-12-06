<template>
  <div class="myl-pane">
    <!-- الشريط العلوي: جدول العطلة الفعلي + سنة الرصيد + زر طلب جديد -->
    <div class="myl-top-strip">
      <div class="myl-schedule-banner">
        <div class="myl-schedule-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2"></rect>
            <path d="M16 2v4M8 2v4M3 10h18"></path>
          </svg>
        </div>
        <div>
          <span class="myl-sched-label">عطلتك الأسبوعية المعتمدة</span>
          <strong class="myl-sched-val">
            {{ (effectiveSchedule?.weekend_days_labels || ['الجمعة']).join(' و ') }}
            <small>
              ({{ effectiveSchedule?.source_label || 'الإعداد العام' }}
              <template v-if="effectiveSchedule?.department_name"> — {{ effectiveSchedule.department_name }}</template>)
            </small>
          </strong>
        </div>
      </div>

      <div class="myl-top-actions">
        <select v-model.number="selectedYear" class="myl-select" @change="loadAll">
          <option v-for="yr in yearOptions" :key="yr" :value="yr">رصيد عام {{ yr }}</option>
        </select>

        <button
          v-if="can('leaves.apply')"
          type="button"
          class="myl-primary-btn"
          @click="showRequestModal = true"
        >
          + تقديم طلب إجازة
        </button>
      </div>
    </div>

    <!-- بطاقات الرصيد المقسم -->
    <div v-if="loadingBalances" class="myl-loading">جارٍ تحميل رصيدك المقسم...</div>
    <div v-else-if="balances.length === 0" class="myl-empty-card">
      لا توجد أرصدة إجازات مخصصة لنوع عملك في عام {{ selectedYear }} حتى الآن.
    </div>
    <div v-else class="myl-balances-grid">
      <article v-for="b in balances" :key="b.id" class="myl-bal-card">
        <div class="myl-bal-head">
          <div class="myl-bal-title">
            <span class="bal-dot" :style="{ backgroundColor: b.leave_type?.color || '#38bdf8' }"></span>
            <h4>{{ b.leave_type?.name }}</h4>
          </div>
          <span class="bal-source-tag">
            {{ b.leave_type?.deduction_source === 'from_annual' ? 'مقتطع من السنوية' : (b.leave_type?.deduction_source === 'unpaid' ? 'بدون أجر' : 'رصيد مستقل') }}
          </span>
        </div>

        <div v-if="b.effective_available_days !== null" class="myl-bal-main">
          <strong :style="{ color: Number(b.effective_available_days) > 0 ? '#f8fafc' : '#fb7185' }">
            {{ Number(b.effective_available_days) }}
          </strong>
          <span>يوم متاح الآن</span>
        </div>
        <div v-else class="myl-bal-main">
          <strong>{{ Number(b.used_days) }}</strong>
          <span>يوم مسجل بدون أجر</span>
        </div>

        <div v-if="b.effective_available_days !== null" class="myl-progress-track">
          <div
            class="myl-progress-used"
            :style="{
              width: calcPercent(b.used_days, b.total_entitlement) + '%',
              backgroundColor: b.leave_type?.color || '#38bdf8'
            }"
          ></div>
          <div
            class="myl-progress-pending"
            :style="{ width: calcPercent(b.pending_days, b.total_entitlement) + '%' }"
          ></div>
        </div>

        <div class="myl-bal-breakdown">
          <template v-if="b.effective_available_days !== null">
            <span>المخصص: <strong>{{ Number(b.total_entitlement) }}</strong></span>
            <span>مستخدم: <strong>{{ Number(b.used_days) }}</strong></span>
            <span class="text-warn">قيد المراجعة: <strong>{{ Number(b.pending_days) }}</strong></span>
          </template>
          <template v-else>
            <span>معتمد: <strong>{{ Number(b.used_days) }} يوم</strong></span>
            <span class="text-warn">قيد المراجعة: <strong>{{ Number(b.pending_days) }} يوم</strong></span>
          </template>
        </div>

        <div
          v-if="b.leave_type?.deduction_source === 'from_annual' && Number(b.effective_available_days) < Number(b.available_days)"
          class="myl-cap-note"
        >
          سقف العارضة المتبقي {{ Number(b.available_days) }}، والمقيد بالرصيد السنوي الكلي هو {{ Number(b.effective_available_days) }} يوم.
        </div>
      </article>
    </div>

    <!-- جدول طلباتي -->
    <div class="myl-requests-card">
      <header class="myl-card-head">
        <div>
          <h3>سجل طلبات إجازاتك</h3>
          <p>إجمالي: {{ summary.total_count }} • قيد المراجعة: {{ summary.pending_count }} • معتمدة: {{ summary.approved_count }}</p>
        </div>

        <div class="myl-filters">
          <select v-model="filters.status" class="myl-select" @change="fetchMyRequests(1)">
            <option value="">كل الحالات</option>
            <option value="pending">قيد المراجعة</option>
            <option value="approved">معتمدة</option>
            <option value="rejected">مرفوضة</option>
            <option value="cancelled">ملغاة</option>
          </select>
          <select v-model="filters.leave_type_id" class="myl-select" @change="fetchMyRequests(1)">
            <option value="">كل الأنواع</option>
            <option v-for="b in balances" :key="b.leave_type_id" :value="b.leave_type_id">
              {{ b.leave_type?.name }}
            </option>
          </select>
        </div>
      </header>

      <div class="myl-table-wrap">
        <table class="myl-table">
          <thead>
            <tr>
              <th>رقم الطلب</th>
              <th>نوع الإجازة</th>
              <th>الفترة</th>
              <th>أيام العمل</th>
              <th>السبب والمرفق</th>
              <th>الحالة</th>
              <th>إجراء</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loadingRequests">
              <td colspan="7" class="myl-empty-cell">جارٍ تحميل الطلبات...</td>
            </tr>
            <tr v-else-if="requests.length === 0">
              <td colspan="7" class="myl-empty-cell">لا توجد طلبات إجازة مسجلة بهذه الفلاتر.</td>
            </tr>
            <tr v-for="req in requests" v-else :key="req.id">
              <td class="mono-code">{{ req.request_number }}</td>
              <td>
                <span class="type-pill" :style="{ borderColor: req.leave_type?.color || '#38bdf8' }">
                  {{ req.leave_type?.name }}
                </span>
              </td>
              <td>
                <div dir="ltr" style="text-align: right; font-size: 12.5px;">
                  {{ req.start_date === req.end_date ? req.start_date : `${req.start_date} ← ${req.end_date}` }}
                </div>
                <small v-if="req.is_half_day" class="sub-info">{{ req.half_day_period_label }}</small>
              </td>
              <td>
                <strong>{{ Number(req.working_days_count) }} يوم</strong>
                <small v-if="req.excluded_days_snapshot?.length" class="sub-info">
                  مستبعد: {{ req.excluded_days_snapshot.length }} يوم
                </small>
              </td>
              <td>
                <div class="reason-txt">{{ req.reason }}</div>
                <a
                  v-if="req.attachment_url"
                  :href="req.attachment_url"
                  target="_blank"
                  rel="noopener"
                  class="attach-link"
                >
                  📎 {{ req.attachment_name || 'عرض المرفق' }}
                </a>
              </td>
              <td>
                <span class="status-pill" :class="`st-${req.status}`">{{ req.status_label }}</span>
                <small v-if="req.rejection_reason" class="reject-reason">السبب: {{ req.rejection_reason }}</small>
                <small v-else-if="req.reviewer" class="sub-info">بواسطة: {{ req.reviewer.name }}</small>
              </td>
              <td>
                <button
                  v-if="canEmployeeCancel(req)"
                  type="button"
                  class="cancel-req-btn"
                  @click="cancelOwnRequest(req)"
                >
                  سحب / إلغاء
                </button>
                <span v-else class="sub-info">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <LeaveRequestModal
      :show="showRequestModal"
      :balances="balances"
      @close="showRequestModal = false"
      @submitted="onSubmitted"
    />
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import alertService from '@/services/alertService'
import { can } from '@/utils/permissions'
import { leavesApi } from '../api/leavesApi'
import { extractApiErrors } from '../validation/leaveValidator'
import LeaveRequestModal from './LeaveRequestModal.vue'

const emit = defineEmits(['changed'])

const currentYear = new Date().getFullYear()
const yearOptions = [currentYear - 1, currentYear, currentYear + 1]
const selectedYear = ref(currentYear)

const effectiveSchedule = ref(null)
const balances = ref([])
const loadingBalances = ref(false)

const requests = ref([])
const loadingRequests = ref(false)
const showRequestModal = ref(false)

const summary = reactive({
  total_count: 0,
  pending_count: 0,
  approved_count: 0,
  rejected_count: 0,
})

const filters = reactive({
  status: '',
  leave_type_id: '',
})

const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const calcPercent = (part, total) => {
  const t = Number(total || 0)
  const p = Number(part || 0)
  if (t <= 0 || p <= 0) return 0
  return Math.min(100, Math.round((p / t) * 100))
}

const fetchBalances = async () => {
  loadingBalances.value = true
  try {
    const res = await leavesApi.getMyBalances(selectedYear.value)
    const data = res.data?.data || {}
    effectiveSchedule.value = data.schedule || null
    balances.value = data.balances || []
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  } finally {
    loadingBalances.value = false
  }
}

const fetchMyRequests = async (page = 1) => {
  loadingRequests.value = true
  try {
    const res = await leavesApi.getMyRequests({
      page,
      year: selectedYear.value,
      status: filters.status || undefined,
      leave_type_id: filters.leave_type_id || undefined,
    })
    const data = res.data?.data || {}
    requests.value = data.data || []
    Object.assign(summary, data.summary || { total_count: 0, pending_count: 0, approved_count: 0, rejected_count: 0 })
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  } finally {
    loadingRequests.value = false
  }
}

const loadAll = async () => {
  await Promise.all([fetchBalances(), fetchMyRequests(1)])
}

const canEmployeeCancel = (req) => {
  if (!can('leaves.apply')) return false
  if (req.status === 'pending') return true
  if (req.status === 'approved') return req.start_date > todayStr()
  return false
}

const cancelOwnRequest = async (req) => {
  const confirmed = await alertService.confirm({
    title: 'إلغاء طلب الإجازة',
    message: `هل تريد إلغاء الطلب رقم ${req.request_number} واسترداد ${Number(req.working_days_count)} يوم إلى رصيدك؟`,
    type: 'warning',
    isDestructive: true,
    confirmText: 'نعم، إلغاء الطلب',
  })
  if (!confirmed) return

  try {
    await leavesApi.cancelRequest(req.id)
    alertService.toast('تم إلغاء الطلب واسترداد الرصيد بنجاح', 'success')
    await loadAll()
    emit('changed')
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  }
}

const onSubmitted = () => {
  loadAll()
  emit('changed')
}

onMounted(loadAll)
</script>

<style scoped>
.myl-pane {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.myl-top-strip {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  background: rgba(11, 18, 44, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 13px;
  padding: 14px 18px;
}

.myl-schedule-banner {
  display: flex;
  align-items: center;
  gap: 12px;
}

.myl-schedule-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: rgba(56, 189, 248, 0.12);
  color: #38bdf8;
  display: grid;
  place-items: center;
}

.myl-schedule-icon svg {
  width: 20px;
  height: 20px;
}

.myl-sched-label {
  display: block;
  font-size: 11px;
  color: #94a3b8;
}

.myl-sched-val {
  font-size: 14px;
  color: #f8fafc;
}

.myl-sched-val small {
  font-weight: 500;
  color: #7dd3fc;
  font-size: 12px;
}

.myl-top-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.myl-select {
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 9px;
  padding: 8px 12px;
  color: #f8fafc;
  font-size: 12.5px;
  outline: none;
}

.myl-primary-btn {
  padding: 9px 18px;
  border-radius: 9px;
  border: none;
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #081229;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.myl-balances-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 14px;
}

.myl-bal-card {
  background: linear-gradient(180deg, rgba(13, 21, 52, 0.86) 0%, rgba(9, 15, 38, 0.92) 100%);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 14px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.myl-bal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.myl-bal-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bal-dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
}

.myl-bal-title h4 {
  margin: 0;
  font-size: 14px;
  color: #f8fafc;
}

.bal-source-tag {
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(148, 163, 184, 0.12);
  color: #94a3b8;
  white-space: nowrap;
}

.myl-bal-main {
  display: flex;
  align-items: baseline;
  gap: 7px;
}

.myl-bal-main strong {
  font-size: 26px;
  font-weight: 800;
}

.myl-bal-main span {
  font-size: 12px;
  color: #94a3b8;
}

.myl-progress-track {
  height: 6px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.14);
  overflow: hidden;
  display: flex;
}

.myl-progress-used {
  height: 100%;
}

.myl-progress-pending {
  height: 100%;
  background: #f59e0b;
}

.myl-bal-breakdown {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11.5px;
  color: #94a3b8;
}

.myl-bal-breakdown strong {
  color: #e2e8f0;
}

.text-warn {
  color: #fbbf24 !important;
}

.myl-cap-note {
  font-size: 11px;
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.08);
  padding: 5px 8px;
  border-radius: 7px;
}

.myl-requests-card {
  background: rgba(11, 18, 44, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 14px;
  overflow: hidden;
}

.myl-card-head {
  padding: 16px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.12);
}

.myl-card-head h3 {
  margin: 0;
  font-size: 16px;
  color: #f8fafc;
}

.myl-card-head p {
  margin: 2px 0 0;
  font-size: 12px;
  color: #94a3b8;
}

.myl-filters {
  display: flex;
  gap: 8px;
}

.myl-table-wrap {
  overflow-x: auto;
}

.myl-table {
  width: 100%;
  border-collapse: collapse;
  text-align: right;
  font-size: 12.5px;
}

.myl-table th {
  padding: 11px 14px;
  background: rgba(15, 23, 42, 0.65);
  color: #94a3b8;
  font-weight: 700;
  white-space: nowrap;
}

.myl-table td {
  padding: 12px 14px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.08);
  color: #e2e8f0;
  vertical-align: top;
}

.mono-code {
  font-family: monospace;
  color: #38bdf8;
  font-weight: 700;
  white-space: nowrap;
}

.type-pill {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 7px;
  border-right: 3px solid;
  background: rgba(15, 23, 42, 0.7);
  white-space: nowrap;
}

.sub-info {
  display: block;
  font-size: 11px;
  color: #64748b;
  margin-top: 2px;
}

.reason-txt {
  max-width: 260px;
  line-height: 1.45;
}

.attach-link {
  display: inline-block;
  margin-top: 4px;
  font-size: 11px;
  color: #7dd3fc;
  text-decoration: none;
}

.status-pill {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
}

.st-pending {
  background: rgba(245, 158, 11, 0.14);
  color: #fbbf24;
}

.st-approved {
  background: rgba(16, 185, 129, 0.14);
  color: #34d399;
}

.st-rejected {
  background: rgba(244, 63, 94, 0.14);
  color: #fb7185;
}

.st-cancelled {
  background: rgba(148, 163, 184, 0.14);
  color: #94a3b8;
}

.reject-reason {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: #fda4af;
}

.cancel-req-btn {
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid rgba(244, 63, 94, 0.3);
  background: rgba(244, 63, 94, 0.08);
  color: #fda4af;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.myl-loading,
.myl-empty-card,
.myl-empty-cell {
  text-align: center;
  padding: 32px;
  color: #64748b;
}
</style>
