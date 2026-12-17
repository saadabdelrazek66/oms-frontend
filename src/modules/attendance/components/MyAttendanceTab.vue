<template>
  <div class="att-my-tab" dir="rtl">
    <!-- Urgent Live Presence Check Banner (Remote Anti-Fraud) -->
    <section v-if="pendingCheck" class="presence-alert-card">
      <div class="presence-alert-main">
        <div class="presence-badge-row">
          <span class="pulse-dot"></span>
          <strong>تحقق تواجد عشوائي مباشر</strong>
          <span class="timer-pill">المتبقي: {{ formattedCountdown }}</span>
        </div>
        <p>
          النظام يطلب تأكيد تواجدك الفعلي أثناء الشيفت. يرجى كتابة الرمز الظاهر في الصورة يدوياً:
        </p>
        <div v-if="pendingCheck.challenge_svg_data_uri" class="challenge-svg-box">
          <img
            :src="pendingCheck.challenge_svg_data_uri"
            alt="رمز تأكيد التواجد المرئي"
            class="challenge-svg-img"
            draggable="false"
          />
          <span v-if="(pendingCheck.failed_attempts ?? 0) > 0" class="attempts-left-hint">
            محاولات متبقية: {{ Math.max(0, (pendingCheck.max_attempts ?? 5) - pendingCheck.failed_attempts) }}
          </span>
        </div>
      </div>
      <div class="presence-actions">
        <div class="challenge-input-wrap">
          <input
            v-model="challengeInput"
            type="text"
            autocomplete="off"
            class="att-input challenge-input"
            :class="{ 'input-error': challengeError }"
            placeholder="اكتب الرمز من الصورة"
            maxlength="12"
            @input="challengeError = ''"
            @keyup.enter="handleRespondPresence"
          />
          <span v-if="challengeError" class="field-error">{{ challengeError }}</span>
        </div>
        <button
          type="button"
          class="btn-primary-glow"
          :disabled="respondingCheck || pendingCheckSecondsLeft === 0"
          @click="handleRespondPresence"
        >
          {{ respondingCheck ? 'جارٍ التأكيد...' : 'تأكيد التواجد الآن' }}
        </button>
      </div>
    </section>

    <!-- Gentle Reminder After Shift End If Still Checked In -->
    <section v-if="needsCheckoutReminder && todayRecord && !todayRecord.check_out_at" class="checkout-reminder-banner">
      <div class="reminder-copy">
        <strong>⏰ تذكير بتسجيل الانصراف</strong>
        <p>انتهت ساعات الشيفت الرسمي وما زالت جلسة حضورك مفتوحة. إذا أنهيت عملك اليوم، يرجى تسجيل الانصراف الآن.</p>
      </div>
      <button
        v-if="can('attendance.clock')"
        type="button"
        class="btn-amber"
        :disabled="submittingClock"
        @click="handleCheckOut"
      >
        تسجيل الانصراف الآن
      </button>
    </section>

    <!-- Forgotten Previous Checkouts Alert & Quick Self-Service Regularization -->
    <section v-if="pendingIncompleteRecords.length > 0 && can('attendance.clock')" class="incomplete-self-banner">
      <div class="inc-self-head">
        <div>
          <strong>⚠️ لديك {{ pendingIncompleteRecords.length }} شيفت سابق بدون تسجيل انصراف</strong>
          <p>يمكنك إرسال طلب تسوية لتحديد ساعة انصرافك الفعلية حتى لا تتأثر ساعات عملك أو راتبك.</p>
        </div>
        <span
          v-if="(statusData?.policy?.monthly_forgot_checkout_allowance ?? 0) > 0"
          class="allowance-chip"
        >
          رصيد السماح التلقائي الشهري: {{ statusData?.forgot_checkout_allowance_remaining ?? 0 }} / {{ statusData?.policy?.monthly_forgot_checkout_allowance ?? 0 }}
        </span>
      </div>

      <div class="inc-self-list">
        <div v-for="inc in pendingIncompleteRecords" :key="`inc-${inc.id}`" class="inc-self-row">
          <div class="inc-self-info">
            <strong>📅 {{ toLocalDateString(inc.work_date) }}</strong>
            <span>• الحضور: {{ formatClockTime(inc.check_in_at) }}</span>
            <span>• نهاية الشيفت: {{ shortTime(inc.expected_end_time || statusData?.expected_end_time) }}</span>
            <span
              v-if="inc.regularization_status"
              class="status-pill"
              :class="regularizationStatusClass(inc.regularization_status)"
            >
              {{ regularizationStatusLabel(inc.regularization_status) }}
              <template v-if="inc.requested_check_out_at">
                ({{ formatClockTime(inc.requested_check_out_at) }})
              </template>
            </span>
          </div>
          <button
            v-if="!['approved', 'auto_excused'].includes(inc.regularization_status)"
            type="button"
            class="btn-primary-sm"
            @click="openRegularizationModal(inc)"
          >
            {{ inc.regularization_status === 'pending' ? 'تعديل الطلب' : 'طلب تسوية الانصراف' }}
          </button>
        </div>
      </div>
    </section>

    <!-- Loading Skeleton / Error -->
    <div v-if="loadingStatus" class="att-card loading-box">
      جارٍ تحميل بيانات الحضور والشيفت الحالي...
    </div>

    <template v-else-if="statusData">
      <!-- Today Shift & Clock Hero Card -->
      <section class="att-card hero-card">
        <div class="hero-top">
          <div class="hero-identity">
            <div class="chips-row">
              <span class="type-pill" :class="statusData.work_type === 'remote' ? 'pill-purple' : 'pill-cyan'">
                {{ statusData.work_type === 'remote' ? 'دوام عن بُعد (Remote)' : 'دوام من مقر الشركة (Onsite)' }}
              </span>
              <span class="meta-pill">شيفت: {{ shortTime(statusData.expected_start_time) }} - {{ shortTime(statusData.expected_end_time) }}</span>
              <span class="meta-pill" v-if="statusData.policy?.office_name && statusData.work_type !== 'remote'">
                المقر: {{ statusData.policy.office_name }} ({{ modeLabelAr(statusData.policy.onsite_verification_mode) }})
              </span>
              <span v-if="statusData.holiday_name" class="type-pill pill-amber">
                عطلة رسمية: {{ statusData.holiday_name }}
              </span>
              <span v-else-if="!statusData.is_working_day" class="type-pill pill-slate">
                يوم عطلة أسبوعية
              </span>
              <button
                v-if="statusData.work_type === 'remote' || (todayRecord && todayRecord.check_in_at)"
                type="button"
                class="meta-pill sound-test-pill"
                @click="testPresenceAlertSound"
                title="اختبار نغمة تنبيه التواجد"
              >
                🔔 تجربة الصوت
              </button>
              <button
                v-if="needsBrowserNotifPrompt"
                type="button"
                class="meta-pill notif-enable-pill"
                @click="enableBrowserNotifications"
                title="السماح بإشعارات سطح المكتب عند وصول تحقق التواجد"
              >
                🖥️ تفعيل إشعارات المتصفح
              </button>
            </div>

            <h3>
              سجل حضور {{ statusData.is_overnight_open_shift && todayRecord ? `الشيفت المفتوح (${toLocalDateString(todayRecord.work_date)})` : `اليوم (${statusData.work_date})` }}
            </h3>
            <p class="hero-subline">
              الـ IP المكتشف: <strong dir="ltr">{{ statusData.detected_ip || '—' }}</strong>
              <span class="sep">•</span>
              الأجهزة المعتمدة: <strong>{{ statusData.devices_summary?.approved ?? 0 }}</strong>
              <span v-if="(statusData.devices_summary?.pending ?? 0) > 0" class="pending-hint">
                ({{ statusData.devices_summary.pending }} بانتظار اعتماد المدير)
              </span>
            </p>
          </div>

          <div class="hero-score-box" v-if="todayRecord">
            <span class="score-label">درجة الموثوقية</span>
            <strong class="score-val" :class="scoreClass(todayRecord.verification_score)">
              {{ todayRecord.verification_score }}%
            </strong>
            <span class="status-pill" :class="recordStatusClass(todayRecord.status)">
              {{ recordStatusLabel(todayRecord.status) }}
            </span>
          </div>
        </div>

        <!-- Leave notice if any -->
        <div v-if="statusData.approved_leave" class="info-banner banner-leave">
          <span>
            لديك إجازة معتمدة اليوم ({{ statusData.approved_leave.leave_type_name }})
            <template v-if="statusData.approved_leave.is_half_day">
              — نصف يوم ({{ statusData.approved_leave.half_day_label || statusData.approved_leave.half_day_period }})
            </template>
            <template v-else>— إجازة يوم كامل (لا يلزم تسجيل حضور)</template>
          </span>
        </div>

        <!-- Inline action error (e.g. outside company network/GPS or pending device) -->
        <div v-if="actionError" class="info-banner banner-error">
          <span>{{ actionError }}</span>
          <button type="button" class="close-mini" @click="actionError = ''">×</button>
        </div>

        <!-- Clock Metrics Grid when checked in -->
        <div v-if="todayRecord && todayRecord.check_in_at" class="today-metrics-grid">
          <div class="metric-tile">
            <span>وقت الحضور</span>
            <strong>{{ formatClockTime(todayRecord.check_in_at) }}</strong>
            <small v-if="todayRecord.late_minutes > 0" class="text-amber">تأخير {{ todayRecord.late_minutes }} د</small>
            <small v-else class="text-green">في الموعد</small>
          </div>

          <div class="metric-tile">
            <span>وقت الانصراف</span>
            <strong>{{ todayRecord.check_out_at ? formatClockTime(todayRecord.check_out_at) : 'نشط حالياً' }}</strong>
            <small>{{ verificationMethodLabel(todayRecord.verification_method) }}</small>
          </div>

          <div class="metric-tile">
            <span>{{ todayRecord.check_out_at ? 'صافي العمل الفعلي' : 'المدة المنقضية' }}</span>
            <strong>{{ todayRecord.check_out_at ? formatMinutesAr(todayRecord.worked_minutes) : elapsedShiftDisplay }}</strong>
            <small v-if="isOnBreak" class="text-amber">في استراحة حالياً</small>
            <small v-else>استراحة: {{ formatMinutesAr(todayRecord.break_minutes) }}</small>
          </div>

          <div class="metric-tile">
            <span>اتصال الجلسة</span>
            <strong>{{ formatMinutesAr(todayRecord.active_minutes) }}</strong>
            <small v-if="pendingCheck" class="text-amber">يوجد تحقق تواجد نشط الآن</small>
            <small v-else>التحقق عبر الجلسة وتأكيدات التواجد</small>
          </div>
        </div>

        <!-- Clock Controls -->
        <div v-if="can('attendance.clock')" class="hero-actions">
          <button
            v-if="statusData.can_check_in"
            type="button"
            class="btn-primary-glow"
            :disabled="submittingClock"
            @click="handleCheckIn"
          >
            {{ submittingClock ? 'جارٍ التحقق وتسجيل الحضور...' : 'تسجيل الحضور الآن' }}
          </button>

          <template v-else-if="todayRecord && todayRecord.check_in_at && !todayRecord.check_out_at">
            <div v-if="!isOnBreak" class="break-control-group">
              <div class="break-note-wrap">
                <input
                  v-model="breakNoteInput"
                  type="text"
                  class="att-input break-note-input"
                  :class="{ 'input-error': breakNoteError }"
                  placeholder="سبب الاستراحة (اختياري)..."
                  maxlength="260"
                  @input="breakNoteError = ''"
                />
                <span v-if="breakNoteError" class="field-error">{{ breakNoteError }}</span>
              </div>
              <button
                type="button"
                class="btn-secondary"
                :disabled="submittingClock"
                @click="handleStartBreak"
              >
                بدء استراحة
              </button>
            </div>
            <button
              v-else
              type="button"
              class="btn-amber"
              :disabled="submittingClock"
              @click="handleEndBreak"
            >
              إنهاء الاستراحة واستئناف العمل
            </button>

            <button
              type="button"
              class="btn-danger-outline"
              :disabled="submittingClock"
              @click="handleCheckOut"
            >
              تسجيل الانصراف
            </button>
          </template>

          <span v-else-if="statusData.check_in_block_reason" class="muted-state-note">
            {{ statusData.check_in_block_reason }}
          </span>
        </div>

        <!-- Today Breaks & Fraud Flags Accordion if present -->
        <div v-if="todayRecord && (todayRecord.breaks?.length || todayRecord.fraud_flags?.length)" class="today-sublists">
          <div v-if="todayRecord.breaks?.length" class="sublist-box">
            <h4>الاستراحات المسجلة اليوم</h4>
            <div class="pill-list">
              <span v-for="brk in todayRecord.breaks" :key="brk.id" class="sub-chip">
                {{ formatClockTime(brk.started_at) }}
                -
                {{ brk.ended_at ? formatClockTime(brk.ended_at) : 'مستمرة' }}
                ({{ formatMinutesAr(brk.duration_minutes) }})
                <template v-if="brk.notes">• {{ brk.notes }}</template>
              </span>
            </div>
          </div>

          <div v-if="todayRecord.fraud_flags?.length" class="sublist-box">
            <h4>ملاحظات وتنبيهات التحقق اليوم</h4>
            <div class="flags-mini-list">
              <div
                v-for="flag in todayRecord.fraud_flags"
                :key="flag.id"
                class="flag-mini-item"
                :class="{ resolved: flag.is_resolved }"
              >
                <span>{{ flag.description }}</span>
                <span class="flag-state">{{ flag.is_resolved ? 'تمت المعالجة' : 'قيد المراجعة' }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Monthly Records & KPI Summary -->
      <section v-if="canAny(['attendance.clock', 'attendance.view_own'])" class="att-card">
        <div class="section-header">
          <div>
            <h3>سجل حضوري الشهري</h3>
            <p>ملخص أيام الحضور، التأخير، الاستراحات، وصافي ساعات العمل الفعلية.</p>
          </div>
          <div class="month-filter">
            <label for="att-month-picker">الشهر:</label>
            <input
              id="att-month-picker"
              v-model="selectedMonth"
              type="month"
              class="att-input"
              @change="fetchMyRecords"
            />
          </div>
        </div>

        <div class="kpi-strip">
          <div class="kpi-box">
            <span>أيام الحضور</span>
            <strong>{{ recordsSummary.present_days }}</strong>
          </div>
          <div class="kpi-box">
            <span>التأخير / الانصراف المبكر</span>
            <strong>
              {{ recordsSummary.total_late_minutes }} د
              <small v-if="(recordsSummary.total_early_leave_minutes || 0) > 0">
                + {{ recordsSummary.total_early_leave_minutes }} د مبكر
              </small>
            </strong>
          </div>
          <div class="kpi-box">
            <span>إجمالي العمل الفعلي</span>
            <strong>
              {{ formatMinutesAr(recordsSummary.total_worked_minutes) }}
              <small v-if="(recordsSummary.total_approved_overtime_minutes || 0) > 0" class="text-green">
                (+{{ recordsSummary.total_approved_overtime_minutes }} د إضافي معتمد)
              </small>
            </strong>
          </div>
          <div class="kpi-box">
            <span>رصيد التسوية التلقائية / الاستراحة</span>
            <strong>
              {{ statusData?.forgot_checkout_allowance_remaining ?? 0 }} متبقي
              <small v-if="statusData?.policy?.max_break_minutes_per_day">
                • حد الاستراحة {{ statusData.policy.max_break_minutes_per_day }} د/يوم
              </small>
            </strong>
          </div>
          <div class="kpi-box">
            <span>متوسط الموثوقية</span>
            <strong :class="scoreClass(recordsSummary.avg_verification_score)">
              {{ recordsSummary.avg_verification_score }}%
            </strong>
          </div>
        </div>

        <div v-if="loadingRecords" class="empty-box">جارٍ تحميل السجل...</div>
        <div v-else-if="!myRecords.length" class="empty-box">لا توجد سجلات حضور في هذا الشهر.</div>
        <div v-else class="table-wrap">
          <table class="att-table">
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>الحالة</th>
                <th>الحضور</th>
                <th>الانصراف</th>
                <th>التأخير</th>
                <th>الاستراحة</th>
                <th>صافي العمل</th>
                <th>طريقة التحقق</th>
                <th>الموثوقية</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="rec in myRecords" :key="rec.id">
                <td><strong>{{ toLocalDateString(rec.work_date) }}</strong></td>
                <td>
                  <div class="status-cell-stack">
                    <span class="status-pill" :class="recordStatusClass(rec.status)">
                      {{ recordStatusLabel(rec.status) }}
                    </span>
                    <span
                      v-if="rec.regularization_status"
                      class="reg-mini-note"
                    >
                      {{ regularizationStatusLabel(rec.regularization_status) }}
                    </span>
                    <button
                      v-if="canRequestRegularizationForRow(rec)"
                      type="button"
                      class="btn-link-reg"
                      @click="openRegularizationModal(rec)"
                    >
                      طلب تسوية الانصراف
                    </button>
                  </div>
                </td>
                <td>{{ formatClockTime(rec.check_in_at) }}</td>
                <td>
                  <span>{{ formatClockTime(rec.check_out_at) }}</span>
                  <div v-if="rec.early_leave_minutes > 0" class="muted-txt" style="font-size: 11px; color: #fca5a5;">
                    انصراف مبكر {{ rec.early_leave_minutes }} د
                  </div>
                  <div v-else-if="rec.overtime_minutes > 0" class="muted-txt" style="font-size: 11px; color: #7dd3fc;">
                    إضافي {{ rec.overtime_minutes }} د {{ rec.overtime_approved ? '✓' : '(قيد الاعتماد)' }}
                  </div>
                </td>
                <td>{{ rec.late_minutes > 0 ? `${rec.late_minutes} د` : '—' }}</td>
                <td>{{ rec.break_minutes > 0 ? formatMinutesAr(rec.break_minutes) : '—' }}</td>
                <td><strong>{{ formatMinutesAr(rec.worked_minutes) }}</strong></td>
                <td>
                  <span class="method-tag">{{ verificationMethodLabel(rec.verification_method) }}</span>
                  <div v-if="rec.check_in_location?.name" class="muted-txt" style="font-size: 11px; margin-top: 2px;">
                    📍 {{ rec.check_in_location.name }}
                  </div>
                </td>
                <td>
                  <span class="score-pill" :class="scoreClass(rec.verification_score)">
                    {{ rec.verification_score }}%
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Registered Devices & WebAuthn Passkey Section -->
      <section class="att-card">
        <div class="section-header">
          <div>
            <h3>أجهزتي المعتمدة وبصمة الأمان</h3>
            <p>الأجهزة المربوطة بحسابك لتسجيل الحضور ومنع انتحال الجلسات.</p>
          </div>
        </div>

        <div v-if="webauthnStatus.messageAr" class="info-banner" :class="webauthnStatus.supported ? 'banner-leave' : 'banner-error'">
          <span>{{ webauthnStatus.messageAr }}</span>
          <a
            v-if="webauthnStatus.reasonCode === 'IP_HOST'"
            :href="localhostSwitchUrl"
            class="switch-host-link"
          >
            فتح عبر localhost
          </a>
        </div>

        <div v-if="webauthnBindError" class="info-banner banner-error">
          <span>{{ webauthnBindError }}</span>
          <button type="button" class="close-mini" @click="webauthnBindError = ''">×</button>
        </div>

        <div v-if="loadingDevices" class="empty-box">جارٍ تحميل الأجهزة...</div>
        <div v-else-if="!myDevices.length" class="empty-box">
          لم يتم ربط أي جهاز بعد. سيتم تسجيل جهازك الحالي تلقائياً عند أول تسجيل حضور.
        </div>
        <div v-else class="devices-grid">
          <article v-for="dev in myDevices" :key="dev.id" class="device-card">
            <div class="device-card-top">
              <div>
                <strong>{{ dev.device_label || 'متصفح غير مسمى' }}</strong>
                <div class="dev-fp" dir="ltr">{{ String(dev.device_fingerprint || '').slice(0, 16) }}...</div>
              </div>
              <span class="status-pill" :class="deviceStatusClass(dev.status)">
                {{ deviceStatusLabel(dev.status) }}
              </span>
            </div>

            <div class="device-meta">
              <span>النظام: {{ dev.platform || '—' }}</span>
              <span>آخر IP: <b dir="ltr">{{ dev.last_ip || '—' }}</b></span>
              <span>
                WebAuthn:
                <b :class="dev.has_webauthn_public_key ? 'text-green' : dev.webauthn_credential_id ? 'text-amber' : 'text-slate'">
                  {{ dev.has_webauthn_public_key ? 'مفعل وموثق' : dev.webauthn_credential_id ? 'يحتاج إعادة ربط' : 'غير مربوط' }}
                </b>
              </span>
            </div>

            <div class="device-actions">
              <button
                v-if="dev.status === 'approved'"
                type="button"
                class="btn-secondary btn-sm"
                :disabled="bindingWebAuthnId === dev.id"
                @click="handleBindWebAuthn(dev)"
              >
                {{
                  bindingWebAuthnId === dev.id
                    ? 'جارٍ الربط...'
                    : dev.has_webauthn_public_key
                      ? 'تحديث البصمة / WebAuthn'
                      : 'ربط بصمة الجهاز (WebAuthn)'
                }}
              </button>
            </div>
          </article>
        </div>
      </section>
    </template>

    <!-- Self-Service Checkout Regularization Modal -->
    <BaseModal
      v-model="regModal.open"
      title="طلب تسوية انصراف منسي"
      subtitle="حدّد وقت انصرافك الفعلي واكتب السبب (مثلاً العمل على برامج تصميم خارج المتصفح)"
      max-width="500px"
    >
      <div v-if="regModal.record" class="reg-modal-body" dir="rtl">
        <div class="reg-summary-box">
          <span>📅 التاريخ: <strong>{{ toLocalDateString(regModal.record.work_date) }}</strong></span>
          <span>• الحضور: <strong>{{ formatClockTime(regModal.record.check_in_at) }}</strong></span>
          <span>• نهاية الشيفت: <strong>{{ shortTime(regModal.record.expected_end_time || statusData?.expected_end_time) }}</strong></span>
        </div>

        <p v-if="(statusData?.forgot_checkout_allowance_remaining ?? 0) > 0" class="reg-allowance-hint">
          💡 لديك <strong>{{ statusData.forgot_checkout_allowance_remaining }}</strong> فرصة متبقية هذا الشهر للاعتماد التلقائي الفوري إذا كان الوقت ضمن نهاية الشيفت أو آخر أثر موثّق.
        </p>

        <div class="reg-field">
          <label for="reg-checkout-input">وقت الانصراف الفعلي *</label>
          <input
            id="reg-checkout-input"
            v-model="regModal.requested_check_out_at"
            type="datetime-local"
            class="att-input"
            :class="{ 'input-error': regModal.errors.requested_check_out_at }"
            @input="regModal.errors.requested_check_out_at = ''"
          />
          <span v-if="regModal.errors.requested_check_out_at" class="field-error">
            {{ regModal.errors.requested_check_out_at }}
          </span>
        </div>

        <div class="reg-field">
          <label for="reg-reason-input">السبب والتوضيح *</label>
          <textarea
            id="reg-reason-input"
            v-model="regModal.regularization_reason"
            rows="3"
            maxlength="500"
            class="att-input"
            :class="{ 'input-error': regModal.errors.regularization_reason }"
            placeholder="مثال: أنهيت التصميم على فوتوشوب الساعة 5:10 م وأغلقت الجهاز دون تسجيل انصراف..."
            @input="regModal.errors.regularization_reason = ''"
          ></textarea>
          <span v-if="regModal.errors.regularization_reason" class="field-error">
            {{ regModal.errors.regularization_reason }}
          </span>
        </div>
      </div>

      <template #footer>
        <button type="button" class="btn-secondary" :disabled="regModal.submitting" @click="regModal.open = false">
          إلغاء
        </button>
        <button type="button" class="btn-primary-glow" :disabled="regModal.submitting" @click="submitRegularizationModal">
          {{ regModal.submitting ? 'جارٍ الإرسال...' : 'إرسال طلب التسوية' }}
        </button>
      </template>
    </BaseModal>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import alertService from '@/services/alertService'
import { useAuthStore } from '@/stores/authStore'
import { can, canAny } from '@/utils/permissions'
import { attendanceApi } from '../api/attendanceApi'
import { useAttendanceMonitor } from '../composables/useAttendanceMonitor'
import { useBrowserNotifications } from '@/modules/subscriptions/composables/useBrowserNotifications'
import {
  captureCurrentPosition,
  formatClockTime,
  formatMinutesAr,
  getDeviceFingerprintPayload,
  getStoredWebAuthnCredentialId,
  getWebAuthnAvailability,
  registerDevicePasskey,
  toLocalDateString,
  verifyDevicePasskey,
} from '../utils/deviceAndGeo'
import {
  extractApiErrors,
  validateBreakNotes,
  validateRegularizationForm,
} from '../validation/attendanceValidator'

const emit = defineEmits(['status-changed'])

const authStore = useAuthStore()
const {
  statusData,
  pendingCheck,
  pendingCheckSecondsLeft,
  isOnBreak,
  needsCheckoutReminder,
  pendingIncompleteRecords,
  nowTickMs,
  isInlineAlertMounted,
  syncMonitorFromStatus,
  respondToActiveCheck,
  playPresenceAlertChime,
} = useAttendanceMonitor()

const { needsPrompt: needsBrowserNotifPrompt, requestPermission } = useBrowserNotifications()

const loadingStatus = ref(true)
const loadingRecords = ref(false)
const loadingDevices = ref(false)
const submittingClock = ref(false)
const respondingCheck = ref(false)
const bindingWebAuthnId = ref(null)
const webauthnBindError = ref('')
const webauthnStatus = ref({ supported: true, platformAvailable: true, reasonCode: 'READY', messageAr: '' })
const localhostSwitchUrl = computed(() => {
  if (typeof window === 'undefined') return 'http://localhost'
  const port = window.location.port ? `:${window.location.port}` : ''
  return `${window.location.protocol}//localhost${port}${window.location.pathname}${window.location.search}`
})
const actionError = ref('')
const challengeInput = ref('')
const challengeError = ref('')
const breakNoteInput = ref('')
const breakNoteError = ref('')

const selectedMonth = ref(new Date().toISOString().slice(0, 7))
const myRecords = ref([])
const recordsSummary = ref({
  present_days: 0,
  late_days: 0,
  total_late_minutes: 0,
  total_early_leave_minutes: 0,
  total_approved_overtime_minutes: 0,
  total_break_minutes: 0,
  total_worked_minutes: 0,
  avg_verification_score: 100,
})
const myDevices = ref([])

const todayRecord = computed(() => statusData.value?.record || null)

const formattedCountdown = computed(() => {
  const sec = pendingCheckSecondsLeft.value
  const m = String(Math.floor(sec / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${m}:${s}`
})

const elapsedShiftDisplay = computed(() => {
  if (!todayRecord.value?.check_in_at) return '—'
  const startMs = new Date(todayRecord.value.check_in_at).getTime()
  const totalMins = Math.max(0, Math.floor((nowTickMs.value - startMs) / 60000))
  return formatMinutesAr(totalMins)
})

watch(
  () => pendingCheck.value?.id,
  () => {
    challengeInput.value = ''
    challengeError.value = ''
  },
  { immediate: true }
)

const fetchMyStatus = async () => {
  loadingStatus.value = true
  try {
    const res = await attendanceApi.getMyStatus()
    const payload = res.data?.data
    syncMonitorFromStatus(payload)
    emit('status-changed', payload)
  } catch (err) {
    alertService.error(err.response?.data?.message || 'تعذر جلب حالة الحضور اليومية.')
  } finally {
    loadingStatus.value = false
  }
}

const fetchMyRecords = async () => {
  loadingRecords.value = true
  try {
    const res = await attendanceApi.getMyRecords({ month: selectedMonth.value })
    const payload = res.data?.data
    myRecords.value = payload?.data || []
    if (payload?.summary) {
      recordsSummary.value = payload.summary
    }
  } catch {
    // Non-blocking
  } finally {
    loadingRecords.value = false
  }
}

const fetchMyDevices = async () => {
  loadingDevices.value = true
  try {
    const res = await attendanceApi.getMyDevices()
    myDevices.value = res.data?.data?.devices || []
  } catch {
    // Non-blocking
  } finally {
    loadingDevices.value = false
  }
}

const extractValidationError = (err, fallback) => {
  return extractApiErrors(err, fallback).message
}

const handleCheckIn = async () => {
  submittingClock.value = true
  actionError.value = ''

  try {
    const deviceInfo = await getDeviceFingerprintPayload()
    const payload = { ...deviceInfo }

    const isOnsite = statusData.value?.work_type !== 'remote'
    const mode = statusData.value?.policy?.onsite_verification_mode || 'either'
    if (isOnsite && mode !== 'ip_only') {
      const geo = await captureCurrentPosition()
      if (geo.ok) {
        payload.lat = geo.lat
        payload.lng = geo.lng
        payload.gps_accuracy_meters = geo.gps_accuracy_meters
      } else if (mode === 'gps_only' || mode === 'both') {
        actionError.value = geo.messageAr
        alertService.error(geo.messageAr)
        return
      }
    }

    const storedCredId = getStoredWebAuthnCredentialId()
    if (!isOnsite && statusData.value?.policy?.require_webauthn_for_remote) {
      const webauthnPayload = await verifyDevicePasskey(
        storedCredId,
        (params) => attendanceApi.getWebAuthnChallenge(params),
        deviceInfo.device_fingerprint
      )
      Object.assign(payload, webauthnPayload)
    } else if (storedCredId) {
      payload.webauthn_credential_id = storedCredId
    }

    const res = await attendanceApi.checkIn(payload)
    alertService.success(res.data?.message || 'تم تسجيل الحضور بنجاح.')
    await Promise.all([fetchMyStatus(), fetchMyRecords(), fetchMyDevices()])
  } catch (err) {
    const msg = extractValidationError(err, 'تعذر إتمام تسجيل الحضور، يرجى التأكد من بيانات التحقق والمحاولة مرة أخرى.')
    actionError.value = msg
    alertService.error(msg)
    await fetchMyDevices()
  } finally {
    submittingClock.value = false
  }
}

const handleStartBreak = async () => {
  const noteErr = validateBreakNotes(breakNoteInput.value)
  if (noteErr) {
    breakNoteError.value = noteErr
    alertService.error(noteErr)
    return
  }

  submittingClock.value = true
  actionError.value = ''
  breakNoteError.value = ''
  try {
    const cleanedNote = breakNoteInput.value.trim() || null
    const res = await attendanceApi.startBreak(cleanedNote)
    breakNoteInput.value = ''
    alertService.success(res.data?.message || 'تم بدء الاستراحة.')
    await fetchMyStatus()
  } catch (err) {
    const parsed = extractApiErrors(err, 'تعذر بدء الاستراحة.')
    if (parsed.fieldErrors.notes) breakNoteError.value = parsed.fieldErrors.notes
    actionError.value = parsed.message
    alertService.error(parsed.message)
  } finally {
    submittingClock.value = false
  }
}

const handleEndBreak = async () => {
  submittingClock.value = true
  actionError.value = ''
  try {
    const res = await attendanceApi.endBreak()
    alertService.success(res.data?.message || 'تم إنهاء الاستراحة.')
    await fetchMyStatus()
  } catch (err) {
    const msg = extractValidationError(err, 'تعذر إنهاء الاستراحة.')
    actionError.value = msg
    alertService.error(msg)
  } finally {
    submittingClock.value = false
  }
}

const handleCheckOut = async () => {
  const confirmed = await alertService.confirm({
    title: 'تأكيد تسجيل الانصراف',
    message: 'هل أنت متأكد من إنهاء شيفت العمل وتسجيل الانصراف الآن؟',
    type: 'warning',
    confirmText: 'نعم، سجل الانصراف',
    cancelText: 'تراجع',
    isDestructive: false,
  })
  if (!confirmed) return

  submittingClock.value = true
  actionError.value = ''
  try {
    const payload = {}
    const isOnsite = statusData.value?.work_type !== 'remote'
    const policy = statusData.value?.policy || {}
    const mode = policy.onsite_verification_mode || 'either'

    if (isOnsite && mode !== 'ip_only') {
      const geo = await captureCurrentPosition(6500)
      if (geo.ok) {
        payload.lat = geo.lat
        payload.lng = geo.lng
        payload.gps_accuracy_meters = geo.gps_accuracy_meters
      } else if (policy.enforce_onsite_location_on_checkout && (mode === 'gps_only' || mode === 'both')) {
        actionError.value = geo.messageAr
        alertService.error(geo.messageAr)
        return
      }
    }

    const res = await attendanceApi.checkOut(payload)
    alertService.success(res.data?.message || 'تم تسجيل الانصراف بنجاح.')
    await Promise.all([fetchMyStatus(), fetchMyRecords()])
  } catch (err) {
    const msg = extractValidationError(err, 'تعذر تسجيل الانصراف.')
    actionError.value = msg
    alertService.error(msg)
  } finally {
    submittingClock.value = false
  }
}

const testPresenceAlertSound = () => {
  const played = playPresenceAlertChime()
  if (played) {
    alertService.success('تم تشغيل نغمة تنبيه التحقق بنجاح 🔊')
  } else {
    alertService.warning('المتصفح لم يسمح بتشغيل الصوت أو الصوت مكتوم.')
  }
}

const enableBrowserNotifications = async () => {
  const result = await requestPermission()
  if (result === 'granted') {
    alertService.success('تم تفعيل إشعارات سطح المكتب لتنبيهات التواجد 🔔')
  }
}

const handleRespondPresence = async () => {
  if (!pendingCheck.value) return
  challengeError.value = ''
  respondingCheck.value = true
  const result = await respondToActiveCheck(challengeInput.value)
  respondingCheck.value = false

  if (result.ok) {
    alertService.success(result.message)
    emit('status-changed', statusData.value)
  } else {
    if (result.fieldError) {
      challengeError.value = result.fieldError
    }
    alertService.error(result.message)
  }
}

const handleBindWebAuthn = async (device) => {
  bindingWebAuthnId.value = device.id
  webauthnBindError.value = ''
  try {
    const keyData = await registerDevicePasskey(
      authStore.user,
      (params) => attendanceApi.getWebAuthnChallenge(params),
      device.device_fingerprint
    )
    await attendanceApi.registerWebAuthn(device.id, keyData)
    alertService.success('تم ربط وتوثيق البصمة / مفتاح الأمان بالجهاز بنجاح.')
    await fetchMyDevices()
  } catch (err) {
    const msg = extractValidationError(err, 'تعذر ربط مفتاح الأمان، يرجى المحاولة مرة أخرى.')
    webauthnBindError.value = msg
    alertService.error(msg)
  } finally {
    bindingWebAuthnId.value = null
  }
}

const shortTime = (val) => (val ? String(val).slice(0, 5) : '—')

const modeLabelAr = (mode) => ({
  both: 'شبكة + GPS معاً',
  either: 'شبكة أو GPS',
  ip_only: 'شبكة الشركة فقط',
  gps_only: 'الموقع GPS فقط',
}[mode] || mode)

const verificationMethodLabel = (method) => ({
  'office_ip+gps': 'شبكة الشركة + GPS',
  office_ip: 'شبكة الشركة',
  office_gps: 'نطاق المقر GPS',
  'remote_webauthn+device': 'جهاز معتمد + WebAuthn',
  remote_device: 'جهاز معتمد (عن بُعد)',
}[method] || (method || '—'))

const recordStatusLabel = (status) => ({
  present: 'حاضر بالموعد',
  late: 'متأخر',
  on_leave: 'إجازة معتمدة',
  half_day_leave: 'نصف يوم إجازة',
  absent: 'غائب',
  incomplete: 'لم يسجل انصراف',
}[status] || status)

const recordStatusClass = (status) => ({
  present: 'pill-green',
  late: 'pill-amber',
  on_leave: 'pill-cyan',
  half_day_leave: 'pill-purple',
  absent: 'pill-red',
  incomplete: 'pill-red',
}[status] || 'pill-slate')

const deviceStatusLabel = (status) => ({
  approved: 'معتمد',
  pending: 'بانتظار الإدارة',
  revoked: 'محظور',
}[status] || status)

const deviceStatusClass = (status) => ({
  approved: 'pill-green',
  pending: 'pill-amber',
  revoked: 'pill-red',
}[status] || 'pill-slate')

const scoreClass = (score) => {
  const s = Number(score ?? 100)
  if (s >= 85) return 'text-green'
  if (s >= 60) return 'text-amber'
  return 'text-red'
}

const regularizationStatusLabel = (status) => ({
  pending: 'طلب تسوية قيد المراجعة',
  approved: 'تمت تسوية الانصراف',
  rejected: 'تم رفض طلب التسوية',
  auto_excused: 'معتمد تلقائياً بالرصيد',
}[status] || status)

const regularizationStatusClass = (status) => ({
  pending: 'pill-amber',
  approved: 'pill-green',
  rejected: 'pill-red',
  auto_excused: 'pill-cyan',
}[status] || 'pill-slate')

const canRequestRegularizationForRow = (rec) => {
  if (!can('attendance.clock') || !rec?.check_in_at || rec?.check_out_at) return false
  if (['approved', 'auto_excused'].includes(rec.regularization_status)) return false
  const workDate = toLocalDateString(rec.work_date)
  const todayStr = statusData.value?.work_date || toLocalDateString(new Date())
  return rec.status === 'incomplete' || (workDate && workDate < todayStr)
}

const regModal = reactive({
  open: false,
  submitting: false,
  record: null,
  requested_check_out_at: '',
  regularization_reason: '',
  errors: {},
})

const buildDefaultShiftEndInput = (rec) => {
  if (rec?.requested_check_out_at) {
    const dt = new Date(rec.requested_check_out_at)
    if (!Number.isNaN(dt.getTime())) {
      const pad = (n) => String(n).padStart(2, '0')
      return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`
    }
  }
  const workDate = toLocalDateString(rec?.work_date)
  const startRaw = String(rec?.expected_start_time || statusData.value?.expected_start_time || '09:00:00').slice(0, 5)
  const endRaw = String(rec?.expected_end_time || statusData.value?.expected_end_time || '17:00:00').slice(0, 5)
  if (!workDate) return ''
  let datePart = workDate
  if (endRaw <= startRaw) {
    const next = new Date(`${workDate}T12:00:00`)
    next.setDate(next.getDate() + 1)
    datePart = next.toISOString().slice(0, 10)
  }
  return `${datePart}T${endRaw}`
}

const openRegularizationModal = (rec) => {
  regModal.record = rec
  regModal.requested_check_out_at = buildDefaultShiftEndInput(rec)
  regModal.regularization_reason = rec?.regularization_reason || ''
  regModal.errors = {}
  regModal.open = true
}

const submitRegularizationModal = async () => {
  if (!regModal.record || regModal.submitting) return

  const check = validateRegularizationForm(regModal, regModal.record)
  if (!check.valid) {
    regModal.errors = check.errors
    alertService.error(Object.values(check.errors)[0])
    return
  }

  regModal.submitting = true
  regModal.errors = {}
  try {
    const res = await attendanceApi.submitRegularization(regModal.record.id, {
      requested_check_out_at: regModal.requested_check_out_at,
      regularization_reason: regModal.regularization_reason.trim(),
    })
    alertService.success(res.data?.message || 'تم إرسال طلب تسوية الانصراف.')
    regModal.open = false
    await Promise.all([fetchMyStatus(), fetchMyRecords()])
  } catch (err) {
    const parsed = extractApiErrors(err, 'تعذر إرسال طلب التسوية.')
    regModal.errors = parsed.fieldErrors || {}
    alertService.error(parsed.message)
  } finally {
    regModal.submitting = false
  }
}

onMounted(async () => {
  isInlineAlertMounted.value = true
  webauthnStatus.value = await getWebAuthnAvailability()
  fetchMyStatus()
  fetchMyRecords()
  fetchMyDevices()
})

onUnmounted(() => {
  isInlineAlertMounted.value = false
})
</script>

<style scoped>
.att-my-tab {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.att-card {
  background: rgba(13, 20, 51, 0.72);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 16px;
  padding: 20px;
}

.loading-box,
.empty-box {
  text-align: center;
  padding: 28px;
  color: #94a3b8;
  font-size: 13.5px;
}

.presence-alert-card {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.18), rgba(15, 23, 42, 0.92));
  border: 1px solid rgba(245, 158, 11, 0.55);
  border-radius: 16px;
  padding: 16px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
}

.presence-badge-row {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #fef3c7;
  font-size: 15px;
}

.pulse-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #f59e0b;
  box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.25);
}

