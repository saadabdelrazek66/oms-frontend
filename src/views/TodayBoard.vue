<template>
  <div class="today-board-container" dir="rtl">
    <!-- هالات الإضاءة الخلفية للجماليات الفاخرة -->
    <div class="ambient-glow glow-cyan" aria-hidden="true"></div>
    <div class="ambient-glow glow-purple" aria-hidden="true"></div>

    <!-- ================= شريط الرأس الاستعراضي ================= -->
    <header class="board-header">
      <div class="header-main">
        <div class="title-group">
          <div class="eyebrow-wrap">
            <span class="live-pulse" aria-hidden="true"></span>
            <span class="eyebrow-text">العمل اليومي</span>
          </div>
          <h1 class="page-title">
            خطة اليوم (الساعات)
            <span class="date-chip">{{ boardData.date_formatted || 'اليوم' }}</span>
          </h1>
        </div>

        <!-- أزرار الإجراءات السريعة والتنقل السريع بالتاريخ -->
        <div class="header-actions">
          <div class="quick-date-nav" role="group" aria-label="تنقل سريع للتاريخ">
            <button type="button" class="qdate-btn" :class="{ active: isSelectedYesterday }" @click="jumpRelativeDay(-1)">أمس</button>
            <button type="button" class="qdate-btn" :class="{ active: isSelectedToday }" @click="jumpToToday">اليوم</button>
            <button type="button" class="qdate-btn" :class="{ active: isSelectedTomorrow }" @click="jumpRelativeDay(1)">غداً</button>
          </div>
          <router-link to="/my-tasks" class="header-secondary-link">
            <span>📋 تسليمات الخطط ↗</span>
          </router-link>
          <button 
            type="button" 
            class="refresh-btn" 
            @click="fetchBoardData" 
            :disabled="isLoading"
            title="تحديث البيانات"
          >
            <span class="spin-icon" :class="{ spinning: isLoading }">🔄</span>
            <span>تحديث</span>
          </button>
        </div>
      </div>

      <!-- ================= شريط فلترة واختيار الموظف (للمدير فقط) ================= -->
      <div v-if="isManagerUser && employees.length > 0" class="employee-selector-strip">
        <div class="strip-label">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
          <span>الموظف:</span>
        </div>

        <div class="employee-pills-scroll">
          <button
            v-for="emp in employees"
            :key="emp.id"
            type="button"
            class="emp-pill"
            :class="{ active: selectedUserId === emp.id }"
            @click="selectEmployee(emp.id)"
          >
            <span class="emp-avatar">{{ getInitials(emp.name) }}</span>
            <div class="emp-meta">
              <strong>{{ emp.name }}</strong>
              <small>{{ emp.job_title || 'عضو فريق' }}</small>
              <div class="emp-meta-badges">
                <span
                  class="emp-load-badge"
                  :class="{
                    overloaded: emp.is_overloaded,
                    weekend: emp.is_working_day === false
                  }"
                >
                  <template v-if="emp.is_working_day === false && !(emp.total_hours_today > 0)">عطلة</template>
                  <template v-else>{{ emp.total_hours_today ?? 0 }}/{{ emp.max_daily_capacity ?? 8 }} س</template>
                </span>
                <span v-if="emp.is_on_leave" class="emp-leave-badge">إجازة</span>
              </div>
            </div>
            <span v-if="selectedUserId === emp.id" class="active-dot"></span>
          </button>
        </div>

        <!-- منتقي التاريخ -->
        <div class="date-picker-wrap">
          <label for="board-date-input" class="sr-only">اختر التاريخ</label>
          <input 
            id="board-date-input" 
            type="date" 
            v-model="selectedDate" 
            class="board-date-input" 
            @change="onDateChange" 
          />
        </div>
      </div>

      <!-- بطاقة الموظف في حال لم يكن مديراً -->
      <div v-else class="employee-welcome-banner">
        <div class="welcome-avatar">{{ getInitials(currentUser.name || 'أنا') }}</div>
        <div class="welcome-info">
          <h3>{{ currentUser.name || 'جدولي اليومي' }}</h3>
          <p>{{ currentUser.job_title || 'جدول الساعات اليومية' }}</p>
        </div>
        <div class="date-picker-wrap">
          <input 
            type="date" 
            v-model="selectedDate" 
            class="board-date-input" 
            @change="onDateChange" 
          />
        </div>
      </div>

      <!-- ================= شريط مؤشرات الطاقة وساعات اليوم ================= -->
      <div class="capacity-overview-card">
        <div class="gauge-left">
          <div class="gauge-title-box">
            <span class="gauge-icon">⏱️</span>
            <div>
              <strong>سعة ساعات العمل اليومية</strong>
              <p>
                الحد اليومي المعتمد: {{ stats.max_daily_capacity || 8 }} ساعات
                <span v-if="boardData.user?.work_start_day && boardData.user?.work_end_day" class="work-days-badge">
                  • 📅 أيام العمل: {{ formatDaysRange(boardData.user.work_start_day, boardData.user.work_end_day) }}
                </span>
                <span v-if="boardData.user?.work_start_time && boardData.user?.work_end_time" class="work-hours-badge">
                  • ⏰ الدوام: {{ formatTime(boardData.user.work_start_time) }} - {{ formatTime(boardData.user.work_end_time) }}
                </span>
              </p>
            </div>
          </div>
          
          <div class="gauge-meter-wrapper">
            <div class="meter-bar-track">
              <div 
                class="meter-bar-fill" 
                :class="{ 'is-overload': stats.is_overloaded }"
                :style="{ width: `${Math.min(100, stats.capacity_percentage || 0)}%` }"
              ></div>
            </div>
            <div class="meter-labels">
              <span>{{ stats.total_hours_today || 0 }} ساعة مخصصة اليوم</span>
              <span class="percent-tag" :class="{ 'tag-danger': stats.is_overloaded }">
                <template v-if="stats.is_overloaded">
                  ⚠️ {{ stats.capacity_percentage || 0 }}% (ضغط عمل: يتجاوز السعة بـ {{ stats.overload_hours || Math.max(0, +(stats.total_hours_today - (stats.max_daily_capacity || 8)).toFixed(1)) }} س)
                </template>
                <template v-else>
                  {{ stats.capacity_percentage || 0 }}% من السعة
                </template>
              </span>
            </div>
          </div>
        </div>

        <div class="metrics-grid">
          <div class="metric-box">
            <span class="m-val highlight">{{ stats.total_tasks_count || 0 }}</span>
            <span class="m-lbl">مهام اليوم</span>
            <small v-if="(stats.rejected_tasks_count || 0) > 0" class="m-sub danger">{{ stats.rejected_tasks_count }} مرفوضة</small>
          </div>
          <div class="metric-box">
            <span class="m-val green">{{ stats.completed_tasks_count || 0 }}</span>
            <span class="m-lbl">المنجز منها</span>
            <small class="m-sub">{{ stats.completed_hours || 0 }} س</small>
          </div>
          <div class="metric-box">
            <span class="m-val yellow">{{ stats.in_progress_tasks_count || 0 }}</span>
            <span class="m-lbl">جاري العمل</span>
            <small v-if="(stats.pending_tasks_count || 0) > 0" class="m-sub">{{ stats.pending_tasks_count }} منتظرة</small>
          </div>
          <div class="metric-box">
            <span class="m-val purple">{{ stats.remaining_hours || 0 }} س</span>
            <span class="m-lbl">متبقي من مهام اليوم</span>
            <small v-if="stats.is_overloaded" class="m-sub danger">فائض +{{ stats.overload_hours || 0 }} س</small>
            <small v-else class="m-sub teal">سعة فارغة: {{ stats.free_capacity_hours ?? 0 }} س</small>
          </div>
        </div>
      </div>

      <!-- أزرار الموازنة التلقائية للمدير عند وجود ضغط عمل أو ساعات مرحّلة -->
      <div v-if="isManagerUser && (canTriggerCascade || hasAutoCascadeCandidate)" class="manager-cascade-strip">
        <span class="cascade-info">
          <template v-if="stats.is_overloaded">⚠️ اليوم يتجاوز السعة بـ {{ stats.overload_hours }} ساعة وتوجد مهام عاجلة.</template>
          <template v-else>⚙️ إدارة الترحيل التلقائي للطوارئ</template>
        </span>
        <div class="cascade-actions">
          <button
            v-if="canTriggerCascade"
            type="button"
            class="cascade-btn cascade-run"
            :disabled="isRunningCascade"
            @click="runAutoCascadeForDay"
          >
            ⚡ موازنة وترحيل تلقائي
          </button>
          <button
            v-if="hasShiftedAlerts"
            type="button"
            class="cascade-btn cascade-rollback"
            :disabled="isRunningCascade"
            @click="runAutoRollbackForDay"
          >
            ↩️ فحص إرجاع التلقائي
          </button>
        </div>
      </div>

      <!-- ================= شريط سعة الأسبوع التفاعلي ================= -->
      <section v-if="weekStrip.length > 0" class="week-strip-section" aria-label="سعة الأسبوع">
        <div class="week-strip-grid">
          <button
            v-for="day in weekStrip"
            :key="day.date"
            type="button"
            class="week-day-pill"
            :class="{
              selected: day.is_selected,
              today: day.is_today,
              weekend: !day.is_working_day,
              overloaded: day.is_overloaded,
              leave: day.is_on_leave
            }"
            @click="selectDateFromStrip(day.date)"
          >
            <div class="wd-top">
              <span class="wd-name">{{ day.is_today ? 'اليوم' : day.day_name_ar }}</span>
              <span class="wd-num">{{ day.day_number }} {{ day.month_name_ar }}</span>
            </div>
            <div class="wd-bar-track">
              <div
                class="wd-bar-fill"
                :class="{ overload: day.is_overloaded }"
                :style="{ width: `${Math.min(100, day.capacity_percentage || 0)}%` }"
              ></div>
            </div>
            <div class="wd-bottom">
              <span v-if="day.is_on_leave" class="wd-leave">🏖️ إجازة</span>
              <span v-else-if="!day.is_working_day && day.total_hours <= 0" class="wd-off">عطلة</span>
              <span v-else class="wd-hours" :class="{ danger: day.is_overloaded }">
                {{ day.total_hours }} / {{ day.max_daily_capacity }} س
              </span>
            </div>
          </button>
        </div>
      </section>

      <!-- تنبيه يوم العطلة الرسمية للموظف -->
      <div v-if="stats.is_working_day_today === false" class="weekend-alert-strip">
        <span class="weekend-icon">🌴</span>
        <div class="weekend-copy">
          <strong>عطلة أسبوعية للموظف</strong>
          <span>— أيام العمل المعتمدة: {{ formatDaysRange(boardData.user?.work_start_day, boardData.user?.work_end_day) }}.</span>
        </div>
      </div>

      <!-- تنبيه وجود إجازة معتمدة للموظف اليوم -->
      <div v-if="boardData.active_leave" class="leave-alert-strip">
        <span class="weekend-icon">🏖️</span>
        <div class="weekend-copy">
          <strong>الموظف في إجازة معتمدة اليوم ({{ boardData.active_leave.leave_type_name }})</strong>
          <span>
            — من {{ boardData.active_leave.start_date }} إلى {{ boardData.active_leave.end_date }}
            {{ boardData.active_leave.is_half_day ? `(${boardData.active_leave.half_day_period_label})` : '' }}.
          </span>
        </div>
      </div>
    </header>

    <!-- ================= تنبيهات الساعات المرحّلة ================= -->
    <section v-if="shiftsAlerts.length > 0" class="shifts-alert-section" aria-label="ساعات مرحلة">
      <div class="shifts-alerts-container">
        <div class="section-badge">
          <span class="badge-icon">⚠️</span>
          <span>ساعات مُرحّلة لهذا اليوم ({{ shiftsAlerts.length }})</span>
        </div>

        <div class="alerts-grid">
          <article 
            v-for="alert in shiftsAlerts" 
            :key="alert.id" 
            class="shift-alert-card"
            :class="`alert-${alert.type}`"
          >
            <div class="alert-icon-box">
              <span v-if="alert.type === 'shifted_in'">📥</span>
              <span v-else>📤</span>
            </div>
            <div class="alert-body">
              <div class="alert-topline">
                <span class="alert-type-tag">
                  {{ alert.type === 'shifted_in' ? 'ساعات مرحّلة إلى اليوم' : 'ساعات مرحّلة ليوم لاحق' }}
                </span>
                <span class="alert-hours-tag">{{ alert.hours }} س</span>
              </div>
              <h4 class="alert-title">{{ alert.title }}</h4>
              <p class="alert-reason">
                <span class="lbl">السبب:</span> {{ alert.reason }}
                <span v-if="alert.type === 'shifted_in' && alert.from_date" class="from-date">(من: {{ formatCompactDate(alert.from_date) }})</span>
                <span v-else-if="alert.type === 'shifted_out' && alert.to_date" class="from-date">({{ formatAlertTargets(alert) }})</span>
              </p>
            </div>
            <div class="alert-action">
              <button 
                type="button" 
                class="restore-btn"
                @click="restoreShift(alert)"
                :title="'استرجاع الساعات ليومها الأساسي'"
              >
                ↩️ استرجاع
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- ================= بانر المهام المتأخرة غير المجدولة ================= -->
    <section v-if="overdueCarryover.count > 0" class="overdue-carryover-section" aria-label="مهام متأخرة">
      <div class="overdue-header" @click="showOverdueList = !showOverdueList">
        <div class="overdue-title-wrap">
          <span class="overdue-badge-icon">🚨</span>
          <div>
            <strong>مهام متأخرة من أيام سابقة لم تُجدول بعد ({{ overdueCarryover.count }} مهام • {{ overdueCarryover.total_hours }} س)</strong>
            <small>يمكنك جدولتها ضمن خطة اليوم أو ترحيلها ليوم عمل مناسب حتى لا تضيع من المتابعة.</small>
          </div>
        </div>
        <button type="button" class="overdue-toggle-btn">
          {{ showOverdueList ? 'إخفاء ▲' : 'عرض التفاصيل ▼' }}
        </button>
      </div>

      <div v-if="showOverdueList" class="overdue-items-grid">
        <article
          v-for="ov in overdueCarryover.items"
          :key="ov.unique_key"
          class="overdue-item-card"
        >
          <div class="ov-main">
            <div class="ov-tags">
              <span class="type-pill" :class="ov.task_type">{{ ov.type_label }}</span>
              <span v-if="ov.is_urgent" class="urgent-pill">🚨 عاجلة</span>
              <span v-if="ov.status === 'rejected'" class="ov-rejected-tag">⚠️ مرفوضة</span>
              <span class="ov-days-tag">متأخرة {{ ov.days_overdue }} يوم ({{ formatCompactDate(ov.origin_date) }})</span>
            </div>
            <h4>{{ ov.title }}</h4>
            <p v-if="ov.subtitle" class="ov-sub">{{ ov.subtitle }} • متبقي: <strong>{{ ov.overdue_hours }} س</strong></p>
          </div>

          <div class="ov-actions">
            <button
              type="button"
              class="ov-btn-today"
              :disabled="isSchedulingOverdueId === ov.unique_key"
              @click="scheduleOverdueToToday(ov)"
              title="إضافة ساعات المهمة المتبقية لخطة اليوم"
            >
              📅 جدولة لليوم
            </button>
            <button
              type="button"
              class="ov-btn-shift"
              @click="openOverdueShiftModal(ov)"
              title="ترحيل ساعات المهمة ليوم آخر"
            >
              ⏱️ ليوم آخر
            </button>
            <button
              type="button"
              class="btn-action-view"
              @click="viewTaskDetails(ov)"
              :title="getViewButtonTitle(ov)"
            >
              🔍
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- ================= الشريط الزمني الاستعراضي الأفقي ================= -->
    <main class="timeline-presentation-area">
      <div class="timeline-header-bar">
        <div class="track-info">
          <h3>
            <span class="timeline-dot"></span>
            جدول الساعات الزمني
          </h3>
          <div v-if="timelineItems.length > 0" class="timeline-filter-tabs" role="tablist">
            <button
              v-for="tab in timelineFilterTabs"
              :key="tab.key"
              type="button"
              class="tfilter-btn"
              :class="{ active: timelineFilter === tab.key }"
              @click="timelineFilter = tab.key"
            >
              {{ tab.label }} ({{ tab.count }})
            </button>
          </div>
        </div>

        <!-- أزرار التمرير الأفقي للأجهزة والشاشات -->
        <div class="track-scroll-controls">
          <button 
            type="button" 
            class="scroll-nav-btn" 
            @click="scrollTimeline('right')" 
            title="السابق (يمين)"
          >
            ➔
          </button>
          <span class="steps-counter">
            {{ filteredTimelineItems.length }} مهام
          </span>
          <button 
            type="button" 
            class="scroll-nav-btn" 
            @click="scrollTimeline('left')" 
            title="التالي (يسار)"
          >
            ←
          </button>
        </div>
      </div>

      <!-- حالة التحميل -->
      <div v-if="isLoading" class="timeline-loading">
        <div class="futuristic-spinner"></div>
        <span>جارٍ التحميل...</span>
      </div>

      <!-- حالة عدم وجود مهام مطابقة -->
      <div v-else-if="filteredTimelineItems.length === 0" class="empty-timeline-state">
        <div class="empty-artwork">{{ timelineItems.length === 0 ? '📅' : '🔍' }}</div>
        <h3>{{ timelineItems.length === 0 ? 'لا توجد ساعات مجدولة لهذا اليوم' : 'لا توجد مهام مطابقة للفلتر المحدد' }}</h3>
        <button v-if="timelineItems.length > 0" type="button" class="btn-create-task" @click="timelineFilter = 'all'">
          عرض جميع مهام اليوم ({{ timelineItems.length }})
        </button>
        <button v-else-if="canCreateQuickTask" type="button" class="btn-create-task" @click="$router.push('/quick-tasks?action=new')">
          ＋ إضافة مهمة سريعة
        </button>
      </div>

      <!-- مسار الشريط الزمني الأفقي الفاخر -->
      <div v-else class="timeline-track-outer">
        <!-- خط التوصيل النيوني المشع الممتد أفقياً -->
        <div class="timeline-rail-line" aria-hidden="true">
          <div class="rail-glow-pulse"></div>
        </div>

        <div ref="timelineScrollContainer" class="timeline-scroll-container">
          <div class="timeline-cards-row">
            <article 
              v-for="(item, idx) in filteredTimelineItems" 
              :key="item.unique_key"
              class="timeline-card"
              :class="[
                `type-${item.task_type}`,
                `status-${item.status}`,
                { 'is-completed': item.is_completed, 'is-current-active': item.is_current_slot }
              ]"
            >
              <!-- عقدة المحطة في الخط الزمني (Milestone Node) -->
              <div class="milestone-node">
                <span class="node-number">{{ item.order_index || idx + 1 }}</span>
                <span class="node-time">{{ item.start_time_label }}</span>
              </div>

              <!-- شريط الرأس في كرت المهمة -->
              <div class="card-head">
                <div class="type-priority-group">
                  <span class="type-pill" :class="item.task_type">
                    <span v-if="item.task_type === 'plan_post'">🎨 منشور خطة</span>
                    <span v-else-if="item.task_type === 'task'">📁 مهمة مشروع</span>
                    <span v-else>⚡ مهمة سريعة</span>
                  </span>

                  <span v-if="item.is_urgent" class="urgent-pill">🚨 عاجلة</span>
                  <span v-if="item.post_type" class="post-format-pill">{{ item.post_type }}</span>
                </div>

                <!-- شارة التوقيت التقديري -->
                <div class="time-slot-tag" :title="`المدة المقدرة: ${item.duration_label}`">
                  <span class="clock-icon">🕐</span>
                  <span>{{ item.time_slot_label }}</span>
                </div>
              </div>

              <!-- جسم الكرت: العنوان، العميل، والوصف -->
              <div class="card-body">
                <!-- مؤشر نبض إذا كانت هذه المهمة جارية الآن -->
                <div v-if="item.is_current_slot" class="current-active-banner">
                  <span class="radar-dot"></span>
                  <span>جاري تنفيذها في هذا الوقت</span>
                </div>

                <h4 class="task-title" :title="item.title">
                  {{ item.title }}
                </h4>

                <p v-if="item.subtitle" class="task-subtitle">
                  <span class="sub-icon">🏢</span>
                  <span>{{ item.subtitle }}</span>
                </p>

                <p v-if="item.description" class="task-desc">
                  {{ item.description }}
                </p>

                <!-- مشغل الصوت للتسجيلات الصوتية في المهام السريعة -->
                <div v-if="item.voice_record_url" class="voice-player-container" @click.stop>
                  <AudioVoicePlayer 
                    :src="item.voice_record_url" 
                    variant="card" 
                    theme="teal" 
                  />
                </div>

                <!-- شارات الساعات والتشفيت الدقيقة -->
                <div class="hours-alloc-strip">
                  <div class="alloc-metric">
                    <span class="lbl">مخصص اليوم:</span>
                    <strong class="val-today">{{ item.allocated_hours_today }} س</strong>
                    <small class="val-total">(من {{ item.total_estimated_hours }} س)</small>
                  </div>

                  <!-- بادجات حالة التشفيت على الكرت -->
                  <div v-if="item.is_shifted_to_today" class="shift-tag shifted-in">
                    <span>⚠️ مرحلة من: {{ item.shifted_from_date ? formatCompactDate(item.shifted_from_date) : 'يوم سابق' }}</span>
                  </div>
                  <div v-if="item.is_partially_shifted" class="shift-tag shifted-out">
                    <span>⏱️ {{ formatCardShiftedOut(item) }}</span>
                  </div>
                </div>
              </div>

              <!-- أسفل الكرت: الحالة والأزرار السريعة -->
              <div class="card-footer">
                <div class="status-indicator-box">
                  <span class="status-badge" :class="item.status">
                    <span class="status-dot"></span>
                    {{ getStatusLabel(item.status, item.is_completed) }}
                  </span>
                </div>

                <div class="card-actions-group">
                  <!-- زر التشفيت بالساعات -->
                  <button 
                    type="button" 
                    class="btn-action-shift"
                    :class="{ 'btn-disabled': item.is_completed }"
                    :disabled="item.is_completed"
                    @click="!item.is_completed && openShiftModal(item)"
                    :title="item.is_completed ? 'لا يمكن تشفيت مهمة مكتملة بالفعل' : 'تشفيت ساعات من هذه المهمة إلى يوم آخر'"
                  >
                    ⏱️ تشفيت
                  </button>

                  <!-- زر استرجاع الساعات إذا كانت مشفتة -->
                  <button 
                    v-if="item.is_shifted_to_today || item.is_partially_shifted"
                    type="button" 
                    class="btn-action-restore"
                    @click="restoreItemShift(item)"
                    title="استرجاع الساعات المشفتة"
                  >
                    ↩️
                  </button>

                  <!-- زر تفاصيل المهمة -->
                  <button 
                    type="button" 
                    class="btn-action-view"
                    @click="viewTaskDetails(item)"
                    :title="getViewButtonTitle(item)"
                  >
                    🔍
                  </button>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </main>

    <!-- ================= مودال ترحيل ساعات العمل ================= -->
    <ShiftHoursModal
      :visible="showShiftModal"
      :item="targetShiftItem"
      :default-to-date="shiftDefaultToDate"
      :target-days="shiftTargetDays"
      :submitting="isSubmittingShift"
      @close="showShiftModal = false"
      @submit="submitShiftHours"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '@/axios';
