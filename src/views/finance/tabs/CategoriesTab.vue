<template>
  <div class="tab-content-pane">
    <div class="accounts-header-strip">
      <div>
        <h3>أقسام وتصنيفات الحسابات</h3>
        <p>تنظيم وتبويب أبواب المصروفات والإيرادات ودورية الاستحقاق المالي</p>
      </div>
      <button
        class="primary-btn"
        type="button"
        @click="$emit('add-category', categoryTypeFilter === 'income' ? 'income' : 'expense')"
      >
        <svg class="btn-svg" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M10 4.5v11M4.5 10h11" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        <span>إضافة قسم جديد</span>
      </button>
    </div>

    <!-- شريط التصفية والبحث -->
    <div class="filter-card categories-filter-bar">
      <div class="categories-filter-content">
        <div class="categories-filter-pills" role="tablist" aria-label="تصفية الأقسام حسب النوع">
          <button
            type="button"
            class="pill-filter-btn"
            :class="{ active: categoryTypeFilter === 'all' }"
            @click="categoryTypeFilter = 'all'"
          >
            <span>جميع الأقسام</span>
            <span class="filter-count">{{ categories.length }}</span>
          </button>
          <button
            type="button"
            class="pill-filter-btn pill-expense"
            :class="{ active: categoryTypeFilter === 'expense' }"
            @click="categoryTypeFilter = 'expense'"
          >
            <span class="type-dot dot-expense"></span>
            <span>المصروفات</span>
            <span class="filter-count">{{ expenseCategoriesCount }}</span>
          </button>
          <button
            type="button"
            class="pill-filter-btn pill-income"
            :class="{ active: categoryTypeFilter === 'income' }"
            @click="categoryTypeFilter = 'income'"
          >
            <span class="type-dot dot-income"></span>
            <span>الإيرادات</span>
            <span class="filter-count">{{ incomeCategoriesCount }}</span>
          </button>
        </div>

        <div class="categories-search-box">
          <div class="search-input-wrap">
            <svg class="search-svg" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="9" cy="9" r="5.75" stroke="currentColor" stroke-width="1.6" />
              <path d="M13.5 13.5L17 17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
            <input
              v-model="categorySearchQuery"
              type="text"
              class="filter-input search-input"
              placeholder="ابحث باسم القسم أو الوصف..."
            />
          </div>
          <button
            v-if="categorySearchQuery || categoryTypeFilter !== 'all'"
            type="button"
            class="reset-filter-btn"
            title="إعادة ضبط الفلتر"
            @click="resetFilter"
          >
            إعادة ضبط
          </button>
        </div>
      </div>
    </div>

    <!-- شبكة بطاقات الأقسام -->
    <div v-if="filteredCategories.length > 0" class="categories-grid">
      <article
        v-for="cat in filteredCategories"
        :key="cat.id"
        class="category-card"
      >
        <!-- الرأس: الأيقونة والاسم ونوع التدفق -->
        <header class="cat-card-header">
          <div class="cat-identity">
            <div
              class="cat-icon-tile"
              :style="getIconTileStyle(cat)"
            >
              <span>{{ cat.icon || '📁' }}</span>
            </div>
            <div class="cat-title-group">
              <h4 :title="cat.name">{{ cat.name }}</h4>
              <span v-if="cat.is_system" class="system-subtitle">
                <svg class="inline-svg" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" stroke="currentColor" stroke-width="1.3" />
                  <path d="M5.5 7V5a2.5 2.5 0 015 0v2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
                </svg>
                قسم أساسي بالنظام
              </span>
              <span v-else class="system-subtitle custom-subtitle">قسم مخصص</span>
            </div>
          </div>

          <span class="kind-chip" :class="cat.type === 'income' ? 'kind-income' : 'kind-expense'">
            <span class="kind-dot"></span>
            {{ cat.type === 'income' ? 'إيراد' : 'مصروف' }}
          </span>
        </header>

        <!-- الوصف -->
        <p class="cat-description">
          {{ cat.description || 'لا يوجد وصف مسجل لهذا القسم.' }}
        </p>

        <!-- شريط الخصائص المحاسبية (الدورية / الطبيعة / المبلغ الثابت) -->
        <div class="cat-meta-strip">
          <template v-if="cat.type === 'expense'">
            <div class="meta-cell">
              <span class="meta-label">دورية الصرف</span>
              <span
                class="meta-value"
                :class="{ 'is-distributed': isDistributedCycle(cat) }"
              >
                {{ getCompactCycleLabel(cat) }}
              </span>
            </div>

            <div class="meta-divider"></div>

            <div class="meta-cell">
              <span class="meta-label">
                {{ isFixedCategory(cat) && Number(cat.fixed_amount) > 0 ? 'القيمة الثابتة' : 'طبيعة المصروف' }}
              </span>
              <span
                v-if="isFixedCategory(cat) && Number(cat.fixed_amount) > 0"
                class="meta-value meta-amount"
              >
                {{ formatCurrency(cat.fixed_amount) }}
              </span>
              <span v-else-if="isFixedCategory(cat)" class="meta-value meta-fixed">
                مصروف ثابت
              </span>
              <span v-else class="meta-value">
                متغير حسب الفاتورة
              </span>
            </div>
          </template>

          <template v-else>
            <div class="meta-cell">
              <span class="meta-label">تصنيف التدفق</span>
              <span class="meta-value meta-income-val">إيراد تشغيلي</span>
            </div>
            <div class="meta-divider"></div>
            <div class="meta-cell">
              <span class="meta-label">الاحتساب</span>
              <span class="meta-value">يُقيد بالكامل عند التحصيل</span>
            </div>
          </template>
        </div>

        <!-- التذييل: عدد المعاملات والإجراءات -->
        <footer class="cat-card-footer">
          <div class="trx-metric">
            <svg class="inline-svg" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 4.5h10M3 8h10M3 11.5h6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
            </svg>
            <span>{{ formatTransactionsCount(cat.transactions_count) }}</span>
          </div>

          <div class="footer-actions">
            <button
              type="button"
              class="card-action-btn action-edit"
              title="تعديل إعدادات القسم"
              @click="$emit('edit-category', cat)"
            >
              <svg class="inline-svg" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M11.4 2.6a1.4 1.4 0 012 2L5.5 12.5 2.5 13.5l1-3L11.4 2.6z"
                  stroke="currentColor"
                  stroke-width="1.35"
                  stroke-linejoin="round"
                />
              </svg>
              <span>تعديل</span>
            </button>

            <button
              v-if="!cat.is_system"
              type="button"
              class="card-action-btn action-delete"
              title="حذف القسم"
              @click="$emit('delete-category', cat)"
            >
              <svg class="inline-svg" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M3.5 4.5h9M6.2 4.5V3.2h3.6v1.3M5 4.5l.6 8.3h4.8l.6-8.3"
                  stroke="currentColor"
                  stroke-width="1.3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
              <span>حذف</span>
            </button>
          </div>
        </footer>
      </article>
    </div>

    <div v-else class="empty-state">
      لا توجد أقسام مطابقة لمعايير البحث أو التصفية المحددة.
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  categories: {
    type: Array,
    default: () => []
  }
})

