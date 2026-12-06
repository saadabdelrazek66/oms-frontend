<template>
  <Teleport to="body">
    <div v-if="show" class="lrv-overlay" role="dialog" aria-modal="true" @click.self="$emit('close')">
      <div class="lrv-card" dir="rtl">
        <header class="lrv-head">
          <div>
            <span class="lrv-eyebrow">مراجعة واعتماد الإجازات</span>
            <h3>تفاصيل الطلب {{ detail?.request?.request_number || '' }}</h3>
          </div>
          <button type="button" class="lrv-close" aria-label="إغلاق" @click="$emit('close')">×</button>
        </header>

        <div v-if="loading" class="lrv-loading">جارٍ تحميل تفاصيل الطلب وتعارضات القسم...</div>
        <div v-else-if="detail?.request" class="lrv-body">
          <!-- معلومات الموظف والطلب -->
          <div class="lrv-info-grid">
            <div class="lrv-info-item">
              <span>الموظف</span>
              <strong>{{ detail.request.user?.name }}</strong>
              <small>{{ detail.request.user?.departments?.map((d) => d.name).join('، ') || detail.request.user?.job_title || '' }}</small>
            </div>
            <div class="lrv-info-item">
              <span>نوع الإجازة</span>
              <strong>{{ detail.request.leave_type?.name }}</strong>
              <small>{{ detail.request.leave_type?.deduction_source_label }}</small>
            </div>
            <div class="lrv-info-item">
              <span>الفترة والمدة</span>
              <strong dir="ltr" style="text-align: right;">
                {{ detail.request.start_date === detail.request.end_date ? detail.request.start_date : `${detail.request.start_date} ← ${detail.request.end_date}` }}
              </strong>
              <small>
                {{ Number(detail.request.working_days_count) }} يوم عمل
                {{ detail.request.is_half_day ? `(${detail.request.half_day_period_label})` : '' }}
              </small>
            </div>
            <div class="lrv-info-item">
              <span>الحالة الحالية</span>
              <span class="lrv-status-pill" :class="`st-${detail.request.status}`">{{ detail.request.status_label }}</span>
              <small v-if="detail.request.notice_override" class="text-warn">تم تجاوز مهلة الإشعار المسبق</small>
            </div>
          </div>

          <!-- رصيد الموظف في هذا النوع -->
          <div v-if="detail.employee_balance" class="lrv-balance-bar">
            <span>رصيد الموظف في {{ detail.request.leave_type?.name }}:</span>
            <div class="lrv-bal-nums">
              <span>المخصص: <strong>{{ Number(detail.employee_balance.total_entitlement) }}</strong></span>
              <span>مستخدم: <strong>{{ Number(detail.employee_balance.used_days) }}</strong></span>
              <span>محجوز: <strong>{{ Number(detail.employee_balance.pending_days) }}</strong></span>
              <span v-if="detail.employee_balance.effective_available_days !== null" class="text-avail">
                المتاح الآن: <strong>{{ Number(detail.employee_balance.effective_available_days) }} يوم</strong>
              </span>
            </div>
          </div>

          <!-- الأيام المستبعدة -->
          <div v-if="detail.request.excluded_days_snapshot?.length" class="lrv-box-muted">
            <strong>الأيام المستبعدة من الخصم (عطلات أسبوعية/رسمية):</strong>
            <p>{{ detail.request.excluded_days_snapshot.map((d) => `${d.date} (${d.label})`).join('، ') }}</p>
          </div>

          <!-- السبب والمرفق -->
          <div class="lrv-box-muted">
            <strong>السبب المقدم من الموظف:</strong>
            <p>{{ detail.request.reason }}</p>
            <a
              v-if="detail.request.attachment_url"
              :href="detail.request.attachment_url"
              target="_blank"
              rel="noopener"
              class="lrv-attach"
            >
              📎 فتح المرفق: {{ detail.request.attachment_name }}
            </a>
          </div>

          <!-- تنبيه تعارض زملاء القسم -->
          <div v-if="detail.team_conflicts?.length" class="lrv-conflict-alert">
            <strong>⚠️ تنبيه تعارض بالقسم ({{ detail.team_conflicts.length }}):</strong>
            <ul>
              <li v-for="c in detail.team_conflicts" :key="c.id">
                <strong>{{ c.employee_name }}</strong>
                — {{ c.leave_type_name }}
                (<span dir="ltr">{{ c.start_date }} .. {{ c.end_date }}</span>)
                • <span class="c-status">{{ c.status_label }}</span>
              </li>
            </ul>
          </div>
          <div v-else class="lrv-no-conflict">
            ✓ لا توجد إجازات متداخلة لزملاء آخرين في نفس القسم خلال هذه الفترة.
          </div>

          <!-- حقل سبب الرفض أو الإلغاء عند الحاجة -->
          <div v-if="actionMode === 'reject' || actionMode === 'cancel'" class="lrv-reason-box">
            <label>
              {{ actionMode === 'reject' ? 'سبب الرفض (إلزامي — 5 أحرف على الأقل)' : 'سبب إلغاء الإجازة المعتمدة (إلزامي)' }}
              <span class="req">*</span>
            </label>
            <textarea
              v-model="decisionReason"
              rows="3"
              maxlength="1000"
              placeholder="اكتب السبب بوضوح ليظهر للموظف وفي سجل التدقيق..."
              :class="{ invalid: Boolean(reasonError) }"
              @input="reasonError = ''"
            ></textarea>
            <small v-if="reasonError" class="lrv-error">{{ reasonError }}</small>
          </div>

          <!-- أزرار القرار -->
          <footer class="lrv-foot">
            <button type="button" class="lrv-btn-sec" @click="$emit('close')">إغلاق</button>

            <template v-if="canApprove">
              <template v-if="detail.request.status === 'pending'">
                <button
                  v-if="actionMode !== 'reject'"
                  type="button"
                  class="lrv-btn-danger-outline"
                  :disabled="submitting"
                  @click="actionMode = 'reject'"
                >
                  رفض الطلب
                </button>
                <button
                  v-if="actionMode === 'reject'"
                  type="button"
                  class="lrv-btn-danger"
                  :disabled="submitting"
                  @click="submitReject"
                >
                  {{ submitting ? 'جارٍ الرفض...' : 'تأكيد الرفض واسترداد الرصيد' }}
                </button>

                <button
                  v-if="actionMode !== 'reject'"
                  type="button"
                  class="lrv-btn-approve"
                  :disabled="submitting"
                  @click="submitApprove"
                >
                  {{ submitting ? 'جارٍ الاعتماد...' : 'اعتماد وموافقة ✓' }}
                </button>
              </template>

              <template v-else-if="detail.request.status === 'approved'">
                <button
                  v-if="actionMode !== 'cancel'"
                  type="button"
                  class="lrv-btn-danger-outline"
                  @click="actionMode = 'cancel'"
                >
                  إلغاء الإجازة واسترداد الرصيد
                </button>
                <button
                  v-else
                  type="button"
                  class="lrv-btn-danger"
                  :disabled="submitting"
                  @click="submitCancelApproved"
                >
                  {{ submitting ? 'جارٍ الإلغاء...' : 'تأكيد الإلغاء ورد الرصيد' }}
                </button>
              </template>
            </template>
          </footer>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import alertService from '@/services/alertService'