import alertService from '@/services/alertService';
import AudioVoicePlayer from '@/components/AudioVoicePlayer.vue';
import ShiftHoursModal from '@/components/ShiftHoursModal.vue';
import { usePermissions } from '@/composables/usePermissions';
import {
  getInitials as formatUserInitials,
  formatTime12h as formatTime,
  formatWorkDaysRange as formatDaysRange,
  getStoredUser,
  getLocalDateString,
  formatShortArabicDate,
} from '@/utils/workloadHelper';

const route = useRoute();
const router = useRouter();
const { can, isManager: isAuthManager } = usePermissions();

// بيانات المستخدم الحالي وصلاحيات إدارة الساعات
const currentUser = ref(getStoredUser());
const boardData = ref({
  user: null,
  employees_list: [],
  is_manager: false,
  date: '',
  date_formatted: '',
  stats: {},
  shifts_alerts: [],
  overdue_carryover: { count: 0, total_hours: 0, items: [] },
  week_strip: [],
  shift_target_days: [],
  timeline_items: []
});

const isManagerUser = computed(() =>
  Boolean(boardData.value?.is_manager || isAuthManager.value || can('workload.manage'))
);
const canCreateQuickTask = computed(() =>
  Boolean(isAuthManager.value || can('quick_tasks.create'))
);