defineEmits(['add-category', 'edit-category', 'delete-category'])

const categoryTypeFilter = ref('all')
const categorySearchQuery = ref('')

const CYCLE_SHORT_LABELS = {
  unscheduled: 'متكرر (غير مجدول)',
  monthly: 'شهري',
  quarterly: 'ربع سنوي (3 ش)',
  semi_annual: 'نصف سنوي (6 ش)',
  annual: 'سنوي (12 ش)',
  biennial: 'كل سنتين (24 ش)',
}

const expenseCategoriesCount = computed(() => {
  return props.categories.filter(c => c.type === 'expense').length
})

const incomeCategoriesCount = computed(() => {
  return props.categories.filter(c => c.type === 'income').length
})

const filteredCategories = computed(() => {
  return props.categories.filter(cat => {
    if (categoryTypeFilter.value !== 'all' && cat.type !== categoryTypeFilter.value) {
      return false
    }
    if (categorySearchQuery.value && categorySearchQuery.value.trim()) {
      const q = categorySearchQuery.value.trim().toLowerCase()
      const matchName = cat.name && cat.name.toLowerCase().includes(q)
      const matchDesc = cat.description && cat.description.toLowerCase().includes(q)
      if (!matchName && !matchDesc) {
        return false
      }
    }
    return true
  })
})