.timer-pill {
  background: rgba(245, 158, 11, 0.25);
  color: #fde68a;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.presence-alert-main p {
  margin: 6px 0 0;
  color: #e2e8f0;
  font-size: 13px;
}

.challenge-svg-box {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.challenge-svg-img {
  height: 54px;
  border-radius: 10px;
  user-select: none;
  pointer-events: none;
}

.attempts-left-hint {
  font-size: 12px;
  color: #fca5a5;
  font-weight: 700;
}

.presence-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.challenge-input {
  width: 135px;
  text-align: center;
  font-weight: 700;
  letter-spacing: 1px;
}

.challenge-input-wrap,
.break-note-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.break-control-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: flex-start;
}

.break-note-input {
  width: 210px;
}

.att-input.input-error {
  border-color: rgba(248, 113, 113, 0.85);
  background: rgba(127, 29, 29, 0.14);
}

.switch-host-link {
  color: #38bdf8;
  font-weight: 800;
  text-decoration: underline;
  white-space: nowrap;
}

.field-error {
  color: #fca5a5;
  font-size: 11.5px;
  font-weight: 600;
}

.hero-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 16px;
}

.chips-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.type-pill,
.meta-pill,
.status-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.meta-pill {
  background: rgba(148, 163, 184, 0.12);
  color: #cbd5e1;
}