// حالات التحميل والبيانات
const isLoading = ref(true);
const selectedUserId = ref(null);
const selectedDate = ref(getLocalDateString());

const employees = computed(() => boardData.value.employees_list || []);
const stats = computed(() => boardData.value.stats || {});
const shiftsAlerts = computed(() => boardData.value.shifts_alerts || []);
const overdueCarryover = computed(() => boardData.value.overdue_carryover || { count: 0, total_hours: 0, items: [] });
const weekStrip = computed(() => boardData.value.week_strip || []);
const shiftTargetDays = computed(() => boardData.value.shift_target_days || []);
const timelineItems = computed(() => boardData.value.timeline_items || []);

const timelineFilter = ref('all');
const showOverdueList = ref(true);
const isSchedulingOverdueId = ref('');
const isRunningCascade = ref(false);

const todayLocalStr = computed(() => getLocalDateString());
const isSelectedToday = computed(() => selectedDate.value === todayLocalStr.value);
const isSelectedYesterday = computed(() => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return selectedDate.value === getLocalDateString(d);
});
const isSelectedTomorrow = computed(() => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return selectedDate.value === getLocalDateString(d);
});

const timelineFilterTabs = computed(() => {
  const all = timelineItems.value;
  const remaining = all.filter((i) => !i.is_completed);
  const completed = all.filter((i) => i.is_completed);
  const attention = all.filter((i) => !i.is_completed && (i.is_urgent || i.status === 'rejected'));
  return [
    { key: 'all', label: 'الكل', count: all.length },
    { key: 'remaining', label: 'المتبقية', count: remaining.length },
    { key: 'completed', label: 'المنجزة', count: completed.length },
    { key: 'attention', label: 'عاجلة ومرفوضة', count: attention.length },
  ];
});

