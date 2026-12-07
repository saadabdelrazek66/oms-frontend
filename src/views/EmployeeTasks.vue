<template>
  <section class="tasks-page" dir="rtl">
    <div class="page-topline">
      <div class="page-intro">
        <span class="eyebrow">تسليمات الخطط</span>
        <h2>منشوراتي المطلوبة</h2>
      </div>
      
      <!-- قائمة الموظفين (تظهر للمدير فقط) -->
      <div v-if="isManager" class="manager-controls">
        <label for="userSelect">الموظف:</label>
        <select id="userSelect" v-model="selectedUserId" class="custom-select">
          <option value="">-- مهامي --</option>
          <option v-for="user in users" :key="user.id" :value="user.id">
            {{ user.name }}
          </option>
        </select>
      </div>
    </div>

    <!-- شريط الإحصائيات (إجمالي كامل النتائج المفلترة) -->
    <div class="summary-strip">
      <div class="summary-item">
        <span class="summary-icon teal" aria-hidden="true">◈</span>
        <div>
          <small>الإجمالي</small>
          <strong>{{ taskStats.total }}</strong>
        </div>
      </div>
      <div class="summary-item">
        <span class="summary-icon purple" aria-hidden="true">✓</span>
        <div>
          <small>مُسلّمة</small>
          <strong>{{ taskStats.delivered }}</strong>
        </div>
      </div>
      <div class="summary-item">
        <span class="summary-icon orange" aria-hidden="true">⏳</span>
        <div>
          <small>قيد التسليم</small>
          <strong>{{ taskStats.pending_delivery }}</strong>
        </div>
      </div>
      <div class="summary-item" :class="{ 'summary-alert': taskStats.rejected > 0 }">
        <span class="summary-icon danger" aria-hidden="true">✕</span>
        <div>
          <small>مرفوضة للتعديل</small>
          <strong>{{ taskStats.rejected }}</strong>
        </div>
      </div>
      <div class="summary-item" :class="{ 'summary-alert': taskStats.overdue > 0 }">
        <span class="summary-icon warn" aria-hidden="true">!</span>
        <div>
          <small>متأخرة</small>
          <strong>{{ taskStats.overdue }}</strong>
        </div>
      </div>
      <div v-if="taskStats.needs_my_review > 0" class="summary-item summary-review">
        <span class="summary-icon info" aria-hidden="true">👁</span>
        <div>
          <small>بانتظار مراجعتي</small>
          <strong>{{ taskStats.needs_my_review }}</strong>
        </div>
      </div>
    </div>

    <!-- تنبيه وجود منشورات متأخرة أو مرفوضة خارج نطاق التاريخ المختار -->
    <div
      v-if="outsideRangeAttentionCount > 0 && (deadlineFromFilter || deadlineToFilter)"
      class="outside-attention-banner"
    >
      <span>
        ⚠️ توجد <strong>{{ outsideRangeAttentionCount }}</strong> منشورات متأخرة أو مرفوضة من فترات سابقة خارج فلتر التاريخ الحالي.
      </span>
      <button type="button" class="outside-attention-btn" @click="showOutsideRangeAttention">
        عرض المتأخرات والمرفوضات ↗
      </button>
    </div>

    <!-- شريط سعة اليوم المضغوط (مرجع سريع مرتبط بخطة اليوم) -->
    <div class="compact-capacity-strip" v-if="dailyWorkload">
      <div class="cap-left">
        <span class="cap-icon">⚡</span>
        <span class="cap-label">ساعات اليوم:</span>
        <span class="hours-badge" :class="getWorkloadBadgeClass(dailyWorkload.total_hours, dailyWorkload.max_daily_capacity || 8)">
          {{ dailyWorkload.total_hours }} / {{ dailyWorkload.max_daily_capacity || 8 }} س
        </span>
        <div class="mini-progress-track">
          <div
            class="workload-progress-fill"
            :class="getWorkloadFillClass(dailyWorkload.total_hours, dailyWorkload.max_daily_capacity || 8)"
            :style="{ width: `${computeCapacityPercent(dailyWorkload.total_hours, dailyWorkload.max_daily_capacity || 8)}%` }"
          ></div>
        </div>
        <span v-if="dailyWorkload.is_overloaded" class="cap-status danger">⚠️ مضغوط</span>
        <span v-else class="cap-status ok">متبقٍ {{ dailyWorkload.remaining_hours }} س</span>
      </div>

      <router-link v-if="can('workload.view')" :to="todayBoardLink" class="compact-today-link">
        ⏱️ إدارة ساعات اليوم ↗
      </router-link>
    </div>

    <!-- شريط البحث والفلاتر -->
    <div class="filters-panel">
      <div class="filters-primary-row">
        <div class="filter-group filter-search">
          <label for="taskSearch">بحث سريع</label>
          <div class="search-input-wrap">
            <input
              id="taskSearch"
              v-model="searchQuery"
              type="search"
              class="custom-select small-select search-input"
              placeholder="ابحث بالخطة، النوع، أو المنصة..."
            />
          </div>
        </div>

        <div class="filter-group">
          <label>خطة المحتوى</label>
          <select v-model="planFilter" class="custom-select small-select">
            <option value="">جميع الخطط</option>
            <option v-for="plan in plans" :key="plan.id" :value="plan.id">
              {{ plan.name || plan.title || 'خطة ' + plan.id }}
            </option>
          </select>
        </div>

        <div class="filter-group">
          <label>التسليم</label>
          <select v-model="deliveryFilter" class="custom-select small-select">
            <option value="">الكل</option>
            <option value="pending">لم يُسلم</option>
            <option value="delivered">مُسلم</option>
          </select>
        </div>

        <div class="filter-group">
          <label>اعتماد المدير</label>
          <select v-model="managerReviewFilter" class="custom-select small-select">
            <option value="">الكل</option>
            <option value="قيد الانتظار">قيد الانتظار</option>
            <option value="معتمد">معتمد</option>
            <option value="مرفوض">مرفوض</option>
          </select>
        </div>

        <div class="filter-actions-group">
          <button
            type="button"
            class="filter-toggle-btn"
            :class="{ active: showAdvancedFilters || activeAdvancedCount > 0 }"
            @click="showAdvancedFilters = !showAdvancedFilters"
          >
            <span>⚙️ فلاتر إضافية</span>
            <span v-if="activeAdvancedCount > 0" class="filter-count-pill">{{ activeAdvancedCount }}</span>
            <span class="chevron">{{ showAdvancedFilters ? '▲' : '▼' }}</span>
          </button>

          <button
            v-if="hasActiveFilters"
            type="button"
            class="filter-reset-btn"
            @click="resetFilters"
            title="مسح كافة الفلاتر"
          >
            ✕ مسح
          </button>
        </div>
      </div>

      <div v-show="showAdvancedFilters" class="filters-advanced-row">
        <div class="filter-group">
          <label>نوع المنشور</label>
          <select v-model="postTypeFilter" class="custom-select small-select">
            <option value="">الكل</option>
            <option v-for="typeOpt in postTypeOptions" :key="typeOpt" :value="typeOpt">
              {{ typeOpt }}
            </option>
          </select>
        </div>
        <div class="filter-group">
          <label>دوري في المنشور</label>
          <select v-model="roleFilter" class="custom-select small-select">
            <option value="">الكل</option>
            <option value="designer">منفذ فقط</option>
            <option value="reviewer">مراجع فقط</option>
          </select>
        </div>
        <div class="filter-group">
          <label>حالة القسم</label>
          <select v-model="reviewFilter" class="custom-select small-select">
            <option value="">الكل</option>
            <option value="قيد الانتظار">قيد الانتظار</option>
            <option value="معتمد">معتمد</option>
            <option value="مرفوض">مرفوض</option>
          </select>
        </div>
        <div class="filter-group">
          <label>حالة النشر</label>
          <select v-model="publishStatusFilter" class="custom-select small-select">
            <option value="">الكل</option>
            <option value="تم النشر">تم النشر</option>
            <option value="لم يتم">لم يتم</option>
          </select>
        </div>
        <div class="filter-group">
          <label>الديدلاين (من)</label>
          <input type="date" v-model="deadlineFromFilter" class="custom-select small-select" />
        </div>
        <div class="filter-group">
          <label>الديدلاين (إلى)</label>
          <input type="date" v-model="deadlineToFilter" class="custom-select small-select" />
        </div>
      </div>
    </div>

    <!-- شريط التبويبات السريعة فوق الجدول -->
    <div class="quick-tabs-strip" role="tablist" aria-label="تصنيفات سريعة">
      <button
        v-for="tab in quickTabItems"
        :key="tab.key"
        type="button"
        class="qtab-btn"
        :class="[tab.theme, { active: quickTab === tab.key }]"
        @click="quickTab = tab.key"
      >
        <span>{{ tab.label }}</span>
        <span class="qtab-count">{{ tab.count }}</span>
      </button>
    </div>

    <div class="tasks-card">
      <div class="card-heading">
        <h3>جدول التسليمات <span>{{ totalItems }}</span></h3>
      </div>

      <div class="table-responsive" tabindex="0" aria-label="جدول التسليمات قابل للتمرير أفقيًا">
        <table class="tasks-table" :aria-busy="isLoading">
          <thead>
            <tr>
              <th scope="col" style="width: 50px; text-align: center;">#</th>
              <th scope="col">النوع والمنصة</th>
              <th scope="col">دوري والأطراف</th>
              <th scope="col">الديدلاين</th>
              <th scope="col" class="text-center">التسليم</th>
              <th scope="col" class="text-center">القسم</th>
              <th scope="col" class="text-center">المدير</th>
              <th scope="col">إجراء</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="isLoading">
              <td colspan="8" class="state-cell">
                <span class="spinner" aria-hidden="true"></span>
                جارٍ التحميل...
              </td>
            </tr>
            <tr v-else-if="tasks.length === 0">
              <td colspan="8" class="state-cell">
                <span v-if="hasActiveFilters">لا توجد نتائج مطابقة للفلاتر الحالية.</span>
                <span v-else>لا توجد منشورات مطلوبة حالياً.</span>
                <button v-if="hasActiveFilters" type="button" class="inline-reset-link" @click="resetFilters">
                  مسح الفلاتر
                </button>
              </td>
            </tr>
            <tr v-for="(task, index) in tasks" v-else :key="task.id">
              <td class="text-center row-num-cell" style="font-weight: 700; color: #8792be; width: 50px; vertical-align: middle;">{{ ((currentPage - 1) * perPage) + index + 1 }}</td>
              
              <!-- 1. النوع والمنصة والعميل -->
              <td>
                <div class="task-cell">
                  <div class="task-avatar" aria-hidden="true">{{ getInitials(task.post_type || 'مهمة') }}</div>
                  <div class="task-info">
                    <strong>{{ task.post_type || 'غير محدد' }}</strong>
                    <small v-if="task.plan_name || task.client_name" class="plan-name-label">
                      <template v-if="task.client_name">🏢 {{ task.client_name }} • </template>
                      <template v-if="task.plan_name">📁 {{ task.plan_name }}</template>
                    </small>
                    <p v-if="task.objective_excerpt" class="objective-excerpt" :title="task.objective_excerpt">
                      {{ task.objective_excerpt }}
                    </p>
                    <p class="desc-text" v-if="task.publishing_platform">
                      {{ safeJoin(task.publishing_platform) }}
                    </p>
                    <div class="smart-badges-container">
                      <span v-if="task.is_urgent" class="smart-badge badge-urgent-glow" title="منشور عاجل ذو أولوية قصوى">🔥 عاجل</span>
                      <span v-if="task.is_displaced" class="smart-badge badge-displaced-glow" :title="task.displaced_reason || 'تم الترحيل بقرار إداري لإفساح المجال لمنشور طارئ'">🔄 مُرحّل رسمياً</span>
                      <span v-for="badge in task.smart_badges" :key="badge.text" class="smart-badge" :style="{ backgroundColor: badge.color }">
                        {{ badge.text }}
                      </span>
                    </div>
                  </div>
                </div>
              </td>

              <!-- 2. دوري في المهمة والأطراف -->
              <td>
                <div class="role-context">
                  <template v-if="task.role_in_post === 'designer' || (!task.role_in_post && task.designer_id == targetUserId)">
                    <span class="status-badge role-designer">🎨 المنفذ</span>
                    <div class="parties-info">
                      <small>المراجعون:</small>
                      <span>{{ task.reviewer_names && task.reviewer_names.length ? safeJoin(task.reviewer_names) : 'لا يوجد مراجعين' }}</span>
                    </div>
                    <div class="parties-info" v-if="task.execution_started_at">
                      <small>تم التكليف:</small>
                      <span style="color: #7de8dc;">{{ formatDate(task.execution_started_at) }}</span>
                    </div>
                  </template>

                  <template v-else-if="task.role_in_post === 'reviewer' || !task.role_in_post">
                    <span class="status-badge role-reviewer">🧐 المراجع</span>
                    <div class="parties-info">
                      <small>المنفذ:</small>
                      <span style="color: #c994ff;">{{ task.designer_name }}</span>
                    </div>
                    <div v-if="task.my_review_status" class="parties-info">
                      <small>حالتك:</small>
                      <span :class="getMyReviewTextClass(task.my_review_status)">{{ formatMyReviewLabel(task.my_review_status) }}</span>
                    </div>
                  </template>

                  <template v-else-if="task.role_in_post === 'media_buyer'">
                    <span class="status-badge role-mediabuyer">📢 ميديا باير</span>
                    <div class="parties-info">
                      <small>المنفذ:</small>
                      <span style="color: #c994ff;">{{ task.designer_name }}</span>
                    </div>
                  </template>

                  <template v-else>
                    <span class="status-badge badge-pending">👁️ متابعة</span>
                    <div class="parties-info">
                      <small>المنفذ:</small>
                      <span>{{ task.designer_name }}</span>
                    </div>
                  </template>
                </div>
              </td>

              <!-- 3. الديدلاين وساعات العمل -->
              <td>
                <div style="display: flex; flex-direction: column; gap: 4px;">
                  <span :class="['status-badge', getDeadlineTheme(task)]">
                    🕒 {{ formatDate(task.effective_deadline || task.deadline) }}
                  </span>
                  <div class="task-hours-strip">
                    <span
                      v-if="task.is_scheduled_today"
                      class="hours-tag"
                      :title="`إجمالي ساعات المنشور: ${task.total_estimated_hours || 2} س`"
                    >
                      ⏱️ <strong>{{ task.allocated_hours_today }}</strong> س اليوم
                    </span>
                    <span
                      v-else
                      class="hours-tag hours-est-muted"
                      title="الوقت المقدر لتنفيذ المنشور"
                    >
                      ⏱️ {{ task.total_estimated_hours || 2 }} س مقدرة
                    </span>
                    <span
                      v-if="task.is_partially_shifted"
                      class="smart-badge badge-partial-glow"
                      :title="`تم تشفيت ${task.shifted_hours_to_future} ساعة من هذا المنشور إلى ${task.shifted_to_date ? formatShortDate(task.shifted_to_date) : 'يوم لاحق'}`"
                    >
                      🔄 مشفت {{ task.shifted_hours_to_future }}س ({{ task.shifted_to_date ? formatShortDate(task.shifted_to_date) : 'لاحقاً' }})
                    </span>
                    <span v-if="task.is_shifted_to_today" class="smart-badge badge-incoming-glow" :title="`ساعات قادمة من ${task.shifted_from_date}`">
                      📥 من {{ formatShortDate(task.shifted_from_date) }}
                    </span>
                  </div>
                  <small v-if="task.is_displaced && task.original_deadline" style="color: #a78bfa; font-size: 10px; font-weight: bold;" :title="task.displaced_reason || 'تم الترحيل بقرار إداري'">
                    السابق: {{ formatDate(task.original_deadline) }}
                  </small>
                </div>
              </td>

              <!-- 4. موقف التسليم -->
              <td class="text-center">
                <div v-if="task.is_rejected" class="delivery-rejected-box">
                  <span class="status-badge badge-danger">
                    🔄 مطلوب إعادة التسليم
                  </span>
                  <small
                    v-if="task.latest_rejection_reason"
                    class="rejection-reason-hint"
                    :title="`${task.latest_rejection_by ? task.latest_rejection_by + ': ' : ''}${task.latest_rejection_reason}`"
                  >
                    {{ task.latest_rejection_reason }}
                  </small>
                </div>
                <span v-else-if="task.delivered_at" class="status-badge badge-teal">
                  ✅ مُسلم
                  <small style="display:block; font-size: 10px; margin-top: 3px;">{{ formatDate(task.delivered_at) }}</small>
                </span>
                <span v-else class="status-badge badge-pending">
                  ⏳ لم يُسلم
                </span>
              </td>

              <!-- 5. حالة القسم -->
              <td class="text-center">
                <span :class="['status-badge', getStatusTheme(task.review_status)]">
                  {{ task.review_status || 'قيد الانتظار' }}
                </span>
              </td>

              <!-- 6. اعتماد المدير -->
              <td class="text-center">
                <span :class="['status-badge', getStatusTheme(task.manager_review_status)]">
                  {{ task.manager_review_status || 'قيد الانتظار' }}
                </span>
              </td>

              <!-- 7. الإجراءات -->
              <td>
                <div class="actions-cell">
                  <button
                    type="button"
                    class="preview-btn"
                    @click="openPostPreview(task)"
                    title="معاينة سريعة لتفاصيل المنشور وسجل الملاحظات"
                  >
                    👁️ معاينة
                  </button>
                  <router-link :to="{ path: `/plan-board/${task.content_plan_id}`, query: { postId: task.id } }" class="primary-btn small-btn" title="فتح المنشور للتسليم أو المراجعة">
                    <span aria-hidden="true">📊</span> فتح
                  </router-link>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <!-- Pagination Controls -->
      <div v-if="lastPage > 1" class="pagination-controls">
        <button class="secondary-btn" :disabled="currentPage === 1" @click="changePage(currentPage - 1)">السابق</button>
        <span class="page-info">صفحة {{ currentPage }} من {{ lastPage }}</span>
        <button class="secondary-btn" :disabled="currentPage === lastPage" @click="changePage(currentPage + 1)">التالي</button>
      </div>
    </div>

    <!-- مودال المعاينة السريعة لتفاصيل المنشور -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showPreviewModal" class="preview-modal-overlay" @click.self="closePreviewModal">
          <div class="preview-modal-card" dir="rtl">
            <div class="pm-header">
              <div>
                <span class="pm-eyebrow">
                  <template v-if="previewPost?.client_name">🏢 {{ previewPost.client_name }} • </template>
                  📁 {{ previewPost?.plan_name || previewFallbackTask?.plan_name || 'خطة محتوى' }}
                </span>
                <h3>
                  {{ previewPost?.post_type || previewFallbackTask?.post_type || 'تفاصيل المنشور' }}
                  <span v-if="previewPost?.is_urgent" class="urgent-inline-pill">🔥 عاجل</span>
                </h3>
              </div>
              <button type="button" class="pm-close" @click="closePreviewModal" aria-label="إغلاق">&times;</button>
            </div>

            <div v-if="isPreviewLoading" class="pm-loading">
              <span class="spinner" aria-hidden="true"></span>
              <span>جارٍ تحميل تفاصيل المنشور...</span>
            </div>

            <div v-else-if="previewPost" class="pm-body">
              <div class="pm-meta-row">
                <span v-if="previewPost.publishing_platform">📱 المنصة: <strong>{{ safeJoin(previewPost.publishing_platform) }}</strong></span>
                <span v-if="previewPost.deadline || previewPost.target_date">🕒 الديدلاين: <strong>{{ formatDate(previewPost.deadline || previewPost.target_date) }}</strong></span>
                <span>⏱️ المقدر: <strong>{{ previewPost.estimated_hours }} س</strong></span>
                <span>🎨 المنفذ: <strong>{{ previewPost.designer_name }}</strong></span>
              </div>

              <!-- سجل أسباب الرفض الكامل -->
              <div v-if="previewPost.rejection_timeline?.length" class="pm-rejections-box">
                <h4>🚨 سجل ملاحظات الرفض والتعديلات المطلوبة ({{ previewPost.rejection_timeline.length }})</h4>
                <div v-for="(rej, idx) in previewPost.rejection_timeline" :key="idx" class="pm-rej-item">
                  <div class="pm-rej-top">
                    <span class="pm-rej-scope">{{ rej.scope_label }}</span>
                    <span class="pm-rej-by">{{ rej.reviewer_name }}</span>
                    <small v-if="rej.date">{{ formatDate(rej.date) }}</small>
                  </div>
                  <p>{{ rej.reason || 'لم يُكتب سبب تفصيلي.' }}</p>
                </div>
              </div>

              <div class="pm-fields-grid">
                <div v-if="previewPost.objective" class="pm-field-box">
                  <label>🎯 الهدف (Objective)</label>
                  <p>{{ previewPost.objective }}</p>
                </div>
                <div v-if="previewPost.detailed_idea" class="pm-field-box">
                  <label>💡 شرح الفكرة التفصيلي</label>
                  <p>{{ previewPost.detailed_idea }}</p>
                </div>
                <div v-if="previewPost.caption" class="pm-field-box">
                  <label>✍️ الكابشن (Caption)</label>
                  <p>{{ previewPost.caption }}</p>
                </div>
                <div v-if="previewPost.tov || previewPost.call_to_action || previewPost.hashtags" class="pm-field-box pm-inline-meta">
                  <div v-if="previewPost.tov"><strong>نبرة الصوت (TOV):</strong> {{ previewPost.tov }}</div>
                  <div v-if="previewPost.call_to_action"><strong>Call to Action:</strong> {{ previewPost.call_to_action }}</div>
                  <div v-if="previewPost.hashtags"><strong>الهاشتاجات:</strong> {{ previewPost.hashtags }}</div>
                </div>
                <div v-if="previewPost.notes" class="pm-field-box">
                  <label>📝 ملاحظات إضافية</label>
                  <p>{{ previewPost.notes }}</p>
                </div>
                <div v-if="previewPost.reference_link || previewPost.delivery_links || previewPost.final_delivery_link" class="pm-field-box pm-links-box">
                  <label>🔗 الروابط المرفقة</label>
                  <div v-if="previewPost.reference_link" class="pm-link-row">
                    <span>المرجع:</span>
                    <span class="pm-link-val">{{ previewPost.reference_link }}</span>
                  </div>
                  <div v-if="previewPost.delivery_links" class="pm-link-row">
                    <span>روابط التسليم:</span>
                    <span class="pm-link-val">{{ previewPost.delivery_links }}</span>
                  </div>
                  <div v-if="previewPost.final_delivery_link" class="pm-link-row">
                    <span>التسليم النهائي:</span>
                    <span class="pm-link-val">{{ previewPost.final_delivery_link }}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="pm-footer">
              <button type="button" class="secondary-btn" @click="closePreviewModal">إغلاق</button>
              <router-link
                v-if="previewFallbackTask?.content_plan_id"
                :to="{ path: `/plan-board/${previewFallbackTask.content_plan_id}`, query: { postId: previewFallbackTask.id } }"
                class="primary-btn small-btn"
                @click="closePreviewModal"
              >
                📊 فتح في شيت الخطة للتسليم أو المراجعة ↗
              </router-link>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch, computed } from 'vue';
