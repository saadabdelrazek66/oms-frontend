<template>
  <div class="att-settings-tab" dir="rtl">
    <div v-if="loading" class="att-card loading-box">جارٍ تحميل إعدادات سياسة الحضور...</div>

    <form v-else class="settings-form" novalidate @submit.prevent="handleSave">
      <!-- 1. Onsite Network IP & GPS Geofence Policy -->
      <section class="att-card">
        <div class="section-header">
          <div>
            <h3>سياسة الحضور من مقر الشركة (الشبكة والموقع الجغرافي)</h3>
            <p>تحكم كامل بطريقة إثبات تواجد موظفي المقر داخل الشركة عبر شبكة الإنترنت الرسمية ونطاق الـ GPS.</p>
          </div>
        </div>

        <div class="form-grid">
          <div class="field-box">
            <label for="office-name">اسم المقر / الفرع</label>
            <input
              id="office-name"
              v-model="form.office_name"
              type="text"
              class="att-input"
              :class="{ 'input-error': fieldErrors.office_name }"
              @input="clearError('office_name')"
            />
            <span v-if="fieldErrors.office_name" class="field-error">{{ fieldErrors.office_name }}</span>
          </div>

          <div class="field-box">
            <label for="verification-mode">وضع التحقق لموظفي المقر</label>
            <select
              id="verification-mode"
              v-model="form.onsite_verification_mode"
              class="att-input"
              :class="{ 'input-error': fieldErrors.onsite_verification_mode }"
              @change="clearError('onsite_verification_mode', 'allowed_office_ips', 'office_latitude')"
            >
              <option value="either">شبكة نت الشركة أو GPS (مرونة تلقائية - موصى به)</option>
              <option value="both">شبكة نت الشركة + GPS معاً (أعلى أمان)</option>
              <option value="ip_only">شبكة نت الشركة فقط (IP Whitelist)</option>
              <option value="gps_only">الموقع الجغرافي للمقر فقط (GPS)</option>
            </select>
            <span v-if="fieldErrors.onsite_verification_mode" class="field-error">{{ fieldErrors.onsite_verification_mode }}</span>
          </div>

          <div class="field-box">
            <label for="grace-minutes">فترة السماح للتأخير (بالدقائق)</label>
            <input
              id="grace-minutes"
              v-model.number="form.grace_minutes"
              type="number"
              class="att-input"
              :class="{ 'input-error': fieldErrors.grace_minutes }"
              @input="clearError('grace_minutes')"
            />
            <span v-if="fieldErrors.grace_minutes" class="field-error">{{ fieldErrors.grace_minutes }}</span>
          </div>

          <div class="field-box">
            <label for="early-leave-grace">فترة السماح للانصراف المبكر (دقيقة)</label>
            <input
              id="early-leave-grace"
              v-model.number="form.early_leave_grace_minutes"
              type="number"
              min="0"
              max="120"
              class="att-input"
              :class="{ 'input-error': fieldErrors.early_leave_grace_minutes }"
              @input="clearError('early_leave_grace_minutes')"
            />
            <span v-if="fieldErrors.early_leave_grace_minutes" class="field-error">{{ fieldErrors.early_leave_grace_minutes }}</span>
          </div>

          <div class="field-box">
            <label for="max-break-minutes">الحد اليومي للاستراحة (دقيقة، 0 = بلا حد)</label>
            <input
              id="max-break-minutes"
              v-model.number="form.max_break_minutes_per_day"
              type="number"
              min="0"
              max="240"
              class="att-input"
              :class="{ 'input-error': fieldErrors.max_break_minutes_per_day }"
              @input="clearError('max_break_minutes_per_day')"
            />
            <span v-if="fieldErrors.max_break_minutes_per_day" class="field-error">{{ fieldErrors.max_break_minutes_per_day }}</span>
          </div>

          <div class="field-box">
            <label for="overtime-threshold">حد بدء احتساب الإضافي بعد الشيفت (دقيقة)</label>
            <input
              id="overtime-threshold"
              v-model.number="form.overtime_threshold_minutes"
              type="number"
              min="0"
              max="180"
              class="att-input"
              :class="{ 'input-error': fieldErrors.overtime_threshold_minutes }"
              @input="clearError('overtime_threshold_minutes')"
            />
            <span v-if="fieldErrors.overtime_threshold_minutes" class="field-error">{{ fieldErrors.overtime_threshold_minutes }}</span>
          </div>

          <div class="field-box">
            <label for="auto-close-hours">إغلاق الشيفت المنسي تلقائياً بعد (ساعة)</label>
            <input
              id="auto-close-hours"
              v-model.number="form.auto_close_incomplete_after_hours"
              type="number"
              class="att-input"
              :class="{ 'input-error': fieldErrors.auto_close_incomplete_after_hours }"
              @input="clearError('auto_close_incomplete_after_hours')"
            />
            <span v-if="fieldErrors.auto_close_incomplete_after_hours" class="field-error">
              {{ fieldErrors.auto_close_incomplete_after_hours }}
            </span>
          </div>

          <div class="field-box">
            <label for="forgot-allowance">رصيد السماح الشهري لنسيان الانصراف (0 = مراجعة إدارية دائماً)</label>
            <input
              id="forgot-allowance"
              v-model.number="form.monthly_forgot_checkout_allowance"
              type="number"
              min="0"
              max="10"
              class="att-input"
              :class="{ 'input-error': fieldErrors.monthly_forgot_checkout_allowance }"
              @input="clearError('monthly_forgot_checkout_allowance')"
            />
            <span v-if="fieldErrors.monthly_forgot_checkout_allowance" class="field-error">
              {{ fieldErrors.monthly_forgot_checkout_allowance }}
            </span>
          </div>

          <div class="field-box">
            <label for="reminder-delay">مهلة تذكير الموظف بعد انتهاء الشيفت (دقيقة)</label>
            <input
              id="reminder-delay"
              v-model.number="form.checkout_reminder_delay_minutes"
              type="number"
              min="5"
              max="180"
              :disabled="!form.checkout_reminder_enabled"
              class="att-input"
              :class="{ 'input-error': fieldErrors.checkout_reminder_delay_minutes }"
              @input="clearError('checkout_reminder_delay_minutes')"
            />
            <span v-if="fieldErrors.checkout_reminder_delay_minutes" class="field-error">
              {{ fieldErrors.checkout_reminder_delay_minutes }}
            </span>
          </div>

          <div class="field-box" style="justify-content: flex-end;">
            <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; padding: 8px 0;">
              <input v-model="form.checkout_reminder_enabled" type="checkbox" />
              <span>تفعيل التذكير التلقائي بتسجيل الانصراف بعد نهاية الدوام</span>
            </label>
          </div>
        </div>

        <!-- Allowed Office IPs -->
        <div class="subblock">
          <div class="subblock-head">
            <div>
              <h4>عناوين شبكة الشركة المعتمدة (IP / CIDR)</h4>
              <p>أضف الـ IP الثابت لراوتر الشركة أو نطاق الشبكة الداخلية (مثال: <code dir="ltr">41.33.10.5</code> أو <code dir="ltr">192.168.1.0/24</code>).</p>
            </div>
            <button
              v-if="detectedClientIp"
              type="button"
              class="btn-secondary btn-sm"
              @click="addDetectedIp"
            >
              إضافة الـ IP الحالي الآن ({{ detectedClientIp }})
            </button>
          </div>

          <div class="ip-add-row">
            <input
              v-model="newIpInput"
              type="text"
              dir="ltr"
              class="att-input grow"
              :class="{ 'input-error': ipInputError || fieldErrors.allowed_office_ips }"
              placeholder="مثال: 41.33.100.12 أو 192.168.1.0/24"
              @input="ipInputError = ''; clearError('allowed_office_ips')"
              @keydown.enter.prevent="addCustomIp"
            />
            <button type="button" class="btn-secondary" @click="addCustomIp">إضافة IP</button>
          </div>
          <span v-if="ipInputError" class="field-error">{{ ipInputError }}</span>
          <span v-else-if="fieldErrors.allowed_office_ips" class="field-error">{{ fieldErrors.allowed_office_ips }}</span>

          <div v-if="form.allowed_office_ips.length" class="ip-chips">
            <span v-for="(ip, idx) in form.allowed_office_ips" :key="ip" class="ip-chip">
              <b dir="ltr">{{ ip }}</b>
              <button type="button" @click="removeIp(idx)" title="إزالة">×</button>
            </span>
          </div>
          <p v-else class="hint-text">لم تُضف أي عناوين IP بعد.</p>
        </div>

        <!-- GPS Geofence -->
        <div class="subblock">
          <div class="subblock-head">
            <div>
              <h4>نطاق الموقع الجغرافي للمقر (GPS Geofence)</h4>
              <p>يُستخدم لقياس مسافة الموظف بالمتر عن المقر ومنع القفز الجغرافي.</p>
            </div>
            <button type="button" class="btn-secondary btn-sm" :disabled="capturingGps" @click="captureOfficeGps">
              {{ capturingGps ? 'جارٍ تحديد الإحداثيات...' : 'التقاط إحداثيات موقعي الحالي' }}
            </button>
          </div>

          <div class="form-grid">
            <div class="field-box">
              <label>خط العرض (Latitude)</label>
              <input
                v-model="form.office_latitude"
                type="number"
                step="0.0000001"
                dir="ltr"
                class="att-input"
                :class="{ 'input-error': fieldErrors.office_latitude }"
                @input="clearError('office_latitude', 'onsite_verification_mode')"
              />
              <span v-if="fieldErrors.office_latitude" class="field-error">{{ fieldErrors.office_latitude }}</span>
            </div>

            <div class="field-box">
              <label>خط الطول (Longitude)</label>
              <input
                v-model="form.office_longitude"
                type="number"
                step="0.0000001"
                dir="ltr"
                class="att-input"
                :class="{ 'input-error': fieldErrors.office_longitude }"
                @input="clearError('office_longitude', 'onsite_verification_mode')"
              />
              <span v-if="fieldErrors.office_longitude" class="field-error">{{ fieldErrors.office_longitude }}</span>
            </div>

            <div class="field-box">
              <label>نصف القطر المسموح (متر)</label>
              <input
                v-model.number="form.office_radius_meters"
                type="number"
                class="att-input"
                :class="{ 'input-error': fieldErrors.office_radius_meters }"
                @input="clearError('office_radius_meters')"
              />
              <span v-if="fieldErrors.office_radius_meters" class="field-error">{{ fieldErrors.office_radius_meters }}</span>
            </div>

            <div class="field-box">
              <label>أقصى دقة GPS مقبولة (متر)</label>
              <input
                v-model.number="form.max_gps_accuracy_meters"
                type="number"
                class="att-input"
                :class="{ 'input-error': fieldErrors.max_gps_accuracy_meters }"
                @input="clearError('max_gps_accuracy_meters')"
              />
              <span v-if="fieldErrors.max_gps_accuracy_meters" class="field-error">{{ fieldErrors.max_gps_accuracy_meters }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. Anti-Fraud Device Binding & Remote Validation -->
      <section class="att-card">
        <div class="section-header">
          <div>
            <h3>قواعد الأمان، ربط الأجهزة، والتحقق القوي للعمل عن بُعد</h3>
            <p>ضبط قيود بصمة الجهاز، نبضات النشاط الفعلي، وتحديات تأكيد التواجد العشوائية.</p>
          </div>
        </div>

        <div class="toggles-grid">
          <label class="toggle-card">
            <input v-model="form.require_device_binding" type="checkbox" />
            <div>
              <strong>ربط الحضور بالأجهزة المعتمدة فقط</strong>
              <small>منع تسجيل الحضور من أي جهاز جديد قبل اعتماده من الإدارة.</small>
            </div>
          </label>

          <label class="toggle-card">
            <input v-model="form.enforce_onsite_location_on_checkout" type="checkbox" />
            <div>
              <strong>إلزام موظفي المقر بالتحقق الجغرافي/الشبكي عند الانصراف</strong>
              <small>منع تسجيل الانصراف لموظف المقر من خارج شبكة الشركة أو نطاق الفروع، وتسجيل مخالفة فورية.</small>
            </div>
          </label>

          <label class="toggle-card">
            <input v-model="form.auto_approve_first_device" type="checkbox" />
            <div>
              <strong>اعتماد أول جهاز للموظف تلقائياً</strong>
              <small>تسجيل واعتماد الجهاز الأول مباشرة، بينما يتطلب أي جهاز ثانٍ موافقة المدير.</small>
            </div>
          </label>

          <label class="toggle-card">
            <input v-model="form.require_webauthn_for_remote" type="checkbox" />
            <div>
              <strong>إلزام موظفي الريموت بالبصمة / WebAuthn</strong>
              <small>طلب تحقق Windows Hello / TouchID / مفتاح الأمان عند الحضور والرد على التواجد.</small>
            </div>
          </label>

          <label class="toggle-card">
            <input
              v-model="form.remote_presence_checks_enabled"
              type="checkbox"
              @change="clearError('remote_presence_checks_count')"
            />
            <div>
              <strong>تفعيل تنبيهات التواجد العشوائية للريموت</strong>
              <small>إرسال طلبات تحقق مفاجئة أثناء الشيفت للتأكد من وجود الموظف أمام الجهاز.</small>
            </div>
          </label>
        </div>

        <div class="form-grid" style="margin-top: 14px;">
          <div class="field-box">
            <label>فترة إرسال نبضة النشاط (بالثواني)</label>
            <input
              v-model.number="form.heartbeat_interval_seconds"
              type="number"
              class="att-input"
              :class="{ 'input-error': fieldErrors.heartbeat_interval_seconds }"
              @input="clearError('heartbeat_interval_seconds')"
            />
            <span v-if="fieldErrors.heartbeat_interval_seconds" class="field-error">
              {{ fieldErrors.heartbeat_interval_seconds }}
            </span>
          </div>

          <div class="field-box">
            <label>الحد الأقصى لتحديات التواجد باليوم</label>
            <input
              v-model.number="form.remote_presence_checks_count"
              type="number"
              class="att-input"
              :class="{ 'input-error': fieldErrors.remote_presence_checks_count }"
              @input="clearError('remote_presence_checks_count')"
            />
            <span v-if="fieldErrors.remote_presence_checks_count" class="field-error">
              {{ fieldErrors.remote_presence_checks_count }}
            </span>
          </div>

          <div class="field-box">
            <label>مهلة الرد على تحدي التواجد (دقيقة)</label>
            <input
              v-model.number="form.presence_check_timeout_minutes"
              type="number"
              class="att-input"
              :class="{ 'input-error': fieldErrors.presence_check_timeout_minutes }"
              @input="clearError('presence_check_timeout_minutes')"
            />
            <span v-if="fieldErrors.presence_check_timeout_minutes" class="field-error">
              {{ fieldErrors.presence_check_timeout_minutes }}
            </span>
          </div>
        </div>

        <div class="subblock" style="margin-top: 16px;">
          <div class="subblock-head">
            <div>
              <h4>قواعد الجزاءات والخصم التلقائي في مسير الرواتب</h4>
              <p>تُستخدم لحساب الخصم المقترح في كشف المرتبات (الغياب بدون إذن والتأخير/الانصراف المبكر غير المعفى).</p>
            </div>
            <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
              <input v-model="form.late_deduction_enabled" type="checkbox" />
              <span>تفعيل احتساب خصم دقائق التأخير والانصراف المبكر</span>
            </label>
          </div>

          <div class="form-grid">
            <div class="field-box">
              <label for="abs-factor">معامل خصم يوم الغياب بدون إذن (أيام)</label>
              <input
                id="abs-factor"
                v-model.number="form.unexcused_absence_deduction_days"
                type="number"
                step="0.25"
                min="0"
                max="3"
                class="att-input"
                :class="{ 'input-error': fieldErrors.unexcused_absence_deduction_days }"
                @input="clearError('unexcused_absence_deduction_days')"
              />
              <span v-if="fieldErrors.unexcused_absence_deduction_days" class="field-error">{{ fieldErrors.unexcused_absence_deduction_days }}</span>
            </div>

            <div class="field-box">
              <label for="late-free">رصيد التأخير المجاني شهرياً (دقيقة)</label>
              <input
                id="late-free"
                v-model.number="form.late_monthly_free_minutes"
                type="number"
                min="0"
                max="600"
                :disabled="!form.late_deduction_enabled"
                class="att-input"
                :class="{ 'input-error': fieldErrors.late_monthly_free_minutes }"
                @input="clearError('late_monthly_free_minutes')"
              />
              <span v-if="fieldErrors.late_monthly_free_minutes" class="field-error">{{ fieldErrors.late_monthly_free_minutes }}</span>
            </div>

            <div class="field-box">
              <label for="late-unit-min">كل كم دقيقة تأخير تُحسب وحدة خصم</label>
              <input
                id="late-unit-min"
                v-model.number="form.late_minutes_per_deduction_unit"
                type="number"
                min="5"
                max="480"
                :disabled="!form.late_deduction_enabled"
                class="att-input"
                :class="{ 'input-error': fieldErrors.late_minutes_per_deduction_unit }"
                @input="clearError('late_minutes_per_deduction_unit')"
              />
              <span v-if="fieldErrors.late_minutes_per_deduction_unit" class="field-error">{{ fieldErrors.late_minutes_per_deduction_unit }}</span>
            </div>

            <div class="field-box">
              <label for="late-unit-hrs">عدد ساعات الأجر المخصومة لكل وحدة</label>
              <input
                id="late-unit-hrs"
                v-model.number="form.late_deduction_unit_hours"
                type="number"
                step="0.25"
                min="0"
                max="8"
                :disabled="!form.late_deduction_enabled"
                class="att-input"
                :class="{ 'input-error': fieldErrors.late_deduction_unit_hours }"
                @input="clearError('late_deduction_unit_hours')"
              />
              <span v-if="fieldErrors.late_deduction_unit_hours" class="field-error">{{ fieldErrors.late_deduction_unit_hours }}</span>
            </div>
          </div>
        </div>

        <div v-if="formError" class="info-banner banner-error">
          <span>{{ formError }}</span>
        </div>

        <div class="save-bar">
          <button type="submit" class="btn-primary-glow" :disabled="saving">
            {{ saving ? 'جارٍ حفظ الإعدادات...' : 'حفظ سياسة الحضور' }}
          </button>
        </div>
      </section>
    </form>

    <!-- 3. Multi-Branch Geofencing Management -->
    <section v-if="!loading" class="att-card branches-section">
      <div class="subblock-head">
        <div>
          <h3>الفروع والمقرات الإضافية (Multi-Branch Geofencing)</h3>
          <p>إضافة فروع أو مقرات بديلة بشبكات IP ونطاق GPS مستقل ليتم قبول حضور وانصراف موظفي المقر من أي فرع مفعّل.</p>
        </div>
        <button type="button" class="btn-secondary btn-sm" @click="openNewBranchForm">
          + إضافة فرع جديد
        </button>
      </div>

      <div v-if="branchFormOpen" class="branch-editor-card">
        <div class="subblock-head" style="margin-bottom: 12px;">
          <h4>{{ branchForm.id ? 'تعديل بيانات الفرع' : 'إضافة فرع / مقر جديد' }}</h4>
          <button type="button" class="btn-secondary btn-sm" @click="closeBranchForm">إغلاق</button>
        </div>

        <div class="form-grid">
          <div class="field-box">
            <label>اسم الفرع / المقر *</label>
            <input
              v-model="branchForm.name"
              type="text"
              class="att-input"
              :class="{ 'input-error': branchErrors.name }"
              placeholder="مثال: فرع المهندسين"
              @input="delete branchErrors.name"
            />
            <span v-if="branchErrors.name" class="field-error">{{ branchErrors.name }}</span>
          </div>

          <div class="field-box">
            <label>كود الفرع (اختياري)</label>
            <input
              v-model="branchForm.code"
              type="text"
              dir="ltr"
              class="att-input"
              :class="{ 'input-error': branchErrors.code }"
              placeholder="مثال: BR-GIZA"
              @input="delete branchErrors.code"
            />
            <span v-if="branchErrors.code" class="field-error">{{ branchErrors.code }}</span>
          </div>

          <div class="field-box">
            <label>نصف القطر المسموح (متر) *</label>
            <input
              v-model.number="branchForm.radius_meters"
              type="number"
              class="att-input"
              :class="{ 'input-error': branchErrors.radius_meters }"
              @input="delete branchErrors.radius_meters"
            />
            <span v-if="branchErrors.radius_meters" class="field-error">{{ branchErrors.radius_meters }}</span>
          </div>

          <div class="field-box" style="justify-content: flex-end;">
            <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; padding: 8px 0;">
              <input v-model="branchForm.is_active" type="checkbox" />
              <span>فرع مفعّل ويُقبل التسجيل منه</span>
            </label>
          </div>
        </div>

        <div class="subblock" style="margin-top: 14px;">
          <div class="subblock-head">
            <h4>إحداثيات الموقع الجغرافي (GPS)</h4>
            <button type="button" class="btn-secondary btn-sm" :disabled="capturingBranchGps" @click="captureBranchGps">
              {{ capturingBranchGps ? 'جارٍ الالتقاط...' : 'التقاط موقعي الحالي' }}
            </button>
          </div>
          <div class="form-grid">
            <div class="field-box">
              <label>خط العرض (Latitude)</label>
              <input
                v-model="branchForm.latitude"
                type="number"
                step="0.0000001"
                dir="ltr"
                class="att-input"
                :class="{ 'input-error': branchErrors.latitude }"
                @input="delete branchErrors.latitude; delete branchErrors.allowed_ips"
              />
              <span v-if="branchErrors.latitude" class="field-error">{{ branchErrors.latitude }}</span>
            </div>
            <div class="field-box">
              <label>خط الطول (Longitude)</label>
              <input
                v-model="branchForm.longitude"
                type="number"
                step="0.0000001"
                dir="ltr"
                class="att-input"
                :class="{ 'input-error': branchErrors.longitude }"
                @input="delete branchErrors.longitude; delete branchErrors.allowed_ips"
              />
              <span v-if="branchErrors.longitude" class="field-error">{{ branchErrors.longitude }}</span>
            </div>
          </div>
        </div>

        <div class="subblock" style="margin-top: 14px;">
          <div class="subblock-head">
            <h4>عناوين IP / CIDR للفرع</h4>
            <button v-if="detectedClientIp" type="button" class="btn-secondary btn-sm" @click="addDetectedIpToBranch">
              إضافة الـ IP الحالي ({{ detectedClientIp }})
            </button>
          </div>
          <div class="ip-add-row">
            <input
              v-model="newBranchIp"
              type="text"
              dir="ltr"
              class="att-input grow"
              :class="{ 'input-error': branchIpError || branchErrors.allowed_ips }"
              placeholder="مثال: 102.44.10.20 أو 10.20.0.0/24"
              @input="branchIpError = ''; delete branchErrors.allowed_ips"
              @keydown.enter.prevent="addBranchIp"
            />
            <button type="button" class="btn-secondary" @click="addBranchIp">إضافة IP</button>
          </div>
          <span v-if="branchIpError" class="field-error">{{ branchIpError }}</span>
          <span v-else-if="branchErrors.allowed_ips" class="field-error">{{ branchErrors.allowed_ips }}</span>

          <div v-if="branchForm.allowed_ips.length" class="ip-chips">
            <span v-for="(ip, idx) in branchForm.allowed_ips" :key="ip" class="ip-chip">
              <b dir="ltr">{{ ip }}</b>
              <button type="button" @click="branchForm.allowed_ips.splice(idx, 1)">×</button>
            </span>
          </div>
        </div>

        <div class="save-bar">
          <button type="button" class="btn-primary-glow" :disabled="savingBranch" @click="saveBranch">
            {{ savingBranch ? 'جارٍ الحفظ...' : (branchForm.id ? 'تحديث الفرع' : 'حفظ الفرع') }}
          </button>
        </div>
      </div>

      <div v-if="!locations.length" class="hint-text">
        لا توجد فروع إضافية مسجلة بعد. يعتمد الموظفون حالياً على إعدادات المقر الرئيسي أعلاه فقط.
      </div>
      <div v-else class="branches-grid">
        <article v-for="loc in locations" :key="loc.id" class="branch-card">
          <div class="branch-card-head">
            <div>
              <strong>{{ loc.name }}</strong>
              <span v-if="loc.code" class="branch-code" dir="ltr">{{ loc.code }}</span>
            </div>
            <span class="status-pill" :class="loc.is_active ? 'pill-active' : 'pill-inactive'">
              {{ loc.is_active ? 'مفعّل' : 'متوقف' }}
            </span>
          </div>
          <div class="branch-meta">
            <span>النطاق: <strong>{{ loc.radius_meters }} م</strong></span>
            <span v-if="loc.latitude !== null && loc.longitude !== null" dir="ltr">
              GPS: {{ Number(loc.latitude).toFixed(5) }}, {{ Number(loc.longitude).toFixed(5) }}
            </span>
            <span v-if="(loc.allowed_ips || []).length" dir="ltr">
              IPs: {{ loc.allowed_ips.join('، ') }}
            </span>
          </div>
          <div class="branch-actions">
            <button type="button" class="btn-secondary btn-sm" @click="editBranch(loc)">تعديل</button>
            <button type="button" class="btn-danger-sm" @click="deleteBranch(loc)">حذف</button>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import alertService from '@/services/alertService'
import { attendanceApi } from '../api/attendanceApi'
import { captureCurrentPosition } from '../utils/deviceAndGeo'
import {
  extractApiErrors,
  isValidIpRule,
  validateLocationForm,
  validatePolicyForm,
} from '../validation/attendanceValidator'

const loading = ref(true)
const saving = ref(false)
const capturingGps = ref(false)
const formError = ref('')
const ipInputError = ref('')
const detectedClientIp = ref('')
const newIpInput = ref('')
const fieldErrors = reactive({})

const form = reactive({
  office_name: 'المقر الرئيسي للشركة',
  office_latitude: null,
  office_longitude: null,
  office_radius_meters: 150,
  max_gps_accuracy_meters: 250,
  allowed_office_ips: [],
  onsite_verification_mode: 'either',
  enforce_onsite_location_on_checkout: false,
  grace_minutes: 15,
  early_leave_grace_minutes: 10,
  max_break_minutes_per_day: 60,
  overtime_threshold_minutes: 15,
  unexcused_absence_deduction_days: 1,
  late_deduction_enabled: false,
  late_monthly_free_minutes: 45,
  late_minutes_per_deduction_unit: 60,
  late_deduction_unit_hours: 1,
  require_device_binding: true,
  auto_approve_first_device: true,
  require_webauthn_for_remote: false,
  heartbeat_interval_seconds: 300,
  remote_presence_checks_enabled: true,
  remote_presence_checks_count: 2,
  presence_check_timeout_minutes: 10,
  auto_close_incomplete_after_hours: 14,
  monthly_forgot_checkout_allowance: 2,
  checkout_reminder_enabled: true,
  checkout_reminder_delay_minutes: 20,
})

const clearError = (...keys) => {
  keys.forEach((k) => {
    delete fieldErrors[k]
  })
  formError.value = ''
}

const resetErrors = () => {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k])
  formError.value = ''
  ipInputError.value = ''
}