const filteredTimelineItems = computed(() => {
  const items = timelineItems.value;
  if (timelineFilter.value === 'remaining') return items.filter((i) => !i.is_completed);
  if (timelineFilter.value === 'completed') return items.filter((i) => i.is_completed);
  if (timelineFilter.value === 'attention') return items.filter((i) => !i.is_completed && (i.is_urgent || i.status === 'rejected'));
  return items;
});

const urgentCascadeCandidate = computed(() =>
  timelineItems.value.find((i) => i.is_urgent && !i.is_completed) || null
);
const canTriggerCascade = computed(() =>
  Boolean(isManagerUser.value && stats.value?.is_overloaded && urgentCascadeCandidate.value)
);
const hasShiftedAlerts = computed(() => shiftsAlerts.value.length > 0);
const hasAutoCascadeCandidate = computed(() => hasShiftedAlerts.value);

// مرجع عنصر التمرير الأفقي
const timelineScrollContainer = ref(null);

// مودال الترحيل
const showShiftModal = ref(false);
const isSubmittingShift = ref(false);
const targetShiftItem = ref(null);
const shiftDefaultToDate = ref('');

const isValidDateParam = (val) => typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);

const syncQueryParams = () => {
  const nextQuery = { ...route.query };
  if (selectedDate.value) {
    nextQuery.date = selectedDate.value;
  } else {
    delete nextQuery.date;
  }
  if (isManagerUser.value && selectedUserId.value) {
    nextQuery.user_id = String(selectedUserId.value);
  } else {
    delete nextQuery.user_id;
  }
  const sameDate = (route.query.date || '') === (nextQuery.date || '');
  const sameUser = (route.query.user_id || '') === (nextQuery.user_id || '');
  if (!sameDate || !sameUser) {
    router.replace({ query: nextQuery });
  }
};

// دوال جلب البيانات
const fetchBoardData = async () => {
  isLoading.value = true;
  try {
    const params = {
      date: selectedDate.value
    };
    if (selectedUserId.value && isManagerUser.value) {
      params.user_id = selectedUserId.value;
    }

    const res = await api.get('/workload/today-board', { params });
    if (res.data?.success && res.data?.data) {
      boardData.value = res.data.data;
      if (res.data.data.user && !selectedUserId.value) {
        selectedUserId.value = res.data.data.user.id;
      }
    }
  } catch (error) {
    console.error('Error fetching today board:', error);
    alertService.error('تعذر جلب بيانات خطة اليوم.');
  } finally {
    isLoading.value = false;
  }
};

const selectEmployee = (empId) => {
  selectedUserId.value = empId;
  syncQueryParams();
  fetchBoardData();
};

const onDateChange = () => {
  syncQueryParams();
  fetchBoardData();
};

const selectDateFromStrip = (dateStr) => {
  if (!dateStr || dateStr === selectedDate.value) return;
  selectedDate.value = dateStr;
  onDateChange();
};

const jumpToToday = () => {
  selectedDate.value = getLocalDateString();
  onDateChange();
};

const jumpRelativeDay = (offsetDays) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  selectedDate.value = getLocalDateString(d);
  onDateChange();
};

const openOverdueShiftModal = (overdueItem) => {
  targetShiftItem.value = {
    ...overdueItem,
    allocated_hours_today: overdueItem.overdue_hours,
  };
  const candidates = shiftTargetDays.value || [];
  const optimalDay = candidates.find((day) => !day.is_on_leave && !day.is_overloaded && Number(day.free_capacity_hours || 0) >= 0.5);
  shiftDefaultToDate.value = optimalDay?.date || candidates[0]?.date || todayLocalStr.value;
  showShiftModal.value = true;
};

const scheduleOverdueToToday = async (overdueItem) => {
  const userId = selectedUserId.value || currentUser.value?.id;
  isSchedulingOverdueId.value = overdueItem.unique_key;
  try {
    const res = await api.post('/workload/shift-hours', {
      user_id: userId,
      task_type: overdueItem.task_type,
      task_id: overdueItem.id,
      hours: Number(overdueItem.overdue_hours),
      from_date: overdueItem.origin_date,
      to_date: selectedDate.value,
      reason: 'جدولة مهمة متأخرة إلى خطة اليوم',
    });
    if (res.data?.success) {
      alertService.success(res.data.message || 'تمت جدولة المهمة المتأخرة لليوم بنجاح! 📅');
      fetchBoardData();
    }
  } catch (err) {
    console.error('Error scheduling overdue task:', err);
    alertService.error(err.response?.data?.message || 'تعذر جدولة المهمة المتأخرة.');
  } finally {
    isSchedulingOverdueId.value = '';
  }
};

const runAutoCascadeForDay = async () => {
  const urgent = urgentCascadeCandidate.value;
  if (!urgent) return;
  const userId = selectedUserId.value || currentUser.value?.id;
  isRunningCascade.value = true;
  try {
    const res = await api.post('/workload/cascade-urgent', {
      user_id: userId,
      date: selectedDate.value,
      urgent_id: urgent.id,
      urgent_type: urgent.task_type,
      urgent_title: urgent.title,
    });
    if (res.data?.success) {
      if (res.data.warning) {
        alertService.warning(res.data.warning);
      } else {
        alertService.success(res.data.message || 'تمت الموازنة التلقائية بنجاح.');
      }
      fetchBoardData();
    }
  } catch (err) {
    console.error('Error running cascade:', err);
    alertService.error(err.response?.data?.message || 'تعذر تشغيل الموازنة التلقائية.');
  } finally {
    isRunningCascade.value = false;
  }
};

const runAutoRollbackForDay = async () => {
  const userId = selectedUserId.value || currentUser.value?.id;
  isRunningCascade.value = true;
  try {
    const res = await api.post('/workload/rollback-urgent', {
      user_id: userId,
    });
    if (res.data?.success) {
      alertService.success(res.data.message || 'تم فحص وإرجاع الساعات المؤهلة.');
      fetchBoardData();
    }
  } catch (err) {
    console.error('Error running rollback:', err);
    alertService.error(err.response?.data?.message || 'تعذر تشغيل الإرجاع التلقائي.');
  } finally {
    isRunningCascade.value = false;
  }
};

// التحكم في شريط التمرير الأفقي
const scrollTimeline = (direction) => {
  if (!timelineScrollContainer.value) return;
  const container = timelineScrollContainer.value;
  const scrollAmount = 360;
  if (direction === 'left') {
    container.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
  } else {
    container.scrollBy({ left: scrollAmount, behavior: 'smooth' });
  }
};

// تنسيقات الساعات والأيام عبر workloadHelper.js

// مودال ترحيل الساعات
const openShiftModal = (item) => {
  if (item.is_completed) {
    alertService.warning('لا يمكن ترحيل مهمة مكتملة بالفعل.');
    return;
  }
  targetShiftItem.value = item;

  const maxAllowedDate = item.publish_date || item.project_end_date || '';
  const candidates = (shiftTargetDays.value || []).filter((day) => {
    if (maxAllowedDate && day.date > maxAllowedDate) return false;
    return true;
  });

  const optimalDay = candidates.find((day) => !day.is_on_leave && !day.is_overloaded && Number(day.free_capacity_hours || 0) >= 0.5);
  const fallbackCandidate = optimalDay?.date || candidates[0]?.date;

  shiftDefaultToDate.value = fallbackCandidate || stats.value?.next_working_day || (() => {
    const parts = selectedDate.value.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setDate(d.getDate() + 1);
    return getLocalDateString(d);
  })();

  showShiftModal.value = true;
};

