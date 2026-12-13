<template>
  <section class="system-logs-page" dir="rtl">
    
    <!-- الترويسة مع زر الحذف المدمج -->
    <div class="page-header d-flex justify-between align-center mb-4">
      <div>
        <span class="eyebrow">مراقبة النظام | Audit Trail 🔍</span>
        <h2 class="page-title">سجلات النظام وحركات المستخدمين</h2>
      </div>
      <div>
        <button @click="openManageLogsModal" class="btn-danger-soft">
          🗑️ إدارة السجلات وتفريغ المساحة
        </button>
      </div>
    </div>

    <!-- شريط الفلاتر المدمج (Compact Toolbar) -->
    <div class="glass-panel filter-toolbar mb-4">
      <div class="filter-item search-filter-item">
        <input
          v-model="filters.search"
          type="text"
          class="form-control-sm search-input"
          placeholder="🔍 ابحث باسم الخطة، #ID الخطة أو المنشور، أو الوصف..."
          @input="onSearchInput"
        />
      </div>

      <div class="filter-item">
        <select v-model="filters.role" class="form-control-sm" @change="fetchLogs(1)">
          <option value="">👤 كل الصلاحيات</option>
          <option value="manager">إدارة (Manager)</option>
          <option value="employee">موظف (Employee)</option>
        </select>
      </div>

      <div class="filter-item">
        <select v-model="filters.module" class="form-control-sm" @change="fetchLogs(1)">
          <option value="">📁 كل الأقسام</option>
          <option value="ContentPlan">خطط المحتوى</option>
          <option value="PlanPost">منشورات الخطط</option>
          <option value="PlanReviewHistory">مراجعات الخطط</option>
          <option value="Task">المهام</option>
          <option value="Project">المشاريع</option>
          <option value="Client">العملاء</option>
          <option value="ClientVaultSecurity">أمان خزنة العملاء</option>
          <option value="Archive">الأرشيف</option>
          <option value="Finance">المالية</option>
          <option value="Leaves">الإجازات</option>
          <option value="Performance">النقاط والأداء</option>
          <option value="Subscriptions">الاشتراكات</option>
          <option value="User">الموظفون</option>
          <option value="Auth">المصادقة</option>
          <option value="Permissions">الصلاحيات</option>
          <option value="Settings">الإعدادات</option>
        </select>
      </div>

      <div class="filter-item">
        <select v-model="filters.event" class="form-control-sm" @change="fetchLogs(1)">
          <option value="">⚡ كل الأحداث</option>
          <option value="created">إضافة (Created)</option>
          <option value="updated">تعديل (Updated)</option>
          <option value="deleted">حذف (Deleted)</option>
        </select>
      </div>

      <div class="filter-item d-flex align-center gap-2 date-range">
        <span class="muted text-sm">من:</span>
        <input type="date" v-model="filters.date_from" class="form-control-sm date-input" @change="fetchLogs(1)" />
        <span class="muted text-sm">إلى:</span>
        <input type="date" v-model="filters.date_to" class="form-control-sm date-input" @change="fetchLogs(1)" />
      </div>

      <div class="filter-actions d-flex gap-2">
        <button @click="resetFilters" class="btn-icon" title="إعادة ضبط الفلاتر">🔄</button>
      </div>
    </div>

    <!-- جدول السجلات الأنيق -->
    <div class="glass-panel table-container relative-container">
      <div v-if="loading" class="inner-loading-overlay">
        <span class="spinner"></span>
      </div>

      <div class="table-responsive">
        <table class="logs-table">
          <thead>
            <tr>
              <th style="width: 50px; text-align: center;">#</th>
              <th>التوقيت ⏱️</th>
              <th>المستخدم 👤</th>
              <th>القسم 📁</th>
              <th>الحدث ⚡</th>
              <th>تفاصيل العملية والسياق</th>
              <th class="text-center">إجراء</th>
            </tr>
          </thead>
          <tbody v-if="logsData && logsData.data.length > 0">
            <tr v-for="(log, index) in logsData.data" :key="log.id">
              <td class="row-num-cell">{{ ((logsData.current_page - 1) * (logsData.per_page || 20)) + index + 1 }}</td>
              <td>
                <div class="time-cell">
                  <span class="date-text">{{ log.created_at.split(' ')[0] }}</span>
                  <span class="time-text muted">{{ log.created_at.split(' ').slice(1).join(' ') }}</span>
                </div>
              </td>
              <td>
                <div class="user-info-cell">
                  <strong>{{ log.causer }}</strong>
                  <span :class="['role-dot', log.causer_role]" :title="translateRole(log.causer_role)"></span>
                </div>
              </td>
              <td><span class="module-text">{{ translateModule(log.module) }}</span></td>
              <td><span :class="['badge-soft', getEventBadgeClass(log.event)]">{{ translateEvent(log.event) }}</span></td>
              <td class="desc-cell">
                <div class="desc-main-text">{{ log.description }}</div>
                <div v-if="hasContextMeta(log)" class="context-pills-row">
                  <span v-if="log.context?.plan_id || log.context?.plan_name" class="ctx-pill plan-ctx" title="خطة المحتوى">
                    📋 {{ log.context.plan_name || 'خطة' }}
                    <b v-if="log.context.plan_id" dir="ltr">#{{ log.context.plan_id }}</b>
                  </span>
                  <span v-if="log.context?.post_id" class="ctx-pill post-ctx" title="رقم المنشور">
                    📝 منشور <b dir="ltr">#{{ log.context.post_id }}</b>
                    <template v-if="log.context.post_type">({{ log.context.post_type }})</template>
                  </span>
                  <span v-if="log.context?.client_name" class="ctx-pill client-ctx" title="العميل">
                    🏢 {{ log.context.client_name }}
                  </span>
                </div>
              </td>
              <td class="text-center">
                <button @click="openDetails(log)" class="btn-view" v-if="hasDetails(log)" title="عرض التفاصيل الكاملة والتقنية">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                </button>
                <span v-else class="muted">-</span>
              </td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr>
              <td colspan="7" class="text-center py-5 empty-state">
                <div class="text-4xl mb-2">📭</div>
                <p>لا توجد سجلات مطابقة لخيارات البحث الحالية.</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- أزرار التنقل (Pagination) -->
      <AppPagination
        v-if="logsData"
        :current-page="logsData.current_page"
        :last-page="logsData.last_page"
        :total="logsData.total || 0"
        item-label="سجل"
        @change="fetchLogs"
      />
    </div>

    <!-- نافذة إدارة السجلات (الحذف) المدمجة -->
    
    <Teleport to="body">
      <div v-if="isManageModalOpen" class="modal-overlay" @click.self="closeManageModal">
      <div class="modal-content manage-modal">
        <div class="modal-header">
          <h3>🗑️ إدارة السجلات وتفريغ المساحة</h3>
          <button class="close-btn" @click="closeManageModal">✕</button>
        </div>
        
        <div class="modal-body">
          <p class="muted text-sm mb-4">اختر طريقة الحذف المناسبة. تذكر أن هذا الإجراء نهائي ولا يمكن التراجع عنه.</p>
          
          <!-- خيارات الحذف (Radio) -->
          <div class="delete-options mb-4">
            <label class="radio-option">
              <input type="radio" v-model="deleteMode" value="period" />
              <span>حذف فترة محددة فقط</span>
            </label>
            <label class="radio-option text-red">
              <input type="radio" v-model="deleteMode" value="all" />
              <span>مسح جميع السجلات من النظام كلياً (محو شامل)</span>
            </label>
          </div>

          <!-- اختيار التاريخ (يظهر فقط إذا اختار فترة) -->
          <div v-if="deleteMode === 'period'" class="date-picker-box mb-4">
            <div class="d-flex gap-2 align-center">
              <div class="flex-1">
                <label class="text-xs muted block mb-1">من تاريخ</label>
                <input type="date" v-model="deleteDates.from" class="form-control" />
              </div>
              <div class="flex-1">
                <label class="text-xs muted block mb-1">إلى تاريخ</label>
                <input type="date" v-model="deleteDates.to" class="form-control" />
              </div>
            </div>
          </div>

          <div class="d-flex gap-2">
            <button @click="closeManageModal" class="btn-cancel flex-1">إلغاء</button>
            <button @click="executeDelete" class="btn-danger flex-2" :disabled="isDeleting || (deleteMode === 'period' && (!deleteDates.from || !deleteDates.to))">
              <span v-if="isDeleting">جارِ التنفيذ...</span>
              <span v-else>تأكيد الحذف النهائي</span>
            </button>
          </div>
        </div>
      </div>
    </div>
    </Teleport>


    <!-- نافذة تفاصيل السجل (طبقة مقروءة + طبقة تقنية) -->
    
    <Teleport to="body">
      <div v-if="isDetailsModalOpen && selectedLog" class="modal-overlay" @click.self="closeDetails">
      <div class="modal-content details-modal">
        <div class="modal-header">
          <div>
            <h3>تفاصيل الحدث #{{ selectedLog.id }}</h3>
            <span class="text-xs muted">{{ selectedLog.created_at }} ({{ selectedLog.time_human }})</span>
          </div>
          <button class="close-btn" @click="closeDetails">✕</button>
        </div>
        <div class="modal-body">
          <!-- الطبقة الأولى: الملخص المقروء للإدارة -->
          <div class="log-context mb-4">
            <div class="d-flex align-center gap-2 mb-2 flex-wrap">
              <span class="badge-soft blue">{{ translateModule(selectedLog.module) }}</span>
              <span :class="['badge-soft', getEventBadgeClass(selectedLog.event)]">{{ translateEvent(selectedLog.event) }}</span>
              <span class="text-xs muted">بواسطة: <strong class="text-white">{{ selectedLog.causer }}</strong></span>
            </div>
            <p class="mt-2 text-sm summary-lead">{{ selectedLog.description }}</p>

            <div v-if="hasContextMeta(selectedLog)" class="context-cards-grid mt-3">
              <div v-if="selectedLog.context?.plan_id || selectedLog.context?.plan_name" class="ctx-card">
                <span class="ctx-card-label">خطة المحتوى</span>
                <strong class="ctx-card-value">
                  {{ selectedLog.context.plan_name || 'خطة غير مسماة' }}
                  <span v-if="selectedLog.context.plan_id" class="ctx-id-tag" dir="ltr">#{{ selectedLog.context.plan_id }}</span>
                </strong>
              </div>
              <div v-if="selectedLog.context?.post_id" class="ctx-card">
                <span class="ctx-card-label">المنشور المستهدف</span>
                <strong class="ctx-card-value">
                  منشور <span class="ctx-id-tag" dir="ltr">#{{ selectedLog.context.post_id }}</span>
                  <span v-if="selectedLog.context.post_type" class="muted text-xs">({{ selectedLog.context.post_type }})</span>
                </strong>
              </div>
              <div v-if="selectedLog.context?.client_name" class="ctx-card">
                <span class="ctx-card-label">العميل</span>
                <strong class="ctx-card-value">{{ selectedLog.context.client_name }}</strong>
              </div>
              <div v-if="selectedLog.context?.target_date" class="ctx-card">
                <span class="ctx-card-label">تاريخ النشر</span>
                <strong class="ctx-card-value" dir="ltr">{{ selectedLog.context.target_date }}</strong>
              </div>
            </div>
          </div>

          <div v-if="loadingDetails" class="muted text-center py-4">جارٍ تحميل التفاصيل الدقيقة...</div>

          <template v-else>
            <!-- جدول التغييرات المقروء -->
            <div v-if="selectedLog.changes?.length" class="changes-section mb-4">
              <h4 class="section-subhead mb-2">
                {{ selectedLog.event === 'updated' ? 'ما الذي تغيّر؟' : 'البيانات المسجلة' }}
              </h4>
              <div class="diff-container">
                <div class="diff-row header-row" :class="{ 'two-cols': selectedLog.event !== 'updated' }">
                  <div class="diff-col">الحقل</div>
                  <div v-if="selectedLog.event === 'updated'" class="diff-col old-val">قبل التعديل</div>
                  <div class="diff-col new-val">{{ selectedLog.event === 'updated' ? 'بعد التعديل' : 'القيمة' }}</div>
                </div>
                <div
                  class="diff-row"
                  :class="{ 'two-cols': selectedLog.event !== 'updated' }"
                  v-for="change in selectedLog.changes"
                  :key="change.field"
                >
                  <div class="diff-col field-name">
                    <div>
                      <div>{{ change.label }}</div>
                      <small v-if="change.label !== change.field" class="tech-field-key" dir="ltr">{{ change.field }}</small>
                    </div>
                  </div>
                  <div v-if="selectedLog.event === 'updated'" class="diff-col old-data">
                    {{ change.has_old ? change.old_display : '—' }}
                  </div>
                  <div class="diff-col new-data">{{ change.new_display }}</div>
                </div>
              </div>
            </div>

            <div v-else-if="selectedLog.properties && Object.keys(selectedLog.properties).length" class="changes-section mb-4">
              <h4 class="section-subhead mb-2">بيانات الحدث</h4>
              <div class="raw-data">
                <pre dir="ltr">{{ JSON.stringify(selectedLog.properties?.attributes || selectedLog.properties || {}, null, 2) }}</pre>
              </div>
            </div>

            <!-- الطبقة الثانية: القسم التقني القابل للطي للمطورين -->
            <div class="tech-drawer">
              <button type="button" class="tech-drawer-toggle" @click="showTechDetails = !showTechDetails">
                <span>🛠️ التفاصيل التقنية (للدعم الفني والمطورين)</span>
                <span>{{ showTechDetails ? 'إخفاء ▲' : 'عرض التفاصيل التقنية ▼' }}</span>
              </button>

              <div v-if="showTechDetails" class="tech-drawer-body">
                <div class="tech-grid mb-3">
                  <div class="tech-kv">
                    <span class="tech-k">Log ID</span>
                    <code dir="ltr">#{{ selectedLog.technical?.log_id || selectedLog.id }}</code>
                  </div>
                  <div class="tech-kv">
                    <span class="tech-k">Subject Model</span>
                    <code dir="ltr">{{ selectedLog.technical?.subject_type || '—' }}</code>
                  </div>
                  <div class="tech-kv">
                    <span class="tech-k">Subject ID</span>
                    <code dir="ltr">{{ selectedLog.technical?.subject_id ?? selectedLog.subject_id ?? '—' }}</code>
                  </div>
                  <div class="tech-kv">
                    <span class="tech-k">Event / Module</span>
                    <code dir="ltr">{{ selectedLog.event }} / {{ selectedLog.module || 'default' }}</code>
                  </div>
                  <div class="tech-kv">
                    <span class="tech-k">Endpoint</span>
                    <code dir="ltr">
                      {{ selectedLog.technical?.method ? `${selectedLog.technical.method} ` : '' }}{{ selectedLog.technical?.endpoint || selectedLog.technical?.source || 'legacy' }}
                    </code>
                  </div>
                  <div class="tech-kv">
                    <span class="tech-k">Client IP</span>
                    <code dir="ltr">{{ selectedLog.technical?.ip || '—' }}</code>
                  </div>
                  <div v-if="selectedLog.technical?.route_name" class="tech-kv">
                    <span class="tech-k">Route Name</span>
                    <code dir="ltr">{{ selectedLog.technical.route_name }}</code>
                  </div>
                  <div v-if="selectedLog.technical?.batch_uuid" class="tech-kv">
                    <span class="tech-k">Batch UUID</span>
                    <code dir="ltr">{{ selectedLog.technical.batch_uuid }}</code>
                  </div>
                </div>

                <div class="d-flex justify-between align-center mb-2">
                  <span class="text-xs muted">Raw Payload / Diff (JSON)</span>
                  <button type="button" class="btn-copy-json" @click="copyTechnicalPayload">
                    📋 نسخ JSON للتقنيين
                  </button>
                </div>
                <div class="raw-data">
                  <pre dir="ltr">{{ formattedTechnicalJson }}</pre>
                </div>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
    </Teleport>


  </section>