const applyPolicy = (p) => {
  if (!p) return
  form.office_name = p.office_name ?? form.office_name
  form.office_latitude = p.office_latitude ?? null
  form.office_longitude = p.office_longitude ?? null
  form.office_radius_meters = Number(p.office_radius_meters ?? 150)
  form.max_gps_accuracy_meters = Number(p.max_gps_accuracy_meters ?? 250)
  form.allowed_office_ips = Array.isArray(p.allowed_office_ips) ? [...p.allowed_office_ips] : []
  form.onsite_verification_mode = p.onsite_verification_mode || 'either'
  form.enforce_onsite_location_on_checkout = Boolean(p.enforce_onsite_location_on_checkout)
  form.grace_minutes = Number(p.grace_minutes ?? 15)
  form.early_leave_grace_minutes = Number(p.early_leave_grace_minutes ?? 10)
  form.max_break_minutes_per_day = Number(p.max_break_minutes_per_day ?? 60)
  form.overtime_threshold_minutes = Number(p.overtime_threshold_minutes ?? 15)
  form.unexcused_absence_deduction_days = Number(p.unexcused_absence_deduction_days ?? 1)
  form.late_deduction_enabled = Boolean(p.late_deduction_enabled)
  form.late_monthly_free_minutes = Number(p.late_monthly_free_minutes ?? 45)
  form.late_minutes_per_deduction_unit = Number(p.late_minutes_per_deduction_unit ?? 60)
  form.late_deduction_unit_hours = Number(p.late_deduction_unit_hours ?? 1)
  form.require_device_binding = Boolean(p.require_device_binding)
  form.auto_approve_first_device = Boolean(p.auto_approve_first_device)
  form.require_webauthn_for_remote = Boolean(p.require_webauthn_for_remote)
  form.heartbeat_interval_seconds = Number(p.heartbeat_interval_seconds ?? 300)
  form.remote_presence_checks_enabled = Boolean(p.remote_presence_checks_enabled)
  form.remote_presence_checks_count = Number(p.remote_presence_checks_count ?? 2)
  form.presence_check_timeout_minutes = Number(p.presence_check_timeout_minutes ?? 10)
  form.auto_close_incomplete_after_hours = Number(p.auto_close_incomplete_after_hours ?? 14)
  form.monthly_forgot_checkout_allowance = Number(p.monthly_forgot_checkout_allowance ?? 2)
  form.checkout_reminder_enabled = Boolean(p.checkout_reminder_enabled ?? true)
  form.checkout_reminder_delay_minutes = Number(p.checkout_reminder_delay_minutes ?? 20)
}

