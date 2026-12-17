<template>
  <div class="att-team-tab" dir="rtl">
    <!-- Inner Sub-Navigation -->
    <div class="subtabs-bar">
      <button
        type="button"
        class="subtab-btn"
        :class="{ active: subTab === 'live' }"
        @click="subTab = 'live'"
      >
        <span>المتابعة المباشرة اليوم</span>
      </button>

      <button
        v-if="can('attendance.manage_reviews')"
        type="button"
        class="subtab-btn"
        :class="{ active: subTab === 'reviews' }"
        @click="switchToReviews"
      >
        <span>طابور المراجعات والتلاعب</span>
        <span v-if="reviewsSummary.total_pending_reviews > 0" class="mini-badge">
          {{ reviewsSummary.total_pending_reviews }}
        </span>
      </button>

      <button
        type="button"
        class="subtab-btn"
        :class="{ active: subTab === 'monthly' }"
        @click="switchToMonthly"
      >
        <span>التقرير الشهري للرواتب</span>
      </button>
    </div>

    <!-- ==================== 1. LIVE TEAM MONITOR ==================== -->
    <template v-if="subTab === 'live'">
      <section class="att-card filters-bar">
        <div class="filters-grid">
          <div class="field-box">
            <label>التاريخ</label>
            <input v-model="liveFilters.date" type="date" class="att-input" @change="fetchTeamLive" />
          </div>
          <div class="field-box">
            <label>نظام العمل</label>
            <select v-model="liveFilters.work_type" class="att-input" @change="fetchTeamLive">
              <option value="">الكل</option>
              <option value="onsite">من مقر الشركة</option>
              <option value="remote">عن بُعد</option>
            </select>
          </div>
          <div class="field-box" v-if="availableDepartments.length">
            <label>القسم</label>
            <select v-model="liveFilters.department_id" class="att-input" @change="fetchTeamLive">
              <option value="">جميع الأقسام</option>
              <option v-for="dept in availableDepartments" :key="dept.id" :value="dept.id">
                {{ dept.name }}
              </option>
            </select>
          </div>
          <div class="field-box grow">
            <label>بحث بالاسم أو الوظيفة</label>
            <input
              v-model="liveFilters.search"
              type="text"
              class="att-input"
              placeholder="اكتب اسم الموظف..."
              @keyup.enter="fetchTeamLive"
            />
          </div>
          <div class="field-box actions-end">
            <button type="button" class="btn-secondary" @click="fetchTeamLive">تحديث</button>
          </div>
        </div>
      </section>

      <section class="kpi-strip">
        <div class="kpi-box">
          <span>إجمالي الموظفين</span>
          <strong>{{ liveSummary.total_employees }}</strong>
        </div>
        <div class="kpi-box">
          <span>حاضرون (مقر / عن بُعد)</span>
          <strong class="text-green">
            {{ liveSummary.checked_in }}
            <small>({{ liveSummary.onsite_online }} مقر • {{ liveSummary.remote_online }} عن بُعد)</small>
          </strong>
        </div>
        <div class="kpi-box">
          <span>في استراحة</span>
          <strong class="text-amber">{{ liveSummary.on_break }}</strong>
        </div>
        <div class="kpi-box">
          <span>تأخير اليوم</span>
          <strong class="text-amber">{{ liveSummary.late }}</strong>
        </div>
        <div class="kpi-box">
          <span>في إجازة معتمدة</span>
          <strong class="text-cyan">{{ liveSummary.on_leave }}</strong>
        </div>
        <div class="kpi-box">
          <span>غير مسجل / غياب</span>
          <strong class="text-red">{{ liveSummary.absent }}</strong>
        </div>
        <div class="kpi-box">
          <span>تنبيهات مفتوحة</span>
          <strong :class="liveSummary.flagged > 0 ? 'text-red' : 'text-green'">{{ liveSummary.flagged }}</strong>
        </div>
      </section>

      <section class="att-card">
        <div v-if="loadingLive" class="empty-box">جارٍ تحديث الحالة المباشرة للفريق...</div>
        <div v-else-if="!liveRoster.length" class="empty-box">لا يوجد موظفون مطابقون للبحث.</div>
        <div v-else class="table-wrap">
          <table class="att-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>النظام</th>
                <th>الحالة الآن</th>
                <th>الحضور / الانصراف</th>
                <th>الاتصال / الاستراحة</th>
                <th>الـ IP والطريقة</th>
                <th>الموثوقية</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in liveRoster" :key="item.user.id">
                <td>
                  <div class="emp-cell">
                    <strong>{{ item.user.name }}</strong>
                    <small>{{ item.user.job_title || 'عضو فريق' }}</small>
                  </div>
                </td>
                <td>
                  <span class="status-pill" :class="item.user.work_type === 'remote' ? 'pill-purple' : 'pill-cyan'">
                    {{ item.user.work_type === 'remote' ? 'عن بُعد' : 'من المقر' }}
                  </span>
                </td>
                <td>
                  <span class="status-pill" :class="liveStateClass(item.live_state)">
                    {{ liveStateLabel(item.live_state, item) }}
                  </span>
                  <div v-if="item.record?.late_minutes > 0" class="sub-warn">
                    تأخير {{ item.record.late_minutes }} د
                  </div>
                </td>
                <td>
                  <template v-if="item.record?.check_in_at">
                    <div>دخول: <strong>{{ formatClockTime(item.record.check_in_at) }}</strong></div>
                    <small class="muted-txt">خروج: {{ formatClockTime(item.record.check_out_at) }}</small>
                  </template>
                  <span v-else class="muted-txt">—</span>
                </td>
                <td>
                  <template v-if="item.record?.check_in_at">
                    <div>اتصال: {{ formatMinutesAr(item.record.active_minutes) }}</div>
                    <small class="muted-txt">
                      استراحة: {{ formatMinutesAr(item.record.break_minutes) }}
                    </small>
                  </template>
                  <span v-else class="muted-txt">—</span>
                </td>
                <td>
                  <template v-if="item.record?.check_in_at">
                    <div dir="ltr" class="ip-code">{{ item.record.check_in_ip || '—' }}</div>
                    <small class="muted-txt">{{ item.record.device?.device_label || 'جهاز' }}</small>
                  </template>
                  <span v-else class="muted-txt">—</span>
                </td>
                <td>
                  <template v-if="item.record?.check_in_at">
                    <strong :class="scoreClass(item.record.verification_score)">
                      {{ item.record.verification_score }}%
                    </strong>
                    <div v-if="item.unresolved_flags_count > 0" class="flag-badge-mini">
                      {{ item.unresolved_flags_count }} تنبيه
                    </div>
                  </template>
                  <span v-else class="muted-txt">—</span>
                </td>
                <td>
                  <div class="live-actions-cell">
                    <button
                      v-if="item.record"
                      type="button"
                      class="btn-secondary btn-sm"
                      @click="openTimelineModal(item.record.id)"
                    >
                      🕒 التسلسل الزمني
                    </button>
                    <button
                      v-if="can('attendance.manage_reviews') && item.record?.check_in_at && !item.record?.check_out_at"
                      type="button"
                      class="btn-secondary btn-sm"
                      :disabled="dispatchingCheckId === item.record.id"
                      @click="handleDispatchPresence(item.record)"
                    >
                      {{ dispatchingCheckId === item.record.id ? 'جارٍ الإرسال...' : 'تحقق تواجد الآن' }}
                    </button>
                    <span v-if="!item.record" class="muted-txt">—</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <!-- ==================== 2. REVIEWS, DEVICES, FLAGS & INCOMPLETE ==================== -->
    <template v-else-if="subTab === 'reviews'">
      <!-- A. Devices Approval Queue -->
      <section class="att-card">
        <div class="section-header">
          <div>
            <h3>الأجهزة المسجلة واعتماد بصمات الأجهزة ({{ reviewsSummary.pending_devices_count }} بانتظار المراجعة)</h3>
            <p>أي جهاز جديد إضافي للموظف يتوقف على موافقة الإدارة عند تفعيل ربط الأجهزة.</p>
          </div>
          <select v-model="deviceStatusFilter" class="att-input" @change="fetchDevices">
            <option value="">كل الحالات</option>
            <option value="pending">بانتظار الاعتماد فقط</option>
            <option value="approved">المعتمدة</option>
            <option value="revoked">المحظورة</option>
          </select>
        </div>

        <div v-if="loadingDevices" class="empty-box">جارٍ تحميل قائمة الأجهزة...</div>
        <div v-else-if="!devicesList.length" class="empty-box">لا توجد أجهزة ضمن هذا التصنيف.</div>
        <div v-else class="table-wrap">
          <table class="att-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>الجهاز والمنصة</th>
                <th>البصمة</th>
                <th>آخر IP</th>
                <th>الحالة</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="dev in devicesList" :key="dev.id">
                <td>
                  <strong>{{ dev.user?.name || 'موظف' }}</strong>
                  <div class="muted-txt">{{ dev.user?.job_title || '' }}</div>
                </td>
                <td>{{ dev.device_label || dev.platform || 'متصفح' }}</td>
                <td dir="ltr" class="ip-code">{{ String(dev.device_fingerprint || '').slice(0, 16) }}...</td>
                <td dir="ltr" class="ip-code">{{ dev.last_ip || '—' }}</td>
                <td>
                  <span class="status-pill" :class="deviceStatusClass(dev.status)">
                    {{ deviceStatusLabel(dev.status) }}
                  </span>
                </td>
                <td class="actions-cell">
                  <button
                    v-if="dev.status !== 'approved'"
                    type="button"
                    class="btn-green-sm"
                    :disabled="actingDeviceId === dev.id"
                    @click="handleApproveDevice(dev)"
                  >
                    اعتماد
                  </button>
                  <button
                    v-if="dev.status !== 'revoked'"
                    type="button"
                    class="btn-danger-sm"
                    :disabled="actingDeviceId === dev.id"
                    @click="handleRevokeDevice(dev)"
                  >
                    حظر
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- B. Anti-Fraud Flags Queue -->
      <section class="att-card">
        <div class="section-header">
          <div>
            <h3>تنبيهات التلاعب والموثوقية ({{ reviewsSummary.unresolved_flags_count }} مفتوحة)</h3>
            <p>مراجعة حالات تضارب الجهاز، تشابه الـ IP للريموت، القفز الجغرافي، وتجاهل تحققات التواجد.</p>
          </div>
          <select v-model="flagResolvedFilter" class="att-input" @change="fetchFraudFlags">
            <option value="false">غير محلولة فقط</option>
            <option value="">الكل</option>
            <option value="true">المعالجة سابقاً</option>
          </select>
        </div>

        <div v-if="loadingFlags" class="empty-box">جارٍ تحميل التنبيهات...</div>
        <div v-else-if="!fraudFlags.length" class="empty-box">لا توجد تنبيهات تلاعب مطابقة.</div>
        <div v-else class="flags-list">
          <article v-for="flag in fraudFlags" :key="flag.id" class="flag-card" :class="{ resolved: flag.is_resolved }">
            <div class="flag-card-top">
              <div class="flag-title-group">
                <span class="status-pill" :class="severityClass(flag.severity)">
                  {{ severityLabel(flag.severity) }}
                </span>
                <strong>{{ flag.user?.name || 'موظف' }}</strong>
                <span class="muted-txt" v-if="flag.attendance_record?.work_date">
                  • يوم {{ toLocalDateString(flag.attendance_record.work_date) }}
                </span>
                <span class="muted-txt" v-if="flag.attendance_record">
                  • درجة الموثوقية: <b>{{ flag.attendance_record.verification_score }}%</b>
                </span>
              </div>
              <span class="status-pill" :class="flag.is_resolved ? 'pill-green' : 'pill-amber'">
                {{ flag.is_resolved ? 'تمت المعالجة' : 'بانتظار القرار' }}
              </span>
            </div>

            <p class="flag-desc">{{ flag.description }}</p>

            <div v-if="!flag.is_resolved" class="flag-resolve-row">
              <div class="field-box grow">
                <input
                  v-model="flagNotes[flag.id]"
                  type="text"
                  class="att-input"
                  :class="{ 'input-error': flagErrors[flag.id] }"
                  placeholder="ملاحظة المراجعة الإدارية (اختياري)..."
                  @input="delete flagErrors[flag.id]"
                />
                <span v-if="flagErrors[flag.id]" class="field-error">{{ flagErrors[flag.id] }}</span>
              </div>
              <button
                type="button"
                class="btn-secondary btn-sm"
                :disabled="resolvingFlagId === flag.id"
                @click="handleResolveFlag(flag)"
              >
                {{ resolvingFlagId === flag.id ? 'جارٍ الحفظ...' : 'معالجة واستعادة الدرجة' }}
              </button>
            </div>
            <div v-else-if="flag.resolution_note" class="resolved-note">
              ملاحظة الحل ({{ flag.resolved_by?.name || 'الإدارة' }}): {{ flag.resolution_note }}
            </div>
          </article>
        </div>
      </section>

      <!-- C. Incomplete Shifts Queue -->
      <section class="att-card">
        <div class="section-header">
          <div>
            <h3>سجلات لم يُسجّل لها انصراف ({{ reviewsSummary.incomplete_records_count }})</h3>
            <p>تسوية الشيفتات المنسية أو المعلقة يدوياً لتحديد وقت الانصراف الفعلي أو نوع المعالجة.</p>
          </div>
        </div>

        <div v-if="loadingIncomplete" class="empty-box">جارٍ تحميل السجلات غير المكتملة...</div>
        <div v-else-if="!incompleteRecords.length" class="empty-box">لا توجد شيفتات معلقة بدون انصراف.</div>
        <div v-else class="incomplete-list">
          <article v-for="rec in incompleteRecords" :key="rec.id" class="incomplete-card">
            <div class="inc-top">
              <div>
                <strong>{{ rec.user?.name || 'موظف' }}</strong>
                <span class="muted-txt"> • تاريخ {{ toLocalDateString(rec.work_date) }}</span>
                <span class="muted-txt"> • حضور: {{ formatClockTime(rec.check_in_at) }}</span>
              </div>
              <div class="inc-badges">
                <button
                  type="button"
                  class="btn-secondary btn-sm"
                  @click="openTimelineModal(rec.id)"
                >
                  🕒 التسلسل الزمني
                </button>
                <span
                  v-if="rec.regularization_status === 'pending'"
                  class="status-pill pill-amber"
                >
                  طلب تسوية من الموظف
                </span>
                <span class="status-pill pill-red">لم يسجل انصراف</span>
              </div>
            </div>

            <!-- Employee Submitted Regularization Request -->
            <div v-if="rec.requested_check_out_at || rec.regularization_reason" class="inc-emp-request-box">
              <div class="req-box-head">
                <strong>📝 طلب الموظف:</strong>
                <span v-if="rec.requested_check_out_at">
                  الانصراف المقترح: <strong>{{ formatClockTime(rec.requested_check_out_at) }}</strong>
                </span>
              </div>
              <p v-if="rec.regularization_reason" class="req-reason-txt">
                السبب: {{ rec.regularization_reason }}
              </p>
            </div>

            <!-- Transparent Multi-Signal Evidence Quick-Pick Chips -->
            <div v-if="rec.checkout_evidence" class="inc-evidence-bar">
              <span class="ev-label">أدلة الانصراف (اضغط للتعبئة السريعة):</span>
              <button
                v-if="rec.checkout_evidence.requested_check_out_at"
                type="button"
                class="ev-chip ev-chip-req"
                @click="applyEvidenceTime(rec.id, rec.checkout_evidence.requested_check_out_at)"
              >
                📝 طلب الموظف: {{ shortEvidenceTime(rec.checkout_evidence.requested_check_out_at) }}
              </button>
              <button
                v-if="rec.checkout_evidence.expected_shift_end_at"
                type="button"
                class="ev-chip ev-chip-shift"
                @click="applyEvidenceTime(rec.id, rec.checkout_evidence.expected_shift_end_at)"
              >
                🕒 نهاية الشيفت: {{ shortEvidenceTime(rec.checkout_evidence.expected_shift_end_at) }}
              </button>
              <button
                v-if="rec.checkout_evidence.last_verified_work_at"
                type="button"
                class="ev-chip ev-chip-work"
                @click="applyEvidenceTime(rec.id, rec.checkout_evidence.last_verified_work_at)"
              >
                ✅ آخر أثر عمل موثّق: {{ shortEvidenceTime(rec.checkout_evidence.last_verified_work_at) }}
              </button>
              <button
                v-if="rec.checkout_evidence.last_heartbeat_at"
                type="button"
                class="ev-chip ev-chip-hb"
                title="توقيت آخر نبضة من المتصفح في الخلفية أو لحظة إغلاقه"
                @click="applyEvidenceTime(rec.id, rec.checkout_evidence.last_heartbeat_at)"
              >
                📡 آخر اتصال للمتصفح: {{ shortEvidenceTime(rec.checkout_evidence.last_heartbeat_at) }}
              </button>
            </div>

            <div class="inc-form-row">
              <div class="field-box">
                <label>وقت الانصراف المقترح</label>
                <input
                  v-model="resolutionForms[rec.id].check_out_at"
                  type="datetime-local"
                  class="att-input"
                  :class="{ 'input-error': resolutionErrors[rec.id]?.check_out_at }"
                  @input="clearResolutionError(rec.id, 'check_out_at')"
                />
                <span v-if="resolutionErrors[rec.id]?.check_out_at" class="field-error">
                  {{ resolutionErrors[rec.id].check_out_at }}
                </span>
              </div>
              <div class="field-box">
                <label>نوع التسوية</label>
                <select
                  v-model="resolutionForms[rec.id].resolution_type"
                  class="att-input"
                  :class="{ 'input-error': resolutionErrors[rec.id]?.resolution_type }"
                  @change="clearResolutionError(rec.id, 'resolution_type', 'check_out_at', 'resolution_notes')"
                >
                  <option value="manual_checkout">اعتماد وقت انصراف فعلي</option>
                  <option value="excused_half_day">تسوية بنصف يوم</option>
                  <option value="forgot_checkout_penalty">نسيان تسجيل انصراف (مع تنبيه)</option>
                </select>
                <span v-if="resolutionErrors[rec.id]?.resolution_type" class="field-error">
                  {{ resolutionErrors[rec.id].resolution_type }}
                </span>
              </div>
              <div class="field-box grow">
                <label>ملاحظة التسوية</label>
                <input
                  v-model="resolutionForms[rec.id].resolution_notes"
                  type="text"
                  class="att-input"
                  :class="{ 'input-error': resolutionErrors[rec.id]?.resolution_notes }"
                  placeholder="سبب أو مرجع التسوية..."
                  @input="clearResolutionError(rec.id, 'resolution_notes')"
                />
                <span v-if="resolutionErrors[rec.id]?.resolution_notes" class="field-error">
                  {{ resolutionErrors[rec.id].resolution_notes }}
                </span>
              </div>
              <div class="field-box actions-end" style="gap: 6px;">
                <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: #cbd5e1; cursor: pointer;">
                  <input v-model="resolutionForms[rec.id].penalty_exempted" type="checkbox" />
                  <span>إعفاء من الجزاء</span>
                </label>
                <button
                  type="button"
                  class="btn-primary-sm"
                  :disabled="resolvingRecordId === rec.id"
                  @click="handleResolveRecord(rec)"
                >
                  {{ resolvingRecordId === rec.id ? 'جارٍ الحفظ...' : 'اعتماد التسوية' }}
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>
    </template>

    <!-- ==================== 3. MONTHLY PAYROLL REPORT ==================== -->
    <template v-else-if="subTab === 'monthly'">
      <section class="att-card filters-bar">
        <div class="filters-grid">
          <div class="field-box">
            <label>الشهر</label>
            <input v-model="reportMonth" type="month" class="att-input" @change="fetchMonthlyReport" />
          </div>
          <div class="field-box actions-end" style="gap: 6px;">
            <button type="button" class="btn-secondary" @click="fetchMonthlyReport">تحديث التقرير</button>
            <button
              type="button"
              class="btn-primary-sm"
              :disabled="exportingExcel"
              @click="handleExportExcel()"
            >
              {{ exportingExcel ? 'جارٍ التصدير...' : '📊 تصدير Excel شهري' }}
            </button>
          </div>
          <div v-if="monthlyReport && can('attendance.manage_reviews')" class="field-box actions-end" style="gap: 6px;">
            <span
              class="status-pill"
              :class="monthlyReport.month_lock?.is_locked ? 'pill-red' : 'pill-green'"
            >
              {{ monthlyReport.month_lock?.is_locked ? '🔒 الشهر مقفل مالياً' : '🔓 الشهر مفتوح للتعديل' }}
            </span>
            <button
              v-if="!monthlyReport.month_lock?.is_locked"
              type="button"
              class="btn-primary-sm"
              :disabled="togglingLock"
              @click="handleLockMonth"
            >
              {{ togglingLock ? 'جارٍ القفل...' : 'إقفال الشهر وحفظ لقطة الرواتب' }}
            </button>
            <button
              v-else-if="can('attendance.manage_settings')"
              type="button"
              class="btn-danger-sm"
              :disabled="togglingLock"
              @click="handleUnlockMonth"
            >
              {{ togglingLock ? 'جارٍ الفتح...' : 'فك قفل الشهر' }}
            </button>
          </div>
        </div>
      </section>

      <section v-if="monthlyReport" class="kpi-strip">
        <div class="kpi-box">
          <span>عدد الموظفين</span>
          <strong>{{ monthlyReport.totals?.employees_count ?? 0 }}</strong>
        </div>
        <div class="kpi-box">
          <span>إجمالي ساعات العمل</span>
          <strong class="text-green">{{ monthlyReport.totals?.total_worked_hours ?? 0 }} س</strong>
        </div>
        <div class="kpi-box">
          <span>إجمالي دقائق التأخير</span>
          <strong class="text-amber">{{ monthlyReport.totals?.total_late_minutes ?? 0 }} د</strong>
        </div>
        <div class="kpi-box">
          <span>أيام الغياب</span>
          <strong class="text-red">{{ monthlyReport.totals?.total_absent_days ?? 0 }}</strong>
        </div>
        <div class="kpi-box">
          <span>إجمالي خصم الحضور المقترح</span>
          <strong class="text-red">{{ Number(monthlyReport.totals?.total_attendance_deduction_estimate ?? 0).toLocaleString() }} ج.م</strong>
        </div>
        <div class="kpi-box">
          <span>سجلات غير مكتملة / تنبيهات</span>
          <strong class="text-red">
            {{ monthlyReport.totals?.total_incomplete_days ?? 0 }} / {{ monthlyReport.totals?.total_unresolved_flags ?? 0 }}
          </strong>
        </div>
      </section>

      <section class="att-card">
        <div v-if="loadingReport" class="empty-box">جارٍ تجميع تقرير الحضور الشهري...</div>
        <div v-else-if="!monthlyReport?.employees?.length" class="empty-box">لا توجد بيانات لهذا الشهر.</div>
        <div v-else class="table-wrap">
          <table class="att-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>النظام</th>
                <th>أيام مجدولة</th>
                <th>حضور</th>
                <th>تأخير / مبكر</th>
                <th>غياب</th>
                <th>بدون أجر</th>
                <th>ساعات العمل</th>
                <th>الخصم المقترح</th>
                <th>متوسط الموثوقية</th>
                <th>تصدير</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in monthlyReport.employees" :key="row.user.id">
                <td>
                  <strong>{{ row.user.name }}</strong>
                  <div class="muted-txt">{{ row.user.job_title || '—' }}</div>
                </td>
                <td>{{ row.user.work_type === 'remote' ? 'عن بُعد' : 'من المقر' }}</td>
                <td>{{ row.scheduled_working_days }}</td>
                <td><strong>{{ row.present_days }}</strong></td>
                <td>
                  <span :class="row.total_late_minutes > 0 ? 'text-amber' : 'muted-txt'">
                    {{ row.late_days }} ({{ row.total_late_minutes }} د)
                  </span>
                  <div v-if="row.total_early_leave_minutes > 0" class="muted-txt" style="font-size: 11px;">
                    مبكر: {{ row.total_early_leave_minutes }} د
                  </div>
                </td>
                <td>
                  <strong :class="row.absent_days > 0 ? 'text-red' : 'text-green'">{{ row.absent_days }}</strong>
                  <div v-if="row.exempted_absent_days > 0" class="muted-txt" style="font-size: 11px;">
                    معفى: {{ row.exempted_absent_days }}
                  </div>
                </td>
                <td>
                  <span :class="row.unpaid_leave_days > 0 ? 'text-amber' : 'muted-txt'">
                    {{ row.unpaid_leave_days }}
                  </span>
                </td>
                <td><strong>{{ row.total_worked_hours }} س</strong></td>
                <td>
                  <strong :class="(row.total_attendance_deduction_estimate || 0) > 0 ? 'text-red' : 'muted-txt'">
                    {{ Number(row.total_attendance_deduction_estimate || 0).toLocaleString() }} ج.م
                  </strong>
                </td>
                <td>
                  <strong :class="scoreClass(row.avg_verification_score)">{{ row.avg_verification_score }}%</strong>
                </td>
                <td>
                  <button
                    type="button"
                    class="btn-secondary btn-sm"
                    :disabled="exportingUserId === row.user.id"
                    title="تصدير ملف Excel خاص بهذا الموظف يشمل السجل اليومي"
                    @click="handleExportExcel(row.user.id)"
                  >
                    {{ exportingUserId === row.user.id ? '...' : '📥 Excel' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <!-- ==================== SHIFT TIMELINE & AUDIT MODAL ==================== -->
    <BaseModal
      v-model="timelineModal.open"
      title="التسلسل الزمني وتدقيق الوردية"
      :subtitle="timelineSubtitle"
      max-width="680px"
    >
      <div class="timeline-modal-body" dir="rtl">
        <div v-if="timelineModal.loading" class="empty-box">جارٍ تحميل التسلسل الزمني للوردية...</div>
        <div v-else-if="timelineModal.error" class="timeline-error">{{ timelineModal.error }}</div>
        <template v-else-if="timelineModal.data">
          <div class="tl-summary-strip">
            <div class="tl-stat">
              <span>صافي العمل</span>
              <strong>{{ formatMinutesAr(timelineModal.data.record?.worked_minutes || 0) }}</strong>
            </div>
            <div class="tl-stat">
              <span>الاستراحة</span>
              <strong>{{ formatMinutesAr(timelineModal.data.record?.break_minutes || 0) }}</strong>
            </div>
            <div class="tl-stat">
              <span>التأخير / مبكر</span>
              <strong>{{ timelineModal.data.record?.late_minutes || 0 }}د / {{ timelineModal.data.record?.early_leave_minutes || 0 }}د</strong>
            </div>
            <div class="tl-stat">
              <span>إضافي {{ timelineModal.data.record?.overtime_approved ? '(معتمد)' : '' }}</span>
              <strong>{{ timelineModal.data.record?.overtime_minutes || 0 }} د</strong>
            </div>
            <div class="tl-stat">
              <span>الموثوقية</span>
              <strong :class="scoreClass(timelineModal.data.record?.verification_score)">
                {{ timelineModal.data.record?.verification_score ?? 100 }}%
              </strong>
            </div>
          </div>

          <div v-if="!timelineModal.data.events?.length" class="empty-box">
            لا توجد أحداث مسجلة لهذه الوردية بعد.
          </div>

          <ul v-else class="tl-list">
            <li
              v-for="ev in timelineModal.data.events"
              :key="ev.id"
              class="tl-item"
              :class="`tl-${ev.severity || 'info'}`"
            >
              <div class="tl-dot"></div>
              <div class="tl-content">
                <div class="tl-head">
                  <strong>{{ ev.title }}</strong>
                  <span class="tl-time">{{ formatClockTime(ev.timestamp) }}</span>
                </div>
                <p v-if="ev.subtitle" class="tl-sub">{{ ev.subtitle }}</p>
              </div>
            </li>
          </ul>
        </template>
      </div>
    </BaseModal>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import alertService from '@/services/alertService'
import { can } from '@/utils/permissions'
import { attendanceApi } from '../api/attendanceApi'
import { formatClockTime, formatMinutesAr, toLocalDateString } from '../utils/deviceAndGeo'
import {
  extractApiErrors,
  validateFraudNote,
  validateResolveRecordForm,
} from '../validation/attendanceValidator'

const emit = defineEmits(['reviews-updated'])

const subTab = ref('live')
const loadingLive = ref(false)
const loadingDevices = ref(false)
const loadingFlags = ref(false)
const loadingIncomplete = ref(false)
const loadingReport = ref(false)

const dispatchingCheckId = ref(null)
const actingDeviceId = ref(null)
const resolvingFlagId = ref(null)
const resolvingRecordId = ref(null)

const liveFilters = reactive({
  date: new Date().toISOString().slice(0, 10),
  work_type: '',
  department_id: '',
  search: '',
})
const liveSummary = ref({
  total_employees: 0,
  checked_in: 0,
  remote_online: 0,
  onsite_online: 0,
  on_break: 0,
  late: 0,
  on_leave: 0,
  absent: 0,
  flagged: 0,
})
const liveRoster = ref([])

const reviewsSummary = ref({
  pending_devices_count: 0,
  unresolved_flags_count: 0,
  incomplete_records_count: 0,
  total_pending_reviews: 0,
})

const deviceStatusFilter = ref('pending')
const devicesList = ref([])

const flagResolvedFilter = ref('false')
const fraudFlags = ref([])
const flagNotes = reactive({})
const flagErrors = reactive({})

const incompleteRecords = ref([])
const resolutionForms = reactive({})
const resolutionErrors = reactive({})

const reportMonth = ref(new Date().toISOString().slice(0, 7))
const monthlyReport = ref(null)
const togglingLock = ref(false)
const exportingExcel = ref(false)
const exportingUserId = ref(null)

const timelineModal = reactive({
  open: false,
  loading: false,
  error: '',
  data: null,
})

const timelineSubtitle = computed(() => {
  const rec = timelineModal.data?.record
  if (!rec) return 'عرض الأحداث الزمنية، الاستراحات، تحقق التواجد، وأنشطة النظام'
  return `${rec.user?.name || 'موظف'} • ${rec.work_date || ''}`
})

const availableDepartments = computed(() => {
  const map = new Map()
  liveRoster.value.forEach((item) => {
    (item.user?.departments || []).forEach((d) => {
      if (!map.has(d.id)) map.set(d.id, d)
    })
  })
  return Array.from(map.values())
})

const fetchReviewsSummary = async () => {
  if (!can('attendance.manage_reviews')) return
  try {
    const res = await attendanceApi.getReviewsSummary()
    reviewsSummary.value = res.data?.data || reviewsSummary.value
    emit('reviews-updated', reviewsSummary.value)
  } catch {
    // Non-blocking
  }
}

const fetchTeamLive = async () => {
  loadingLive.value = true
  try {
    const params = { date: liveFilters.date }
    if (liveFilters.work_type) params.work_type = liveFilters.work_type
    if (liveFilters.department_id) params.department_id = liveFilters.department_id
    if (liveFilters.search.trim()) params.search = liveFilters.search.trim()

    const res = await attendanceApi.getTeamLive(params)
    const payload = res.data?.data
    liveSummary.value = payload?.summary || liveSummary.value
    liveRoster.value = payload?.roster || []
  } catch (err) {
    alertService.error(err.response?.data?.message || 'تعذر جلب لوحة الحضور المباشرة.')
  } finally {
    loadingLive.value = false
  }
}

const fetchDevices = async () => {
  loadingDevices.value = true
  try {
    const params = {}
    if (deviceStatusFilter.value) params.status = deviceStatusFilter.value
    const res = await attendanceApi.getDevices(params)
    devicesList.value = res.data?.data?.devices || []
  } catch {
    // Non-blocking
  } finally {
    loadingDevices.value = false
  }
}

const fetchFraudFlags = async () => {
  loadingFlags.value = true
  try {
    const params = {}
    if (flagResolvedFilter.value !== '') params.is_resolved = flagResolvedFilter.value
    const res = await attendanceApi.getFraudFlags(params)
    fraudFlags.value = res.data?.data?.data || []
  } catch {
    // Non-blocking
  } finally {
    loadingFlags.value = false
  }
}

const fetchIncompleteRecords = async () => {
  loadingIncomplete.value = true
  try {
    const res = await attendanceApi.getTeamRecords({ only_incomplete: true, per_page: 50 })
    const rows = res.data?.data?.data || []
    incompleteRecords.value = rows
    rows.forEach((rec) => {
      if (!resolutionForms[rec.id]) {
        const workDate = toLocalDateString(rec.work_date)
        const smartSuggested =
          rec.checkout_evidence?.suggested_check_out_at ||
          rec.checkout_evidence?.expected_shift_end_at ||
          `${workDate}T17:00`
        resolutionForms[rec.id] = {
          check_out_at: smartSuggested,
          resolution_type: 'manual_checkout',
          resolution_notes: '',
          penalty_exempted: Boolean(rec.penalty_exempted),
        }
      }
    })
  } catch {
    // Non-blocking
  } finally {
    loadingIncomplete.value = false
  }
}

const fetchMonthlyReport = async () => {
  loadingReport.value = true
  try {
    const res = await attendanceApi.getMonthlyReport({ month: reportMonth.value })
    monthlyReport.value = res.data?.data || null
  } catch (err) {
    alertService.error(err.response?.data?.message || 'تعذر جلب التقرير الشهري.')
  } finally {
    loadingReport.value = false
  }
}

const openTimelineModal = async (recordId) => {
  if (!recordId) return
  timelineModal.open = true
  timelineModal.loading = true
  timelineModal.error = ''
  timelineModal.data = null
  try {
    const res = await attendanceApi.getRecordTimeline(recordId)
    timelineModal.data = res.data?.data || null
  } catch (err) {
    timelineModal.error = err.response?.data?.message || 'تعذر جلب التسلسل الزمني للوردية.'
  } finally {
    timelineModal.loading = false
  }
}

const handleExportExcel = async (userId = null) => {
  if (userId) {
    exportingUserId.value = userId
  } else {
    exportingExcel.value = true
  }
  try {
    await attendanceApi.exportMonthlyExcel({
      month: reportMonth.value,
      ...(userId ? { user_id: userId } : {}),
    })
    alertService.success('تم تجهيز وتنزيل ملف Excel بنجاح.')
  } catch (err) {
    alertService.error(err.response?.data?.message || 'تعذر تصدير ملف Excel.')
  } finally {
    exportingExcel.value = false
    exportingUserId.value = null
  }
}

const handleLockMonth = async () => {
  const confirmed = await alertService.confirm({
    title: 'إقفال الشهر المالي وحفظ اللقطة',
    message: `سيتم تجميد سجلات حضور شهر (${reportMonth.value}) وحفظ لقطة الرواتب ومنع أي تعديلات لاحقة. هل تريد المتابعة؟`,
    type: 'warning',
    confirmText: 'نعم، إقفال الشهر',
    cancelText: 'إلغاء',
    isDestructive: false,
  })
  if (!confirmed) return

  togglingLock.value = true
  try {
    const res = await attendanceApi.lockMonth({ month: reportMonth.value })
    alertService.success(res.data?.message || 'تم إقفال الشهر بنجاح.')
    await fetchMonthlyReport()
  } catch (err) {
    alertService.error(extractApiErrors(err, 'تعذر إقفال الشهر.').message)
  } finally {
    togglingLock.value = false
  }
}

const handleUnlockMonth = async () => {
  const confirmed = await alertService.confirm({
    title: 'فك قفل الشهر المالي',
    message: `هل تريد إعادة فتح شهر (${reportMonth.value}) للسماح بتعديل السجلات؟`,
    type: 'warning',
    confirmText: 'نعم، فك القفل',
    cancelText: 'إلغاء',
    isDestructive: true,
  })
  if (!confirmed) return

  togglingLock.value = true
  try {
    const res = await attendanceApi.unlockMonth(reportMonth.value, { unlock_reason: 'إعادة فتح لمراجعة إدارية' })
    alertService.success(res.data?.message || 'تم فك القفل بنجاح.')
    await fetchMonthlyReport()
  } catch (err) {
    alertService.error(extractApiErrors(err, 'تعذر فك قفل الشهر.').message)
  } finally {
    togglingLock.value = false
  }
}

const switchToReviews = () => {
  subTab.value = 'reviews'
  fetchDevices()
  fetchFraudFlags()
  fetchIncompleteRecords()
  fetchReviewsSummary()
}

const switchToMonthly = () => {
  subTab.value = 'monthly'
  if (!monthlyReport.value) fetchMonthlyReport()
}

const handleDispatchPresence = async (record) => {
  dispatchingCheckId.value = record.id
  try {
    const res = await attendanceApi.dispatchPresenceCheck(record.id)
    alertService.success(res.data?.message || 'تم إرسال تحقق التواجد للموظف.')
    await fetchTeamLive()
  } catch (err) {
    const errs = err.response?.data?.errors
    const firstMsg = errs ? Object.values(errs)?.[0]?.[0] : null
    alertService.error(firstMsg || err.response?.data?.message || 'تعذر إرسال تحقق التواجد.')
  } finally {
    dispatchingCheckId.value = null
  }
}

const handleApproveDevice = async (dev) => {
  actingDeviceId.value = dev.id
  try {
    await attendanceApi.approveDevice(dev.id)
    alertService.success('تم اعتماد الجهاز بنجاح.')
    await Promise.all([fetchDevices(), fetchReviewsSummary()])
  } catch (err) {
    alertService.error(err.response?.data?.message || 'تعذر اعتماد الجهاز.')
  } finally {
    actingDeviceId.value = null
  }
}

const handleRevokeDevice = async (dev) => {
  const ok = await alertService.confirm({
    title: 'حظر الجهاز',
    message: `هل تريد إيقاف الجهاز (${dev.device_label || 'متصفح'}) ومنعه من تسجيل الحضور؟`,
    type: 'danger',
    confirmText: 'نعم، احظر الجهاز',
    cancelText: 'إلغاء',
    isDestructive: true,
  })
  if (!ok) return

  actingDeviceId.value = dev.id
  try {
    await attendanceApi.revokeDevice(dev.id)
    alertService.success('تم حظر الجهاز.')
    await Promise.all([fetchDevices(), fetchReviewsSummary()])
  } catch (err) {
    alertService.error(err.response?.data?.message || 'تعذر حظر الجهاز.')
  } finally {
    actingDeviceId.value = null
  }
}

const clearResolutionError = (recId, ...fields) => {
  if (!resolutionErrors[recId]) return
  fields.forEach((f) => delete resolutionErrors[recId][f])
}

const handleResolveFlag = async (flag) => {
  const noteErr = validateFraudNote(flagNotes[flag.id] || '')
  if (noteErr) {
    flagErrors[flag.id] = noteErr
    alertService.error(noteErr)
    return
  }

  delete flagErrors[flag.id]
  resolvingFlagId.value = flag.id
  try {
    await attendanceApi.resolveFraudFlag(flag.id, (flagNotes[flag.id] || '').trim() || null)
    alertService.success('تمت معالجة التنبيه وتحديث درجة الموثوقية.')
    await Promise.all([fetchFraudFlags(), fetchReviewsSummary(), fetchTeamLive()])
  } catch (err) {
    const parsed = extractApiErrors(err, 'تعذر معالجة التنبيه.')
    if (parsed.fieldErrors.resolution_note) flagErrors[flag.id] = parsed.fieldErrors.resolution_note
    alertService.error(parsed.message)
  } finally {
    resolvingFlagId.value = null
  }
}

const applyEvidenceTime = (recId, isoLocal) => {
  if (!isoLocal || !resolutionForms[recId]) return
  resolutionForms[recId].check_out_at = String(isoLocal).slice(0, 16)
  resolutionForms[recId].resolution_type = 'manual_checkout'
  clearResolutionError(recId, 'check_out_at', 'resolution_type')
}

const shortEvidenceTime = (isoLocal) => {
  if (!isoLocal) return '—'
  const s = String(isoLocal)
  return s.includes('T') ? s.replace('T', ' ').slice(0, 16) : s.slice(0, 16)
}

const handleResolveRecord = async (rec) => {
  const form = resolutionForms[rec.id]
  resolutionErrors[rec.id] = {}

  const check = validateResolveRecordForm(form, rec)
  if (!check.valid) {
    resolutionErrors[rec.id] = check.errors
    alertService.error(Object.values(check.errors)[0])
    return
  }

  resolvingRecordId.value = rec.id
  try {
    await attendanceApi.resolveRecord(rec.id, {
      check_out_at: form.check_out_at ? form.check_out_at.replace('T', ' ') + ':00' : null,
      resolution_type: form.resolution_type,
      resolution_notes: (form.resolution_notes || '').trim() || null,
      penalty_exempted: Boolean(form.penalty_exempted),
    })
    alertService.success('تمت تسوية السجل بنجاح.')
    await Promise.all([fetchIncompleteRecords(), fetchReviewsSummary()])
  } catch (err) {
    const parsed = extractApiErrors(err, 'تعذر تسوية السجل.')
    resolutionErrors[rec.id] = parsed.fieldErrors
    alertService.error(parsed.message)
  } finally {
    resolvingRecordId.value = null
  }
}

const liveStateLabel = (state, item) => ({
  online: 'متصل الآن',
  on_break: 'في استراحة',
  checked_out: 'سجّل انصراف',
  on_leave: item.approved_leave?.leave_type_name || 'إجازة معتمدة',
  holiday: item.holiday_name || 'عطلة رسمية',
  weekend: 'عطلة أسبوعية',
  absent: 'لم يسجل حضور',
}[state] || state)

const liveStateClass = (state) => ({
  online: 'pill-green',
  on_break: 'pill-amber',
  checked_out: 'pill-slate',
  on_leave: 'pill-cyan',
  holiday: 'pill-amber',
  weekend: 'pill-slate',
  absent: 'pill-red',
}[state] || 'pill-slate')

const deviceStatusLabel = (s) => ({ approved: 'معتمد', pending: 'بانتظار الاعتماد', revoked: 'محظور' }[s] || s)
const deviceStatusClass = (s) => ({ approved: 'pill-green', pending: 'pill-amber', revoked: 'pill-red' }[s] || 'pill-slate')

const severityLabel = (sev) => ({ high: 'خطورة عالية', medium: 'متوسطة', low: 'منخفضة' }[sev] || sev)
const severityClass = (sev) => ({ high: 'pill-red', medium: 'pill-amber', low: 'pill-cyan' }[sev] || 'pill-slate')

const scoreClass = (score) => {
  const s = Number(score ?? 100)
  if (s >= 85) return 'text-green'
  if (s >= 60) return 'text-amber'
  return 'text-red'
}

onMounted(() => {
  fetchTeamLive()
  fetchReviewsSummary()
})
</script>

<style scoped>
.att-team-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.subtabs-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.subtab-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(135, 155, 230, 0.16);
  color: #94a3b8;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.subtab-btn.active {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.45);
  color: #f8fafc;
}

.mini-badge {
  background: #f59e0b;
  color: #081229;
  font-size: 11px;
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 999px;
}

.att-card {
  background: rgba(13, 20, 51, 0.72);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 16px;
  padding: 18px 20px;
}

.filters-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-end;
}

