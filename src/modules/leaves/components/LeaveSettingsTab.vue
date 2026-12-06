<template>
  <div class="lvs-pane">
    <nav class="lvs-subnav" aria-label="أقسام إعدادات الإجازات">
      <button
        v-if="canManageSettings"
        type="button"
        class="lvs-sub-btn"
        :class="{ active: activeSection === 'types' }"
        @click="activeSection = 'types'"
      >
        أنواع الإجازات والضوابط
      </button>
      <button
        v-if="canManageSettings"
        type="button"
        class="lvs-sub-btn"
        :class="{ active: activeSection === 'schedules' }"
        @click="switchSection('schedules')"
      >
        العطلات الأسبوعية للأقسام والموظفين
      </button>
      <button
        v-if="canManageSettings"
        type="button"
        class="lvs-sub-btn"
        :class="{ active: activeSection === 'holidays' }"
        @click="switchSection('holidays')"
      >
        العطلات الرسمية للدولة
      </button>
      <button
        v-if="canManageBalances"
        type="button"
        class="lvs-sub-btn"
        :class="{ active: activeSection === 'balances' }"
        @click="switchSection('balances')"
      >
        أرصدة الموظفين وسجل الحركات
      </button>
    </nav>

    <!-- ================= 1. أنواع الإجازات والسياسات ================= -->
    <section v-if="activeSection === 'types' && canManageSettings" class="lvs-section">
      <div class="lvs-toolbar">
        <div>
          <h4>أنواع الإجازات وقواعد التقديم</h4>
          <p>حدد الرصيد الافتراضي، شرط الإشعار المسبق، والحد الأقصى المتصل لكل نوع.</p>
        </div>
        <button type="button" class="lvs-primary-btn" @click="openNewType">
          + إضافة نوع إجازة
        </button>
      </div>

      <div v-if="loadingTypes" class="lvs-empty">جارٍ تحميل أنواع الإجازات...</div>
      <div v-else class="lvs-types-grid">
        <article v-for="t in leaveTypes" :key="t.id" class="lvs-type-card">
          <div class="lvs-type-head">
            <div class="lvs-type-title">
              <span class="lvs-color-dot" :style="{ backgroundColor: t.color || '#38bdf8' }"></span>
              <div>
                <h5>{{ t.name }}</h5>
                <span class="lvs-code">{{ t.code }}</span>
              </div>
            </div>
            <span class="lvs-badge" :class="t.is_active ? 'badge-ok' : 'badge-off'">
              {{ t.is_active ? 'نشط' : 'معطّل' }}
            </span>
          </div>

          <p class="lvs-type-desc">{{ t.description || 'لا يوجد وصف إضافي.' }}</p>

          <div class="lvs-type-specs">
            <div class="spec-item">
              <span>الرصيد السنوي</span>
              <strong>{{ t.deduction_source === 'unpaid' ? 'بدون سقف' : `${t.default_annual_days} يوم` }}</strong>
            </div>
            <div class="spec-item">
              <span>مصدر الخصم</span>
              <strong>{{ t.deduction_source_label }}</strong>
            </div>
            <div class="spec-item">
              <span>الإشعار المسبق</span>
              <strong :class="{ 'text-warn': t.min_notice_days > 0 }">
                {{ t.min_notice_days > 0 ? `قبل ${t.min_notice_days} أيام` : 'فوري (0 يوم)' }}
              </strong>
            </div>
            <div class="spec-item">
              <span>قيود المدة / المرفق</span>
              <strong>
                {{ t.max_consecutive_days ? `أقصى ${t.max_consecutive_days} ش متصلة` : 'مفتوح' }}
                {{ t.attachment_after_days !== null ? `• مرفق > ${t.attachment_after_days}ي` : (t.requires_attachment ? '• مرفق إلزامي' : '') }}
              </strong>
            </div>
          </div>

          <footer class="lvs-type-foot">
            <span v-if="t.is_system" class="lvs-sys-label">نوع أساسي بالنظام</span>
            <span v-else class="lvs-sys-label">مخصص</span>
            <div class="lvs-actions">
              <button type="button" class="lvs-link-btn" @click="openEditType(t)">تعديل</button>
              <button v-if="!t.is_system" type="button" class="lvs-link-btn danger" @click="removeType(t)">حذف</button>
            </div>
          </footer>
        </article>
      </div>
    </section>

    <!-- ================= 2. العطلات الأسبوعية الديناميكية ================= -->
    <section v-else-if="activeSection === 'schedules' && canManageSettings" class="lvs-section">
      <div class="lvs-info-callout">
        <strong>آلية التوريث الديناميكية للنظام:</strong>
        تُحسب عطلة كل موظف حسب الأولوية: <span>(1) تخصيص الموظف الشخصي</span> ← <span>(2) جدول القسم الأساسي</span> ← <span>(3) الإعداد العام للشركة ({{ formatWeekdayList(companyWeekendDays) }})</span>.
      </div>

      <div class="lvs-block">
        <h4>أ. العطلات الأسبوعية حسب القسم</h4>
        <div v-if="loadingSchedules" class="lvs-empty">جارٍ تحميل جداول الأقسام...</div>
        <div v-else class="lvs-dept-grid">
          <div v-for="dept in deptSchedules" :key="dept.id" class="lvs-dept-card">
            <div class="lvs-dept-top">
              <div>
                <h5>{{ dept.name }}</h5>
                <small>{{ dept.users_count }} موظف • {{ dept.inherits_company_default ? 'يرث إعداد الشركة العام' : 'مخصص للقسم' }}</small>
              </div>
              <button
                v-if="!dept.inherits_company_default"
                type="button"
                class="lvs-mini-btn"
                @click="resetDepartmentToCompany(dept)"
              >
                إرجاع للوراثة
              </button>
            </div>

            <div class="lvs-days-picker">
              <button
                v-for="day in WEEKDAY_OPTIONS"
                :key="day.value"
                type="button"
                class="lvs-day-chip"
                :class="{ selected: deptDraft[dept.id]?.includes(day.value) }"
                @click="toggleDeptDay(dept.id, day.value)"
              >
                {{ day.label }}
              </button>
            </div>

            <div class="lvs-dept-foot">
              <span v-if="deptErrors[dept.id]" class="lvs-err-txt">{{ deptErrors[dept.id] }}</span>
              <span v-else class="lvs-muted-txt">المعتمد فعلياً: {{ formatWeekdayList(dept.effective_weekend_days) }}</span>
              <button
                type="button"
                class="lvs-save-mini"
                :disabled="savingDeptId === dept.id"
                @click="saveDepartmentSchedule(dept)"
              >
                {{ savingDeptId === dept.id ? 'حفظ...' : 'حفظ القسم' }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="lvs-block">
        <div class="lvs-toolbar">
          <div>
            <h4>ب. تخصيص عطلة موظف محدد (Override)</h4>
            <p>يمكنك استثناء أي موظف بعطلة مختلفة عن قسمه أو إعادته للوراثة التلقائية.</p>
          </div>
          <input
            v-model="empScheduleSearch"
            type="text"
            class="lvs-search-input"
            placeholder="ابحث باسم الموظف أو المسمى..."
            @input="debouncedFetchEmployeeSchedules"
          />
        </div>

        <div class="lvs-table-wrap">
          <table class="lvs-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>القسم الأساسي</th>
                <th>مصدر الجدول</th>
                <th>العطلة الأسبوعية المعتمدة</th>
                <th>تخصيص / تعديل</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="employeeSchedules.length === 0">
                <td colspan="5" class="lvs-empty-cell">لا يوجد موظفون مطابقون للبحث.</td>
              </tr>
              <tr v-for="emp in employeeSchedules" v-else :key="emp.id">
                <td>
                  <strong>{{ emp.name }}</strong>
                  <small class="lvs-sub">{{ emp.job_title || emp.work_type_label }}</small>
                </td>
                <td>{{ emp.primary_department?.name || 'غير محدد' }}</td>
                <td>
                  <span class="lvs-source-pill" :class="`src-${emp.effective_schedule?.source}`">
                    {{ emp.effective_schedule?.source_label }}
                  </span>
                </td>
                <td>
                  <template v-if="editingEmpId === emp.id">
                    <div class="lvs-days-picker compact">
                      <button
                        v-for="day in WEEKDAY_OPTIONS"
                        :key="day.value"
                        type="button"
                        class="lvs-day-chip"
                        :class="{ selected: empDraftDays.includes(day.value) }"
                        @click="toggleEmpDraftDay(day.value)"
                      >
                        {{ day.label }}
                      </button>
                    </div>
                    <small v-if="empEditError" class="lvs-err-txt">{{ empEditError }}</small>
                  </template>
                  <span v-else>{{ (emp.effective_schedule?.weekend_days_labels || []).join('، ') }}</span>
                </td>
                <td>
                  <div v-if="editingEmpId === emp.id" class="lvs-actions">
                    <button type="button" class="lvs-save-mini" @click="saveEmployeeOverride(emp)">حفظ</button>
                    <button type="button" class="lvs-mini-btn" @click="editingEmpId = null">إلغاء</button>
                  </div>
                  <div v-else class="lvs-actions">
                    <button type="button" class="lvs-link-btn" @click="startEditEmployeeSchedule(emp)">تخصيص</button>
                    <button
                      v-if="emp.has_personal_override"
                      type="button"
                      class="lvs-link-btn muted"
                      @click="resetEmployeeOverride(emp)"
                    >
                      استعادة الوراثة
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- ================= 3. العطلات الرسمية للدولة ================= -->
    <section v-else-if="activeSection === 'holidays' && canManageSettings" class="lvs-section">
      <div class="lvs-toolbar">
        <div>
          <h4>جدول العطلات الرسمية للدولة</h4>
          <p>تُستبعد هذه الأيام تلقائياً عند احتساب أيام الإجازات للموظفين.</p>
        </div>
      </div>

      <form class="lvs-holiday-form" novalidate @submit.prevent="submitHoliday">
        <div class="lvs-hf-field">
          <label>اسم العطلة / المناسبة *</label>
          <input
            v-model="holidayForm.name"
            type="text"
            maxlength="150"
            placeholder="مثال: عيد الفطر / ثورة 25 يناير"
            :class="{ invalid: Boolean(holidayErrors.name) }"
            @input="delete holidayErrors.name"
          />
          <small v-if="holidayErrors.name" class="lvs-err-txt">{{ holidayErrors.name }}</small>
        </div>
        <div class="lvs-hf-field">
          <label>التاريخ *</label>
          <input
            v-model="holidayForm.holiday_date"
            type="date"
            :class="{ invalid: Boolean(holidayErrors.holiday_date) }"
            @input="delete holidayErrors.holiday_date"
          />
          <small v-if="holidayErrors.holiday_date" class="lvs-err-txt">{{ holidayErrors.holiday_date }}</small>
        </div>
        <label class="lvs-switch" style="align-self: flex-end; padding-bottom: 8px;">
          <input v-model="holidayForm.is_recurring" type="checkbox" />
          <span>ثابتة تتكرر سنوياً</span>
        </label>
        <div class="lvs-hf-actions">
          <button type="submit" class="lvs-primary-btn" :disabled="savingHoliday">
            {{ holidayForm.id ? 'تحديث العطلة' : '+ إضافة عطلة' }}
          </button>
          <button v-if="holidayForm.id" type="button" class="lvs-mini-btn" @click="resetHolidayForm">إلغاء</button>
        </div>
      </form>

      <div class="lvs-table-wrap">
        <table class="lvs-table">
          <thead>
            <tr>
              <th>العطلة</th>
              <th>التاريخ</th>
              <th>التكرار</th>
              <th>بواسطة</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="holidays.length === 0">
              <td colspan="5" class="lvs-empty-cell">لا توجد عطلات رسمية مضافة بعد.</td>
            </tr>
            <tr v-for="h in holidays" v-else :key="h.id">
              <td><strong>{{ h.name }}</strong></td>
              <td dir="ltr" style="text-align: right;">{{ h.holiday_date }}</td>
              <td>
                <span class="lvs-badge" :class="h.is_recurring ? 'badge-info' : 'badge-off'">
                  {{ h.is_recurring ? 'سنوية ثابتة' : `لعام ${h.year} فقط` }}
                </span>
              </td>
              <td>{{ h.creator?.name || 'النظام' }}</td>
              <td>
                <div class="lvs-actions">
                  <button type="button" class="lvs-link-btn" @click="editHoliday(h)">تعديل</button>
                  <button type="button" class="lvs-link-btn danger" @click="removeHoliday(h)">حذف</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- ================= 4. أرصدة الموظفين وسجل الحركات ================= -->
    <section v-else-if="activeSection === 'balances' && canManageBalances" class="lvs-section">
      <div class="lvs-toolbar">
        <div class="lvs-bal-filters">
          <select v-model.number="balanceFilters.year" class="lvs-select" @change="fetchBalances">
            <option v-for="yr in yearOptions" :key="yr" :value="yr">سنة {{ yr }}</option>
          </select>
          <select v-model="balanceFilters.leave_type_id" class="lvs-select" @change="fetchBalances">
            <option value="">كل أنواع الإجازات</option>
            <option v-for="t in leaveTypes" :key="t.id" :value="t.id">{{ t.name }}</option>
          </select>
          <input
            v-model="balanceFilters.search"
            type="text"
            class="lvs-search-input"
            placeholder="بحث باسم الموظف..."
            @input="debouncedFetchBalances"
          />
        </div>

        <div class="lvs-actions">
          <label class="lvs-switch">
            <input v-model="prorateNewHires" type="checkbox" />
            <span>حساب تناسبي للمعينين الجدد</span>
          </label>
          <button type="button" class="lvs-primary-btn" :disabled="initializingBalances" @click="initializeYearBalances">
            {{ initializingBalances ? 'جارٍ التهيئة...' : `تهيئة أرصدة ${balanceFilters.year}` }}
          </button>
        </div>
      </div>

      <div v-if="loadingBalances" class="lvs-empty">جارٍ تحميل أرصدة الموظفين...</div>
      <div v-else-if="groupedEmployeeBalances.length === 0" class="lvs-empty">
        لا توجد أرصدة مهيأة لهذا العام بعد — اضغط "تهيئة أرصدة {{ balanceFilters.year }}" بالأعلى.
      </div>
      <div v-else class="lvs-emp-cards-grid">
        <article
          v-for="group in groupedEmployeeBalances"
          :key="group.user_id"
          class="lvs-emp-bal-card"
        >
          <!-- رأس كارت الموظف (مضغوط وأنيق) -->
          <header class="emp-card-head">
            <div class="emp-card-identity">
              <div class="emp-card-avatar">{{ group.initials }}</div>
              <div class="emp-card-titles">
                <h5 :title="group.user?.name">{{ group.user?.name || 'موظف' }}</h5>
                <small :title="group.subtitle">{{ group.subtitle }}</small>
              </div>
            </div>
            <span v-if="group.annualBalance" class="emp-annual-pill">
              السنوي: <strong>{{ Number(group.annualBalance.available_days) }}</strong> ي
            </span>
          </header>

          <!-- شبكة 2×2 مريحة للعين لأرصدة الموظف -->
          <div class="emp-balances-grid">
            <div
              v-for="b in group.balances"
              :key="b.id"
              class="emp-bal-tile"
              :title="`${b.leave_type?.name} — مخصص: ${Number(b.allocated_days)} | مرحل: ${Number(b.carried_over_days)} | تسوية: ${Number(b.adjusted_days)} | مستخدم: ${Number(b.used_days)}`"
            >
              <div class="tile-top">
                <div class="tile-name-wrap">
                  <span class="emp-type-dot" :style="{ backgroundColor: b.leave_type?.color || '#38bdf8' }"></span>
                  <span class="tile-name">{{ shortLeaveTypeName(b.leave_type?.name) }}</span>
                </div>
                <button
                  type="button"
                  class="tile-edit-btn"
                  title="تسوية أو تعديل الرصيد"
                  @click="openAdjustBalance(b)"
                >
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M11.2 2.4a1.3 1.3 0 011.8 1.8L5.4 11.8l-2.6.8.8-2.6 7.6-7.6z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" />
                  </svg>
                </button>
              </div>

              <div class="tile-num-row">
                <template v-if="b.leave_type?.deduction_source !== 'unpaid'">
                  <strong class="tile-main-num" :class="{ 'is-zero': Number(b.available_days) <= 0 }">
                    {{ Number(b.available_days) }}
                  </strong>
                  <small>/ {{ Number(b.total_entitlement) }} متاح</small>
                </template>
                <template v-else>
                  <strong class="tile-main-num">{{ Number(b.used_days) }}</strong>
                  <small>يوم مسجل</small>
                </template>
              </div>

              <div class="tile-foot-meta">
                <span v-if="b.leave_type?.deduction_source === 'from_annual'" class="tile-tag-muted">من السنوية</span>
                <span v-else-if="b.leave_type?.deduction_source !== 'unpaid'">مستخدم {{ Number(b.used_days) }}</span>
                <span v-else>بدون أجر</span>

                <span v-if="Number(b.pending_days) > 0" class="text-warn">• محجوز {{ Number(b.pending_days) }}</span>
                <span
                  v-else-if="Number(b.adjusted_days) !== 0"
                  :class="Number(b.adjusted_days) > 0 ? 'text-pos' : 'text-neg'"
                >
                  • {{ Number(b.adjusted_days) > 0 ? `+${Number(b.adjusted_days)}` : Number(b.adjusted_days) }}
                </span>
              </div>

              <div v-if="b.leave_type?.deduction_source !== 'unpaid'" class="emp-mini-bar">
                <div
                  class="emp-mini-used"
                  :style="{
                    width: calcBarPercent(b.used_days, b.total_entitlement) + '%',
                    backgroundColor: b.leave_type?.color || '#38bdf8'
                  }"
                ></div>
                <div
                  class="emp-mini-pending"
                  :style="{ width: calcBarPercent(b.pending_days, b.total_entitlement) + '%' }"
                ></div>
              </div>
            </div>
          </div>

          <!-- تذييل مختصر -->
          <footer class="emp-card-foot">
            <span class="emp-foot-totals">
              المستخدم: <strong>{{ group.totalUsed }}</strong> يوم
              <template v-if="group.totalPending > 0">
                • محجوز: <strong class="text-warn">{{ group.totalPending }}</strong>
              </template>
            </span>
            <button
              type="button"
              class="lvs-link-btn"
              @click="filterLedgersByUser(group.user)"
            >
              سجل الحركات
            </button>
          </footer>
        </article>
      </div>

      <!-- سجل حركات الأرصدة -->
      <div ref="ledgerBlockRef" class="lvs-block" style="margin-top: 20px;">
        <div class="lvs-toolbar">
          <div>
            <h4>
              سجل تدقيق حركات الأرصدة (Ledger)
              <span v-if="ledgerFilterUser" class="lvs-ledger-filter-chip">
                الموظف: {{ ledgerFilterUser.name }}
                <button type="button" title="عرض جميع الموظفين" @click="clearLedgerUserFilter">×</button>
              </span>
            </h4>
            <p>توثيق كامل لكل تخصيص أو حجز أو خصم أو تسوية يدوية.</p>
          </div>
          <button type="button" class="lvs-mini-btn" @click="fetchLedgers()">تحديث السجل</button>
        </div>

        <div class="lvs-table-wrap">
          <table class="lvs-table">
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>الموظف</th>
                <th>النوع</th>
                <th>الحركة</th>
                <th>التغير</th>
                <th>الرصيد بعد</th>
                <th>البيان</th>
                <th>بواسطة</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="ledgers.length === 0">
                <td colspan="8" class="lvs-empty-cell">لا توجد حركات مسجلة بعد.</td>
              </tr>
              <tr v-for="l in ledgers" v-else :key="l.id">
                <td dir="ltr" style="text-align: right; white-space: nowrap;">{{ l.created_at }}</td>
                <td>{{ l.user?.name }}</td>
                <td>{{ l.leave_type?.name }}</td>
                <td><span class="lvs-badge badge-info">{{ l.action_label }}</span></td>
                <td :class="Number(l.days_delta) >= 0 ? 'text-pos' : 'text-neg'">
                  {{ Number(l.days_delta) > 0 ? `+${Number(l.days_delta)}` : Number(l.days_delta) }}
                </td>
                <td><strong>{{ Number(l.balance_after) }}</strong></td>
                <td>{{ l.reason || '—' }}</td>
                <td>{{ l.creator?.name || 'النظام' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <LeaveTypeModal
      :show="showTypeModal"
      :leave-type="selectedLeaveType"
      @close="showTypeModal = false"
      @saved="fetchLeaveTypes"
    />

    <LeaveBalanceAdjustModal
      :show="showAdjustModal"
      :balance="selectedBalance"
      @close="showAdjustModal = false"
      @saved="onBalanceAdjusted"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import alertService from '@/services/alertService'
import { can } from '@/utils/permissions'
import { leavesApi } from '../api/leavesApi'
import {
  WEEKDAY_OPTIONS,
  extractApiErrors,
  validateHolidayForm,
  validateWeekendDays,
} from '../validation/leaveValidator'
import LeaveBalanceAdjustModal from './LeaveBalanceAdjustModal.vue'
import LeaveTypeModal from './LeaveTypeModal.vue'

const canManageSettings = computed(() => can('leaves.manage_settings'))
const canManageBalances = computed(() => can('leaves.manage_balances'))

const activeSection = ref(canManageSettings.value ? 'types' : 'balances')

// --- Leave Types ---
const leaveTypes = ref([])
const loadingTypes = ref(false)
const showTypeModal = ref(false)
const selectedLeaveType = ref(null)

const fetchLeaveTypes = async () => {
  loadingTypes.value = true
  try {
    const res = await leavesApi.getTypes(false)
    leaveTypes.value = res.data?.data || []
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  } finally {
    loadingTypes.value = false
  }
}

const openNewType = () => {
  selectedLeaveType.value = null
  showTypeModal.value = true
}

const openEditType = (t) => {
  selectedLeaveType.value = t
  showTypeModal.value = true
}

const removeType = async (t) => {
  const confirmed = await alertService.confirm({
    title: 'حذف نوع الإجازة',
    message: `هل أنت متأكد من حذف نوع الإجازة "${t.name}"؟`,
    type: 'danger',
    isDestructive: true,
  })
  if (!confirmed) return
  try {
    await leavesApi.deleteType(t.id)
    alertService.toast('تم حذف نوع الإجازة بنجاح', 'success')
    fetchLeaveTypes()
  } catch (err) {
    alertService.toast(extractApiErrors(err, 'تعذر حذف نوع الإجازة.').message, 'error')
  }
}

// --- Dynamic Schedules ---
const loadingSchedules = ref(false)
const companyWeekendDays = ref(['friday'])
const deptSchedules = ref([])
const deptDraft = reactive({})
const deptErrors = reactive({})
const savingDeptId = ref(null)

const employeeSchedules = ref([])
const empScheduleSearch = ref('')
const editingEmpId = ref(null)
const empDraftDays = ref([])
const empEditError = ref('')

const weekdayLabelMap = Object.fromEntries(WEEKDAY_OPTIONS.map((o) => [o.value, o.label]))
const formatWeekdayList = (days = []) =>
  (days || []).map((d) => weekdayLabelMap[d] || d).join(' و ') || 'غير محدد'

const fetchDepartmentSchedules = async () => {
  loadingSchedules.value = true
  try {
    const res = await leavesApi.getDepartmentSchedules()
    const payload = res.data?.data || {}
    companyWeekendDays.value = payload.company_weekend_days || ['friday']
    deptSchedules.value = payload.departments || []
    for (const d of deptSchedules.value) {
      deptDraft[d.id] = [...(d.weekend_days || d.effective_weekend_days || [])]
      delete deptErrors[d.id]
    }
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  } finally {
    loadingSchedules.value = false
  }
}

const toggleDeptDay = (deptId, day) => {
  delete deptErrors[deptId]
  const current = deptDraft[deptId] || []
  if (current.includes(day)) {
    deptDraft[deptId] = current.filter((d) => d !== day)
  } else {
    deptDraft[deptId] = [...current, day]
  }
  const msg = validateWeekendDays(deptDraft[deptId])
  if (msg) deptErrors[deptId] = msg
}

const saveDepartmentSchedule = async (dept) => {
  const days = deptDraft[dept.id] || []
  if (days.length === 0) {
    deptErrors[dept.id] = 'يرجى اختيار يوم عطلة واحد على الأقل أو الضغط على "إرجاع للوراثة".'
    return
  }
  const msg = validateWeekendDays(days)
  if (msg) {
    deptErrors[dept.id] = msg
    return
  }
  savingDeptId.value = dept.id
  try {
    await leavesApi.updateDepartmentSchedule(dept.id, days)
    alertService.toast(`تم تحديث العطلة الأسبوعية لقسم ${dept.name}`, 'success')
    await Promise.all([fetchDepartmentSchedules(), fetchEmployeeSchedules()])
  } catch (err) {
    const parsed = extractApiErrors(err)
    deptErrors[dept.id] = parsed.message
    alertService.toast(parsed.message, 'error')
  } finally {
    savingDeptId.value = null
  }
}

const resetDepartmentToCompany = async (dept) => {
  savingDeptId.value = dept.id
  try {
    await leavesApi.updateDepartmentSchedule(dept.id, null)
    alertService.toast(`تمت إعادة قسم ${dept.name} للوراثة من إعداد الشركة`, 'success')
    await Promise.all([fetchDepartmentSchedules(), fetchEmployeeSchedules()])
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  } finally {
    savingDeptId.value = null
  }
}

const fetchEmployeeSchedules = async () => {
  try {
    const res = await leavesApi.getEmployeeSchedules({ search: empScheduleSearch.value || undefined })
    employeeSchedules.value = res.data?.data || []
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  }
}

let empTimer = null
const debouncedFetchEmployeeSchedules = () => {
  clearTimeout(empTimer)
  empTimer = setTimeout(fetchEmployeeSchedules, 300)
}

const startEditEmployeeSchedule = (emp) => {
  editingEmpId.value = emp.id
  empDraftDays.value = [...(emp.effective_schedule?.weekend_days || ['friday'])]
  empEditError.value = ''
}

const toggleEmpDraftDay = (day) => {
  empEditError.value = ''
  if (empDraftDays.value.includes(day)) {
    empDraftDays.value = empDraftDays.value.filter((d) => d !== day)
  } else {
    empDraftDays.value = [...empDraftDays.value, day]
  }
  empEditError.value = validateWeekendDays(empDraftDays.value)
}

const saveEmployeeOverride = async (emp) => {
  if (empDraftDays.value.length === 0) {
    empEditError.value = 'اختر يوماً واحداً على الأقل أو استخدم "استعادة الوراثة".'
    return
  }
  const msg = validateWeekendDays(empDraftDays.value)
  if (msg) {
    empEditError.value = msg
    return
  }
  try {
    await leavesApi.updateEmployeeSchedule(emp.id, empDraftDays.value)
    alertService.toast(`تم حفظ تخصيص عطلة ${emp.name}`, 'success')
    editingEmpId.value = null
    await fetchEmployeeSchedules()
  } catch (err) {
    empEditError.value = extractApiErrors(err).message
    alertService.toast(empEditError.value, 'error')
  }
}

const resetEmployeeOverride = async (emp) => {
  try {
    await leavesApi.updateEmployeeSchedule(emp.id, null)
    alertService.toast(`تمت إعادة ${emp.name} لوراثة جدول القسم/الشركة`, 'success')
    await fetchEmployeeSchedules()
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  }
}

// --- Holidays ---
const holidays = ref([])
const savingHoliday = ref(false)
const holidayErrors = reactive({})
const holidayForm = reactive({
  id: null,
  name: '',
  holiday_date: '',
  is_recurring: true,
})

const resetHolidayForm = () => {
  holidayForm.id = null
  holidayForm.name = ''
  holidayForm.holiday_date = ''
  holidayForm.is_recurring = true
  Object.keys(holidayErrors).forEach((k) => delete holidayErrors[k])
}

const fetchHolidays = async () => {
  try {
    const res = await leavesApi.getHolidays()
    holidays.value = res.data?.data || []
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  }
}

const editHoliday = (h) => {
  holidayForm.id = h.id
  holidayForm.name = h.name
  holidayForm.holiday_date = h.holiday_date
  holidayForm.is_recurring = Boolean(h.is_recurring)
}

const submitHoliday = async () => {
  Object.keys(holidayErrors).forEach((k) => delete holidayErrors[k])
  const localErrors = validateHolidayForm(holidayForm)
  if (Object.keys(localErrors).length > 0) {
    Object.assign(holidayErrors, localErrors)
    return
  }

  savingHoliday.value = true
  try {
    const payload = {
      name: holidayForm.name.trim(),
      holiday_date: holidayForm.holiday_date,
      is_recurring: Boolean(holidayForm.is_recurring),
    }
    if (holidayForm.id) {
      await leavesApi.updateHoliday(holidayForm.id, payload)
      alertService.toast('تم تحديث العطلة الرسمية بنجاح', 'success')
    } else {
      await leavesApi.createHoliday(payload)
      alertService.toast('تمت إضافة العطلة الرسمية بنجاح', 'success')
    }
    resetHolidayForm()
    await fetchHolidays()
  } catch (err) {
    const parsed = extractApiErrors(err)
    Object.assign(holidayErrors, parsed.fieldErrors)
    alertService.toast(parsed.message, 'error')
  } finally {
    savingHoliday.value = false
  }
}

const removeHoliday = async (h) => {
  const confirmed = await alertService.confirm({
    title: 'حذف العطلة الرسمية',
    message: `هل أنت متأكد من حذف العطلة الرسمية "${h.name}"؟`,
    type: 'danger',
    isDestructive: true,
  })
  if (!confirmed) return
  try {
    await leavesApi.deleteHoliday(h.id)
    alertService.toast('تم حذف العطلة بنجاح', 'success')
    fetchHolidays()
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  }
}

// --- Balances & Ledgers ---
const currentYear = new Date().getFullYear()
const yearOptions = [currentYear - 1, currentYear, currentYear + 1]
const balanceFilters = reactive({
  year: currentYear,
  leave_type_id: '',
  search: '',
})
const prorateNewHires = ref(true)
const initializingBalances = ref(false)
const loadingBalances = ref(false)
const balancesList = ref([])
const ledgers = ref([])
const showAdjustModal = ref(false)
const selectedBalance = ref(null)
const ledgerFilterUser = ref(null)
const ledgerBlockRef = ref(null)

const groupedEmployeeBalances = computed(() => {
  const map = new Map()
  for (const b of balancesList.value) {
    const uid = b.user_id
    if (!map.has(uid)) {
      const name = String(b.user?.name || 'موظف').trim()
      const initials = name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p.charAt(0))
        .join('')
      const depts = (b.user?.departments || []).map((d) => d.name).join('، ')
      const subtitle = [b.user?.job_title, depts].filter(Boolean).join(' • ') || 'عضو فريق'
      map.set(uid, {
        user_id: uid,
        user: b.user,
        initials: initials || 'م',
        subtitle,
        balances: [],
        annualBalance: null,
        totalUsed: 0,
        totalPending: 0,
      })
    }
    const group = map.get(uid)
    group.balances.push(b)
    if (b.leave_type?.code === 'annual') {
      group.annualBalance = b
    }
    // تجنب الازدواجية عند جمع المستخدم والمحجوز للأنواع المقتطعة من السنوية إذا كان رصيد السنوية مجمّعاً
    if (b.leave_type?.deduction_source !== 'from_annual') {
      group.totalUsed = Number((group.totalUsed + Number(b.used_days || 0)).toFixed(2))
      group.totalPending = Number((group.totalPending + Number(b.pending_days || 0)).toFixed(2))
    }
  }

  return Array.from(map.values()).map((g) => ({
    ...g,
    balances: g.balances.sort((a, b) => (a.leave_type?.sort_order ?? 99) - (b.leave_type?.sort_order ?? 99)),
  }))
})

const calcBarPercent = (part, total) => {
  const t = Number(total || 0)
  const p = Number(part || 0)
  if (t <= 0 || p <= 0) return 0
  return Math.min(100, Math.round((p / t) * 100))
}

const shortLeaveTypeName = (name = '') => {
  return String(name).replace(/\s*\(.*?\)\s*/g, '').replace(/^إجازة\s+/, '').trim() || name
}

const fetchBalances = async () => {
  loadingBalances.value = true
  try {
    const res = await leavesApi.getBalances({
      year: balanceFilters.year,
      leave_type_id: balanceFilters.leave_type_id || undefined,
      search: balanceFilters.search || undefined,
    })
    balancesList.value = res.data?.data?.balances || []
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  } finally {
    loadingBalances.value = false
  }
}

let balTimer = null
const debouncedFetchBalances = () => {
  clearTimeout(balTimer)
  balTimer = setTimeout(fetchBalances, 300)
}

const fetchLedgers = async () => {
  try {
    const res = await leavesApi.getLedgers({
      year: balanceFilters.year,
      user_id: ledgerFilterUser.value?.id || undefined,
      per_page: 25,
    })
    ledgers.value = res.data?.data?.data || []
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  }
}

const filterLedgersByUser = async (user) => {
  if (!user) return
  ledgerFilterUser.value = user
  await fetchLedgers()
  ledgerBlockRef.value?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
}

const clearLedgerUserFilter = () => {
  ledgerFilterUser.value = null
  fetchLedgers()
}

const initializeYearBalances = async () => {
  initializingBalances.value = true
  try {
    const res = await leavesApi.initializeYearBalances({
      year: balanceFilters.year,
      prorate_new_hires: prorateNewHires.value,
    })
    alertService.toast(res.data?.message || 'تمت تهيئة الأرصدة بنجاح', 'success')
    await Promise.all([fetchBalances(), fetchLedgers()])
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  } finally {
    initializingBalances.value = false
  }
}

const openAdjustBalance = (b) => {
  selectedBalance.value = b
  showAdjustModal.value = true
}

const onBalanceAdjusted = async () => {
  await Promise.all([fetchBalances(), fetchLedgers()])
}

const switchSection = (section) => {
  activeSection.value = section
  if (section === 'schedules') {
    fetchDepartmentSchedules()
    fetchEmployeeSchedules()
  } else if (section === 'holidays') {
    fetchHolidays()
  } else if (section === 'balances') {
    fetchBalances()
    fetchLedgers()
  }
}

onMounted(() => {
  fetchLeaveTypes()
  if (!canManageSettings.value && canManageBalances.value) {
    switchSection('balances')
  }
})
</script>

<style scoped>
.lvs-pane {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.lvs-subnav {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lvs-sub-btn {
  padding: 8px 14px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(11, 18, 44, 0.65);
  color: #94a3b8;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.lvs-sub-btn.active {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.45);
  color: #7dd3fc;
}

.lvs-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.lvs-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.lvs-toolbar h4,
.lvs-block h4 {
  margin: 0;
  font-size: 16px;
  color: #f8fafc;
}

.lvs-toolbar p {
  margin: 2px 0 0;
  font-size: 12.5px;
  color: #94a3b8;
}

.lvs-primary-btn {
  padding: 9px 16px;
  border-radius: 9px;
  border: none;
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #081229;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.lvs-types-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 14px;
}

.lvs-type-card {
  background: rgba(11, 18, 44, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 13px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lvs-type-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}

.lvs-type-title {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lvs-color-dot {
  width: 12px;
  height: 12px;
  border-radius: 4px;
  flex-shrink: 0;
}

.lvs-type-title h5 {
  margin: 0;
  font-size: 14.5px;
  color: #f8fafc;
}

.lvs-code {
  font-family: monospace;
  font-size: 11px;
  color: #64748b;
}

.lvs-type-desc {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.5;
  flex: 1;
}

.lvs-type-specs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.1);
  border-radius: 9px;
  padding: 10px;
}

.spec-item span {
  display: block;
  font-size: 10.5px;
  color: #64748b;
}

.spec-item strong {
  font-size: 12px;
  color: #e2e8f0;
}

.lvs-type-foot {
  border-top: 1px solid rgba(148, 163, 184, 0.1);
  padding-top: 10px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.lvs-sys-label {
  font-size: 11px;
  color: #64748b;
}

.lvs-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.lvs-link-btn {
  background: transparent;
  border: none;
  color: #7dd3fc;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
}

.lvs-link-btn:hover {
  background: rgba(56, 189, 248, 0.1);
}

.lvs-link-btn.danger {
  color: #fda4af;
}

.lvs-link-btn.muted {
  color: #94a3b8;
}

.lvs-info-callout {
  padding: 12px 16px;
  border-radius: 10px;
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.25);
  color: #cbd5e1;
  font-size: 12.5px;
  line-height: 1.6;
}

.lvs-info-callout span {
  color: #7dd3fc;
  font-weight: 600;
}

.lvs-block {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lvs-dept-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 14px;
}

.lvs-dept-card {
  background: rgba(11, 18, 44, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.15);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lvs-dept-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.lvs-dept-top h5 {
  margin: 0;
  font-size: 14px;
  color: #f8fafc;
}

.lvs-dept-top small {
  font-size: 11.5px;
  color: #94a3b8;
}

.lvs-days-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lvs-days-picker.compact {
  gap: 4px;
}

.lvs-day-chip {
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.65);
  color: #94a3b8;
  font-size: 11.5px;
  cursor: pointer;
}

.lvs-day-chip.selected {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(245, 158, 11, 0.5);
  color: #fbbf24;
  font-weight: 700;
}

.lvs-dept-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  border-top: 1px solid rgba(148, 163, 184, 0.1);
  padding-top: 9px;
}

.lvs-save-mini {
  padding: 5px 12px;
  border-radius: 7px;
  border: none;
  background: rgba(56, 189, 248, 0.2);
  color: #7dd3fc;
  font-weight: 700;
  font-size: 12px;
  cursor: pointer;
}

.lvs-mini-btn {
  padding: 5px 11px;
  border-radius: 7px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: transparent;
  color: #cbd5e1;
  font-size: 11.5px;
  cursor: pointer;
}

.lvs-search-input,
.lvs-select,
.lvs-hf-field input {
  background: rgba(15, 23, 42, 0.75);
  border: 1px solid rgba(135, 155, 230, 0.22);
  border-radius: 8px;
  padding: 7px 11px;
  color: #f8fafc;
  font-size: 12.5px;
  outline: none;
}

.lvs-hf-field input.invalid {
  border-color: #f43f5e;
}

.lvs-holiday-form {
  background: rgba(11, 18, 44, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-start;
}

.lvs-hf-field {
  flex: 1;
  min-width: 190px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lvs-hf-field label {
  font-size: 12px;
  color: #cbd5e1;
  font-weight: 600;
}

.lvs-hf-actions {
  display: flex;
  gap: 8px;
  align-self: flex-end;
}

.lvs-table-wrap {
  background: rgba(11, 18, 44, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 12px;
  overflow-x: auto;
}

.lvs-table {
  width: 100%;
  border-collapse: collapse;
  text-align: right;
  font-size: 12.5px;
}

.lvs-table th {
  padding: 11px 14px;
  background: rgba(15, 23, 42, 0.65);
  color: #94a3b8;
  font-weight: 700;
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
  white-space: nowrap;
}

.lvs-table td {
  padding: 11px 14px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.08);
  color: #e2e8f0;
}

.lvs-sub {
  display: block;
  font-size: 11px;
  color: #64748b;
}

.lvs-empty-cell,
.lvs-empty {
  text-align: center;
  padding: 28px;
  color: #64748b;
}

.lvs-badge,
.lvs-source-pill {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.badge-ok,
.src-employee {
  background: rgba(16, 185, 129, 0.14);
  color: #34d399;
}

.badge-info,
.src-department {
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
}

.badge-off,
.src-company {
  background: rgba(148, 163, 184, 0.14);
  color: #94a3b8;
}

.lvs-type-chip {
  padding: 2px 8px;
  border-radius: 6px;
  border-right: 3px solid;
  background: rgba(15, 23, 42, 0.7);
  font-size: 12px;
}

.lvs-bal-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lvs-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #cbd5e1;
  cursor: pointer;
}

.lvs-err-txt {
  font-size: 11px;
  color: #fb7185;
  font-weight: 600;
}

.lvs-muted-txt {
  font-size: 11.5px;
  color: #94a3b8;
}

.text-warn {
  color: #fbbf24;
}

.text-pos {
  color: #34d399;
}

.text-neg {
  color: #fb7185;
}

.text-avail {
  color: #38bdf8;
}

/* كروت أرصدة الموظفين (تصميم مضغوط ومريح للعين) */
.lvs-emp-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(295px, 1fr));
  gap: 12px;
}

.lvs-emp-bal-card {
  background: linear-gradient(180deg, rgba(13, 21, 52, 0.86) 0%, rgba(9, 15, 38, 0.94) 100%);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 12px;
  padding: 12px 13px 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: border-color 0.16s ease;
}

.lvs-emp-bal-card:hover {
  border-color: rgba(148, 163, 184, 0.28);
}

.emp-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.emp-card-identity {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  flex: 1;
}

.emp-card-avatar {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.24);
  color: #7dd3fc;
  font-weight: 800;
  font-size: 12.5px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.emp-card-titles {
  min-width: 0;
}

.emp-card-titles h5 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 700;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.emp-card-titles small {
  display: block;
  font-size: 11px;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.emp-annual-pill {
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  font-size: 11px;
  color: #94a3b8;
  white-space: nowrap;
  flex-shrink: 0;
}

.emp-annual-pill strong {
  color: #38bdf8;
  font-size: 12px;
}

.emp-balances-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.emp-bal-tile {
  position: relative;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.1);
  border-radius: 8px;
  padding: 7px 9px 8px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  overflow: hidden;
}

.emp-bal-tile:hover {
  border-color: rgba(148, 163, 184, 0.24);
}

.tile-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 4px;
}

.tile-name-wrap {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.emp-type-dot {
  width: 7px;
  height: 7px;
  border-radius: 2px;
  flex-shrink: 0;
}

.tile-name {
  font-size: 11.5px;
  font-weight: 600;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tile-edit-btn {
  width: 20px;
  height: 20px;
  border-radius: 5px;
  border: none;
  background: transparent;
  color: #64748b;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.tile-edit-btn:hover {
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
}

.tile-edit-btn svg {
  width: 12px;
  height: 12px;
}

.tile-num-row {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-variant-numeric: tabular-nums;
}

.tile-main-num {
  font-size: 15.5px;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.2;
}

.tile-main-num.is-zero {
  color: #fb7185;
}

.tile-num-row small {
  font-size: 10.5px;
  color: #64748b;
}

.tile-foot-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
}

.tile-tag-muted {
  color: #fbbf24;
  opacity: 0.85;
}

.emp-mini-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2.5px;
  background: rgba(148, 163, 184, 0.1);
  display: flex;
}

.emp-mini-used {
  height: 100%;
}

.emp-mini-pending {
  height: 100%;
  background: #f59e0b;
}

.emp-card-foot {
  padding-top: 7px;
  border-top: 1px solid rgba(148, 163, 184, 0.1);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.emp-foot-totals {
  font-size: 11px;
  color: #94a3b8;
}

.emp-foot-totals strong {
  color: #e2e8f0;
}

.lvs-ledger-filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-right: 8px;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #7dd3fc;
  font-size: 11.5px;
  font-weight: 600;
}

.lvs-ledger-filter-chip button {
  background: none;
  border: none;
  color: #fda4af;
  font-size: 14px;
  cursor: pointer;
  line-height: 1;
}

@media (max-width: 640px) {
  .lvs-emp-cards-grid {
    grid-template-columns: 1fr;
  }
}
</style>