.pill-cyan {
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
}

.pill-purple {
  background: rgba(168, 85, 247, 0.18);
  color: #d8b4fe;
}

.pill-green {
  background: rgba(34, 197, 94, 0.16);
  color: #86efac;
}

.pill-amber {
  background: rgba(245, 158, 11, 0.18);
  color: #fcd34d;
}

.pill-red {
  background: rgba(239, 68, 68, 0.18);
  color: #fca5a5;
}

.pill-slate {
  background: rgba(100, 116, 139, 0.2);
  color: #cbd5e1;
}

.hero-identity h3 {
  margin: 0 0 6px;
  font-size: 20px;
  color: #f8fafc;
}

.hero-subline {
  margin: 0;
  color: #94a3b8;
  font-size: 13px;
}

.hero-subline .sep {
  margin: 0 8px;
}

.pending-hint {
  color: #fbbf24;
  margin-inline-start: 4px;
}

.hero-score-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 18px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(135, 155, 230, 0.18);
  border-radius: 14px;
}

.score-label {
  font-size: 11.5px;
  color: #94a3b8;
}

.score-val {
  font-size: 24px;
  font-weight: 800;
}

.info-banner {
  margin-top: 14px;
  padding: 11px 14px;
  border-radius: 10px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
}

.banner-leave {
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.32);
  color: #bae6fd;
}