.field-box {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field-box label {
  font-size: 12px;
  color: #94a3b8;
  font-weight: 600;
}

.field-box.grow {
  flex: 1 1 220px;
}

.actions-end {
  justify-content: flex-end;
}

.att-input {
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 9px;
  padding: 8px 11px;
  color: #f8fafc;
  font-size: 13px;
}

.grow {
  flex: 1 1 200px;
}

.kpi-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
  gap: 10px;
}

.kpi-box {
  background: rgba(13, 20, 51, 0.72);
  border: 1px solid rgba(135, 155, 230, 0.14);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-box span {
  font-size: 12px;
  color: #94a3b8;
}

.kpi-box strong {
  font-size: 18px;
  color: #f8fafc;
}

.kpi-box small {
  font-size: 11px;
  color: #94a3b8;
  font-weight: 500;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 14px;
}

.section-header h3 {
  margin: 0 0 4px;
  font-size: 16.5px;
  color: #f8fafc;
}

.section-header p {
  margin: 0;
  font-size: 12.5px;
  color: #94a3b8;
}

.empty-box {
  text-align: center;
  padding: 28px;
  color: #94a3b8;
  font-size: 13.5px;
}

.table-wrap {
  overflow-x: auto;
}

.att-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.att-table th,
.att-table td {
  padding: 10px 12px;
  text-align: right;
  border-bottom: 1px solid rgba(135, 155, 230, 0.12);
  vertical-align: middle;
}

.att-table th {
  color: #94a3b8;
  font-size: 12px;
  font-weight: 700;
}

.att-table td {
  color: #e2e8f0;
}

.emp-cell {
  display: flex;
  flex-direction: column;
}

.emp-cell small,
.muted-txt {
  color: #94a3b8;
  font-size: 11.5px;
}

.ip-code {
  font-family: monospace;
  font-size: 12px;
  color: #cbd5e1;
}

.sub-warn {
  color: #fbbf24;
  font-size: 11px;
  margin-top: 3px;
}

.flag-badge-mini {
  color: #fca5a5;
  font-size: 11px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
}

.pill-green { background: rgba(34, 197, 94, 0.16); color: #86efac; }
.pill-amber { background: rgba(245, 158, 11, 0.18); color: #fcd34d; }
.pill-red { background: rgba(239, 68, 68, 0.18); color: #fca5a5; }
.pill-cyan { background: rgba(56, 189, 248, 0.16); color: #7dd3fc; }
.pill-purple { background: rgba(168, 85, 247, 0.18); color: #d8b4fe; }
.pill-slate { background: rgba(100, 116, 139, 0.22); color: #cbd5e1; }

.actions-cell {
  display: flex;
  gap: 6px;
}

.btn-secondary {
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #e0f2fe;
  border-radius: 9px;
  padding: 8px 14px;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.btn-sm { padding: 6px 11px; font-size: 12px; }

.btn-primary-sm {
  background: linear-gradient(135deg, #0ea5e9, #2563eb);
  color: #fff;
  border: none;
  border-radius: 9px;
  padding: 8px 14px;
  font-weight: 700;
  font-size: 12.5px;
  cursor: pointer;
}

.btn-green-sm {
  background: rgba(34, 197, 94, 0.18);
  border: 1px solid rgba(34, 197, 94, 0.4);
  color: #86efac;
  border-radius: 8px;
  padding: 5px 10px;
  font-weight: 700;
  font-size: 12px;
  cursor: pointer;
}

.btn-danger-sm {
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #fca5a5;
  border-radius: 8px;
  padding: 5px 10px;
  font-weight: 700;
  font-size: 12px;
  cursor: pointer;
}

.flags-list,
.incomplete-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.flag-card,
.incomplete-card {
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.flag-card.resolved {
  opacity: 0.78;
}

.flag-card-top,
.inc-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.flag-title-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  color: #f8fafc;
}

.flag-desc {
  margin: 0;
  font-size: 13px;
  color: #e2e8f0;
}

.flag-resolve-row,
.inc-form-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: flex-end;
}

.resolved-note {
  font-size: 12px;
  color: #86efac;
}

.att-input.input-error {
  border-color: rgba(248, 113, 113, 0.85);
  background: rgba(127, 29, 29, 0.14);
}

.field-error {
  color: #fca5a5;
  font-size: 11.5px;
  font-weight: 600;
}

.text-green { color: #4ade80; }
.text-amber { color: #fbbf24; }
.text-red { color: #f87171; }
.text-cyan { color: #38bdf8; }

.inc-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.inc-emp-request-box {
  padding: 9px 12px;
  border-radius: 9px;
  background: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.3);
  font-size: 12.5px;
  color: #fde68a;
}

.req-box-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.req-reason-txt {
  margin: 4px 0 0;
  color: #e2e8f0;
}

.inc-evidence-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.ev-label {
  font-size: 11.5px;
  color: #94a3b8;
  font-weight: 600;
}

.ev-chip {
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(30, 41, 59, 0.75);
  color: #e2e8f0;
  font-size: 11.5px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.ev-chip:hover {
  border-color: #38bdf8;
  background: rgba(56, 189, 248, 0.16);
}

.ev-chip-req {
  border-color: rgba(245, 158, 11, 0.45);
  color: #fde68a;
}

.ev-chip-work {
  border-color: rgba(34, 197, 94, 0.4);
  color: #86efac;
}

.ev-chip-shift {
  border-color: rgba(56, 189, 248, 0.4);
  color: #7dd3fc;
}

.live-actions-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.timeline-modal-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.timeline-error {
  padding: 12px;
  border-radius: 10px;
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: #fca5a5;
  font-size: 13px;
}

.tl-summary-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: 8px;
}

.tl-stat {
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 10px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tl-stat span {
  font-size: 11px;
  color: #94a3b8;
}

.tl-stat strong {
  font-size: 13px;
  color: #f8fafc;
}

.tl-list {
  list-style: none;
  margin: 0;
  padding: 0 14px 0 0;
  border-right: 2px solid rgba(148, 163, 184, 0.25);
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: 420px;
  overflow-y: auto;
}

.tl-item {
  position: relative;
  padding-right: 14px;
}

.tl-dot {
  position: absolute;
  right: -20px;
  top: 6px;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: #38bdf8;
  border: 2px solid #0f172a;
}

.tl-item.tl-success .tl-dot { background: #22c55e; }
.tl-item.tl-warning .tl-dot { background: #f59e0b; }
.tl-item.tl-danger .tl-dot { background: #ef4444; }
.tl-item.tl-info .tl-dot { background: #38bdf8; }

.tl-content {
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(135, 155, 230, 0.14);
  border-radius: 10px;
  padding: 9px 12px;
}

.tl-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: #f8fafc;
}

.tl-time {
  font-size: 11.5px;
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
}

.tl-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: #cbd5e1;
  line-height: 1.5;
}
</style>