import api from '../axios';
import { getCachedOptions } from '@/utils/optionsCache';
import alertService from '@/services/alertService';
import { usePermissions } from '@/composables/usePermissions';
import {
  getInitials,
  safeJoinList as safeJoin,
  formatArabicShortDateTime as formatDate,
  formatShortArabicDate as formatShortDate,
  computeCapacityPercent,
  getWorkloadBadgeClass,
  getWorkloadFillClass,
} from '@/utils/workloadHelper';

const { can } = usePermissions();

const tasks = ref([]);
const users = ref([]);
const selectedUserId = ref('');
const isManager = ref(false);
const targetUserId = ref(null); // المتغير الجديد لحفظ الـ ID للموظف المعروض
const isLoading = ref(true);

const getDefaultMonthBounds = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const lastDay = new Date(y, m, 0).getDate();
  const pad = (n) => String(n).padStart(2, '0');
  return {
    from: `${y}-${pad(m)}-01`,
    to: `${y}-${pad(m)}-${pad(lastDay)}`,
  };
};

const defaultMonthBounds = getDefaultMonthBounds();

// Pagination & Filters Variables
const currentPage = ref(1);
const lastPage = ref(1);
const totalItems = ref(0);
const perPage = ref(12);
const searchQuery = ref('');
const showAdvancedFilters = ref(true);
const deliveryFilter = ref('');
const reviewFilter = ref('');
const managerReviewFilter = ref('');
const publishStatusFilter = ref('');
const postTypeFilter = ref('');
const roleFilter = ref('');
const quickTab = ref('all');
const deadlineFromFilter = ref(defaultMonthBounds.from);
const deadlineToFilter = ref(defaultMonthBounds.to);
const planFilter = ref('');