const fetchPolicy = async () => {
  loading.value = true
  try {
    const res = await attendanceApi.getPolicy()
    const payload = res.data?.data
    detectedClientIp.value = payload?.detected_client_ip || ''
    applyPolicy(payload?.policy)
    locations.value = Array.isArray(payload?.locations) ? payload.locations : []
  } catch (err) {
    alertService.error(extractApiErrors(err, 'تعذر تحميل إعدادات السياسة.').message)
  } finally {
    loading.value = false
  }
}

const locations = ref([])
const branchFormOpen = ref(false)
const savingBranch = ref(false)
const capturingBranchGps = ref(false)
const newBranchIp = ref('')
const branchIpError = ref('')
const branchErrors = reactive({})

const branchForm = reactive({
  id: null,
  name: '',
  code: '',
  latitude: null,
  longitude: null,
  radius_meters: 150,
  allowed_ips: [],
  is_active: true,
})

const resetBranchForm = () => {
  branchForm.id = null
  branchForm.name = ''
  branchForm.code = ''
  branchForm.latitude = null
  branchForm.longitude = null
  branchForm.radius_meters = 150
  branchForm.allowed_ips = []
  branchForm.is_active = true
  newBranchIp.value = ''
  branchIpError.value = ''
  Object.keys(branchErrors).forEach((k) => delete branchErrors[k])
}

