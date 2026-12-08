<template>
  <section class="performance-page" dir="rtl">
    <header class="page-topline">
      <div>
        <span class="eyebrow">تقييم الأداء العادل والالتزام</span>
        <h2>نظام النقاط والتقييم التلقائي</h2>
        <p>تقييم تلقائي لتسليمات المنشورات والمشاريع والمهام السريعة والخطط مع حماية ساعات التشفيت والإجازات.</p>
      </div>
    </header>

    <nav class="perf-tabs-nav" aria-label="أقسام موديول النقاط والتقييم">
      <button
        v-if="showPersonalTab"
        type="button"
        class="tab-nav-btn"
        :class="{ active: activeTab === 'me' }"
        @click="switchTab('me')"
      >
        <span>نقاطي وتقييمي</span>
      </button>

      <button
        v-if="canAny(['performance.view_team', 'performance.manage'])"
        type="button"
        class="tab-nav-btn"
        :class="{ active: activeTab === 'team' }"
        @click="switchTab('team')"
      >
        <span>تقييم الفريق والسجل</span>
      </button>

      <button
        v-if="can('performance.manage')"
        type="button"
        class="tab-nav-btn"
        :class="{ active: activeTab === 'rules' }"
        @click="switchTab('rules')"
      >
        <span>قواعد النقاط والأوزان</span>
      </button>
    </nav>

    <MyPerformanceTab v-if="activeTab === 'me'" :meta="meta" />
    <TeamPerformanceTab v-else-if="activeTab === 'team'" :meta="meta" />
    <PointRulesTab v-else-if="activeTab === 'rules'" :meta="meta" />
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { can, canAny } from '@/utils/permissions'
import { performanceApi } from '../api/performanceApi'
import MyPerformanceTab from '../components/MyPerformanceTab.vue'
import PointRulesTab from '../components/PointRulesTab.vue'
import TeamPerformanceTab from '../components/TeamPerformanceTab.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const showPersonalTab = computed(() => !authStore.isManager && can('performance.view_own'))

const resolveInitialTab = () => {
  const qTab = route.query?.tab
  if (qTab === 'rules' && can('performance.manage')) return 'rules'
  if (qTab === 'team' && canAny(['performance.view_team', 'performance.manage'])) return 'team'
  if (qTab === 'me' && showPersonalTab.value) return 'me'
  if (showPersonalTab.value) return 'me'
  if (canAny(['performance.view_team', 'performance.manage'])) return 'team'
  return 'rules'
}

const activeTab = ref(resolveInitialTab())
const meta = ref({
  source_types: [],
  entry_statuses: [],
  rule_categories: [],
})

const switchTab = (tab) => {
  activeTab.value = tab
  router.replace({ query: { ...route.query, tab } }).catch(() => {})
}

onMounted(async () => {
  try {
    const res = await performanceApi.getMeta()
    if (res.data?.data) meta.value = res.data.data
  } catch {
    // non-blocking
  }
})
</script>

<style>
.performance-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
  color: #e2e8f0;
}

.page-topline .eyebrow {
  display: inline-block;
  font-size: 12px;
  font-weight: 700;
  color: #38bdf8;
  margin-bottom: 4px;
}

.page-topline h2 {
  margin: 0;
  font-size: 24px;
  color: #f8fafc;
}

.page-topline p {
  margin: 4px 0 0;
  color: #94a3b8;
  font-size: 13.5px;
}

.perf-tabs-nav {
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

.perf-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.perf-card {
  background: rgba(13, 20, 51, 0.72);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 14px;
  padding: 18px;
}

.perf-filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-end;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 150px;
}

.filter-group.grow {
  flex: 1;
  min-width: 210px;
}

.filter-group label {
  font-size: 12px;
  color: #94a3b8;
  font-weight: 600;
}

.perf-input {
  background: rgba(8, 13, 35, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.24);
  border-radius: 8px;
  padding: 8px 12px;
  color: #f8fafc;
  font-size: 13px;
}

.perf-input.num-sm {
  width: 90px;
}

.perf-check-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.22);
  font-size: 12.5px;
  color: #bae6fd;
  cursor: pointer;
}

.perf-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
}