const plans = ref([]);
const availablePostTypes = ref([]);
const outsideRangeAttentionCount = ref(0);
const taskStats = ref({
  total: 0,
  delivered: 0,
  pending_delivery: 0,
  rejected: 0,
  overdue: 0,
  needs_my_review: 0,
  urgent: 0,
  needs_attention: 0,
});

const postTypeOptions = computed(() => {
  const list = [...availablePostTypes.value];
  if (postTypeFilter.value && !list.includes(postTypeFilter.value)) {
    list.unshift(postTypeFilter.value);
  }
  return list;
});

const activeAdvancedCount = computed(() =>
  [
    postTypeFilter.value,
    roleFilter.value,
    reviewFilter.value,
    publishStatusFilter.value,
    deadlineFromFilter.value,
    deadlineToFilter.value,
  ].filter(Boolean).length
);

const hasActiveFilters = computed(() =>
  Boolean(
    searchQuery.value.trim() ||
    planFilter.value ||
    deliveryFilter.value ||
    managerReviewFilter.value ||
    quickTab.value !== 'all' ||
    activeAdvancedCount.value > 0
  )
);

const totalTasks = computed(() => taskStats.value.total ?? totalItems.value);

const quickTabItems = computed(() => {
  const s = taskStats.value;
  const items = [
    { key: 'all', label: 'الكل', count: s.total ?? 0, theme: 'tab-default' },
    { key: 'needs_attention', label: '🚨 يحتاج تدخل فوري', count: s.needs_attention ?? 0, theme: (s.needs_attention ?? 0) > 0 ? 'tab-danger' : 'tab-default' },
    { key: 'pending_delivery', label: '⏳ قيد التسليم', count: s.pending_delivery ?? 0, theme: 'tab-warn' },
    { key: 'urgent', label: '🔥 عاجل', count: s.urgent ?? 0, theme: 'tab-orange' },
  ];
  if ((s.needs_my_review ?? 0) > 0 || quickTab.value === 'needs_review') {
    items.splice(2, 0, {
      key: 'needs_review',
      label: '🧐 بانتظار مراجعتي',
      count: s.needs_my_review ?? 0,
      theme: 'tab-info',
    });
  }
  return items;
});