const submitShiftHours = async (payload) => {
  if (!targetShiftItem.value) return;
  const item = targetShiftItem.value;
  const userId = selectedUserId.value || currentUser.value?.id;
  const fromDate = payload.from_date || item.origin_date || selectedDate.value;

  isSubmittingShift.value = true;
  try {
    const res = await api.post('/workload/shift-hours', {
      user_id: userId,
      task_type: item.task_type,
      task_id: item.id,
      hours: Number(payload.hours),
      from_date: fromDate,
      to_date: payload.to_date,
      reason: payload.reason || 'ترحيل من خطة اليوم'
    });

    if (res.data?.success || res.data?.status) {
      alertService.success(res.data.message || 'تم ترحيل الساعات بنجاح! ⏱️');
      showShiftModal.value = false;
      fetchBoardData();
    }
  } catch (error) {
    console.error('Error shifting hours:', error);
    alertService.error(error.response?.data?.message || 'حدث خطأ أثناء ترحيل الساعات.');
  } finally {
    isSubmittingShift.value = false;
  }
};

// استرجاع الساعات المشفتة
const restoreShift = async (alert) => {
  const isMultiTarget = alert.type === 'shifted_out' && Array.isArray(alert.shifted_targets) && alert.shifted_targets.length > 1;
  const targetDesc = alert.type === 'shifted_out'
    ? (isMultiTarget ? `من عدة أيام قادمة إلى ${formatCompactDate(alert.from_date || selectedDate.value)}` : `من ${formatCompactDate(alert.target_date || alert.to_date)}`)
    : 'إلى موعدها الأساسي';

  const isConfirmed = await alertService.confirm({
    title: 'تأكيد استرجاع الساعات',
    message: `هل تريد إلغاء الترحيل وإعادة ${alert.hours} ساعة ${targetDesc}؟`,
    confirmText: 'نعم، استرجع الساعات',
    type: 'primary'
  });

  if (!isConfirmed) return;

  try {
    const requestBody = {
      user_id: selectedUserId.value || currentUser.value?.id,
      task_type: alert.task_type,
      task_id: alert.task_id,
    };

    if (isMultiTarget) {
      requestBody.from_date = alert.from_date || selectedDate.value;
      requestBody.restore_all = true;
    } else if (alert.type === 'shifted_out') {
      requestBody.target_date = alert.target_date || alert.to_date || selectedDate.value;
    } else {
      requestBody.target_date = alert.target_date || selectedDate.value;
    }

    const res = await api.post('/workload/restore-shifted-hours', requestBody);

    if (res.data?.success || res.data?.status) {
      alertService.success(res.data.message || 'تم استرجاع الساعات بنجاح! ↩️');
      fetchBoardData();
    }
  } catch (err) {
    console.error('Error restoring shift:', err);
    alertService.error(err.response?.data?.message || 'تعذر استرجاع الساعات المشفتة.');
  }
};

const restoreItemShift = (item) => {
  if (item.is_partially_shifted) {
    restoreShift({
      type: 'shifted_out',
      task_type: item.task_type,
      task_id: item.id,
      hours: item.shifted_hours_to_future,
      from_date: selectedDate.value,
      to_date: item.shifted_to_date,
      target_date: item.shifted_to_date,
      shifted_targets: item.shifted_targets || [],
    });
    return;
  }

  restoreShift({
    type: 'shifted_in',
    task_type: item.task_type,
    task_id: item.id,
    hours: item.allocated_hours_today,
    target_date: selectedDate.value,
  });
};

const formatCompactDate = (dateStr) => formatShortArabicDate(dateStr);

const formatAlertTargets = (alert) => {
  if (Array.isArray(alert.shifted_targets) && alert.shifted_targets.length > 1) {
    const labels = alert.shifted_targets.map((t) => `${formatCompactDate(t.date)} (${t.hours} س)`);
    return `إلى: ${labels.join('، ')}`;
  }
  return `إلى: ${formatCompactDate(alert.to_date || alert.target_date)}`;
};

const formatCardShiftedOut = (item) => {
  if (Array.isArray(item.shifted_targets) && item.shifted_targets.length > 1) {
    return `شُفت ${item.shifted_hours_to_future} س (${item.shifted_targets.length} أيام)`;
  }
  if (item.shifted_to_date) {
    return `شُفت ${item.shifted_hours_to_future} س إلى ${formatCompactDate(item.shifted_to_date)}`;
  }
  return `شُفت ${item.shifted_hours_to_future} س ليوم لاحق`;
};

const viewTaskDetails = (item) => {
  if (item.task_type === 'plan_post') {
    if (item.content_plan_id) {
      router.push({ path: `/plan-board/${item.content_plan_id}`, query: { postId: item.id } });
    } else {
      router.push({ path: '/plan-contents' });
    }
  } else if (item.task_type === 'quick_task') {
    router.push({ path: '/quick-tasks', query: { task_id: item.id } });
  } else if (item.task_type === 'task') {
    if (item.project_id) {
      router.push({ path: `/projects/${item.project_id}`, query: { task_id: item.id } });
    } else {
      router.push({ path: '/projects' });
    }
  }
};

const getViewButtonTitle = (item) => {
  if (item.task_type === 'plan_post') return 'فتح تفاصيل المنشور في شيت الخطة 📊';
  if (item.task_type === 'quick_task') return 'عرض المهمة في لوحة المهام السريعة ⚡';
  if (item.task_type === 'task') return 'عرض تفاصيل مهمة المشروع 📁';
  return 'فتح تفاصيل المهمة كاملة';
};

// دوال مساعدة
const getInitials = (name) => formatUserInitials(name, 'OMS');

const getStatusLabel = (status, isCompleted) => {
  if (isCompleted || status === 'completed') return 'منجزة ومكتملة ✅';
  if (status === 'in_progress') return 'جاري التنفيذ ⏳';
  if (status === 'under_review') return 'قيد المراجعة 👁️';
  if (status === 'rejected') return 'مرفوضة / بحاجة لتعديل ⚠️';
  return 'قيد الانتظار ⏱️';
};

const applyQueryAndFetch = () => {
  if (isValidDateParam(route.query.date)) {
    selectedDate.value = String(route.query.date);
  }
  if (route.query.user_id && isManagerUser.value) {
    selectedUserId.value = Number(route.query.user_id);
  }
  fetchBoardData();
};

watch(
  () => [route.query.user_id, route.query.date],
  ([newUserId, newDate]) => {
    let changed = false;
    if (isValidDateParam(newDate) && newDate !== selectedDate.value) {
      selectedDate.value = String(newDate);
      changed = true;
    }
    if (isManagerUser.value && newUserId && Number(newUserId) !== selectedUserId.value) {
      selectedUserId.value = Number(newUserId);
      changed = true;
    }
    if (changed) fetchBoardData();
  }
);

onMounted(() => {
  applyQueryAndFetch();
});
</script>

<style scoped>
.today-board-container {
  position: relative;
  width: 100%;
  min-height: 100vh;
  padding: 24px 32px 60px;
  background: radial-gradient(circle at 15% 10%, #111a4c 0%, #080d29 55%, #05081b 100%);
  color: #eef2ff;
  font-family: 'Cairo', sans-serif;
  overflow-x: hidden;
}

/* هالات الإضاءة الخلفية */
.ambient-glow {
  position: absolute;
  width: 500px;
  height: 500px;
  border-radius: 50%;
  filter: blur(120px);
  pointer-events: none;
  opacity: 0.18;
  z-index: 0;
}
.glow-cyan {
  top: -100px;
  right: -50px;
  background: #7de8dc;
}
.glow-purple {
  top: 300px;
  left: -100px;
  background: #a855f7;
}

/* ================= الهيدر الرئيسي ================= */
.board-header {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-bottom: 28px;
}

.header-main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.eyebrow-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(125, 232, 220, 0.1);
  border: 1px solid rgba(125, 232, 220, 0.25);
  border-radius: 20px;
  padding: 4px 12px;
  margin-bottom: 8px;
}

.live-pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #7de8dc;
  box-shadow: 0 0 10px #7de8dc;
  animation: pulse-ring 2s infinite;
}

@keyframes pulse-ring {
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(125, 232, 220, 0.7); }
  70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(125, 232, 220, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(125, 232, 220, 0); }
}

.eyebrow-text {
  font-size: 11px;
  font-weight: 800;
  color: #7de8dc;
  letter-spacing: 0.5px;
}

.page-title {
  margin: 0 0 6px;
  font-size: 28px;
  font-weight: 900;
  color: #ffffff;
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.date-chip {
  font-size: 13px;
  font-weight: 700;
  background: rgba(137, 153, 226, 0.15);
  border: 1px solid rgba(137, 153, 226, 0.3);
  color: #c5d2ff;
  padding: 4px 12px;
  border-radius: 12px;
}

.page-subtitle {
  margin: 0;
  font-size: 13px;
  color: #8f9fcb;
  max-width: 650px;
  line-height: 1.6;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.header-secondary-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 10px;
  background: rgba(125, 232, 220, 0.1);
  border: 1px solid rgba(125, 232, 220, 0.28);
  color: #7de8dc;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  transition: all 0.2s;
}

.header-secondary-link:hover {
  background: rgba(125, 232, 220, 0.2);
  border-color: #7de8dc;
}

.refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(18, 27, 72, 0.7);
  border: 1px solid rgba(137, 153, 226, 0.25);
  color: #c5d2ff;
  border-radius: 14px;
  padding: 10px 16px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
}

