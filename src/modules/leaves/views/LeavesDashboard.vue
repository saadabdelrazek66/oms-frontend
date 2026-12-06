<template>
  <section class="leaves-page" dir="rtl">
    <header class="page-topline">
      <div>
        <span class="eyebrow">الموارد البشرية والإجازات الرسمية</span>
        <h2>نظام إدارة الإجازات والأرصدة</h2>
        <p>متابعة الأرصدة المقسمة، طلبات الإجازة، الموافقات، وضبط العطلات الأسبوعية لكل قسم وموظف.</p>
      </div>
    </header>

    <nav class="leaves-tabs-nav" aria-label="أقسام موديول الإجازات">
      <button
        v-if="can('leaves.view_own') || can('leaves.apply')"
        type="button"
        class="tab-nav-btn"
        :class="{ active: activeTab === 'my' }"
        @click="switchTab('my')"
      >
        <span>إجازاتي ورصيدي</span>
      </button>

      <button
        v-if="canAny(['leaves.view_team', 'leaves.approve'])"
        type="button"
        class="tab-nav-btn"
        :class="{ active: activeTab === 'team' }"
        @click="switchTab('team')"
      >
        <span>طلبات الفريق والموافقات</span>
        <span v-if="teamPendingCount > 0" class="tab-pending-badge">{{ teamPendingCount }}</span>
      </button>

      <button
        v-if="canAny(['leaves.manage_settings', 'leaves.manage_balances'])"
        type="button"
        class="tab-nav-btn"
        :class="{ active: activeTab === 'settings' }"
        @click="switchTab('settings')"
      >
        <span>الإعدادات والأرصدة وجداول العطلات</span>
      </button>
    </nav>

    <MyLeavesTab v-if="activeTab === 'my'" @changed="fetchTeamPendingCount" />

    <TeamLeavesTab
      v-else-if="activeTab === 'team'"
      @pending-count-changed="teamPendingCount = $event"
    />

    <LeaveSettingsTab v-else-if="activeTab === 'settings'" />
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { can, canAny } from '@/utils/permissions'
import { leavesApi } from '../api/leavesApi'
import LeaveSettingsTab from '../components/LeaveSettingsTab.vue'
import MyLeavesTab from '../components/MyLeavesTab.vue'
import TeamLeavesTab from '../components/TeamLeavesTab.vue'

const route = useRoute()
const router = useRouter()

const resolveInitialTab = () => {
  const qTab = route.query?.tab
  if (qTab === 'settings' && canAny(['leaves.manage_settings', 'leaves.manage_balances'])) return 'settings'
  if (qTab === 'team' && canAny(['leaves.view_team', 'leaves.approve'])) return 'team'
  if (qTab === 'my' && canAny(['leaves.view_own', 'leaves.apply'])) return 'my'
  if (canAny(['leaves.manage_settings', 'leaves.manage_balances']) && !can('leaves.view_own')) return 'settings'
  if (canAny(['leaves.view_own', 'leaves.apply'])) return 'my'
  if (canAny(['leaves.view_team', 'leaves.approve'])) return 'team'
  return 'settings'
}

const activeTab = ref(resolveInitialTab())
const teamPendingCount = ref(0)

const fetchTeamPendingCount = async () => {
  if (!canAny(['leaves.view_team', 'leaves.approve'])) return
  try {
    const res = await leavesApi.getTeamRequests({ status: 'pending', per_page: 5 })
    const payload = res.data?.data
    teamPendingCount.value = Number(payload?.summary?.pending_count ?? payload?.total ?? 0)
  } catch {
    // Non-blocking badge fetch
  }
}

const switchTab = (tab) => {
  activeTab.value = tab
  router.replace({ query: { ...route.query, tab } }).catch(() => {})
}

onMounted(fetchTeamPendingCount)
</script>

<style scoped>
.leaves-page {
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

.leaves-tabs-nav {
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