// مودال المعاينة السريعة للمنشور
const showPreviewModal = ref(false);
const isPreviewLoading = ref(false);
const previewPost = ref(null);
const previewFallbackTask = ref(null);

const openPostPreview = async (task) => {
  previewFallbackTask.value = task;
  previewPost.value = null;
  showPreviewModal.value = true;
  isPreviewLoading.value = true;
  try {
    const res = await api.get(`/plan-posts/${task.id}`);
    if (res.data?.success && res.data?.data) {
      previewPost.value = res.data.data;
    }
  } catch (err) {
    console.error('Error loading post preview:', err);
    alertService.error(err.response?.data?.message || 'تعذر تحميل تفاصيل المنشور.');
    showPreviewModal.value = false;
  } finally {
    isPreviewLoading.value = false;
  }
};

const closePreviewModal = () => {
  showPreviewModal.value = false;
  previewPost.value = null;
  previewFallbackTask.value = null;
};

const resetFilters = () => {
  searchQuery.value = '';
  planFilter.value = '';
  deliveryFilter.value = '';
  managerReviewFilter.value = '';
  postTypeFilter.value = '';
  roleFilter.value = '';
  quickTab.value = 'all';
  reviewFilter.value = '';
  publishStatusFilter.value = '';
  deadlineFromFilter.value = '';
  deadlineToFilter.value = '';
};