</template>

<script setup>
import { computed, ref, onMounted } from 'vue';
import api from '../axios';
import alertService from '../services/alertService';
import AppPagination from '@/components/ui/AppPagination.vue';

// 🔴 تجهيز التواريخ الافتراضية (اليوم و 30 يوم لورا) 🔴
const getTodayDate = () => new Date().toISOString().split('T')[0];
const getThirtyDaysAgo = () => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().split('T')[0];
};

const loading = ref(true);
const logsData = ref({ data: [], current_page: 1, last_page: 1 });

// تعيين القيم الافتراضية
const filters = ref({ 
  search: '',
  role: '', 
  module: '', 
  event: '', 
  date_from: getThirtyDaysAgo(), 
  date_to: getTodayDate() 
});

let searchDebounce = null;
const onSearchInput = () => {
  if (searchDebounce) clearTimeout(searchDebounce);
  searchDebounce = setTimeout(() => {
    fetchLogs(1);
  }, 320);
};

// متغيرات نوافذ (Modals)
const isDetailsModalOpen = ref(false);
const selectedLog = ref(null);
const loadingDetails = ref(false);
const showTechDetails = ref(false);

const isManageModalOpen = ref(false);
const deleteMode = ref('period');
const deleteDates = ref({ from: '', to: '' });
const isDeleting = ref(false);