const isFixedCategory = (cat) => {
  return cat.cost_type === 'fixed' || cat.slug === 'office_rent'
}

const isDistributedCycle = (cat) => {
  return Number(cat.default_allocation_months || 1) > 1
}

const getCompactCycleLabel = (cat) => {
  const cycle = cat.default_expense_cycle || 'unscheduled'
  if (cycle === 'custom') {
    return `موزع (${cat.default_allocation_months || 1} شهر)`
  }
  return CYCLE_SHORT_LABELS[cycle] || cat.default_expense_cycle_label || 'متكرر (غير مجدول)'
}

const getIconTileStyle = (cat) => {
  const accent = cat.color || (cat.type === 'income' ? '#10b981' : '#38bdf8')
  return {
    borderColor: `${accent}38`,
    backgroundColor: `${accent}14`,
  }
}

const formatCurrency = (val) => {
  return `${Number(val || 0).toLocaleString()} ج.م`
}

const formatTransactionsCount = (count) => {
  const n = Number(count || 0)
  if (n === 0) return 'لا توجد معاملات'
  if (n === 1) return 'معاملة واحدة'
  if (n === 2) return 'معاملتان'
  if (n >= 3 && n <= 10) return `${n} معاملات`
  return `${n.toLocaleString()} معاملة`
}

const resetFilter = () => {
  categorySearchQuery.value = ''
  categoryTypeFilter.value = 'all'
}
</script>

<style scoped>
.accounts-header-strip {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18px;
  flex-wrap: wrap;
  gap: 14px;
}

.accounts-header-strip h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #f8fafc;
}

.accounts-header-strip p {
  margin: 3px 0 0;
  font-size: 12.5px;
  color: #94a3b8;
}

.primary-btn {
  padding: 9px 16px;
  border-radius: 10px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  font-weight: 700;
  cursor: pointer;
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #081229;
  font-size: 13px;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.primary-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(14, 165, 233, 0.28);
}

.btn-svg {
  width: 15px;
  height: 15px;
}

.inline-svg {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
}

/* شريط التصفية */
.filter-card {
  background: rgba(10, 17, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 12px;
}

.categories-filter-bar {
  margin-bottom: 20px;
  padding: 12px 16px;
}

.categories-filter-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.categories-filter-pills {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.pill-filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 600;
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
  cursor: pointer;
  transition: all 0.16s ease;
}

.pill-filter-btn:hover {
  background: rgba(30, 41, 59, 0.75);
  border-color: rgba(148, 163, 184, 0.3);
  color: #ffffff;
}

.pill-filter-btn.active {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.5);
  color: #7dd3fc;
}

.pill-filter-btn.pill-expense.active {
  background: rgba(244, 63, 94, 0.13);
  border-color: rgba(244, 63, 94, 0.45);
  color: #fda4af;
}

.pill-filter-btn.pill-income.active {
  background: rgba(16, 185, 129, 0.13);
  border-color: rgba(16, 185, 129, 0.45);
  color: #6ee7b7;
}

.type-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.dot-expense {
  background: #fb7185;
}

.dot-income {
  background: #34d399;
}

.filter-count {
  font-size: 11px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(148, 163, 184, 0.12);
  color: #94a3b8;
}

.pill-filter-btn.active .filter-count {
  background: rgba(255, 255, 255, 0.12);
  color: inherit;
}

.categories-search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 260px;
}

.search-input-wrap {
  position: relative;
  flex: 1;
}

.search-svg {
  position: absolute;
  right: 11px;
  top: 50%;
  transform: translateY(-50%);
  width: 15px;
  height: 15px;
  color: #64748b;
  pointer-events: none;
}

.filter-input {
  width: 100%;
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 8px;
  padding: 7px 34px 7px 12px;
  color: #f1f5f9;
  font-size: 12.5px;
  outline: none;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.filter-input:focus {
  border-color: rgba(56, 189, 248, 0.65);
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.16);
}