const showOutsideRangeAttention = () => {
  deadlineFromFilter.value = '';
  deadlineToFilter.value = '';
  quickTab.value = 'needs_attention';
};

const getDeadlineTheme = (task) => {
  if (task?.is_rejected) return 'badge-danger';
  if (task?.final_delivered_at || (task?.delivered_at && !task?.is_rejected)) return 'badge-teal';
  const rawDeadline = task?.effective_deadline || task?.deadline;
  if (!rawDeadline) return 'badge-pending';

  const now = new Date();
  const taskDate = new Date(rawDeadline);
  const diffHours = (taskDate - now) / (1000 * 60 * 60);

  if (diffHours < 0) return 'badge-danger';
  if (diffHours < 24) return 'badge-warning';
  return 'badge-teal';
};

const formatMyReviewLabel = (status) => {
  if (status === 'معتمد') return 'اعتمدتَه ✅';
  if (status === 'مرفوض') return 'رفضتَه ❌';
  return '⏳ بانتظار مراجعتك';
};

const getMyReviewTextClass = (status) => {
  if (status === 'معتمد') return 'myrev-approved';
  if (status === 'مرفوض') return 'myrev-rejected';
  return 'myrev-pending';
};

const getStatusTheme = (status) => {
  if (status === 'معتمد') return 'badge-teal';
  if (status === 'مرفوض') return 'badge-danger';
  return 'badge-pending';
};

const fetchTasks = async () => {
  isLoading.value = true;
  try {
    const params = {
      page: currentPage.value,
      search: searchQuery.value.trim(),
      delivery_status: deliveryFilter.value,
      review_status: reviewFilter.value,
      manager_review_status: managerReviewFilter.value,
      actual_publish_status: publishStatusFilter.value,
      post_type: postTypeFilter.value,
      role_filter: roleFilter.value,
      quick_tab: quickTab.value,
      deadline_from: deadlineFromFilter.value,
      deadline_to: deadlineToFilter.value,
      content_plan_id: planFilter.value
    };
    if (selectedUserId.value) params.user_id = selectedUserId.value;
    
    const response = await api.get('/user-tasks', { params });
    
    tasks.value = response.data.tasks.data;
    currentPage.value = response.data.tasks.current_page;
    lastPage.value = response.data.tasks.last_page;
    totalItems.value = response.data.tasks.total;
    perPage.value = response.data.tasks.per_page || 12;
    if (response.data.stats) {
      taskStats.value = response.data.stats;
    }
    outsideRangeAttentionCount.value = response.data.outside_range_attention_count || 0;
    if (Array.isArray(response.data.available_post_types)) {
      availablePostTypes.value = response.data.available_post_types;
    }
    
    isManager.value = response.data.is_manager;
    targetUserId.value = response.data.target_user_id; // حفظ الـ ID لمعرفة دور الموظف
    
    if (isManager.value && users.value.length === 0) {
      fetchUsers();
    }
  } catch (error) {
    console.error('Error fetching tasks:', error);
  } finally {
    isLoading.value = false;
  }
};

const fetchUsers = async () => {
  try {
    const response = await getCachedOptions('/users/options');
    users.value = response.data.data || response.data;
  } catch (error) {
    console.error('Error fetching users:', error);
  }
};

const fetchPlans = async () => {
  try {
    const response = await getCachedOptions('/content-plans/options');
    plans.value = response.data.data || response.data;
  } catch (error) {
    console.error('Error fetching plans:', error);
  }
};

const dailyWorkload = ref(null);

const todayBoardLink = computed(() => ({
  path: '/today-board',
  query: selectedUserId.value ? { user_id: selectedUserId.value } : {},
}));

const fetchWorkload = async () => {
  try {
    const params = {};
    if (selectedUserId.value) params.user_id = selectedUserId.value;
    const res = await api.get('/workload/daily-capacity', { params });
    if (res.data?.success) {
      dailyWorkload.value = res.data.data;
    }
  } catch (err) {
    console.error('Error fetching workload:', err);
  }
};

let searchDebounceTimer = null;

watch(searchQuery, () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    currentPage.value = 1;
    fetchTasks();
  }, 300);
});

watch(selectedUserId, () => {
  currentPage.value = 1;
  fetchTasks();
  fetchWorkload();
});

watch([
  deliveryFilter, reviewFilter, managerReviewFilter, 
  publishStatusFilter, postTypeFilter, roleFilter, quickTab, deadlineFromFilter, 
  deadlineToFilter, planFilter
], () => {
  currentPage.value = 1;
  fetchTasks();
});

const changePage = (page) => {
  if (page >= 1 && page <= lastPage.value) {
    currentPage.value = page;
    fetchTasks();
  }
};

onMounted(() => {
  fetchTasks();
  fetchPlans();
  fetchWorkload();
});

onBeforeUnmount(() => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
});
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&display=swap');

:global(*) {
  box-sizing: border-box;
}

.tasks-page {
  min-height: 100%;
  color: #edf0ff;
  font-family: 'Cairo', sans-serif;
}

.page-topline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 10px;
}

.page-intro { min-width: 0; }

.eyebrow {
  display: inline-block;
  color: #76e8de;
  font-size: 11px;
  line-height: 1.3;
  font-weight: 700;
  letter-spacing: .35px;
}

.page-topline h2 {
  margin: 2px 0 0;
  color: #f5f6ff;
  font-size: clamp(20px, 1.9vw, 24px);
  line-height: 1.25;
  font-weight: 800;
}

