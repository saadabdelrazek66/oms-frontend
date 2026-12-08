<template>
  <div class="perf-stack" dir="rtl">
    <!-- Filters -->
    <section class="perf-card">
      <div class="perf-filter-bar">
        <div class="filter-group">
          <label>الشهر</label>
          <input v-model="filters.month" type="month" class="perf-input" @change="refreshAll" />
        </div>
        <div class="filter-group">
          <label>القسم</label>
          <select v-model="filters.department_id" class="perf-input" @change="fetchTeam">
            <option value="">كل الأقسام</option>
            <option v-for="dept in departments" :key="dept.id" :value="dept.id">
              {{ dept.name }}
            </option>
          </select>
        </div>
        <div class="filter-group grow">
          <label>بحث بالموظف</label>
          <input
            v-model="filters.search"
            type="search"
            class="perf-input"
            placeholder="اسم الموظف أو المسمى الوظيفي..."
            @input="debouncedFetchTeam"
          />
        </div>
        <button
          v-if="can('performance.manage')"
          type="button"
          class="perf-sec-btn"
          :disabled="runningSweep"
          @click="handleSweepOverdue"
        >
          {{ runningSweep ? 'جارٍ الفحص...' : 'فحص المتأخرات الآن' }}
        </button>
        <button
          v-if="can('performance.manage')"
          type="button"
          class="perf-sec-btn"
          :disabled="generatingSnapshot"
          @click="handleLockSnapshot"
        >
          {{ generatingSnapshot ? 'جارٍ التثبيت...' : isMonthLocked ? 'الشهر مثبّت 🔒' : 'تثبيت تقييم الشهر' }}
        </button>
        <button
          v-if="can('performance.manage')"
          type="button"
          class="perf-primary-btn"
          @click="openManualModal()"
        >
          <span>+</span>
          <span>مكافأة / خصم يدوي</span>
        </button>
      </div>
    </section>

    <!-- Team Summary KPIs -->
    <section class="perf-kpi-grid">
      <div class="perf-kpi-card highlight">
        <span class="kpi-label">متوسط نقاط الفريق</span>
        <strong class="kpi-val">{{ teamSummary.avg_points }}</strong>
        <small class="muted-txt">{{ teamSummary.total_employees }} موظف في القائمة</small>
      </div>
      <div class="perf-kpi-card">
        <span class="kpi-label">نسبة الالتزام العامة</span>
        <strong class="kpi-val">{{ teamSummary.team_on_time_rate }}%</strong>
        <small class="muted-txt">إجمالي المكتسب: +{{ teamSummary.total_earned_points }}</small>
      </div>
      <div class="perf-kpi-card">
        <span class="kpi-label">إجمالي الخصومات والإعفاءات</span>
        <strong class="kpi-val neg">-{{ teamSummary.total_deducted_points }}</strong>
        <small class="muted-txt">معفى إدارياً: {{ teamSummary.total_waived_points }} نقطة</small>
      </div>
      <div class="perf-kpi-card">
        <span class="kpi-label">عدالة التشفيت</span>
        <strong class="kpi-val">{{ teamSummary.total_displaced_protected }}</strong>
        <small class="muted-txt">حركة طُبق عليها موعد التشفيت العادل</small>
      </div>
    </section>

    <!-- Leaderboard Table -->
    <section class="perf-card">
      <div class="section-header">
        <div>
          <h3>لوحة ترتيب وتقييم الفريق</h3>
          <p>ترتيب تلقائي بناءً على صافي النقاط ونسبة الالتزام بالمواعيد العادلة.</p>
        </div>
      </div>

      <div v-if="loadingTeam" class="empty-box">جارٍ تحميل تقييم الفريق...</div>
      <div v-else-if="!leaderboard.length" class="empty-box">لا توجد بيانات مطابقة.</div>
      <div v-else class="table-wrap">
        <table class="perf-table">
          <thead>
            <tr>
              <th>#</th>
              <th>الموظف</th>
              <th>المستوى</th>
              <th>نسبة الالتزام</th>
              <th>المكتسب / المخصوم</th>
              <th>حماية التشفيت</th>
              <th>صافي الشهر</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in leaderboard" :key="row.user.id">
              <td>
                <span class="rank-badge" :class="`r-${row.rank}`">{{ row.rank }}</span>
              </td>
              <td>
                <strong>{{ row.user.name }}</strong>
                <div class="muted-txt">{{ row.user.job_title || 'موظف' }}</div>
              </td>
              <td>
                <span class="tier-pill" :class="`tier-${row.tier?.key || 'neutral'}`">
                  {{ row.tier?.label }}
                </span>
              </td>
              <td>
                <strong>{{ row.on_time_rate }}%</strong>
                <div class="muted-txt">{{ row.on_time_count }} منضبط / {{ row.late_count }} متأخر</div>
              </td>
              <td>
                <span class="pos">+{{ row.earned_points }}</span>
                <span class="sep"> / </span>
                <span class="neg">-{{ row.deducted_points }}</span>
                <div v-if="row.waived_points > 0" class="muted-txt">معفى: {{ row.waived_points }}</div>
              </td>
              <td>{{ row.displaced_protected_count }}</td>
              <td>
                <strong class="points-num" :class="row.net_points >= 0 ? 'pos' : 'neg'">
                  {{ row.net_points > 0 ? '+' : '' }}{{ row.net_points }}
                </strong>
              </td>
              <td class="actions-cell">
                <button
                  type="button"
                  class="perf-sec-btn"
                  @click="filterLedgerByUser(row.user.id)"
                >
                  السجل
                </button>
                <button
                  v-if="can('performance.manage')"
                  type="button"
                  class="perf-sec-btn"
                  @click="openManualModal(row.user.id)"
                >
                  تعديل نقاط
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Team Entries & Waive Section -->
    <section ref="ledgerSection" class="perf-card">
      <div class="section-header">
        <div>
          <h3>سجل حركات الفريق والمراجعات</h3>
          <p>مراجعة تفاصيل التقييم أو إعفاء أي خصم عند وجود مبرر إداري.</p>
        </div>
        <div class="inline-filters">
          <select v-model="entryFilters.user_id" class="perf-input" @change="fetchEntries(1)">
            <option value="">كل الموظفين</option>
            <option v-for="row in leaderboard" :key="row.user.id" :value="row.user.id">
              {{ row.user.name }}
            </option>
          </select>
          <select v-model="entryFilters.polarity" class="perf-input" @change="fetchEntries(1)">
            <option value="">كل الحركات</option>
            <option value="positive">مكافآت (+)</option>
            <option value="negative">خصومات (-)</option>
          </select>
        </div>
      </div>

      <div v-if="loadingEntries" class="empty-box">جارٍ تحميل السجل...</div>
      <div v-else-if="!entriesData.data?.length" class="empty-box">لا توجد حركات مطابقة.</div>
      <div v-else class="table-wrap">
        <table class="perf-table">
          <thead>
            <tr>
              <th>التاريخ</th>
              <th>الموظف</th>
              <th>المصدر</th>
              <th>البيان والتشفيت</th>
              <th>النقاط</th>
              <th>الحالة / إجراء</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entry in entriesData.data" :key="entry.id">
              <td dir="ltr" class="nowrap">{{ String(entry.work_date || '').slice(0, 10) }}</td>
              <td>
                <strong>{{ entry.user?.name || 'موظف' }}</strong>
                <div class="muted-txt">{{ entry.user?.job_title || '' }}</div>
              </td>
              <td><span class="source-pill">{{ sourceLabel(entry.source_type) }}</span></td>
              <td>
                <div class="reason-txt">{{ entry.reason_ar }}</div>
                <div v-if="entry.is_displaced_snapshot" class="shift-badge">
                  مراعًى فيه التشفيت
                </div>
                <small v-if="entry.waived_reason" class="waive-note">
                  إعفاء ({{ entry.waived_by?.name || 'الإدارة' }}): {{ entry.waived_reason }}
                </small>
              </td>
              <td>
                <strong class="points-num" :class="entry.points >= 0 ? 'pos' : 'neg'">
                  {{ entry.points > 0 ? '+' : '' }}{{ entry.points }}
                </strong>
              </td>
              <td>
                <div class="status-act-wrap">
                  <span class="status-pill" :class="`st-${entry.status}`">
                    {{ statusLabel(entry.status) }}
                  </span>
                  <button
                    v-if="can('performance.manage') && entry.status === 'applied' && entry.points < 0"
                    type="button"
                    class="perf-waive-btn"
                    @click="openWaiveModal(entry)"
                  >
                    إعفاء الخصم
                  </button>
                </div>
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
        :disabled="loadingEntries"
        @change="fetchEntries"
      />
    </section>

    <!-- Manual Adjustment Modal -->
    <Teleport to="body">
      <div v-if="manualModalOpen" class="perf-modal-overlay" @click.self="manualModalOpen = false">
        <div class="perf-modal-box" dir="rtl">
          <div class="modal-head">
            <h3>تسجيل مكافأة أو خصم يدوي</h3>
            <button type="button" class="close-x" @click="manualModalOpen = false">×</button>
          </div>
          <form class="modal-form" @submit.prevent="submitManual">
            <div class="form-field">
              <label>الموظف</label>
              <select v-model="manualForm.user_id" class="perf-input" required>
                <option value="" disabled>اختر الموظف</option>
                <option v-for="u in userOptions" :key="u.id" :value="u.id">
                  {{ u.name }}<template v-if="u.job_title"> ({{ u.job_title }})</template>
                </option>
              </select>
            </div>
            <div class="form-row-2">
              <div class="form-field">
                <label>النقاط (+ للمكافأة، - للخصم)</label>
                <input v-model.number="manualForm.points" type="number" class="perf-input" required />
              </div>
              <div class="form-field">
                <label>التاريخ</label>
                <input v-model="manualForm.work_date" type="date" class="perf-input" />
              </div>
            </div>
            <div class="form-field">
              <label>السبب الموثق في السجل</label>
              <textarea
                v-model="manualForm.reason_ar"
                rows="3"
                class="perf-input"
                placeholder="مثال: إنجاز استثنائي أو ملاحظة إدارية..."
                required
              ></textarea>
            </div>
            <div class="modal-actions">
              <button type="button" class="perf-sec-btn" @click="manualModalOpen = false">إلغاء</button>
              <button type="submit" class="perf-primary-btn" :disabled="submittingManual">
                {{ submittingManual ? 'جارٍ الحفظ...' : 'حفظ الحركة' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Waive Penalty Modal -->
    <Teleport to="body">
      <div v-if="waiveTarget" class="perf-modal-overlay" @click.self="waiveTarget = null">
        <div class="perf-modal-box" dir="rtl">
          <div class="modal-head">
            <h3>إعفاء خصم نقاط ({{ waiveTarget.points }} نقطة)</h3>
            <button type="button" class="close-x" @click="waiveTarget = null">×</button>
          </div>
          <form class="modal-form" @submit.prevent="submitWaive">
            <p class="muted-txt">{{ waiveTarget.reason_ar }}</p>
            <div class="form-field">
              <label>سبب الإعفاء</label>
              <textarea
                v-model="waiveReason"
                rows="3"
                class="perf-input"
                placeholder="مثال: تأجيل بناءً على طلب العميل أو ظرف طارئ موثق..."
                required
              ></textarea>
            </div>
            <div class="modal-actions">
              <button type="button" class="perf-sec-btn" @click="waiveTarget = null">إلغاء</button>
              <button type="submit" class="perf-primary-btn" :disabled="submittingWaive">
                {{ submittingWaive ? 'جارٍ التنفيذ...' : 'تأكيد الإعفاء' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import api from '@/axios'
import AppPagination from '@/components/ui/AppPagination.vue'
import alertService from '@/services/alertService'
import { getCachedOptions } from '@/utils/optionsCache'
import { can } from '@/utils/permissions'
import { performanceApi } from '../api/performanceApi'

const props = defineProps({
  meta: {
    type: Object,
    default: () => ({ source_types: [], entry_statuses: [], rule_categories: [] }),
  },
})

const currentMonth = new Date().toISOString().slice(0, 7)
const todayDate = new Date().toISOString().slice(0, 10)

const loadingTeam = ref(false)
const loadingEntries = ref(false)
const departments = ref([])
const userOptions = ref([])
const leaderboard = ref([])
const ledgerSection = ref(null)

const teamSummary = ref({
  total_employees: 0,
  avg_points: 0,
  team_on_time_rate: 100,
  total_earned_points: 0,
  total_deducted_points: 0,
  total_waived_points: 0,
  total_displaced_protected: 0,
})

const filters = reactive({
  month: currentMonth,
  department_id: '',
  search: '',
})

const entryFilters = reactive({
  user_id: '',
  polarity: '',
})

const entriesData = ref({ data: [], current_page: 1, last_page: 1, total: 0 })
const runningSweep = ref(false)
const generatingSnapshot = ref(false)
const isMonthLocked = ref(false)

// Modals
const manualModalOpen = ref(false)
const submittingManual = ref(false)
const manualForm = reactive({
  user_id: '',
  points: 10,
  work_date: todayDate,
  reason_ar: '',
})

const waiveTarget = ref(null)
const waiveReason = ref('')
const submittingWaive = ref(false)

let searchTimer = null
const debouncedFetchTeam = () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => fetchTeam(), 300)
}

const isManagerUser = (u) => {
  const roleVal = typeof u?.role === 'object' && u?.role !== null ? u.role.value : u?.role
  return String(roleVal || '').toLowerCase() === 'manager'
}

const fetchLookups = async () => {
  try {
    const [deptRes, usersRes] = await Promise.allSettled([
      api.get('/departments/list-all'),
      getCachedOptions('/users/options', { params: { exclude_managers: 1 } }),
    ])
    if (deptRes.status === 'fulfilled') {
      departments.value = deptRes.value.data?.data || deptRes.value.data || []
    }
    if (usersRes.status === 'fulfilled') {
      const rawUsers = usersRes.value.data?.data || usersRes.value.data || []
      userOptions.value = rawUsers.filter((u) => !isManagerUser(u))
    }
  } catch {
    // non-blocking
  }
}

const fetchTeam = async () => {
  loadingTeam.value = true
  try {
    const params = { month: filters.month }
    if (filters.department_id) params.department_id = filters.department_id
    if (filters.search.trim()) params.search = filters.search.trim()

    const res = await performanceApi.getTeam(params)
    const data = res.data?.data
    if (data?.summary) teamSummary.value = data.summary
    leaderboard.value = data?.leaderboard || []
  } catch (err) {
    console.error('Error fetching team performance:', err)
  } finally {
    loadingTeam.value = false
  }
}

const fetchEntries = async (page = 1) => {
  loadingEntries.value = true
  try {
    const params = { month: filters.month, page }
    if (entryFilters.user_id) params.user_id = entryFilters.user_id
    if (entryFilters.polarity) params.polarity = entryFilters.polarity

    const res = await performanceApi.getEntries(params)
    entriesData.value = res.data?.data || { data: [], current_page: 1, last_page: 1, total: 0 }
  } catch (err) {
    console.error('Error fetching team entries:', err)
  } finally {
    loadingEntries.value = false
  }
}

const fetchMonthSnapshotStatus = async () => {
  try {
    const res = await performanceApi.getSnapshots({ month: filters.month })
    const rows = res.data?.data || []
    isMonthLocked.value = rows.some((r) => Boolean(r.is_locked))
  } catch {
    isMonthLocked.value = false
  }
}

const refreshAll = () => {
  fetchTeam()
  fetchEntries(1)
  fetchMonthSnapshotStatus()
}

const handleSweepOverdue = async () => {
  runningSweep.value = true
  try {
    const res = await performanceApi.sweepOverdue()
    const stats = res.data?.data || {}
    alertService.success(
      `تم فحص ${stats.checked ?? 0} عنصر: سُجّل ${stats.recorded ?? 0} وعُدّل/حُمي بالتشفيت ${stats.protected_or_reversed ?? 0}`,
    )
    refreshAll()
  } catch (err) {
    alertService.error(err.response?.data?.message || 'تعذر تنفيذ فحص المتأخرات')
  } finally {
    runningSweep.value = false
  }
}

const handleLockSnapshot = async () => {
  const confirmed = await alertService.confirm({
    title: 'تثبيت تقييم الشهر',
    message: `هل تريد حفظ وتثبيت لقطة تقييم شهر ${filters.month} لجميع الموظفين؟`,
    confirmText: 'نعم، ثبّت التقييم',
    cancelText: 'إلغاء',
  })
  if (!confirmed) return

  generatingSnapshot.value = true
  try {
    const res = await performanceApi.generateSnapshots({
      month: filters.month,
      lock: true,
    })
    const info = res.data?.data || {}
    alertService.success(`تم تثبيت تقييم ${info.created_or_updated ?? 0} موظف لشهر ${filters.month}`)
    fetchMonthSnapshotStatus()
  } catch (err) {
    alertService.error(err.response?.data?.message || 'تعذر تثبيت تقييم الشهر')
  } finally {
    generatingSnapshot.value = false
  }
}

const filterLedgerByUser = (userId) => {
  entryFilters.user_id = userId
  fetchEntries(1)
  ledgerSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const openManualModal = (userId = '') => {
  manualForm.user_id = userId || ''
  manualForm.points = 10
  manualForm.work_date = todayDate
  manualForm.reason_ar = ''
  manualModalOpen.value = true
}

const submitManual = async () => {
  if (!manualForm.points || Number(manualForm.points) === 0) {
    alertService.toast?.('لا يمكن تسجيل حركة بقيمة صفر', 'error')
    return
  }
  submittingManual.value = true
  try {
    await performanceApi.storeManualEntry({ ...manualForm })
    manualModalOpen.value = false
    alertService.success('تم تسجيل حركة النقاط اليدوية بنجاح')
    refreshAll()
  } catch (err) {
    alertService.error(err.response?.data?.message || 'تعذر حفظ الحركة اليدوية')
  } finally {
    submittingManual.value = false
  }
}

const openWaiveModal = (entry) => {
  waiveTarget.value = entry
  waiveReason.value = ''
}

const submitWaive = async () => {
  if (!waiveTarget.value) return
  submittingWaive.value = true
  try {
    await performanceApi.waiveEntry(waiveTarget.value.id, {
      waived_reason: waiveReason.value,
    })
    waiveTarget.value = null
    alertService.success('تم إعفاء القيد وتحديث رصيد الموظف بنجاح')
    refreshAll()
  } catch (err) {
    alertService.error(err.response?.data?.message || 'تعذر تنفيذ الإعفاء')
  } finally {
    submittingWaive.value = false
  }
}

const sourceLabel = computed(() => (val) =>
  props.meta?.source_types?.find((item) => item.value === val)?.label || val,
)
const statusLabel = computed(() => (val) =>
  props.meta?.entry_statuses?.find((item) => item.value === val)?.label || val,
)

onMounted(() => {
  fetchLookups()
  refreshAll()
})
</script>