.refresh-btn:hover:not(:disabled) {
  background: rgba(30, 42, 105, 0.85);
  color: #7de8dc;
}

.spin-icon.spinning {
  display: inline-block;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* ================= شريط فلترة الموظف ================= */
.employee-selector-strip {
  display: flex;
  align-items: center;
  gap: 16px;
  background: rgba(16, 24, 68, 0.65);
  border: 1px solid rgba(137, 153, 226, 0.2);
  border-radius: 18px;
  padding: 12px 18px;
  backdrop-filter: blur(12px);
  flex-wrap: wrap;
}

.strip-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 800;
  color: #7de8dc;
  white-space: nowrap;
}

.employee-pills-scroll {
  display: flex;
  align-items: center;
  gap: 10px;
  overflow-x: auto;
  flex: 1;
  padding-bottom: 2px;
}

.emp-pill {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(22, 32, 88, 0.5);
  border: 1px solid rgba(137, 153, 226, 0.2);
  border-radius: 14px;
  padding: 6px 14px 6px 10px;
  color: #c5d2ff;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.emp-pill:hover {
  background: rgba(36, 50, 130, 0.6);
  border-color: rgba(125, 232, 220, 0.4);
}

.emp-pill.active {
  background: linear-gradient(135deg, rgba(125, 232, 220, 0.2), rgba(99, 102, 241, 0.25));
  border-color: #7de8dc;
  color: #ffffff;
  box-shadow: 0 0 16px rgba(125, 232, 220, 0.2);
}

.emp-avatar {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: linear-gradient(135deg, #14205c, #0a1138);
  border: 1px solid rgba(137, 153, 226, 0.3);
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 800;
  color: #7de8dc;
}

.emp-meta {
  display: flex;
  flex-direction: column;
  text-align: right;
}

.emp-meta strong {
  font-size: 12px;
  font-weight: 800;
}

.emp-meta small {
  font-size: 10px;
  color: #8fa0cf;
}

.active-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #7de8dc;
}

.date-picker-wrap {
  margin-right: auto;
}

.board-date-input {
  background: rgba(10, 16, 48, 0.75);
  border: 1px solid rgba(137, 153, 226, 0.25);
  color: #ffffff;
  padding: 8px 14px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 700;
  outline: none;
}

.employee-welcome-banner {
  display: flex;
  align-items: center;
  gap: 16px;
  background: linear-gradient(135deg, rgba(20, 29, 82, 0.65), rgba(11, 17, 52, 0.75));
  border: 1px solid rgba(137, 153, 226, 0.2);
  border-radius: 18px;
  padding: 14px 20px;
  backdrop-filter: blur(12px);
  flex-wrap: wrap;
}

.welcome-avatar {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: linear-gradient(135deg, #7de8dc, #6366f1);
  color: #060b24;
  font-weight: 900;
  display: grid;
  place-items: center;
  font-size: 16px;
}

.welcome-info h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: #ffffff;
}

.welcome-info p {
  margin: 3px 0 0;
  font-size: 12px;
  color: #8da0d2;
}

/* ================= شريط مؤشرات الطاقة ================= */
.capacity-overview-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  background: linear-gradient(145deg, rgba(19, 29, 80, 0.75), rgba(9, 15, 46, 0.85));
  border: 1px solid rgba(137, 153, 226, 0.22);
  border-radius: 20px;
  padding: 18px 24px;
  backdrop-filter: blur(16px);
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.35);
  flex-wrap: wrap;
}

.gauge-left {
  flex: 1;
  min-width: 280px;
}

.gauge-title-box {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.gauge-icon {
  font-size: 24px;
}

.gauge-title-box strong {
  display: block;
  font-size: 14px;
  font-weight: 800;
  color: #ffffff;
}

.gauge-title-box p {
  margin: 2px 0 0;
  font-size: 11px;
  color: #8ca0d5;
}

.work-days-badge, .work-hours-badge {
  display: inline-block;
  margin-right: 4px;
  color: #7de8dc;
  font-weight: 700;
  font-size: 11px;
}

.weekend-alert-strip {
  margin-top: 14px;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.16), rgba(217, 119, 6, 0.08));
  border: 1px solid rgba(245, 158, 11, 0.35);
  border-radius: 14px;
  padding: 12px 18px;
  display: flex;
  align-items: center;
  gap: 12px;
  color: #fde68a;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
}

.weekend-alert-strip .weekend-icon {
  font-size: 22px;
}

.weekend-alert-strip .weekend-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.weekend-alert-strip .weekend-copy strong {
  font-size: 13px;
  color: #fbbf24;
}

.weekend-alert-strip .weekend-copy span {
  font-size: 11.5px;
  color: #fef3c7;
}