.page-topline p {
  max-width: 680px;
  margin: 0;
  color: #9aa4cf;
  font-size: 14px;
  line-height: 1.7;
}

.manager-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 220px;
}

.manager-controls label {
  color: #c7cde8;
  font-size: 13px;
  font-weight: 600;
}

.custom-select {
  width: 100%;
  border: 1px solid rgba(145, 160, 230, .2);
  border-radius: 10px;
  outline: 0;
  color: #eef0ff;
  background: rgba(6, 11, 37, .46);
  font: inherit;
  font-size: 14px;
  min-height: 48px;
  padding: 0 13px;
  cursor: pointer;
}

.custom-select:focus {
  border-color: #76e8de;
  box-shadow: 0 0 0 3px rgba(118, 232, 222, .1);
}

.custom-select option {
  background: #171d52;
  color: #fff;
}

.primary-btn {
  min-height: 48px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 19px;
  border-radius: 11px;
  font: inherit;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  transition: transform .2s ease, filter .2s ease;
  border: 0;
  color: #12183f;
  background: linear-gradient(110deg, #7de8dc, #b28aff);
  box-shadow: 0 9px 22px rgba(111, 222, 211, .13);
  text-decoration: none;
}

.primary-btn.small-btn {
  min-height: 38px;
  font-size: 13px;
  padding: 0 14px;
}

.primary-btn span {
  font-size: 18px;
  line-height: 0;
}

.primary-btn:hover {
  transform: translateY(-2px);
  filter: brightness(1.06);
}

.summary-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 1px;
  overflow: hidden;
  margin-bottom: 10px;
  border: 1px solid rgba(137, 153, 226, .13);
  border-radius: 12px;
  background: rgba(137, 153, 226, .13);
}

.summary-strip > div {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  background: rgba(21, 29, 73, .68);
}

.summary-strip > div.summary-alert {
  background: rgba(127, 29, 29, 0.32);
}

.summary-strip > div.summary-review {
  background: rgba(14, 116, 144, 0.25);
}

.summary-icon {
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  font-size: 16px;
}