import { can } from '@/utils/permissions'
import { leavesApi } from '../api/leavesApi'
import { extractApiErrors, validateReasonText } from '../validation/leaveValidator'

const props = defineProps({
  show: { type: Boolean, default: false },
  requestId: { type: [Number, String], default: null },
})

const emit = defineEmits(['close', 'updated'])

const canApprove = computed(() => can('leaves.approve'))
const loading = ref(false)
const submitting = ref(false)
const detail = ref(null)
const actionMode = ref('') // '' | 'reject' | 'cancel'
const decisionReason = ref('')
const reasonError = ref('')

const loadDetail = async () => {
  if (!props.show || !props.requestId) return
  loading.value = true
  actionMode.value = ''
  decisionReason.value = ''
  reasonError.value = ''
  try {
    const res = await leavesApi.getRequest(props.requestId)
    detail.value = res.data?.data || null
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  } finally {
    loading.value = false
  }
}

watch(() => [props.show, props.requestId], loadDetail, { immediate: true })

const submitApprove = async () => {
  if (!detail.value?.request) return
  submitting.value = true
  try {
    await leavesApi.approveRequest(detail.value.request.id)
    alertService.toast('تم اعتماد طلب الإجازة وتأكيد خصم الرصيد بنجاح', 'success')
    emit('updated')
    emit('close')
  } catch (err) {
    alertService.toast(extractApiErrors(err).message, 'error')
  } finally {
    submitting.value = false
  }
}

const submitReject = async () => {
  const errMsg = validateReasonText(decisionReason.value, 'سبب الرفض')
  if (errMsg) {
    reasonError.value = errMsg
    return
  }
  submitting.value = true
  try {
    await leavesApi.rejectRequest(detail.value.request.id, decisionReason.value.trim())
    alertService.toast('تم رفض الطلب واسترداد الرصيد المحجوز بنجاح', 'success')
    emit('updated')
    emit('close')
  } catch (err) {
    const parsed = extractApiErrors(err)
    reasonError.value = parsed.fieldErrors.rejection_reason || parsed.message
    alertService.toast(parsed.message, 'error')
  } finally {
    submitting.value = false
  }
}

