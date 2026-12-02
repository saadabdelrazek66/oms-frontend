<template>
  <span
    class="platform-logo-badge"
    :style="{
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: `${Math.round(size * 0.28)}px`,
      background: brand.bg,
      borderColor: brand.border,
      color: brand.color,
    }"
    :title="name"
  >
    <svg
      v-if="brand.path"
      viewBox="0 0 24 24"
      :width="Math.round(size * 0.54)"
      :height="Math.round(size * 0.54)"
      fill="currentColor"
      aria-hidden="true"
    >
      <path :d="brand.path" />
    </svg>
    <span v-else class="platform-initials" :style="{ fontSize: `${Math.max(10, Math.round(size * 0.34))}px` }">
      {{ brand.initials }}
    </span>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { getPlatformBrand } from '@/utils/platformBrands'

const props = defineProps({
  name: {
    type: String,
    default: '',
  },
  size: {
    type: Number,
    default: 34,
  },
})

const brand = computed(() => getPlatformBrand(props.name))
</script>

<style scoped>
.platform-logo-badge {
  display: inline-grid;
  place-items: center;
  border: 1px solid;
  flex-shrink: 0;
  transition: transform 0.16s ease;
}

.platform-initials {
  font-weight: 800;
  letter-spacing: 0.4px;
  line-height: 1;
}
</style>
