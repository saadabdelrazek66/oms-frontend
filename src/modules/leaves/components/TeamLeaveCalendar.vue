<template>
  <div class="tlc-card">
    <header class="tlc-head">
      <div class="tlc-nav">
        <button type="button" class="tlc-nav-btn" @click="shiftMonth(-1)">‹ السابق</button>
        <h3>{{ monthTitle }}</h3>
        <button type="button" class="tlc-nav-btn" @click="shiftMonth(1)">التالي ›</button>
        <button type="button" class="tlc-today-btn" @click="goCurrentMonth">الشهر الحالي</button>
      </div>

      <div class="tlc-controls">
        <select v-model="selectedDeptId" class="tlc-select" @change="fetchCalendar">
          <option value="">كل الأقسام</option>
          <option v-for="d in departments" :key="d.id" :value="d.id">{{ d.name }}</option>
        </select>

        <div class="tlc-legend">
          <span class="leg-item"><i class="dot-approved"></i> معتمدة</span>
          <span class="leg-item"><i class="dot-pending"></i> قيد المراجعة</span>
          <span class="leg-item"><i class="dot-holiday"></i> عطلة رسمية</span>
        </div>
      </div>
    </header>

    <div v-if="loading" class="tlc-loading">جارٍ تحميل تقويم الإجازات...</div>
    <div v-else class="tlc-grid-wrap">
      <div class="tlc-weekdays">
        <div v-for="d in weekLabels" :key="d" class="tlc-wd">{{ d }}</div>
      </div>

      <div class="tlc-days">
        <div
          v-for="cell in calendarCells"
          :key="cell.date"
          class="tlc-day"
          :class="{
            'is-outside': !cell.inMonth,
            'is-today': cell.isToday,
            'is-holiday': Boolean(cell.holiday),
          }"
        >
          <div class="tlc-day-top">
            <span class="day-num">{{ cell.dayNum }}</span>
            <span v-if="cell.holiday" class="holiday-pill" :title="cell.holiday.name">
              {{ cell.holiday.name }}
            </span>
          </div>

          <div class="tlc-events">
            <div
              v-for="ev in cell.leaves.slice(0, 3)"
              :key="`${cell.date}-${ev.id}`"
              class="tlc-ev"
              :class="`ev-${ev.status}`"
              :style="{ borderRightColor: ev.color || '#38bdf8' }"
              :title="`${ev.employee_name} — ${ev.leave_type_name} (${ev.status_label})`"
            >
              {{ ev.employee_name }}
            </div>
            <div v-if="cell.leaves.length > 3" class="tlc-more">
              +{{ cell.leaves.length - 3 }} آخرون
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import alertService from '@/services/alertService'
import { leavesApi } from '../api/leavesApi'
import { extractApiErrors } from '../validation/leaveValidator'

const props = defineProps({
  departments: { type: Array, default: () => [] },
})

const weekLabels = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة']
const arabicMonths = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
]

const now = new Date()
const viewYear = ref(now.getFullYear())
const viewMonth = ref(now.getMonth()) // 0-indexed
const selectedDeptId = ref('')
const loading = ref(false)
const leaves = ref([])
const holidays = ref([])

const fmtDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const todayStr = fmtDate(new Date())

const monthTitle = computed(() => `${arabicMonths[viewMonth.value]} ${viewYear.value}`)

const fetchCalendar = async () => {
  const start = new Date(viewYear.value, viewMonth.value, 1)
  const end = new Date(viewYear.value, viewMonth.value + 1, 0)
  loading.value = true
  try {
    const res = await leavesApi.getCalendar({
      start_date: fmtDate(start),
      end_date: fmtDate(end),
      department_id: selectedDeptId.value || undefined,
    })
    const data = res.data?.data || {}
    leaves.value = data.leaves || []
    holidays.value = data.holidays || []
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  } finally {
    loading.value = false
  }
}

const shiftMonth = (delta) => {
  const target = new Date(viewYear.value, viewMonth.value + delta, 1)
  viewYear.value = target.getFullYear()
  viewMonth.value = target.getMonth()
  fetchCalendar()
}

const goCurrentMonth = () => {
  const cur = new Date()
  viewYear.value = cur.getFullYear()
  viewMonth.value = cur.getMonth()
  fetchCalendar()
}