const fetchLogs = async (page = 1) => {
  loading.value = true;
  try {
    const params = { page, ...filters.value };
    if (!String(params.search || '').trim()) delete params.search;
    const response = await api.get('/system-logs', { params });
    logsData.value = response.data.data;
  } catch (error) {
    console.error('Error fetching logs:', error);
  } finally {
    loading.value = false;
  }
};

const resetFilters = () => {
  if (searchDebounce) clearTimeout(searchDebounce);
  filters.value = { 
    search: '',
    role: '', module: '', event: '', 
    date_from: getThirtyDaysAgo(), 
    date_to: getTodayDate() 
  };
  fetchLogs(1);
};

// --- دوال إدارة وحذف السجلات ---
const openManageLogsModal = () => {
  deleteMode.value = 'period';
  deleteDates.value = { from: '', to: '' };
  isManageModalOpen.value = true;
};
const closeManageModal = () => { isManageModalOpen.value = false; };

const executeDelete = async () => {
  const confirmed = await alertService.confirm({
    title: 'تأكيد حذف السجلات',
    message: deleteMode.value === 'all' 
      ? 'هل أنت متأكد تماماً من رغبتك في حذف جميع سجلات النظام؟ هذا الإجراء نهائي ولا يمكن التراجع عنه.'
      : 'هل أنت متأكد من حذف سجلات النظام للفترة المحددة؟',
    type: 'danger',
    confirmText: 'نعم، احذف السجلات',
    cancelText: 'إلغاء'
  });
  if (!confirmed) return;

  isDeleting.value = true;
  try {
    const payload = {
      delete_all: deleteMode.value === 'all',
      date_from: deleteMode.value === 'period' ? deleteDates.value.from : null,
      date_to: deleteMode.value === 'period' ? deleteDates.value.to : null,
    };
    
    const response = await api.delete('/system-logs', { data: payload });
    isManageModalOpen.value = false;
    alertService.success(response.data.message || 'تم حذف السجلات بنجاح');
    fetchLogs(1); 
  } catch (error) {
    alertService.error(error.response?.data?.message || 'حدث خطأ أثناء الحذف.');
  } finally {
    isDeleting.value = false;
  }
};