.banner-error {
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: #fecaca;
}

.close-mini {
  background: transparent;
  border: none;
  color: inherit;
  font-size: 18px;
  cursor: pointer;
}

.today-metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  gap: 12px;
  margin-top: 16px;
}

.metric-tile {
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(135, 155, 230, 0.12);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.metric-tile span {
  font-size: 12px;
  color: #94a3b8;
}

.metric-tile strong {
  font-size: 18px;
  color: #f8fafc;
}

.metric-tile small {
  font-size: 11.5px;
  color: #94a3b8;
}

.hero-actions {
  margin-top: 18px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.muted-state-note {
  color: #94a3b8;
  font-size: 13px;
}

.today-sublists {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid rgba(135, 155, 230, 0.12);
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 14px;
}

.sublist-box h4 {
  margin: 0 0 8px;
  font-size: 13px;
  color: #cbd5e1;
}

.pill-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.sub-chip {
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(135, 155, 230, 0.16);
  padding: 5px 10px;
  border-radius: 8px;
  font-size: 12px;
  color: #e2e8f0;
}

.flags-mini-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.flag-mini-item {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.28);
  color: #fde68a;
  font-size: 12px;
}

.flag-mini-item.resolved {
  background: rgba(34, 197, 94, 0.08);
  border-color: rgba(34, 197, 94, 0.22);
  color: #bbf7d0;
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
  font-size: 17px;
  color: #f8fafc;
}

.section-header p {
  margin: 0;
  font-size: 13px;
  color: #94a3b8;
}

.month-filter {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #cbd5e1;
  font-size: 13px;
}

.att-input {
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 9px;
  padding: 7px 11px;
  color: #f8fafc;
  font-size: 13px;
}

.kpi-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.kpi-box {
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(135, 155, 230, 0.12);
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
  font-size: 12px;
  color: #94a3b8;
  font-weight: 500;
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
  padding: 11px 12px;
  text-align: right;
  border-bottom: 1px solid rgba(135, 155, 230, 0.12);
}

.att-table th {
  color: #94a3b8;
  font-weight: 700;
  font-size: 12px;
}

.att-table td {
  color: #e2e8f0;
}

.method-tag {
  font-size: 12px;
  color: #93c5fd;
}

.score-pill {
  font-weight: 800;
}

.devices-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
}

