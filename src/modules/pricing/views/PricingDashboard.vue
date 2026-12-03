<template>
  <section class="pricing-page" dir="rtl">
    <header class="page-topline">
      <div>
        <span class="eyebrow">إدارة الباقات، التسعير، وعروض الأسعار الرسمية</span>
        <h2>نظام التسعير ومركز الفواتير</h2>
        <p>إدارة خدمات الشركة ومزاياها النقطية، تعديل الأسعار جماعياً بدقة، وإصدار عروض أسعار وفواتير رسمية بهوية الشركة.</p>
      </div>
    </header>

    <nav class="pricing-tabs-nav" aria-label="أقسام موديول التسعير">
      <button
        v-if="can('pricing.view')"
        type="button"
        class="tab-nav-btn"
        :class="{ active: activeTab === 'catalog' }"
        @click="switchTab('catalog')"
      >
        <span>🏷️</span>
        <span>كتالوج الخدمات والتسعير</span>
      </button>

      <button
        v-if="can('quotations.view')"
        type="button"
        class="tab-nav-btn"
        :class="{ active: activeTab === 'quotations' }"
        @click="switchTab('quotations')"
      >
        <span>📄</span>
        <span>مركز عروض الأسعار والفواتير</span>
      </button>
    </nav>

    <ServicesCatalogTab
      v-if="activeTab === 'catalog' && can('pricing.view')"
      ref="catalogTabRef"
      :categories="categories"
      :billing-types="meta.billing_types"
      :currencies="meta.currencies"
      :default-currency="meta.default_currency"
      @open-categories="showCategoriesModal = true"
      @open-bulk-adjust="onOpenBulkAdjust"
    />

    <QuotationsCenterTab
      v-else-if="activeTab === 'quotations' && can('quotations.view')"
      ref="quotationsTabRef"
      :billing-types="meta.billing_types"
      :currencies="meta.currencies"
      :default-currency="meta.default_currency"
      :quotation-statuses="meta.quotation_statuses"
      @open-print="onOpenPrintQuotation"
    />

    <CategoriesDrawerModal
      :show="showCategoriesModal"
      :categories="categories"
      @close="showCategoriesModal = false"
      @changed="onCategoriesChanged"
    />

    <BulkPriceAdjustmentModal
      :show="showBulkAdjustModal"
      :categories="categories"
      :currencies="meta.currencies"
      :adjustment-types="meta.adjustment_types"
      :rounding-modes="meta.rounding_modes"
      @close="showBulkAdjustModal = false"
      @applied="onBulkApplied"
    />

    <QuotationPrintModal
      :show="Boolean(printQuotationId)"
      :quotation-id="printQuotationId"
      @close="printQuotationId = null"
    />
  </section>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { can } from '@/utils/permissions'
import { pricingApi } from '../api/pricingApi'
import BulkPriceAdjustmentModal from '../components/BulkPriceAdjustmentModal.vue'
import CategoriesDrawerModal from '../components/CategoriesDrawerModal.vue'
import QuotationPrintModal from '../components/QuotationPrintModal.vue'
import QuotationsCenterTab from '../components/QuotationsCenterTab.vue'
import ServicesCatalogTab from '../components/ServicesCatalogTab.vue'

const route = useRoute()
const router = useRouter()

const resolveInitialTab = () => {
  const qTab = route.query?.tab
  if (qTab === 'quotations' && can('quotations.view')) return 'quotations'
  if (qTab === 'catalog' && can('pricing.view')) return 'catalog'
  return can('pricing.view') ? 'catalog' : 'quotations'
}

const activeTab = ref(resolveInitialTab())
const catalogTabRef = ref(null)
const quotationsTabRef = ref(null)
const categories = ref([])
const showCategoriesModal = ref(false)
const showBulkAdjustModal = ref(false)
const printQuotationId = ref(null)

const meta = reactive({
  currencies: ['EGP', 'USD', 'SAR', 'AED'],
  default_currency: 'EGP',
  billing_types: [
    { value: 'fixed', label: 'سعر ثابت (مرة واحدة)', unit_label: 'مرة واحدة' },
    { value: 'monthly', label: 'باقة شهرية متكررة', unit_label: 'شهرياً' },
    { value: 'hourly', label: 'تسعير بالساعة', unit_label: 'للساعة' },
    { value: 'custom', label: 'حسب نطاق المشروع', unit_label: 'حسب الاتفاق' },
  ],
  document_types: [],
  quotation_statuses: [],
  discount_types: [],
  adjustment_types: [],
  rounding_modes: [],
})

const switchTab = (tab) => {
  activeTab.value = tab
  router.replace({ query: { ...route.query, tab } }).catch(() => {})
}

const fetchMetaAndCategories = async () => {
  try {
    const [metaRes, catsRes] = await Promise.all([
      pricingApi.getMeta(),
      pricingApi.getCategories(false),
    ])
    if (metaRes.data?.data) {
      Object.assign(meta, metaRes.data.data)
    }
    categories.value = catsRes.data?.data || []
  } catch (err) {
    console.error('Failed to load pricing metadata:', err)
  }
}

const onCategoriesChanged = async () => {
  await fetchMetaAndCategories()
  catalogTabRef.value?.fetchServices?.(1)
}

const onOpenBulkAdjust = () => {
  showBulkAdjustModal.value = true
}

const onBulkApplied = () => {
  catalogTabRef.value?.fetchServices?.(1)
}

const onOpenPrintQuotation = (quotationId) => {
  printQuotationId.value = Number(quotationId)
}

onMounted(() => {
  fetchMetaAndCategories()
})
</script>

<style scoped>
.pricing-page {
  padding: 24px;
  max-width: 1480px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.page-topline {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 16px;
}

.eyebrow {
  display: inline-block;
  font-size: 12px;
  font-weight: 700;
  color: #38bdf8;
  margin-bottom: 4px;
}

.page-topline h2 {
  margin: 0 0 6px;
  font-size: 24px;
  font-weight: 800;
  color: #ffffff;
}

.page-topline p {
  margin: 0;
  font-size: 13.5px;
  color: #94a3b8;
}

.pricing-tabs-nav {
  display: flex;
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

.coming-soon-pane {
  padding: 54px 20px;
  text-align: center;
  background: rgba(13, 20, 51, 0.7);
  border: 1px dashed rgba(135, 155, 230, 0.24);
  border-radius: 16px;
  color: #cbd5e1;
}

.coming-soon-pane span { font-size: 36px; display: block; margin-bottom: 10px; }
.coming-soon-pane h3 { margin: 0 0 6px; color: #f8fafc; }
.coming-soon-pane p { margin: 0; color: #94a3b8; font-size: 13.5px; }
</style>