.perf-kpi-card {
  background: rgba(13, 20, 51, 0.72);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 14px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.perf-kpi-card.highlight {
  border-color: rgba(56, 189, 248, 0.35);
  background: linear-gradient(145deg, rgba(16, 29, 68, 0.9), rgba(11, 18, 46, 0.85));
}

.kpi-label {
  font-size: 12.5px;
  color: #94a3b8;
  font-weight: 600;
}

.kpi-val {
  font-size: 26px;
  font-weight: 800;
  color: #f8fafc;
}

.pos { color: #34d399; }
.neg { color: #fb7185; }
.sep { color: #64748b; }
.muted-txt { font-size: 12px; color: #94a3b8; }

.tier-pill {
  display: inline-flex;
  width: fit-content;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
}

.tier-excellent { background: rgba(16, 185, 129, 0.16); color: #6ee7b7; }
.tier-committed { background: rgba(56, 189, 248, 0.16); color: #7dd3fc; }
.tier-steady { background: rgba(251, 191, 36, 0.16); color: #fcd34d; }
.tier-needs_attention { background: rgba(244, 63, 94, 0.18); color: #fda4af; }
.tier-neutral { background: rgba(148, 163, 184, 0.16); color: #cbd5e1; }

.section-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.section-header h3 {
  margin: 0;
  font-size: 17px;
  color: #f8fafc;
}

.section-header p {
  margin: 3px 0 0;
  font-size: 12.5px;
  color: #94a3b8;
}

.inline-filters {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.table-wrap {
  overflow-x: auto;
}

.perf-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.perf-table th,
.perf-table td {
  padding: 11px 10px;
  border-bottom: 1px solid rgba(135, 155, 230, 0.12);
  text-align: right;
  vertical-align: middle;
}

.perf-table th {
  color: #94a3b8;
  font-weight: 700;
  font-size: 12px;
}

.nowrap { white-space: nowrap; }

.source-pill {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 6px;
  background: rgba(99, 102, 241, 0.15);
  color: #c7d2fe;
  font-size: 11.5px;
  font-weight: 600;
}

.shift-badge {
  display: inline-block;
  margin-top: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
  font-size: 11px;
  font-weight: 700;
}

.waive-note {
  display: block;
  margin-top: 3px;
  font-size: 11.5px;
  color: #fbbf24;
}

.points-num {
  font-size: 15px;
  font-weight: 800;
}

.status-pill {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
}

.st-applied { background: rgba(16, 185, 129, 0.15); color: #6ee7b7; }
.st-waived { background: rgba(245, 158, 11, 0.18); color: #fcd34d; }
.st-reversed { background: rgba(148, 163, 184, 0.16); color: #cbd5e1; text-decoration: line-through; }

.rank-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: rgba(148, 163, 184, 0.16);
  font-weight: 800;
  font-size: 12px;
}

.rank-badge.r-1 { background: rgba(250, 204, 21, 0.25); color: #fde047; }
.rank-badge.r-2 { background: rgba(203, 213, 225, 0.25); color: #e2e8f0; }
.rank-badge.r-3 { background: rgba(251, 146, 60, 0.25); color: #fdba74; }

.perf-primary-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 16px;
  border-radius: 9px;
  border: 0;
  background: linear-gradient(120deg, #0ea5e9, #3b82f6);
  color: #ffffff;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.perf-primary-btn.btn-sm {
  padding: 6px 12px;
  font-size: 12px;
}

.perf-sec-btn {
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid rgba(135, 155, 230, 0.24);
  background: rgba(15, 23, 42, 0.65);
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.perf-waive-btn {
  padding: 4px 9px;
  border-radius: 7px;
  border: 1px solid rgba(251, 191, 36, 0.35);
  background: rgba(245, 158, 11, 0.12);
  color: #fcd34d;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}

.actions-cell,
.status-act-wrap {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  align-items: center;
}

.empty-box {
  padding: 36px 16px;
  text-align: center;
  color: #94a3b8;
  font-size: 13.5px;
}

.switch-lbl {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  cursor: pointer;
}

.perf-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(4, 8, 22, 0.75);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 1200;
}

.perf-modal-box {
  width: min(500px, 100%);
  background: #0f172a;
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 14px;
  padding: 20px;
  color: #e2e8f0;
}

.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}

.modal-head h3 { margin: 0; font-size: 17px; }
.close-x {
  background: transparent;
  border: 0;
  color: #94a3b8;
  font-size: 22px;
  cursor: pointer;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.form-field label {
  font-size: 12.5px;
  color: #94a3b8;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 6px;
}
</style>
