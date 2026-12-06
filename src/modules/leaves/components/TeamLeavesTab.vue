<template>
  <div class="tlt-pane">
    <div class="tlt-top">
      <div class="tlt-view-switch">
        <button
          type="button"
          class="tlt-sw-btn"
          :class="{ active: subView === 'queue' }"
          @click="subView = 'queue'"
        >
          طابور الطلبات والموافقات
          <span v-if="summary.pending_count > 0" class="pending-badge">{{ summary.pending_count }}</span>
        </button>
        <button
          type="button"
          class="tlt-sw-btn"
          :class="{ active: subView === 'calendar' }"
          @click="subView = 'calendar'"
        >
          تقويم إجازات الفريق
        </button>
      </div>

      <div v-if="subView === 'queue'" class="tlt-kpi-pills">
        <span>الكل: <strong>{{ summary.total_count }}</strong></span>
        <span class="k-warn">قيد المراجعة: <strong>{{ summary.pending_count }}</strong></span>
        <span class="k-ok">معتمدة: <strong>{{ summary.approved_count }}</strong></span>
        <span class="k-bad">مرفوضة: <strong>{{ summary.rejected_count }}</strong></span>
      </div>
    </div>

    <template v-if="subView === 'queue'">
      <div class="tlt-filters">
        <input
          v-model="filters.search"
          type="text"
          class="tlt-input"
          placeholder="ابحث باسم الموظف أو رقم الطلب..."
          @input="debouncedFetch"
        />
        <select v-model="filters.status" class="tlt-select" @change="fetchRequests(1)">
          <option value="">كل الحالات</option>
          <option value="pending">قيد المراجعة</option>
          <option value="approved">معتمدة</option>
          <option value="rejected">مرفوضة</option>
          <option value="cancelled">ملغاة</option>
        </select>
        <select v-model="filters.department_id" class="tlt-select" @change="fetchRequests(1)">
          <option value="">كل الأقسام</option>
          <option v-for="d in departments" :key="d.id" :value="d.id">{{ d.name }}</option>
        </select>
        <select v-model="filters.leave_type_id" class="tlt-select" @change="fetchRequests(1)">
          <option value="">كل الأنواع</option>
          <option v-for="t in leaveTypes" :key="t.id" :value="t.id">{{ t.name }}</option>
        </select>
      </div>

      <div class="tlt-table-wrap">
        <table class="tlt-table">
          <thead>
            <tr>
              <th>رقم الطلب</th>
              <th>الموظف والقسم</th>
              <th>نوع الإجازة</th>
              <th>الفترة</th>
              <th>أيام العمل</th>
              <th>السبب والمرفق</th>
              <th>الحالة</th>
              <th>الإجراء</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="8" class="tlt-empty">جارٍ تحميل طلبات الفريق...</td>
            </tr>
            <tr v-else-if="requests.length === 0">
              <td colspan="8" class="tlt-empty">لا توجد طلبات مطابقة للفلاتر المحددة.</td>
            </tr>
            <tr v-for="req in requests" v-else :key="req.id">
              <td class="mono-code">{{ req.request_number }}</td>
              <td>
                <strong>{{ req.user?.name }}</strong>
                <small class="sub-txt">{{ req.user?.departments?.map((d) => d.name).join('، ') || req.user?.job_title || '' }}</small>
              </td>
              <td>
                <span class="type-chip" :style="{ borderColor: req.leave_type?.color || '#38bdf8' }">
                  {{ req.leave_type?.name }}
                </span>
              </td>
              <td>
                <div dir="ltr" style="text-align: right; font-size: 12.5px;">
                  {{ req.start_date === req.end_date ? req.start_date : `${req.start_date} ← ${req.end_date}` }}
                </div>
                <small v-if="req.is_half_day" class="sub-txt">{{ req.half_day_period_label }}</small>
              </td>
              <td>
                <strong>{{ Number(req.working_days_count) }} يوم</strong>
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
                  📎 {{ req.attachment_name || 'مرفق' }}
                </a>
              </td>
              <td>
                <span class="status-pill" :class="`st-${req.status}`">{{ req.status_label }}</span>
                <small v-if="req.reviewer" class="sub-txt">{{ req.reviewer.name }}</small>
              </td>
              <td>
                <div class="tlt-actions">
                  <button
                    v-if="req.status === 'pending' && can('leaves.approve')"
                    type="button"
                    class="quick-approve-btn"
                    @click="quickApprove(req)"
                  >
                    اعتماد ✓
                  </button>
                  <button
                    type="button"
                    class="review-btn"
                    @click="openReview(req.id)"
                  >
                    {{ req.status === 'pending' ? 'مراجعة / قرار' : 'التفاصيل' }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <TeamLeaveCalendar v-else ref="calendarRef" :departments="departments" />

    <LeaveReviewModal
      :show="Boolean(reviewRequestId)"
      :request-id="reviewRequestId"
      @close="reviewRequestId = null"
      @updated="onReviewed"
    />
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import alertService from '@/services/alertService'
import { can } from '@/utils/permissions'
import { leavesApi } from '../api/leavesApi'
import { extractApiErrors } from '../validation/leaveValidator'
import LeaveReviewModal from './LeaveReviewModal.vue'
import TeamLeaveCalendar from './TeamLeaveCalendar.vue'

const emit = defineEmits(['pending-count-changed'])

const subView = ref('queue')
const loading = ref(false)
const requests = ref([])
const departments = ref([])
const leaveTypes = ref([])
const reviewRequestId = ref(null)
const calendarRef = ref(null)

const summary = reactive({
  total_count: 0,
  pending_count: 0,
  approved_count: 0,
  rejected_count: 0,
})

const filters = reactive({
  search: '',
  status: '',
  department_id: '',
  leave_type_id: '',
})

const fetchRequests = async (page = 1) => {
  loading.value = true
  try {
    const res = await leavesApi.getTeamRequests({
      page,
      search: filters.search.trim() || undefined,
      status: filters.status || undefined,
      department_id: filters.department_id || undefined,
      leave_type_id: filters.leave_type_id || undefined,
    })
    const data = res.data?.data || {}
    requests.value = data.data || []
    Object.assign(summary, data.summary || { total_count: 0, pending_count: 0, approved_count: 0, rejected_count: 0 })
    emit('pending-count-changed', summary.pending_count)
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  } finally {
    loading.value = false
  }
}

const fetchLookups = async () => {
  try {
    const [deptRes, typesRes] = await Promise.all([
      leavesApi.getDepartmentSchedules(),
      leavesApi.getTypes(false),
    ])
    departments.value = deptRes.data?.data?.departments || []
    leaveTypes.value = typesRes.data?.data || []
  } catch {
    // Non-critical lookup failure
  }
}

let searchTimer = null
const debouncedFetch = () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => fetchRequests(1), 300)
}