const openNewBranchForm = () => {
  resetBranchForm()
  branchFormOpen.value = true
}

const editBranch = (loc) => {
  resetBranchForm()
  branchForm.id = loc.id
  branchForm.name = loc.name || ''
  branchForm.code = loc.code || ''
  branchForm.latitude = loc.latitude ?? null
  branchForm.longitude = loc.longitude ?? null
  branchForm.radius_meters = Number(loc.radius_meters ?? 150)
  branchForm.allowed_ips = Array.isArray(loc.allowed_ips) ? [...loc.allowed_ips] : []
  branchForm.is_active = Boolean(loc.is_active ?? true)
  branchFormOpen.value = true
}

const closeBranchForm = () => {
  branchFormOpen.value = false
  resetBranchForm()
}

const addBranchIp = () => {
  const ip = newBranchIp.value.trim()
  if (!ip) {
    branchIpError.value = 'أدخل عنوان IP أو نطاق CIDR أولاً.'
    return
  }
  if (!isValidIpRule(ip)) {
    branchIpError.value = 'صيغة الـ IP غير صالحة.'
    return
  }
  if (branchForm.allowed_ips.includes(ip)) {
    branchIpError.value = 'هذا العنوان مضاف بالفعل.'
    return
  }
  branchForm.allowed_ips.push(ip)
  newBranchIp.value = ''
  branchIpError.value = ''
  delete branchErrors.allowed_ips
}