// --- دوال التفاصيل ---
const hasContextMeta = (log) => {
  const ctx = log?.context;
  return Boolean(ctx && (ctx.plan_id || ctx.plan_name || ctx.post_id || ctx.client_name));
};

const hasDetails = (log) => Boolean(log.has_details || hasContextMeta(log) || log.subject_id || (log.properties && Object.keys(log.properties).length > 0));

const openDetails = async (log) => {
  showTechDetails.value = false;
  selectedLog.value = { ...log, properties: log.properties || {} };
  isDetailsModalOpen.value = true;
  if (log._detailsLoaded) return;

  loadingDetails.value = true;
  try {
    const res = await api.get(`/system-logs/${log.id}`);
    const fullLog = res.data?.data;
    if (fullLog) {
      Object.assign(log, fullLog, { _detailsLoaded: true });
      selectedLog.value = { ...fullLog };
    }
  } catch (error) {
    console.error('Error fetching log details:', error);
  } finally {
    loadingDetails.value = false;
  }
};
const closeDetails = () => {
  isDetailsModalOpen.value = false;
  selectedLog.value = null;
  loadingDetails.value = false;
  showTechDetails.value = false;
};

const formattedTechnicalJson = computed(() => {
  if (!selectedLog.value) return '{}';
  return JSON.stringify({
    log_id: selectedLog.value.id,
    description_raw: selectedLog.value.raw_description || selectedLog.value.description,
    technical: selectedLog.value.technical || {},
    context: selectedLog.value.context || {},
    properties: selectedLog.value.properties || {},
  }, null, 2);
});