.device-card {
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(135, 155, 230, 0.15);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.device-card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}

.device-card-top strong {
  color: #f8fafc;
  font-size: 14px;
}

.dev-fp {
  color: #64748b;
  font-size: 11.5px;
  margin-top: 2px;
  font-family: monospace;
}

.device-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: #94a3b8;
}

.device-meta b {
  color: #cbd5e1;
  font-weight: 600;
}

.btn-primary-glow {
  background: linear-gradient(135deg, #0ea5e9, #2563eb);
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 10px 20px;
  font-weight: 700;
  font-size: 13.5px;
  cursor: pointer;
}

.btn-primary-glow:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #e0f2fe;
  border-radius: 10px;
  padding: 9px 16px;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 12px;
}

.btn-amber {
  background: rgba(245, 158, 11, 0.2);
  border: 1px solid rgba(245, 158, 11, 0.45);
  color: #fde68a;
  border-radius: 10px;
  padding: 9px 16px;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.btn-danger-outline {
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #fecaca;
  border-radius: 10px;
  padding: 9px 16px;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.text-green {
  color: #4ade80;
}

.text-amber {
  color: #fbbf24;
}

.text-red {
  color: #f87171;
}

.text-slate {
  color: #94a3b8;
}

.sound-test-pill,
.notif-enable-pill {
  cursor: pointer;
  transition: all 0.16s ease;
}

.sound-test-pill {
  background: rgba(125, 232, 220, 0.12) !important;
  border-color: rgba(125, 232, 220, 0.35) !important;
  color: #7de8dc !important;
}

.sound-test-pill:hover {
  background: rgba(125, 232, 220, 0.22) !important;
}

.notif-enable-pill {
  background: rgba(245, 158, 11, 0.14) !important;
  border-color: rgba(245, 158, 11, 0.38) !important;
  color: #fde68a !important;
}

.notif-enable-pill:hover {
  background: rgba(245, 158, 11, 0.24) !important;
}

.checkout-reminder-banner,
.incomplete-self-banner {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 15px 18px;
  border-radius: 14px;
}

.checkout-reminder-banner {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.16), rgba(217, 119, 6, 0.08));
  border: 1px solid rgba(245, 158, 11, 0.45);
}