const submitCancelApproved = async () => {
  const errMsg = validateReasonText(decisionReason.value, 'سبب الإلغاء')
  if (errMsg) {
    reasonError.value = errMsg
    return
  }
  submitting.value = true
  try {
    await leavesApi.cancelRequest(detail.value.request.id, decisionReason.value.trim())
    alertService.toast('تم إلغاء الإجازة المعتمدة واسترداد الرصيد بنجاح', 'success')
    emit('updated')
    emit('close')
  } catch (err) {
    const parsed = extractApiErrors(err)
    reasonError.value = parsed.fieldErrors.cancellation_reason || parsed.message
    alertService.toast(parsed.message, 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.lrv-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: rgba(3, 7, 24, 0.78);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 20px;
}

.lrv-card {
  width: min(680px, 100%);
  max-height: 92vh;
  overflow-y: auto;
  background: #0d1433;
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 16px;
  color: #f8fafc;
}

.lrv-head {
  padding: 16px 20px;
  border-bottom: 1px solid rgba(135, 155, 230, 0.14);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.lrv-eyebrow {
  font-size: 11px;
  color: #38bdf8;
  font-weight: 700;
}

.lrv-head h3 {
  margin: 2px 0 0;
  font-size: 16px;
}

.lrv-close {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: transparent;
  color: #94a3b8;
  font-size: 19px;
  cursor: pointer;
}

.lrv-loading {
  padding: 40px;
  text-align: center;
  color: #7dd3fc;
}

.lrv-body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.lrv-info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.lrv-info-item {
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.12);
  border-radius: 10px;
  padding: 10px 12px;
}

.lrv-info-item span:first-child {
  display: block;
  font-size: 10.5px;
  color: #64748b;
  margin-bottom: 2px;
}

.lrv-info-item strong {
  display: block;
  font-size: 13.5px;
  color: #f8fafc;
}

.lrv-info-item small {
  display: block;
  font-size: 11px;
  color: #94a3b8;
  margin-top: 2px;
}

.lrv-status-pill {
  display: inline-block;
  padding: 2px 9px;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 700;
}

.st-pending { background: rgba(245, 158, 11, 0.14); color: #fbbf24; }
.st-approved { background: rgba(16, 185, 129, 0.14); color: #34d399; }
.st-rejected { background: rgba(244, 63, 94, 0.14); color: #fb7185; }
.st-cancelled { background: rgba(148, 163, 184, 0.14); color: #94a3b8; }

.lrv-balance-bar {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.22);
  border-radius: 10px;
  padding: 10px 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
}

.lrv-bal-nums {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  color: #cbd5e1;
}

.text-avail { color: #38bdf8; }
.text-warn { color: #fbbf24 !important; }

.lrv-box-muted {
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(148, 163, 184, 0.12);
  border-radius: 10px;
  padding: 10px 13px;
  font-size: 12.5px;
}

.lrv-box-muted strong {
  display: block;
  font-size: 11.5px;
  color: #94a3b8;
  margin-bottom: 4px;
}

.lrv-box-muted p {
  margin: 0;
  color: #e2e8f0;
  line-height: 1.5;
}

.lrv-attach {
  display: inline-block;
  margin-top: 6px;
  font-size: 12px;
  color: #7dd3fc;
  text-decoration: none;
}

.lrv-conflict-alert {
  background: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.32);
  border-radius: 10px;
  padding: 10px 13px;
  font-size: 12px;
  color: #fde68a;
}

.lrv-conflict-alert ul {
  margin: 6px 0 0;
  padding-right: 18px;
}

.lrv-no-conflict {
  font-size: 12px;
  color: #34d399;
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.22);
  border-radius: 9px;
  padding: 8px 12px;
}

.lrv-reason-box {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.lrv-reason-box label {
  font-size: 12.5px;
  font-weight: 600;
}

.req { color: #f43f5e; }

.lrv-reason-box textarea {
  background: rgba(8, 14, 40, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.24);
  border-radius: 9px;
  padding: 8px 11px;
  color: #f8fafc;
  font-size: 13px;
  outline: none;
}

.lrv-reason-box textarea.invalid {
  border-color: #f43f5e;
}

.lrv-error {
  font-size: 11.5px;
  color: #fb7185;
  font-weight: 600;
}

.lrv-foot {
  padding-top: 10px;
  border-top: 1px solid rgba(135, 155, 230, 0.14);
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}

.lrv-btn-sec {
  padding: 8px 15px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: transparent;
  color: #cbd5e1;
  cursor: pointer;
}

.lrv-btn-approve {
  padding: 8px 16px;
  border-radius: 8px;
  border: none;
  background: linear-gradient(135deg, #10b981, #059669);
  color: #ffffff;
  font-weight: 700;
  cursor: pointer;
}

.lrv-btn-danger-outline {
  padding: 8px 15px;
  border-radius: 8px;
  border: 1px solid rgba(244, 63, 94, 0.45);
  background: rgba(244, 63, 94, 0.08);
  color: #fda4af;
  font-weight: 700;
  cursor: pointer;
}

.lrv-btn-danger {
  padding: 8px 16px;
  border-radius: 8px;
  border: none;
  background: linear-gradient(135deg, #f43f5e, #e11d48);
  color: #ffffff;
  font-weight: 700;
  cursor: pointer;
}

@media (max-width: 640px) {
  .lrv-info-grid {
    grid-template-columns: 1fr;
  }
}
</style>