const copyTechnicalPayload = async () => {
  try {
    await navigator.clipboard.writeText(formattedTechnicalJson.value);
    alertService.smartToast('تم نسخ التفاصيل التقنية (JSON) بنجاح.', 'success');
  } catch {
    alertService.error('تعذر النسخ التلقائي، يرجى النسخ يدوياً.');
  }
};

// --- دوال الترجمة والتجميل ---
const translateModule = (m) => ({
  Task: 'المهام',
  TaskComment: 'تعليقات المهام',
  Project: 'المشاريع',
  ContentPlan: 'خطط المحتوى',
  PlanPost: 'منشورات الخطط',
  PlanReviewHistory: 'مراجعات الخطط',
  Client: 'العملاء',
  ClientContact: 'جهات اتصال العملاء',
  ClientCredential: 'خزنة العملاء',
  ClientDriveLink: 'روابط درايف',
  ClientFollowUp: 'متابعات العملاء',
  ClientVaultSecurity: 'أمان خزنة العملاء',
  ClientVaultExport: 'تصدير خزنة العملاء',
  Archive: 'الأرشيف',
  User: 'الموظفون',
  Department: 'الأقسام',
  Auth: 'المصادقة',
  Finance: 'المالية',
  Leaves: 'الإجازات',
  Performance: 'النقاط والأداء',
  Pricing: 'التسعير',
  PricingAdjustment: 'تعديل الأسعار',
  Subscriptions: 'الاشتراكات',
  Permissions: 'الصلاحيات',
  Settings: 'الإعدادات',
  NotificationTemplates: 'قوالب الإشعارات',
}[m] || m || 'عام');

const translateEvent = (e) => ({
  created: 'إضافة',
  updated: 'تعديل',
  deleted: 'حذف',
  restored: 'استعادة',
}[e] || 'أخرى');

const translateRole = (role) => ({ manager: 'إدارة', employee: 'موظف', system: 'نظام' }[role] || role);

const getEventBadgeClass = (e) => ({ created: 'green', updated: 'blue', deleted: 'red', restored: 'green' }[e] || 'gray');