.gauge-meter-wrapper {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.meter-bar-track {
  width: 100%;
  height: 10px;
  border-radius: 8px;
  background: rgba(6, 11, 38, 0.8);
  overflow: hidden;
  border: 1px solid rgba(137, 153, 226, 0.15);
}

.meter-bar-fill {
  height: 100%;
  border-radius: 8px;
  background: linear-gradient(90deg, #10b981, #7de8dc);
  box-shadow: 0 0 12px rgba(125, 232, 220, 0.5);
  transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.meter-bar-fill.is-overload {
  background: linear-gradient(90deg, #f59e0b, #ef4444);
  box-shadow: 0 0 12px rgba(239, 68, 68, 0.5);
}

.meter-labels {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  font-weight: 700;
  color: #a4b4e6;
}

.percent-tag {
  color: #7de8dc;
  font-weight: 800;
}

.percent-tag.tag-danger {
  color: #ef4444;
}

.metrics-grid {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
}

.metric-box {
  background: rgba(7, 13, 42, 0.6);
  border: 1px solid rgba(137, 153, 226, 0.16);
  border-radius: 14px;
  padding: 10px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 85px;
}

.m-val {
  font-size: 18px;
  font-weight: 900;
  color: #ffffff;
}

.m-val.highlight { color: #7de8dc; }
.m-val.green { color: #34d399; }
.m-val.yellow { color: #fbbf24; }
.m-val.purple { color: #c084fc; }

.m-lbl {
  font-size: 10px;
  font-weight: 700;
  color: #8c9ecf;
  margin-top: 2px;
}

/* ================= مركز تنبيهات التشفيت ================= */
.shifts-alert-section {
  position: relative;
  z-index: 10;
  margin-bottom: 30px;
}

.section-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 800;
  color: #fbbf24;
  margin-bottom: 12px;
}

.alerts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr));
  gap: 14px;
}

.shift-alert-card {
  display: flex;
  align-items: center;
  gap: 14px;
  background: rgba(18, 25, 72, 0.7);
  border-radius: 16px;
  padding: 14px 18px;
  backdrop-filter: blur(12px);
  transition: all 0.2s ease;
}

.shift-alert-card.alert-shifted_in {
  border: 1px solid rgba(245, 158, 11, 0.35);
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(18, 25, 72, 0.7));
}

.shift-alert-card.alert-shifted_out {
  border: 1px solid rgba(168, 85, 247, 0.35);
  background: linear-gradient(135deg, rgba(168, 85, 247, 0.12), rgba(18, 25, 72, 0.7));
}

.alert-icon-box {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(6, 11, 38, 0.7);
  display: grid;
  place-items: center;
  font-size: 20px;
  flex-shrink: 0;
}

.alert-body {
  flex: 1;
}

.alert-topline {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.alert-type-tag {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
}

.alert-hours-tag {
  font-size: 11px;
  font-weight: 900;
  color: #7de8dc;
}

.alert-title {
  margin: 0 0 2px;
  font-size: 13px;
  font-weight: 800;
  color: #ffffff;
}

.alert-reason {
  margin: 0;
  font-size: 11px;
  color: #9cb0e5;
}

.alert-reason .lbl {
  color: #8090bf;
}

.restore-btn {
  background: rgba(168, 85, 247, 0.15);
  border: 1px solid rgba(168, 85, 247, 0.35);
  color: #c084fc;
  border-radius: 10px;
  padding: 6px 12px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.restore-btn:hover {
  background: rgba(168, 85, 247, 0.3);
  transform: translateY(-1px);
}

/* ================= الشريط الزمني الأفقي ================= */
.timeline-presentation-area {
  position: relative;
  z-index: 10;
}

.timeline-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
  flex-wrap: wrap;
  gap: 16px;
}

.track-info h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
  color: #ffffff;
  display: flex;
  align-items: center;
  gap: 8px;
}

.timeline-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #7de8dc;
  box-shadow: 0 0 10px #7de8dc;
}

.track-info p {
  margin: 3px 0 0;
  font-size: 12px;
  color: #8fa0cf;
}

.track-scroll-controls {
  display: flex;
  align-items: center;
  gap: 10px;
}

.scroll-nav-btn {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(18, 28, 77, 0.8);
  border: 1px solid rgba(137, 153, 226, 0.25);
  color: #7de8dc;
  font-size: 15px;
  font-weight: 900;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: all 0.2s ease;
}

.scroll-nav-btn:hover {
  background: rgba(35, 50, 130, 0.9);
  transform: scale(1.05);
}

.steps-counter {
  font-size: 12px;
  font-weight: 800;
  color: #a4b4e6;
  padding: 0 6px;
}

.timeline-loading,
.empty-timeline-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 20px;
  text-align: center;
  background: rgba(13, 20, 56, 0.5);
  border: 1px dashed rgba(137, 153, 226, 0.2);
  border-radius: 24px;
}

.futuristic-spinner {
  width: 48px;
  height: 48px;
  border: 3px solid rgba(125, 232, 220, 0.15);
  border-top-color: #7de8dc;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

.empty-artwork {
  font-size: 48px;
  margin-bottom: 12px;
}

.empty-timeline-state h3 {
  margin: 0 0 6px;
  font-size: 18px;
  color: #ffffff;
}

.empty-timeline-state p {
  margin: 0 0 18px;
  font-size: 13px;
  color: #8da0d2;
}

.btn-create-task {
  background: linear-gradient(135deg, #7de8dc, #10b981);
  color: #060b24;
  border: none;
  border-radius: 12px;
  padding: 10px 20px;
  font-size: 13px;
  font-weight: 900;
  cursor: pointer;
}

/* ================= مسار الكروت الأفقي ================= */
.timeline-track-outer {
  position: relative;
  padding-top: 15px;
}

/* الخط النيوني المشع الممتد أفقياً - يمر في منتصف دوائر المحطات بالضبط */
.timeline-rail-line {
  position: absolute;
  top: 55px;
  left: 0;
  right: 0;
  height: 4px;
  background: linear-gradient(90deg, rgba(125, 232, 220, 0.25), rgba(99, 102, 241, 0.55), rgba(168, 85, 247, 0.25));
  border-radius: 4px;
  z-index: 1;
}

.rail-glow-pulse {
  position: absolute;
  inset: 0;
  box-shadow: 0 0 14px rgba(125, 232, 220, 0.4);
}

.timeline-scroll-container {
  overflow-x: auto;
  overflow-y: hidden;
  padding: 42px 14px 26px; /* مساحة علوية كافية تمنع أي قص أو تآكل للأرقام والدوائر */
  scroll-behavior: smooth;
  scrollbar-width: thin;
  scrollbar-color: rgba(125, 232, 220, 0.3) transparent;
}

.timeline-scroll-container::-webkit-scrollbar {
  height: 8px;
}

.timeline-scroll-container::-webkit-scrollbar-thumb {
  background: rgba(125, 232, 220, 0.35);
  border-radius: 10px;
}

.timeline-cards-row {
  display: flex;
  gap: 26px;
  min-width: max-content;
  position: relative;
  z-index: 2;
}

/* كرت المحطة في الشريط الزمني */
.timeline-card {
  position: relative;
  width: 340px;
  background: linear-gradient(155deg, rgba(19, 28, 77, 0.85), rgba(9, 15, 48, 0.95));
  border: 1px solid rgba(137, 153, 226, 0.22);
  border-radius: 22px;
  padding: 24px 20px 18px;
  backdrop-filter: blur(18px);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.timeline-card:hover {
  transform: translateY(-6px);
  border-color: rgba(125, 232, 220, 0.55);
  box-shadow: 0 22px 50px rgba(0, 0, 0, 0.65), 0 0 25px rgba(125, 232, 220, 0.15);
}

.timeline-card.is-current-active {
  border-color: #7de8dc;
  box-shadow: 0 0 35px rgba(125, 232, 220, 0.25);
}

.timeline-card.is-completed {
  border-color: rgba(16, 185, 129, 0.4);
}

.timeline-card.status-rejected {
  border-color: rgba(244, 63, 94, 0.55);
  box-shadow: 0 12px 32px rgba(244, 63, 94, 0.16);
}

/* عقدة المحطة على الخط - بدون أي قص أو تداخل */
.milestone-node {
  position: absolute;
  top: -24px;
  right: 22px;
  display: flex;
  align-items: center;
  gap: 10px;
  z-index: 5;
}

.node-number {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #070d2b;
  border: 2.5px solid #7de8dc;
  color: #7de8dc;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Segoe UI", sans-serif;
  font-size: 14px;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  box-shadow: 0 0 16px rgba(125, 232, 220, 0.65), inset 0 0 6px rgba(125, 232, 220, 0.25);
  flex-shrink: 0;
}

.timeline-card.is-completed .node-number {
  border-color: #10b981;
  color: #10b981;
  box-shadow: 0 0 16px rgba(16, 185, 129, 0.65), inset 0 0 6px rgba(16, 185, 129, 0.25);
}

.node-time {
  font-size: 11px;
  font-weight: 800;
  color: #d1dcff;
  background: rgba(8, 14, 43, 0.95);
  border: 1px solid rgba(137, 153, 226, 0.3);
  padding: 3px 10px;
  border-radius: 9px;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
  line-height: 1.4;
}

/* رأس الكرت */
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.type-priority-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.type-pill {
  font-size: 10px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.08);
}

.type-pill.plan_post { color: #a78bfa; background: rgba(167, 139, 250, 0.14); }
.type-pill.task { color: #60a5fa; background: rgba(96, 165, 250, 0.14); }
.type-pill.quick_task { color: #7de8dc; background: rgba(125, 232, 220, 0.14); }

.urgent-pill {
  font-size: 9px;
  font-weight: 900;
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
  padding: 2px 6px;
  border-radius: 6px;
}

.post-format-pill {
  font-size: 9px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.06);
  color: #cbd5e1;
  padding: 2px 6px;
  border-radius: 6px;
}

.time-slot-tag {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 800;
  color: #8da0d2;
  background: rgba(6, 11, 38, 0.5);
  padding: 3px 8px;
  border-radius: 8px;
  border: 1px solid rgba(137, 153, 226, 0.12);
}

/* جسم الكرت */
.card-body {
  margin-bottom: 14px;
}

.current-active-banner {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(125, 232, 220, 0.14);
  border: 1px solid rgba(125, 232, 220, 0.35);
  color: #7de8dc;
  font-size: 10px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 6px;
  margin-bottom: 8px;
}

.radar-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #7de8dc;
  box-shadow: 0 0 6px #7de8dc;
  animation: pulse-ring 1.5s infinite;
}

.task-title {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 800;
  color: #ffffff;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.task-subtitle {
  margin: 0 0 8px;
  font-size: 11px;
  font-weight: 700;
  color: #8fa0cf;
  display: flex;
  align-items: center;
  gap: 4px;
}

.task-desc {
  margin: 0 0 10px;
  font-size: 11px;
  color: #7d8cb9;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.voice-player-container {
  margin-bottom: 10px;
}

.hours-alloc-strip {
  background: rgba(6, 11, 38, 0.55);
  border: 1px solid rgba(137, 153, 226, 0.14);
  border-radius: 12px;
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.alloc-metric {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
}

.alloc-metric .lbl {
  color: #8997c6;
}

.val-today {
  color: #7de8dc;
  font-weight: 800;
}

.val-total {
  color: #6977a4;
  font-size: 10px;
}

.shift-tag {
  font-size: 10px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
}

.shift-tag.shifted-in {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.25);
}

.shift-tag.shifted-out {
  background: rgba(168, 85, 247, 0.15);
  color: #c084fc;
  border: 1px solid rgba(168, 85, 247, 0.25);
}

/* أسفل الكرت */
.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid rgba(137, 153, 226, 0.12);
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 800;
  color: #c5d2ff;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #6366f1;
}

.status-badge.completed .status-dot { background: #10b981; box-shadow: 0 0 6px #10b981; }
.status-badge.in_progress .status-dot { background: #7de8dc; box-shadow: 0 0 6px #7de8dc; }
.status-badge.rejected .status-dot { background: #ef4444; box-shadow: 0 0 6px #ef4444; }

.card-actions-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.btn-action-shift {
  background: rgba(125, 232, 220, 0.12);
  border: 1px solid rgba(125, 232, 220, 0.28);
  color: #7de8dc;
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-action-shift:hover:not(:disabled) {
  background: rgba(125, 232, 220, 0.25);
}

.btn-action-shift:disabled,
.btn-action-shift.btn-disabled {
  opacity: 0.35;
  cursor: not-allowed;
  filter: grayscale(0.8);
  border-color: rgba(137, 153, 226, 0.15);
  color: #6977a4;
  background: rgba(22, 32, 88, 0.4);
}

.btn-action-restore,
.btn-action-view {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: rgba(22, 32, 88, 0.6);
  border: 1px solid rgba(137, 153, 226, 0.2);
  color: #c5d2ff;
  display: grid;
  place-items: center;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-action-restore:hover {
  background: rgba(168, 85, 247, 0.25);
  color: #c084fc;
}

.btn-action-view:hover {
  background: rgba(99, 102, 241, 0.25);
  color: #818cf8;
}

@media (max-width: 900px) {
  .capacity-overview-card {
    padding: 16px 18px;
    gap: 16px;
  }
  .gauge-left {
    min-width: 0;
    width: 100%;
  }
  .metrics-grid {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }
  .metric-box {
    min-width: 0;
    padding: 10px 8px;
  }
}

.emp-leave-badge {
  display: inline-block;
  margin-top: 2px;
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 700;
  background: rgba(245, 158, 11, 0.18);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.35);
}

.leave-alert-strip {
  margin-top: 10px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 10px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.32);
  color: #fde68a;
  font-size: 12.5px;
}

/* التنقل السريع بالتاريخ */
.quick-date-nav {
  display: inline-flex;
  align-items: center;
  background: rgba(10, 16, 48, 0.78);
  border: 1px solid rgba(137, 153, 226, 0.22);
  border-radius: 12px;
  padding: 3px;
  gap: 3px;
}

.qdate-btn {
  border: none;
  background: transparent;
  color: #a7b6ff;
  font-size: 12px;
  font-weight: 800;
  padding: 6px 11px;
  border-radius: 9px;
  cursor: pointer;
  transition: all 0.16s ease;
}

.qdate-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.06);
}

.qdate-btn.active {
  background: rgba(125, 232, 220, 0.18);
  color: #7de8dc;
}

/* شارات الحِمل على شريط الموظفين */
.emp-meta-badges {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  margin-top: 3px;
}

.emp-load-badge {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 800;
  background: rgba(125, 232, 220, 0.14);
  color: #7de8dc;
  border: 1px solid rgba(125, 232, 220, 0.28);
}

.emp-load-badge.overloaded {
  background: rgba(239, 68, 68, 0.18);
  color: #fca5a5;
  border-color: rgba(239, 68, 68, 0.38);
}

.emp-load-badge.weekend {
  background: rgba(148, 163, 184, 0.14);
  color: #cbd5e1;
  border-color: rgba(148, 163, 184, 0.25);
}

/* مؤشرات فرعية داخل شبكة الإحصائيات */
.m-sub {
  display: block;
  margin-top: 2px;
  font-size: 10px;
  font-weight: 700;
  color: #94a3b8;
}

.m-sub.teal {
  color: #7de8dc;
}

.m-sub.danger {
  color: #fca5a5;
}

/* شريط أزرار الموازنة التلقائية للمدير */
.manager-cascade-strip {
  margin-top: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 16px;
  border-radius: 12px;
  background: rgba(99, 102, 241, 0.12);
  border: 1px solid rgba(129, 140, 248, 0.28);
  font-size: 12.5px;
  color: #e0e7ff;
}

.cascade-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.cascade-btn {
  border-radius: 9px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.18s ease;
}

.cascade-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.cascade-run {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(245, 158, 11, 0.4);
  color: #fde68a;
}

.cascade-rollback {
  background: rgba(125, 232, 220, 0.14);
  border-color: rgba(125, 232, 220, 0.35);
  color: #7de8dc;
}

/* شريط سعة الأسبوع التفاعلي */
.week-strip-section {
  margin-top: 14px;
}

.week-strip-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
}

.week-day-pill {
  background: rgba(14, 21, 58, 0.72);
  border: 1px solid rgba(137, 153, 226, 0.18);
  border-radius: 12px;
  padding: 9px 10px;
  color: #dbe4ff;
  cursor: pointer;
  text-align: right;
  transition: all 0.18s ease;
}

.week-day-pill:hover {
  border-color: rgba(125, 232, 220, 0.5);
  transform: translateY(-2px);
}

.week-day-pill.selected {
  border-color: #7de8dc;
  background: rgba(125, 232, 220, 0.13);
  box-shadow: 0 0 0 1px rgba(125, 232, 220, 0.3);
}

.week-day-pill.weekend {
  opacity: 0.72;
}

.week-day-pill.overloaded:not(.selected) {
  border-color: rgba(239, 68, 68, 0.38);
}

.wd-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 4px;
  margin-bottom: 6px;
}

.wd-name {
  font-size: 11px;
  font-weight: 900;
  color: #fff;
}

.wd-num {
  font-size: 10px;
  color: #8ea0d2;
}

.wd-bar-track {
  height: 5px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
  margin-bottom: 5px;
}

.wd-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #10b981, #7de8dc);
  border-radius: 99px;
}

.wd-bar-fill.overload {
  background: linear-gradient(90deg, #f59e0b, #ef4444);
}

.wd-bottom {
  font-size: 10.5px;
  font-weight: 800;
}

.wd-hours {
  color: #7de8dc;
}

.wd-hours.danger {
  color: #fca5a5;
}

.wd-leave {
  color: #fcd34d;
}

.wd-off {
  color: #94a3b8;
}

/* بانر المتأخرات غير المجدولة */
.overdue-carryover-section {
  margin-top: 16px;
  margin-bottom: 18px;
  background: rgba(127, 29, 29, 0.2);
  border: 1px solid rgba(248, 113, 113, 0.36);
  border-radius: 16px;
  padding: 14px 18px;
}

.overdue-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  cursor: pointer;
}

.overdue-title-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.overdue-badge-icon {
  font-size: 20px;
}

.overdue-title-wrap strong {
  display: block;
  font-size: 13.5px;
  color: #fecaca;
}

.overdue-title-wrap small {
  display: block;
  font-size: 11px;
  color: #fca5a5;
}

.overdue-toggle-btn {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(248, 113, 113, 0.35);
  color: #fecaca;
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
}

.overdue-items-grid {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 10px;
}

.overdue-item-card {
  background: rgba(8, 13, 41, 0.78);
  border: 1px solid rgba(248, 113, 113, 0.25);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
}

.ov-tags {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.ov-days-tag {
  font-size: 10px;
  font-weight: 800;
  color: #fca5a5;
  background: rgba(239, 68, 68, 0.14);
  padding: 2px 7px;
  border-radius: 6px;
}

.ov-rejected-tag {
  font-size: 10px;
  font-weight: 800;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.18);
  padding: 2px 7px;
  border-radius: 6px;
}

.overdue-item-card h4 {
  margin: 0 0 4px;
  font-size: 13px;
  color: #fff;
}

.ov-sub {
  margin: 0;
  font-size: 11px;
  color: #9fb0e3;
}

.ov-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ov-btn-today {
  flex: 1;
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(16, 185, 129, 0.4);
  color: #6ee7b7;
  border-radius: 8px;
  padding: 5px 9px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
}

.ov-btn-today:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ov-btn-shift {
  background: rgba(125, 232, 220, 0.14);
  border: 1px solid rgba(125, 232, 220, 0.3);
  color: #7de8dc;
  border-radius: 8px;
  padding: 5px 9px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
}

/* فلاتر التايم لاين السريعة */
.timeline-filter-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.tfilter-btn {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(137, 153, 226, 0.2);
  color: #a7b6ff;
  border-radius: 9px;
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.16s ease;
}

.tfilter-btn.active {
  background: rgba(125, 232, 220, 0.18);
  border-color: rgba(125, 232, 220, 0.5);
  color: #7de8dc;
}

@media (max-width: 960px) {
  .week-strip-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 580px) {
  .week-strip-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .today-board-container {
    padding: 16px 14px 40px;
  }
  .page-title {
    font-size: 22px;
  }
  .date-picker-wrap {
    margin-right: 0;
    width: 100%;
  }
  .board-date-input {
    width: 100%;
  }
  .timeline-header-bar {
    flex-wrap: wrap;
    gap: 12px;
  }
  .timeline-card {
    width: min(290px, 82vw);
  }
}

@media (max-width: 540px) {
  .header-actions {
    width: 100%;
  }
  .header-secondary-link,
  .refresh-btn {
    flex: 1;
    justify-content: center;
  }
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .shift-alert-card {
    flex-wrap: wrap;
    padding: 12px 14px;
  }
  .alert-action {
    width: 100%;
    display: flex;
    justify-content: flex-end;
  }
}
</style>