const addDetectedIpToBranch = () => {
  const ip = detectedClientIp.value.trim()
  if (!ip || !isValidIpRule(ip)) return
  if (!branchForm.allowed_ips.includes(ip)) {
    branchForm.allowed_ips.push(ip)
    delete branchErrors.allowed_ips
  }
}

const captureBranchGps = async () => {
  capturingBranchGps.value = true
  try {
    const geo = await captureCurrentPosition()
    if (!geo.ok) {
      alertService.error(geo.messageAr)
      return
    }
    branchForm.latitude = geo.lat
    branchForm.longitude = geo.lng
    delete branchErrors.latitude
    delete branchErrors.longitude
    delete branchErrors.allowed_ips
    alertService.success(`تم التقاط إحداثيات الفرع (${geo.lat}, ${geo.lng}).`)
  } finally {
    capturingBranchGps.value = false
  }
}

const saveBranch = async () => {
  Object.keys(branchErrors).forEach((k) => delete branchErrors[k])
  const payload = {
    name: String(branchForm.name || '').trim(),
    code: String(branchForm.code || '').trim() || null,
    latitude: branchForm.latitude === '' || branchForm.latitude === null ? null : Number(branchForm.latitude),
    longitude: branchForm.longitude === '' || branchForm.longitude === null ? null : Number(branchForm.longitude),
    radius_meters: Number(branchForm.radius_meters || 150),
    allowed_ips: [...branchForm.allowed_ips],
    is_active: Boolean(branchForm.is_active),
  }

  const check = validateLocationForm(payload)
  if (!check.valid) {
    Object.assign(branchErrors, check.errors)
    alertService.error(Object.values(check.errors)[0])
    return
  }

  savingBranch.value = true
  try {
    if (branchForm.id) {
      await attendanceApi.updateLocation(branchForm.id, payload)
      alertService.success('تم تحديث بيانات الفرع بنجاح.')
    } else {
      await attendanceApi.createLocation(payload)
      alertService.success('تمت إضافة الفرع بنجاح.')
    }
    const listRes = await attendanceApi.getLocations()
    locations.value = listRes.data?.data?.locations || []
    closeBranchForm()
  } catch (err) {
    const parsed = extractApiErrors(err, 'تعذر حفظ بيانات الفرع.')
    Object.assign(branchErrors, parsed.fieldErrors)
    alertService.error(parsed.message)
  } finally {
    savingBranch.value = false
  }
}