onMounted(() => fetchLogs(1));
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&display=swap');

:global(*) { box-sizing: border-box; }
.system-logs-page { min-height: 100vh; color: #edf0ff; font-family: 'Cairo', sans-serif; padding-bottom: 40px; }

/* Utilities */
.mb-4 { margin-bottom: 25px; } .mt-4 { margin-top: 20px; } .mb-3 { margin-bottom: 15px; } .mt-3 { margin-top: 15px; } .mt-2 { margin-top: 10px; }
.d-flex { display: flex; } .justify-between { justify-content: space-between; } .align-center { align-items: center; } .gap-2 { gap: 10px; }
.text-center { text-align: center; } .text-red { color: #f87171 !important; } .muted { color: #818cb9; } .text-sm { font-size: 12px; } .text-xs { font-size: 11px; }
.block { display: block; } .flex-1 { flex: 1; } .flex-2 { flex: 2; }

/* Header */
.eyebrow { color: #f59e0b; font-size: 12px; font-weight: 700; background: rgba(245, 158, 11, 0.1); padding: 4px 10px; border-radius: 6px; display: inline-block; margin-bottom: 6px; }
.page-title { margin: 0; font-size: 26px; font-weight: 800; color: #fff; letter-spacing: -0.5px; }
.btn-danger-soft { background: rgba(239, 68, 68, 0.1); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.2); padding: 8px 16px; border-radius: 8px; font-family: 'Cairo'; font-weight: 700; font-size: 13px; cursor: pointer; transition: 0.2s; }
.btn-danger-soft:hover { background: rgba(239, 68, 68, 0.2); color: #fff; }

/* Compact Toolbar */
.glass-panel { background: rgba(15, 22, 61, 0.5); border: 1px solid rgba(137, 153, 226, 0.12); border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); padding: 12px 15px; }
.filter-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.search-filter-item { flex: 1 1 240px; }
.search-input { width: 100%; min-width: 200px; }
.form-control-sm { background: rgba(6, 11, 37, 0.6); border: 1px solid rgba(137, 153, 226, 0.15); color: #eef0ff; padding: 6px 12px; border-radius: 6px; font-family: 'Cairo'; font-size: 12px; outline: none; min-width: 130px; transition: 0.2s; }
.form-control-sm:focus, .form-control:focus { border-color: #3b82f6; }
.date-input { min-width: 110px; padding: 5px 8px; }
.btn-icon { background: rgba(137, 153, 226, 0.1); border: none; color: #aab5da; width: 32px; height: 32px; border-radius: 6px; cursor: pointer; display: grid; place-items: center; transition: 0.2s; }
.btn-icon:hover { background: rgba(137, 153, 226, 0.2); color: #fff; }

/* Table */
.relative-container { position: relative; padding: 0; overflow: hidden; }
.table-responsive { overflow-x: auto; width: 100%; }
.logs-table { width: 100%; border-collapse: collapse; font-size: 13px; text-align: right; }
.logs-table th { padding: 14px 20px; color: #aab5da; border-bottom: 1px solid rgba(137, 153, 226, 0.1); font-weight: 600; font-size: 12px; background: rgba(10, 15, 44, 0.3); white-space: nowrap; }
.logs-table td { padding: 14px 20px; border-bottom: 1px solid rgba(137, 153, 226, 0.05); vertical-align: middle; }
.row-num-cell { text-align: center !important; font-weight: 700; color: #8792be !important; width: 50px; }
.logs-table tr:hover td { background: rgba(255,255,255,0.015); }
.empty-state { color: #64748b; }

/* Table Inner Elements */
.time-cell { display: flex; flex-direction: column; gap: 2px; }
.date-text { font-weight: 600; color: #eef0ff; }
.time-text { font-size: 11px; }
.user-info-cell { display: flex; align-items: center; gap: 8px; }
.role-dot { width: 8px; height: 8px; border-radius: 50%; }
.role-dot.manager { background: #f59e0b; box-shadow: 0 0 5px rgba(245, 158, 11, 0.5); }
.role-dot.employee { background: #3b82f6; }
.module-text { font-weight: 600; color: #aab5da; }
.desc-cell { max-width: 420px; min-width: 240px; color: #dbe2fa; }
.desc-main-text { line-height: 1.5; font-size: 12.5px; font-weight: 500; word-break: break-word; }
.context-pills-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.ctx-pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; background: rgba(59, 130, 246, 0.12); border: 1px solid rgba(59, 130, 246, 0.25); color: #93c5fd; }
.ctx-pill.plan-ctx { background: rgba(99, 102, 241, 0.14); border-color: rgba(129, 140, 248, 0.3); color: #c7d2fe; }
.ctx-pill.post-ctx { background: rgba(16, 185, 129, 0.12); border-color: rgba(16, 185, 129, 0.28); color: #6ee7b7; }
.ctx-pill.client-ctx { background: rgba(245, 158, 11, 0.12); border-color: rgba(245, 158, 11, 0.28); color: #fcd34d; }
.btn-view { background: transparent; border: none; color: #8fc9ff; cursor: pointer; padding: 4px; border-radius: 4px; transition: 0.2s; display: inline-flex; }
.btn-view:hover { background: rgba(143, 201, 255, 0.1); color: #fff; }

/* Soft Badges */
.badge-soft { padding: 4px 10px; border-radius: 6px; font-weight: 600; font-size: 11px; display: inline-block; }
.badge-soft.green { background: rgba(16, 185, 129, 0.1); color: #10b981; }
.badge-soft.blue { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
.badge-soft.red { background: rgba(239, 68, 68, 0.1); color: #ef4444; }
.badge-soft.gray { background: rgba(100, 116, 139, 0.15); color: #94a3b8; }

/* Pagination */
.pagination-wrapper { display: flex; justify-content: space-between; align-items: center; padding: 15px 20px; border-top: 1px solid rgba(137, 153, 226, 0.05); }
.page-btn { background: rgba(137, 153, 226, 0.1); border: none; color: #eef0ff; width: 30px; height: 30px; border-radius: 6px; cursor: pointer; transition: 0.2s; }
.page-btn:hover:not(:disabled) { background: #3b82f6; }
.page-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.page-info { font-size: 12px; color: #818cb9; } .page-info strong { color: #fff; }

/* Modals General */
.modal-overlay { position: fixed;  background: rgba(4, 7, 20, 0.8); backdrop-filter: blur(4px); display: grid; place-items: center;  padding: 20px;        inset: 0 !important; z-index: 9999 !important; }
.modal-content { background: #0f163d; border-radius: 16px; border: 1px solid rgba(137, 153, 226, 0.15); width: 100%; overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.4); animation: scaleUp 0.2s ease-out; }
@keyframes scaleUp { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
.modal-header { display: flex; justify-content: space-between; align-items: center; padding: 18px 24px; border-bottom: 1px solid rgba(137, 153, 226, 0.1); background: rgba(0,0,0,0.15); }
.modal-header h3 { margin: 0; font-size: 16px; color: #fff; font-weight: 700; }
.close-btn { background: none; border: none; color: #aab5da; font-size: 16px; cursor: pointer; } .close-btn:hover { color: #fff; }
.modal-body { padding: 24px; max-height: 75vh; overflow-y: auto; }

/* Manage / Delete Modal */
.manage-modal { max-width: 450px; }
.radio-option { display: flex; align-items: center; gap: 10px; padding: 12px; border: 1px solid rgba(137, 153, 226, 0.1); border-radius: 8px; cursor: pointer; margin-bottom: 10px; transition: 0.2s; background: rgba(6, 11, 37, 0.3); font-size: 13px; font-weight: 600; }
.radio-option:hover { background: rgba(137, 153, 226, 0.05); }
.radio-option.text-red { color: #fca5a5; border-color: rgba(239, 68, 68, 0.2); }
.radio-option input[type="radio"] { accent-color: #3b82f6; width: 16px; height: 16px; }
.radio-option.text-red input[type="radio"] { accent-color: #ef4444; }
.date-picker-box { background: rgba(0,0,0,0.2); padding: 15px; border-radius: 8px; border: 1px dashed rgba(137, 153, 226, 0.2); }
.form-control { width: 100%; padding: 8px 12px; border-radius: 6px; border: 1px solid rgba(137, 153, 226, 0.2); background: rgba(6, 11, 37, 0.8); color: #fff; font-family: 'Cairo'; font-size: 13px; outline: none; }
.btn-cancel, .btn-danger { padding: 10px; border-radius: 8px; font-weight: 700; font-family: 'Cairo'; cursor: pointer; border: none; font-size: 13px; transition: 0.2s; }
.btn-cancel { background: rgba(137, 153, 226, 0.1); color: #aab5da; } .btn-cancel:hover { background: rgba(137, 153, 226, 0.2); color: #fff; }
.btn-danger { background: #ef4444; color: #fff; } .btn-danger:hover:not(:disabled) { background: #dc2626; } .btn-danger:disabled { opacity: 0.5; cursor: not-allowed; }

/* Details Modal (Diff) */
.details-modal { max-width: 780px; }
.log-context { background: rgba(0,0,0,0.22); padding: 16px; border-radius: 10px; border-right: 3px solid #3b82f6; }
.text-white { color: #ffffff; }
.flex-wrap { flex-wrap: wrap; }
.mb-2 { margin-bottom: 10px; }
.summary-lead { font-size: 14px; font-weight: 700; color: #f8fafc; line-height: 1.6; margin: 4px 0 0; }
.context-cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
.ctx-card { background: rgba(15, 22, 61, 0.7); border: 1px solid rgba(137, 153, 226, 0.16); border-radius: 8px; padding: 8px 12px; display: flex; flex-direction: column; gap: 2px; }
.ctx-card-label { font-size: 11px; color: #94a3b8; }
.ctx-card-value { font-size: 12.5px; color: #eef2ff; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ctx-id-tag { background: rgba(59, 130, 246, 0.2); color: #93c5fd; padding: 1px 6px; border-radius: 5px; font-size: 11px; font-weight: 700; }
.section-subhead { margin: 0; font-size: 13px; font-weight: 700; color: #cbd5e1; }
.diff-container { border: 1px solid rgba(137, 153, 226, 0.12); border-radius: 8px; overflow: hidden; background: rgba(6, 11, 37, 0.4); }
.diff-row { display: grid; grid-template-columns: 1fr 1.5fr 1.5fr; border-bottom: 1px solid rgba(137, 153, 226, 0.05); }
.diff-row.two-cols { grid-template-columns: 1fr 2fr; }
.diff-row:last-child { border-bottom: none; }
.header-row { background: rgba(0,0,0,0.4); font-weight: 700; font-size: 12px; color: #aab5da; }
.diff-col { padding: 10px 15px; font-size: 12.5px; word-break: break-word; display: flex; align-items: center; }
.field-name { background: rgba(0,0,0,0.2); font-weight: 600; color: #8fc9ff; }
.tech-field-key { display: block; font-size: 10px; color: #64748b; font-weight: 500; margin-top: 2px; font-family: monospace; }
.old-val { color: #fca5a5; } .old-data { color: #f87171; text-decoration: line-through; opacity: 0.85; }
.new-val { color: #6ee7b7; } .new-data { color: #34d399; font-weight: 600; }
.raw-data pre { background: #040714; padding: 14px; border-radius: 8px; font-size: 11px; color: #a5b4fc; overflow-x: auto; margin: 0; border: 1px solid rgba(137, 153, 226, 0.12); }

/* Collapsible Technical Drawer */
.tech-drawer { border: 1px solid rgba(137, 153, 226, 0.16); border-radius: 10px; overflow: hidden; background: rgba(6, 11, 37, 0.55); }
.tech-drawer-toggle { width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 11px 14px; background: rgba(15, 22, 61, 0.75); border: none; color: #93c5fd; font-family: 'Cairo'; font-size: 12.5px; font-weight: 700; cursor: pointer; transition: 0.2s; }
.tech-drawer-toggle:hover { background: rgba(59, 130, 246, 0.14); color: #fff; }
.tech-drawer-body { padding: 14px; border-top: 1px solid rgba(137, 153, 226, 0.12); }
.tech-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; }
.tech-kv { background: rgba(0, 0, 0, 0.28); border: 1px solid rgba(137, 153, 226, 0.1); border-radius: 7px; padding: 7px 10px; display: flex; flex-direction: column; gap: 3px; }
.tech-k { font-size: 10.5px; color: #64748b; text-transform: uppercase; letter-spacing: 0.3px; }
.tech-kv code { font-size: 11.5px; color: #e2e8f0; word-break: break-all; }
.btn-copy-json { background: rgba(59, 130, 246, 0.15); border: 1px solid rgba(59, 130, 246, 0.3); color: #93c5fd; border-radius: 6px; padding: 4px 10px; font-family: 'Cairo'; font-size: 11px; font-weight: 600; cursor: pointer; transition: 0.2s; }
.btn-copy-json:hover { background: rgba(59, 130, 246, 0.28); color: #fff; }

.inner-loading-overlay { position: absolute; inset: 0; background: rgba(10, 15, 44, 0.7); display: grid; place-items: center; z-index: 10; }
.spinner { width: 35px; height: 35px; border: 3px solid rgba(59, 130, 246, 0.2); border-top-color: #3b82f6; border-radius: 50%; animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 768px) {
  .filter-toolbar { flex-direction: column; align-items: stretch; }
  .filter-item { width: 100%; }
  .date-range { flex-direction: column; align-items: stretch; }
  .diff-row, .diff-row.two-cols { grid-template-columns: 1fr; border-bottom: 2px solid rgba(137,153,226,0.1); }
  .header-row { display: none; }
  .diff-col { padding: 8px; border-bottom: 1px solid rgba(137,153,226,0.05); }
}

@media (max-width: 600px) {
  .page-header {
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 12px;
  }
  .btn-danger-soft {
    width: 100%;
    text-align: center;
  }
}
</style>