.teal { color: #7de8dc; background: rgba(93, 222, 209, .12); }
.purple { color: #c994ff; background: rgba(180, 112, 255, .12); }
.orange { color: #ffd166; background: rgba(255, 209, 102, .12); }
.danger { color: #fca5a5; background: rgba(239, 68, 68, .18); }
.warn { color: #fde68a; background: rgba(245, 158, 11, .18); }
.info { color: #67e8f9; background: rgba(34, 211, 238, .16); }

.outside-attention-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 10px;
  padding: 9px 14px;
  border-radius: 10px;
  background: rgba(127, 29, 29, 0.26);
  border: 1px solid rgba(248, 113, 113, 0.35);
  color: #fecaca;
  font-size: 12.5px;
}

.outside-attention-btn {
  background: rgba(248, 113, 113, 0.22);
  border: 1px solid rgba(248, 113, 113, 0.45);
  color: #fff;
  padding: 5px 12px;
  border-radius: 8px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.outside-attention-btn:hover {
  background: rgba(248, 113, 113, 0.35);
}

.summary-strip small, .summary-strip strong { display: block; }
.summary-strip small { color: #929dc8; font-size: 11px; line-height: 1.3; }
.summary-strip strong { margin-top: 1px; color: #eef0ff; font-size: 19px; line-height: 1.2; }

/* شريط سعة اليوم المضغوط */
.compact-capacity-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  background: rgba(15, 23, 61, 0.7);
  border: 1px solid rgba(137, 153, 226, 0.18);
  border-radius: 10px;
  padding: 6px 14px;
  margin-bottom: 10px;
}

.cap-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.cap-icon {
  font-size: 16px;
}

.cap-label {
  font-size: 13px;
  font-weight: 700;
  color: #cbd5e1;
}

.mini-progress-track {
  width: 110px;
  height: 6px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 999px;
  overflow: hidden;
}

.cap-status {
  font-size: 12px;
  font-weight: 700;
}

.cap-status.danger { color: #f87171; }
.cap-status.ok { color: #7de8dc; }

.compact-today-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;
  background: rgba(125, 232, 220, 0.12);
  border: 1px solid rgba(125, 232, 220, 0.3);
  color: #7de8dc;
  font-size: 12px;
  font-weight: 800;
  text-decoration: none;
  transition: transform 0.15s, background 0.15s;
}

.compact-today-link:hover {
  background: rgba(125, 232, 220, 0.22);
  transform: translateY(-1px);
}

.hours-badge {
  font-size: 12px;
  font-weight: 800;
  padding: 3px 10px;
  border-radius: 20px;
}
.hours-badge.badge-green {
  background: rgba(34, 197, 94, 0.15);
  color: #4ade80;
  border: 1px solid rgba(34, 197, 94, 0.3);
}
.hours-badge.badge-orange {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
}
.hours-badge.badge-red {
  background: rgba(239, 68, 68, 0.15);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.3);
}
.workload-progress-fill {
  height: 100%;
  border-radius: 6px;
  transition: width 0.4s ease, background-color 0.4s ease;
}
.fill-green {
  background: linear-gradient(90deg, #10b981, #34d399);
}
.fill-orange {
  background: linear-gradient(90deg, #f59e0b, #fbbf24);
}
.fill-red {
  background: linear-gradient(90deg, #ef4444, #f87171);
}
.badge-urgent-glow {
  background: rgba(239, 68, 68, 0.2) !important;
  color: #ff8b9f !important;
  border: 1px solid rgba(239, 68, 68, 0.4) !important;
  font-weight: 800;
}
.badge-displaced-glow {
  background: rgba(147, 51, 234, 0.2) !important;
  color: #d8b4fe !important;
  border: 1px solid rgba(168, 85, 247, 0.4) !important;
  font-weight: 700;
}

.tasks-card {
  overflow: hidden;
  border: 1px solid rgba(137, 153, 226, .13);
  border-radius: 18px;
  background: rgba(15, 22, 61, .65);
}

.card-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22px 24px 18px;
}

.card-heading h3 {
  margin: 0;
  color: #f0f2ff;
  font-size: 18px;
  line-height: 1.4;
}

.card-heading h3 span {
  display: inline-block;
  margin-right: 7px;
  padding: 3px 8px;
  border-radius: 7px;
  color: #7de8dc;
  background: rgba(89, 220, 207, .11);
  font-size: 12px;
  vertical-align: middle;
}

.card-heading p { margin: 5px 0 0; color: #8691bf; font-size: 12px; line-height: 1.6; }

.table-responsive {
  overflow-x: auto;
  overscroll-behavior-inline: contain;
  scrollbar-width: thin;
}

.tasks-table {
  width: 100%;
  min-width: 960px; /* تم زيادة العرض لاستيعاب العمود الجديد */
  border-collapse: collapse;
  text-align: right;
}

.tasks-table th, .tasks-table td {
  padding: 15px 20px;
  border-top: 1px solid rgba(138, 152, 222, .09);
  vertical-align: middle;
}

.tasks-table th {
  color: #8792be;
  background: rgba(10, 16, 47, .35);
  font-size: 13px;
  line-height: 1.5;
  font-weight: 700;
  white-space: nowrap;
}

.tasks-table td {
  color: #d9ddf5;
  font-size: 14px;
  line-height: 1.6;
}

.row-num-cell {
  text-align: center !important;
  font-weight: 700;
  color: #8792be !important;
  width: 50px;
}

.text-center { text-align: center; }

.task-cell {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 170px;
}

.task-avatar {
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  display: grid;
  place-items: center;
  border-radius: 11px;
  color: #252058;
  background: linear-gradient(145deg, #80e8df, #ac84fa);
  font-size: 13px;
  font-weight: 800;
}

.task-info strong {
  display: block;
  color: #fff;
  font-size: 14px;
  line-height: 1.5;
  white-space: nowrap;
}

.desc-text {
  margin: 0;
  color: #929dc8;
  font-size: 12px;
  line-height: 1.6;
}

/* تنسيقات عمود الأدوار والأطراف */
.role-context {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
  min-width: 180px;
}

.role-designer {
  background: rgba(180, 112, 255, 0.15) !important;
  color: #c994ff !important;
  border-color: rgba(180, 112, 255, 0.2) !important;
}

.role-reviewer {
  background: rgba(93, 222, 209, 0.15) !important;
  color: #7de8dc !important;
  border-color: rgba(93, 222, 209, 0.2) !important;
}

.parties-info {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px;
  font-size: 12px;
  line-height: 1.4;
}

.parties-info small {
  color: #8490bd;
  font-weight: 600;
}

.parties-info span {
  color: #eef0ff;
}

.status-badge {
  display: inline-block;
  padding: 6px 11px;
  border: 1px solid transparent;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.badge-teal {
  color: #7de8dc;
  background: rgba(93, 222, 209, .12);
  border-color: rgba(93, 222, 209, .2);
}

.badge-pending {
  color: #a3add1;
  background: rgba(163, 173, 209, .12);
  border-color: rgba(163, 173, 209, .2);
}

.badge-danger {
  color: #ff94ab;
  background: rgba(255, 103, 139, .12);
  border-color: rgba(255, 103, 139, .2);
}

.badge-warning {
  color: #ffd166;
  background: rgba(255, 209, 102, .12);
  border-color: rgba(255, 209, 102, .2);
}

.actions-cell {
  display: flex;
  gap: 8px;
}

.state-cell {
  height: 160px;
  color: #8e99c3 !important;
  text-align: center !important;
  font-size: 14px !important;
}

.spinner {
  width: 18px;
  height: 18px;
  display: inline-block;
  margin-left: 8px;
  vertical-align: middle;
  border: 2px solid rgba(125, 232, 220, .25);
  border-top-color: #7de8dc;
  border-radius: 50%;
  animation: spin .7s linear infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }

/* ستايلات البحث والفلاتر والباجينيشن (Pagination) */
.filters-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
  background: rgba(15, 22, 61, .65);
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid rgba(137, 153, 226, .13);
}

.filters-primary-row {
  display: grid;
  grid-template-columns: minmax(200px, 1.4fr) repeat(3, minmax(140px, 1fr)) auto;
  gap: 8px;
  align-items: end;
}

.filters-advanced-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(137, 153, 226, .12);
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.filter-group label {
  color: #c7cde8;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.search-input {
  cursor: text;
}

.filter-actions-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-toggle-btn {
  min-height: 33px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 11px;
  border-radius: 9px;
  border: 1px solid rgba(145, 160, 230, .24);
  background: rgba(6, 11, 37, .48);
  color: #dce2ff;
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color .15s, background .15s;
}

.filter-toggle-btn:hover,
.filter-toggle-btn.active {
  border-color: rgba(125, 232, 220, .45);
  background: rgba(125, 232, 220, .1);
  color: #7de8dc;
}

.filter-count-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: #7de8dc;
  color: #0e1435;
  font-size: 11px;
  font-weight: 800;
}

.filter-toggle-btn .chevron {
  font-size: 10px;
  opacity: .75;
}

.filter-reset-btn {
  min-height: 33px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid rgba(255, 107, 139, .3);
  background: rgba(255, 107, 139, .1);
  color: #ff94ab;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.filter-reset-btn:hover {
  background: rgba(255, 107, 139, .18);
}

.inline-reset-link {
  margin-right: 8px;
  padding: 3px 10px;
  border-radius: 8px;
  border: 1px solid rgba(125, 232, 220, .35);
  background: rgba(125, 232, 220, .1);
  color: #7de8dc;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.small-select {
  min-height: 33px;
  padding: 0 9px;
  font-size: 12.5px;
  width: 100%;
}

/* تنسيق حقل التاريخ بشكل خاص داخل الثيم المظلم */
input[type="date"].custom-select::-webkit-calendar-picker-indicator {
  filter: invert(1);
  cursor: pointer;
  opacity: 0.6;
}
input[type="date"].custom-select::-webkit-calendar-picker-indicator:hover {
  opacity: 1;
}

.pagination-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 15px;
  padding: 20px;
  border-top: 1px solid rgba(138, 152, 222, .09);
}

.pagination-controls .secondary-btn {
  background: rgba(10, 16, 47, .45);
  color: #eef0ff;
  border: 1px solid rgba(137, 153, 226, .2);
  padding: 8px 16px;
  border-radius: 8px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.pagination-controls .secondary-btn:hover:not(:disabled) {
  background: rgba(118, 232, 222, .1);
  border-color: #7de8dc;
}

.pagination-controls .secondary-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.page-info {
  color: #9aa4cf;
  font-size: 13px;
  font-weight: 600;
}

@media (max-width: 980px) {
  .summary-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .summary-item:last-child { grid-column: 1 / -1; }
  .filters-primary-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .filter-search { grid-column: 1 / -1; }
  .filter-actions-group { grid-column: 1 / -1; justify-content: flex-start; }
}

@media (max-width: 720px) {
  .page-topline { align-items: stretch; flex-direction: column; gap: 18px; }
  .summary-strip { grid-template-columns: 1fr; }
  .summary-item:last-child { grid-column: auto; }
  .filters-primary-row { grid-template-columns: 1fr; }
  .compact-capacity-strip { flex-direction: column; align-items: stretch; }
  .compact-today-link { justify-content: center; }
  .card-heading { flex-direction: column; align-items: flex-start; gap: 12px; }
  .manager-controls { width: 100%; }
  .actions-cell .primary-btn { width: auto; }
  .pagination-controls { flex-wrap: wrap; gap: 10px; }
}

.plan-name-label {
  display: block;
  color: #a7b6ff;
  font-size: 11px;
  font-weight: 600;
  margin-top: 2px;
  margin-bottom: 4px;
}

.smart-badges-container {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}

.smart-badge {
  color: #fff;
  padding: 3px 8px;
  border-radius: 12px;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
  box-shadow: 0 1px 2px rgba(0,0,0,0.1);
}

/* --- شارات ساعات المهمة المجدولة --- */
.task-hours-strip {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.hours-tag {
  font-size: 11px;
  font-weight: 700;
  color: #7de8dc;
  background: rgba(125, 232, 220, 0.12);
  border: 1px solid rgba(125, 232, 220, 0.25);
  padding: 2px 7px;
  border-radius: 6px;
}

.badge-partial-glow {
  background: rgba(245, 158, 11, 0.2) !important;
  color: #fbbf24 !important;
  border: 1px solid rgba(245, 158, 11, 0.4) !important;
}

.badge-incoming-glow {
  background: rgba(99, 102, 241, 0.2) !important;
  color: #a5b4fc !important;
  border: 1px solid rgba(99, 102, 241, 0.4) !important;
}

.objective-excerpt {
  margin: 2px 0 4px;
  font-size: 11px;
  color: #cbd5e1;
  line-height: 1.4;
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.role-mediabuyer {
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
  border: 1px solid rgba(56, 189, 248, 0.3);
}

.myrev-approved { color: #6ee7b7; font-weight: 700; }
.myrev-rejected { color: #fca5a5; font-weight: 700; }
.myrev-pending { color: #fcd34d; font-weight: 700; }

.hours-est-muted {
  color: #a7b6ff;
  background: rgba(148, 163, 184, 0.1);
  border-color: rgba(148, 163, 184, 0.25);
}

.delivery-rejected-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.rejection-reason-hint {
  display: block;
  max-width: 170px;
  color: #fca5a5;
  font-size: 10.5px;
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* شريط التبويبات السريعة */
.quick-tabs-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.qtab-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  border-radius: 10px;
  background: rgba(15, 22, 58, 0.72);
  border: 1px solid rgba(137, 153, 226, 0.2);
  color: #c7d2fe;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.16s ease;
}

.qtab-btn:hover {
  border-color: rgba(125, 232, 220, 0.45);
  color: #fff;
}

.qtab-btn.active {
  background: rgba(125, 232, 220, 0.16);
  border-color: #7de8dc;
  color: #7de8dc;
}

.qtab-btn.tab-danger:not(.active) {
  border-color: rgba(248, 113, 113, 0.4);
  color: #fecaca;
}

.qtab-btn.tab-danger.active {
  background: rgba(239, 68, 68, 0.2);
  border-color: #f87171;
  color: #fecaca;
}

.qtab-btn.tab-info:not(.active) {
  border-color: rgba(34, 211, 238, 0.35);
  color: #a5f3fc;
}

.qtab-count {
  padding: 1px 7px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.1);
  font-size: 11px;
  font-weight: 800;
}

.actions-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.preview-btn {
  min-height: 38px;
  padding: 0 11px;
  border-radius: 10px;
  background: rgba(125, 232, 220, 0.12);
  border: 1px solid rgba(125, 232, 220, 0.3);
  color: #7de8dc;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.16s ease;
}

.preview-btn:hover {
  background: rgba(125, 232, 220, 0.22);
}

/* مودال المعاينة السريعة */
.preview-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: rgba(4, 7, 27, 0.85);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 16px;
}

.preview-modal-card {
  width: 100%;
  max-width: 720px;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  background: linear-gradient(145deg, #161e56, #0c133a);
  border: 1px solid rgba(146, 160, 233, 0.28);
  border-radius: 20px;
  color: #eef0ff;
  font-family: 'Cairo', sans-serif;
  box-shadow: 0 25px 70px rgba(0, 0, 0, 0.65);
  overflow: hidden;
}

.pm-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 22px;
  border-bottom: 1px solid rgba(137, 153, 226, 0.15);
}

.pm-eyebrow {
  display: block;
  font-size: 11.5px;
  color: #7de8dc;
  font-weight: 700;
  margin-bottom: 4px;
}

.pm-header h3 {
  margin: 0;
  font-size: 18px;
  color: #fff;
  display: flex;
  align-items: center;
  gap: 8px;
}

.urgent-inline-pill {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 99px;
  background: rgba(239, 68, 68, 0.22);
  border: 1px solid rgba(248, 113, 113, 0.45);
  color: #fecaca;
}

.pm-close {
  background: transparent;
  border: none;
  color: #9aa4cf;
  font-size: 26px;
  line-height: 1;
  cursor: pointer;
}

.pm-loading {
  padding: 40px 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #a7b6ff;
}

.pm-body {
  padding: 18px 22px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pm-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(6, 11, 38, 0.55);
  border: 1px solid rgba(137, 153, 226, 0.16);
  font-size: 12px;
  color: #cbd5e1;
}

.pm-meta-row strong {
  color: #7de8dc;
}

.pm-rejections-box {
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(127, 29, 29, 0.25);
  border: 1px solid rgba(248, 113, 113, 0.38);
}

.pm-rejections-box h4 {
  margin: 0 0 8px;
  font-size: 13px;
  color: #fecaca;
}

.pm-rej-item {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(8, 13, 41, 0.65);
  margin-bottom: 6px;
}

.pm-rej-item:last-child {
  margin-bottom: 0;
}

.pm-rej-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 4px;
  font-size: 11px;
}

.pm-rej-scope {
  padding: 1px 7px;
  border-radius: 5px;
  background: rgba(239, 68, 68, 0.25);
  color: #fecaca;
  font-weight: 800;
}

.pm-rej-by {
  color: #fde68a;
  font-weight: 700;
}

.pm-rej-item p {
  margin: 0;
  font-size: 12.5px;
  color: #f1f5f9;
  white-space: pre-line;
}

.pm-fields-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pm-field-box {
  padding: 10px 14px;
  border-radius: 11px;
  background: rgba(6, 11, 38, 0.45);
  border: 1px solid rgba(137, 153, 226, 0.14);
}

.pm-field-box label {
  display: block;
  font-size: 11px;
  font-weight: 800;
  color: #7de8dc;
  margin-bottom: 4px;
}

.pm-field-box p {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: #eef2ff;
  white-space: pre-line;
}

.pm-inline-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12.5px;
  color: #dbe4ff;
}

.pm-link-row {
  display: flex;
  gap: 8px;
  font-size: 12px;
  margin-top: 4px;
  word-break: break-all;
}

.pm-link-val {
  color: #93c5fd;
}

.pm-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 22px;
  border-top: 1px solid rgba(137, 153, 226, 0.15);
}

.pm-footer .secondary-btn {
  background: rgba(10, 16, 47, 0.55);
  color: #eef0ff;
  border: 1px solid rgba(137, 153, 226, 0.24);
  padding: 8px 16px;
  border-radius: 10px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}
</style>