const deleteBranch = async (loc) => {
  const confirmed = await alertService.confirm({
    title: 'حذف الفرع / المقر',
    message: `هل تريد حذف فرع "${loc.name}"؟ لن تتأثر سجلات الحضور السابقة.`,
    type: 'warning',
    confirmText: 'حذف',
    cancelText: 'إلغاء',
    isDestructive: true,
  })
  if (!confirmed) return

  try {
    await attendanceApi.deleteLocation(loc.id)
    locations.value = locations.value.filter((item) => item.id !== loc.id)
    alertService.success('تم حذف الفرع بنجاح.')
  } catch (err) {
    alertService.error(extractApiErrors(err, 'تعذر حذف الفرع.').message)
  }
}

const addCustomIp = () => {
  const ip = newIpInput.value.trim()
  if (!ip) {
    ipInputError.value = 'أدخل عنوان IP أو نطاق CIDR أولاً.'
    return
  }
  if (!isValidIpRule(ip)) {
    ipInputError.value = 'صيغة الـ IP غير صالحة (مثال صحيح: 41.33.10.5 أو 192.168.1.0/24).'
    return
  }
  if (form.allowed_office_ips.includes(ip)) {
    ipInputError.value = 'هذا العنوان مضاف بالفعل في القائمة.'
    return
  }
  form.allowed_office_ips.push(ip)
  newIpInput.value = ''
  ipInputError.value = ''
  clearError('allowed_office_ips', 'onsite_verification_mode')
}