// Map Saturday-first index (JS getDay(): 0=Sun..6=Sat -> Sat=0, Sun=1, ..., Fri=6)
const satOffset = (jsDay) => (jsDay + 1) % 7

const calendarCells = computed(() => {
  const firstDay = new Date(viewYear.value, viewMonth.value, 1)
  const lastDay = new Date(viewYear.value, viewMonth.value + 1, 0)
  const offset = satOffset(firstDay.getDay())
  const gridStart = new Date(firstDay)
  gridStart.setDate(gridStart.getDate() - offset)

  const totalDays = offset + lastDay.getDate()
  const totalCells = Math.ceil(totalDays / 7) * 7

  const holidayMap = new Map((holidays.value || []).map((h) => [h.holiday_date, h]))

  const cells = []
  for (let i = 0; i < totalCells; i++) {
    const cursor = new Date(gridStart)
    cursor.setDate(gridStart.getDate() + i)
    const dateStr = fmtDate(cursor)
    const matchingLeaves = (leaves.value || []).filter(
      (ev) => ev.start_date <= dateStr && ev.end_date >= dateStr
    )

    cells.push({
      date: dateStr,
      dayNum: cursor.getDate(),
      inMonth: cursor.getMonth() === viewMonth.value,
      isToday: dateStr === todayStr,
      holiday: holidayMap.get(dateStr) || null,
      leaves: matchingLeaves,
    })
  }
  return cells
})

onMounted(fetchCalendar)
defineExpose({ fetchCalendar })
</script>

<style scoped>
.tlc-card {
  background: rgba(11, 18, 44, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 14px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tlc-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.tlc-nav {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tlc-nav h3 {
  margin: 0;
  font-size: 16px;
  min-width: 120px;
  text-align: center;
  color: #f8fafc;
}

.tlc-nav-btn,
.tlc-today-btn {
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.7);
  color: #cbd5e1;
  font-size: 12px;
  cursor: pointer;
}

.tlc-today-btn {
  border-color: rgba(56, 189, 248, 0.35);
  color: #7dd3fc;
}

.tlc-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
}

.tlc-select {
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 8px;
  padding: 6px 11px;
  color: #f8fafc;
  font-size: 12.5px;
}

.tlc-legend {
  display: flex;
  gap: 12px;
  font-size: 11.5px;
  color: #94a3b8;
}

.leg-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.leg-item i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.dot-approved { background: #10b981; }
.dot-pending { background: #f59e0b; }
.dot-holiday { background: #a855f7; }

.tlc-loading {
  text-align: center;
  padding: 40px;
  color: #64748b;
}

.tlc-grid-wrap {
  overflow-x: auto;
}

.tlc-weekdays,
.tlc-days {
  display: grid;
  grid-template-columns: repeat(7, minmax(115px, 1fr));
  gap: 6px;
}

.tlc-weekdays {
  margin-bottom: 6px;
}

.tlc-wd {
  text-align: center;
  font-size: 12px;
  font-weight: 700;
  color: #94a3b8;
  padding: 6px 0;
  background: rgba(15, 23, 42, 0.65);
  border-radius: 7px;
}

.tlc-day {
  min-height: 92px;
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(148, 163, 184, 0.12);
  border-radius: 9px;
  padding: 7px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.tlc-day.is-outside {
  opacity: 0.35;
}

.tlc-day.is-today {
  border-color: #38bdf8;
  box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.25);
}

.tlc-day.is-holiday {
  background: rgba(168, 85, 247, 0.08);
  border-color: rgba(168, 85, 247, 0.28);
}

.tlc-day-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 4px;
}

.day-num {
  font-size: 12px;
  font-weight: 700;
  color: #cbd5e1;
}

.holiday-pill {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(168, 85, 247, 0.2);
  color: #d8b4fe;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 85px;
}

.tlc-events {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.tlc-ev {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  border-right: 3px solid;
  background: rgba(16, 185, 129, 0.14);
  color: #e2e8f0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tlc-ev.ev-pending {
  background: rgba(245, 158, 11, 0.14);
  color: #fde68a;
  border-style: dashed;
}

.tlc-more {
  font-size: 10.5px;
  color: #7dd3fc;
}
</style>