.reset-filter-btn {
  background: transparent;
  border: 1px solid rgba(148, 163, 184, 0.22);
  color: #94a3b8;
  padding: 6px 10px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 12px;
  white-space: nowrap;
  transition: all 0.16s ease;
}

.reset-filter-btn:hover {
  color: #f8fafc;
  border-color: rgba(148, 163, 184, 0.45);
}

/* شبكة الكروت */
.categories-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 16px;
}

.category-card {
  background: linear-gradient(180deg, rgba(13, 21, 52, 0.85) 0%, rgba(9, 15, 38, 0.92) 100%);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 14px;
  padding: 16px 18px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: border-color 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;
}

.category-card:hover {
  border-color: rgba(148, 163, 184, 0.28);
  transform: translateY(-2px);
  box-shadow: 0 10px 26px rgba(2, 6, 23, 0.38);
}

/* رأس الكارت */
.cat-card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.cat-identity {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
  flex: 1;
}

.cat-icon-tile {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  border: 1px solid transparent;
  display: grid;
  place-items: center;
  font-size: 20px;
  flex-shrink: 0;
}

.cat-title-group {
  min-width: 0;
  flex: 1;
}

.cat-title-group h4 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 700;
  color: #f8fafc;
  line-height: 1.35;
  word-break: break-word;
}

.system-subtitle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
  font-size: 11px;
  color: #64748b;
  font-weight: 500;
}

.custom-subtitle {
  color: #7dd3fc;
  opacity: 0.78;
}

.kind-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
  border: 1px solid transparent;
}

.kind-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
}

.kind-expense {
  background: rgba(244, 63, 94, 0.1);
  color: #fb7185;
  border-color: rgba(244, 63, 94, 0.22);
}

.kind-income {
  background: rgba(16, 185, 129, 0.1);
  color: #34d399;
  border-color: rgba(16, 185, 129, 0.22);
}

/* الوصف */
.cat-description {
  margin: 0;
  font-size: 12.5px;
  color: #94a3b8;
  line-height: 1.55;
  flex: 1;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 38px;
}

/* شريط الخصائص المحاسبية */
.cat-meta-strip {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 1px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid rgba(148, 163, 184, 0.11);
  border-radius: 9px;
}

.meta-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.meta-label {
  font-size: 10.5px;
  color: #64748b;
  font-weight: 500;
}

.meta-value {
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta-value.is-distributed {
  color: #38bdf8;
}

.meta-value.meta-amount {
  color: #f8fafc;
  font-variant-numeric: tabular-nums;
}

.meta-value.meta-fixed {
  color: #c4b5fd;
}

.meta-value.meta-income-val {
  color: #6ee7b7;
}

.meta-divider {
  width: 1px;
  height: 24px;
  background: rgba(148, 163, 184, 0.14);
}

/* التذييل */
.cat-card-footer {
  padding-top: 10px;
  border-top: 1px solid rgba(148, 163, 184, 0.1);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.trx-metric {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: #94a3b8;
  font-weight: 500;
}

.trx-metric .inline-svg {
  color: #64748b;
}

.footer-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.card-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 7px;
  padding: 4px 9px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.action-edit {
  color: #7dd3fc;
}

.action-edit:hover {
  background: rgba(56, 189, 248, 0.1);
  border-color: rgba(56, 189, 248, 0.22);
  color: #bae6fd;
}

.action-delete {
  color: #fda4af;
}

.action-delete:hover {
  background: rgba(244, 63, 94, 0.12);
  border-color: rgba(244, 63, 94, 0.25);
  color: #fecdd3;
}

.empty-state {
  text-align: center;
  padding: 40px 20px;
  color: #64748b;
  font-size: 13px;
  background: rgba(10, 17, 42, 0.45);
  border: 1px dashed rgba(148, 163, 184, 0.18);
  border-radius: 12px;
}

@media (max-width: 640px) {
  .categories-grid {
    grid-template-columns: 1fr;
  }
  .categories-search-box {
    width: 100%;
    min-width: 0;
  }
}
</style>