.reminder-copy strong {
  color: #fde68a;
  font-size: 0.95rem;
}

.reminder-copy p {
  margin: 4px 0 0;
  color: #cbd5e1;
  font-size: 0.83rem;
}

.incomplete-self-banner {
  background: linear-gradient(135deg, rgba(239, 68, 68, 0.12), rgba(245, 158, 11, 0.08));
  border: 1px solid rgba(248, 113, 113, 0.35);
}

.inc-self-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.inc-self-head strong {
  color: #fecaca;
  font-size: 0.95rem;
}

.inc-self-head p {
  margin: 4px 0 0;
  color: #cbd5e1;
  font-size: 0.82rem;
}

.allowance-chip {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #7dd3fc;
  font-size: 0.78rem;
  font-weight: 600;
}

.inc-self-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.inc-self-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.inc-self-info {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 0.84rem;
  color: #cbd5e1;
}

.btn-primary-sm {
  border: none;
  border-radius: 9px;
  padding: 7px 14px;
  background: linear-gradient(135deg, #38bdf8, #6366f1);
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.status-cell-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.reg-mini-note {
  font-size: 0.72rem;
  color: #94a3b8;
}

.btn-link-reg {
  border: none;
  background: transparent;
  padding: 0;
  color: #38bdf8;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  text-decoration: underline;
}

.reg-modal-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reg-summary-box {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.16);
  font-size: 0.82rem;
  color: #cbd5e1;
}

.reg-allowance-hint {
  margin: 0;
  padding: 9px 12px;
  border-radius: 10px;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.28);
  color: #a7f3d0;
  font-size: 0.8rem;
}

.reg-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.reg-field label {
  font-size: 0.8rem;
  font-weight: 700;
  color: #cbd5e1;
}
</style>