const openReview = (id) => {
  reviewRequestId.value = id
}

const quickApprove = async (req) => {
  const confirmed = await alertService.confirm({
    title: 'اعتماد طلب الإجازة',
    message: `هل تريد الموافقة على طلب ${req.user?.name} (${Number(req.working_days_count)} يوم عمل) وتأكيد الخصم من الرصيد؟`,
    type: 'info',
    confirmText: 'نعم، اعتماد الطلب',
  })
  if (!confirmed) return
  try {
    await leavesApi.approveRequest(req.id)
    alertService.toast('تم اعتماد طلب الإجازة بنجاح', 'success')
    onReviewed()
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  }
}

const onReviewed = () => {
  fetchRequests(1)
  calendarRef.value?.fetchCalendar?.()
}

onMounted(() => {
  fetchLookups()
  fetchRequests(1)
})
</script>

<style scoped>
.tlt-pane {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tlt-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.tlt-view-switch {
  display: flex;
  gap: 8px;
}

.tlt-sw-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(11, 18, 44, 0.65);
  color: #94a3b8;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}

.tlt-sw-btn.active {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.45);
  color: #7dd3fc;
}

.pending-badge {
  background: #f59e0b;
  color: #081229;
  font-size: 10.5px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
}

.tlt-kpi-pills {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 12px;
  color: #94a3b8;
}

.tlt-kpi-pills strong { color: #f8fafc; }
.k-warn strong { color: #fbbf24; }
.k-ok strong { color: #34d399; }
.k-bad strong { color: #fb7185; }

.tlt-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.tlt-input,
.tlt-select {
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 9px;
  padding: 8px 12px;
  color: #f8fafc;
  font-size: 12.5px;
  outline: none;
}

.tlt-input {
  min-width: 240px;
  flex: 1;
}

.tlt-table-wrap {
  background: rgba(11, 18, 44, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 14px;
  overflow-x: auto;
}

.tlt-table {
  width: 100%;
  border-collapse: collapse;
  text-align: right;
  font-size: 12.5px;
}

.tlt-table th {
  padding: 11px 14px;
  background: rgba(15, 23, 42, 0.65);
  color: #94a3b8;
  font-weight: 700;
  white-space: nowrap;
}

.tlt-table td {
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

.sub-txt {
  display: block;
  font-size: 11px;
  color: #64748b;
  margin-top: 2px;
}

.type-chip {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 7px;
  border-right: 3px solid;
  background: rgba(15, 23, 42, 0.7);
  white-space: nowrap;
}

.reason-txt {
  max-width: 240px;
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

.st-pending { background: rgba(245, 158, 11, 0.14); color: #fbbf24; }
.st-approved { background: rgba(16, 185, 129, 0.14); color: #34d399; }
.st-rejected { background: rgba(244, 63, 94, 0.14); color: #fb7185; }
.st-cancelled { background: rgba(148, 163, 184, 0.14); color: #94a3b8; }

.tlt-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.quick-approve-btn {
  padding: 5px 10px;
  border-radius: 7px;
  border: none;
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}

.review-btn {
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid rgba(56, 189, 248, 0.3);
  background: rgba(56, 189, 248, 0.1);
  color: #7dd3fc;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.tlt-empty {
  text-align: center;
  padding: 32px;
  color: #64748b;
}
</style>