const addDetectedIp = () => {
  const ip = detectedClientIp.value.trim()
  if (!ip) return
  if (!isValidIpRule(ip)) {
    alertService.error('الـ IP المكتشف غير صالح للإضافة التلقائية.')
    return
  }
  if (!form.allowed_office_ips.includes(ip)) {
    form.allowed_office_ips.push(ip)
    clearError('allowed_office_ips', 'onsite_verification_mode')
    alertService.success(`تمت إضافة ${ip} إلى القائمة. اضغط "حفظ سياسة الحضور" للاعتماد.`)
  }
}

const removeIp = (index) => {
  form.allowed_office_ips.splice(index, 1)
  clearError('allowed_office_ips', 'onsite_verification_mode')
}

const captureOfficeGps = async () => {
  capturingGps.value = true
  try {
    const geo = await captureCurrentPosition()
    if (!geo.ok) {
      alertService.error(geo.messageAr)
      return
    }
    form.office_latitude = geo.lat
    form.office_longitude = geo.lng
    clearError('office_latitude', 'office_longitude', 'onsite_verification_mode')
    alertService.success(`تم التقاط الإحداثيات (${geo.lat}, ${geo.lng}) بدقة ${geo.gps_accuracy_meters} متر.`)
  } finally {
    capturingGps.value = false
  }
}

