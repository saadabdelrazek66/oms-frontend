<template>
  <section class="attendance-page" dir="rtl">
    <header class="page-topline">
      <div>
        <span class="eyebrow">الحضور الذكي ومنع التحايل</span>
        <h2>نظام الحضور والانصراف والمتابعة</h2>
        <p>توثيق حضور الموظفين من مقر الشركة أو عن بُعد، إدارة الأجهزة المعتمدة، ومراجعة تنبيهات الموثوقية.</p>
      </div>
    </header>

    <nav class="attendance-tabs-nav" aria-label="أقسام موديول الحضور والانصراف">
      <button
        v-if="canAny(['attendance.clock', 'attendance.view_own'])"
        type="button"
        class="tab-nav-btn"
        :class="{ active: activeTab === 'my' }"
        @click="switchTab('my')"
      >
        <span>حضوري وانصرافي</span>
      </button>

      <button
        v-if="canAny(['attendance.view_team', 'attendance.manage_reviews'])"
        type="button"
        class="tab-nav-btn"
        :class="{ active: activeTab === 'team' }"
        @click="switchTab('team')"
      >
        <span>متابعة الفريق والمراجعات</span>
        <span v-if="pendingReviewsCount > 0" class="tab-pending-badge">{{ pendingReviewsCount }}</span>
      </button>

      <button
        v-if="can('attendance.manage_settings')"
        type="button"
        class="tab-nav-btn"
        :class="{ active: activeTab === 'settings' }"
        @click="switchTab('settings')"
      >
        <span>سياسة الحضور وشبكة الشركة</span>
      </button>
    </nav>

    <MyAttendanceTab v-if="activeTab === 'my'" @status-changed="fetchReviewsSummary" />

    <TeamAttendanceTab
      v-else-if="activeTab === 'team'"
      @reviews-updated="pendingReviewsCount = Number($event?.total_pending_reviews ?? 0)"
    />

    <AttendanceSettingsTab v-else-if="activeTab === 'settings'" />
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { can, canAny } from '@/utils/permissions'
import { attendanceApi } from '../api/attendanceApi'
import AttendanceSettingsTab from '../components/AttendanceSettingsTab.vue'
import MyAttendanceTab from '../components/MyAttendanceTab.vue'
import TeamAttendanceTab from '../components/TeamAttendanceTab.vue'

const route = useRoute()
const router = useRouter()

const resolveInitialTab = () => {
  const qTab = route.query?.tab
  if (qTab === 'settings' && can('attendance.manage_settings')) return 'settings'
  if (qTab === 'team' && canAny(['attendance.view_team', 'attendance.manage_reviews'])) return 'team'
  if (qTab === 'my' && canAny(['attendance.clock', 'attendance.view_own'])) return 'my'
  if (canAny(['attendance.clock', 'attendance.view_own'])) return 'my'
  if (canAny(['attendance.view_team', 'attendance.manage_reviews'])) return 'team'
  return 'settings'
}

const activeTab = ref(resolveInitialTab())
const pendingReviewsCount = ref(0)

const fetchReviewsSummary = async () => {
  if (!canAny(['attendance.view_team', 'attendance.manage_reviews'])) return
  try {
    const res = await attendanceApi.getReviewsSummary()
    pendingReviewsCount.value = Number(res.data?.data?.total_pending_reviews ?? 0)
  } catch {
    // Non-blocking badge fetch
  }
}

const switchTab = (tab) => {
  activeTab.value = tab
  router.replace({ query: { ...route.query, tab } }).catch(() => {})
}

onMounted(fetchReviewsSummary)
</script>

<style scoped>
.attendance-page {
  padding: 24px;
  max-width: 1480px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.page-topline {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 16px;
}

.eyebrow {
  display: inline-block;
  font-size: 12px;
  font-weight: 700;
  color: #38bdf8;
  margin-bottom: 4px;
}

.page-topline h2 {
  margin: 0 0 6px;
  font-size: 24px;
  font-weight: 800;
  color: #ffffff;
}

.page-topline p {
  margin: 0;
  font-size: 13.5px;
  color: #94a3b8;
}

.attendance-tabs-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  border-bottom: 1px solid rgba(135, 155, 230, 0.16);
  padding-bottom: 10px;
}

.tab-nav-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 10px;
  background: rgba(13, 20, 51, 0.7);
  border: 1px solid rgba(135, 155, 230, 0.16);
  color: #94a3b8;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.16s ease;
}

.tab-nav-btn.active {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.45);
  color: #f8fafc;
}

.tab-pending-badge {
  background: #f59e0b;
  color: #081229;
  font-size: 11px;
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 999px;
  line-height: 1.4;
}

.placeholder-pane {
  padding: 48px 20px;
  text-align: center;
  background: rgba(13, 20, 51, 0.65);
  border: 1px dashed rgba(135, 155, 230, 0.24);
  border-radius: 14px;
  color: #cbd5e1;
}

.placeholder-pane h3 {
  margin: 0 0 6px;
  color: #f8fafc;
}

.placeholder-pane p {
  margin: 0;
  font-size: 13px;
  color: #94a3b8;
}
</style>