const handleSave = async () => {
  resetErrors()

  const payload = {
    ...form,
    office_name: String(form.office_name || '').trim(),
    office_latitude: form.office_latitude === '' || form.office_latitude === null ? null : Number(form.office_latitude),
    office_longitude: form.office_longitude === '' || form.office_longitude === null ? null : Number(form.office_longitude),
  }

  const check = validatePolicyForm(payload)
  if (!check.valid) {
    Object.assign(fieldErrors, check.errors)
    formError.value = Object.values(check.errors)[0]
    alertService.error(formError.value)
    return
  }

  saving.value = true
  try {
    const res = await attendanceApi.updatePolicy(payload)
    applyPolicy(res.data?.data?.policy)
    alertService.success(res.data?.message || 'تم حفظ سياسة الحضور بنجاح.')
  } catch (err) {
    const parsed = extractApiErrors(err, 'تعذر حفظ الإعدادات.')
    Object.assign(fieldErrors, parsed.fieldErrors)
    formError.value = parsed.message
    alertService.error(parsed.message)
  } finally {
    saving.value = false
  }
}

onMounted(fetchPolicy)
</script>

<style scoped>
.att-settings-tab,
.settings-form {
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

.loading-box {
  text-align: center;
  padding: 28px;
  color: #94a3b8;
}

.section-header {
  margin-bottom: 16px;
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

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
}

.field-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-box label {
  font-size: 12.5px;
  color: #cbd5e1;
  font-weight: 600;
}

.att-input {
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(135, 155, 230, 0.25);
  border-radius: 9px;
  padding: 9px 12px;
  color: #f8fafc;
  font-size: 13px;
  transition: border-color 0.15s ease;
}

.att-input.input-error {
  border-color: rgba(248, 113, 113, 0.85);
  background: rgba(127, 29, 29, 0.14);
}

.field-error {
  color: #fca5a5;
  font-size: 11.5px;
  font-weight: 600;
  margin-top: 2px;
  display: block;
}

.grow {
  flex: 1 1 220px;
}

.subblock {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid rgba(135, 155, 230, 0.12);
}

.subblock-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}

.subblock-head h4 {
  margin: 0 0 3px;
  font-size: 14.5px;
  color: #f8fafc;
}

.subblock-head p {
  margin: 0;
  font-size: 12.5px;
  color: #94a3b8;
}

.ip-add-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.ip-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.ip-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #bae6fd;
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 12.5px;
}

.ip-chip button {
  background: transparent;
  border: none;
  color: #fca5a5;
  font-size: 15px;
  cursor: pointer;
  line-height: 1;
}

.hint-text {
  margin: 10px 0 0;
  font-size: 12.5px;
  color: #64748b;
}

.toggles-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
}

.toggle-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid rgba(135, 155, 230, 0.14);
  border-radius: 12px;
  cursor: pointer;
}

.toggle-card input {
  margin-top: 3px;
  accent-color: #38bdf8;
}

.toggle-card strong {
  display: block;
  color: #f8fafc;
  font-size: 13px;
  margin-bottom: 3px;
}

.toggle-card small {
  color: #94a3b8;
  font-size: 12px;
}

.info-banner {
  margin-top: 14px;
  padding: 11px 14px;
  border-radius: 10px;
  font-size: 13px;
}

.banner-error {
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: #fecaca;
}

.save-bar {
  margin-top: 18px;
  display: flex;
  justify-content: flex-end;
}

.btn-primary-glow {
  background: linear-gradient(135deg, #0ea5e9, #2563eb);
  color: #fff;
  border: none;
  border-radius: 10px;
  padding: 10px 22px;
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
  border-radius: 9px;
  padding: 8px 14px;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 12px;
}

.branch-editor-card {
  margin-top: 14px;
  padding: 16px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(56, 189, 248, 0.25);
}

.branches-grid {
  margin-top: 14px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
}

.branch-card {
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(135, 155, 230, 0.16);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.branch-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.branch-card-head strong {
  color: #f8fafc;
  font-size: 14px;
}

.branch-code {
  margin-right: 6px;
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.15);
  color: #cbd5e1;
}

.status-pill {
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 999px;
  font-weight: 700;
}

.pill-active {
  background: rgba(16, 185, 129, 0.16);
  color: #6ee7b7;
}

.pill-inactive {
  background: rgba(239, 68, 68, 0.14);
  color: #fca5a5;
}

.branch-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #94a3b8;
}

.branch-actions {
  display: flex;
  gap: 8px;
  margin-top: auto;
}

.btn-danger-sm {
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: #fecaca;
  border-radius: 9px;
  padding: 6px 12px;
  font-weight: 700;
  font-size: 12px;
  cursor: pointer;
}
</style>
