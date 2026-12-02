<template>
  <div class="vault-platform-select" ref="containerRef" @keydown.esc="closeDropdown">
    <div
      class="vps-control"
      :class="{ open: isOpen, filled: Boolean(modelValue), invalid: invalid }"
      role="combobox"
      :aria-expanded="isOpen"
      aria-haspopup="listbox"
      tabindex="0"
      @click="toggleDropdown"
      @keydown.enter.prevent="toggleDropdown"
      @keydown.space.prevent="toggleDropdown"
      @keydown.down.prevent="openAndFocusSearch"
    >
      <span class="vps-value-wrap">
        <PlatformLogo v-if="modelValue" :name="modelValue" :size="24" />
        <span class="vps-value" :class="{ placeholder: !modelValue }" dir="auto">
          {{ modelValue || placeholder }}
        </span>
      </span>
      <div class="vps-indicators">
        <button
          v-if="modelValue"
          type="button"
          class="vps-clear-btn"
          title="مسح الاختيار"
          aria-label="مسح اسم المنصة"
          @click.stop="clearSelection"
        >
          ×
        </button>
        <span class="vps-arrow" :class="{ rotated: isOpen }" aria-hidden="true">▾</span>
      </div>
    </div>

    <div v-if="isOpen" class="vps-dropdown" @click.stop>
      <div class="vps-search-wrap">
        <input
          ref="searchInputRef"
          v-model="searchQuery"
          type="text"
          class="vps-search-input"
          placeholder="ابحث عن منصة (Facebook, Shopify, Hostinger...) أو اكتب لإضافة جديدة"
          maxlength="50"
          @keydown.down.prevent="moveHighlight(1)"
          @keydown.up.prevent="moveHighlight(-1)"
          @keydown.enter.prevent="handleEnterKey"
        />
      </div>

      <div class="vps-options-list" role="listbox">
        <button
          v-for="(item, idx) in filteredPlatforms"
          :key="item.id || item.name"
          type="button"
          role="option"
          :aria-selected="isSamePlatform(item.name, modelValue)"
          class="vps-option"
          :class="{
            selected: isSamePlatform(item.name, modelValue),
            highlighted: highlightedIndex === idx,
          }"
          @mouseenter="highlightedIndex = idx"
          @click="selectPlatform(item.name)"
        >
          <span class="vps-option-main">
            <PlatformLogo :name="item.name" :size="26" />
            <span class="vps-option-name" dir="ltr">{{ item.name }}</span>
          </span>
          <span v-if="item.category" class="vps-option-cat">{{ item.category }}</span>
        </button>

        <div v-if="filteredPlatforms.length === 0 && !canAddCustom" class="vps-empty">
          لا توجد منصة مطابقة. اكتب حرفين على الأقل لإضافتها.
        </div>

        <button
          v-if="canAddCustom"
          type="button"
          class="vps-add-custom-btn"
          :disabled="creating"
          @click="addCustomPlatform"
        >
          <span>{{ creating ? 'جارٍ الإضافة...' : `+ إضافة "${trimmedQuery}" إلى القائمة واختيارها` }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import PlatformLogo from '@/components/PlatformLogo.vue'

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
  platforms: {
    type: Array,
    default: () => [],
  },
  placeholder: {
    type: String,
    default: 'اختر المنصة أو ابحث باسمها...',
  },
  creating: {
    type: Boolean,
    default: false,
  },
  invalid: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue', 'create-platform'])

const containerRef = ref(null)
const searchInputRef = ref(null)
const isOpen = ref(false)
const searchQuery = ref('')
const highlightedIndex = ref(0)

const normalize = (val) =>
  String(val || '')
    .trim()
    .replace(/\s+/g, ' ')

const isSamePlatform = (a, b) => normalize(a).toLowerCase() === normalize(b).toLowerCase()

const trimmedQuery = computed(() => normalize(searchQuery.value))

const filteredPlatforms = computed(() => {
  const q = trimmedQuery.value.toLowerCase()
  if (!q) return props.platforms
  return props.platforms.filter((item) => {
    const nameMatch = String(item.name || '')
      .toLowerCase()
      .includes(q)
    const catMatch = String(item.category || '')
      .toLowerCase()
      .includes(q)
    return nameMatch || catMatch
  })
})

const hasExactMatch = computed(() => {
  if (!trimmedQuery.value) return false
  return props.platforms.some((item) => isSamePlatform(item.name, trimmedQuery.value))
})

const canAddCustom = computed(() => trimmedQuery.value.length >= 2 && !hasExactMatch.value)

watch(filteredPlatforms, () => {
  highlightedIndex.value = 0
})

const openAndFocusSearch = async () => {
  isOpen.value = true
  highlightedIndex.value = 0
  await nextTick()
  searchInputRef.value?.focus()
}

const toggleDropdown = () => {
  if (isOpen.value) {
    closeDropdown()
  } else {
    openAndFocusSearch()
  }
}

const closeDropdown = () => {
  isOpen.value = false
  searchQuery.value = ''
}

const selectPlatform = (name) => {
  emit('update:modelValue', name)
  closeDropdown()
}

const clearSelection = () => {
  emit('update:modelValue', '')
  openAndFocusSearch()
}

const addCustomPlatform = () => {
  if (!canAddCustom.value || props.creating) return
  const newName = trimmedQuery.value
  emit('create-platform', newName)
  closeDropdown()
}

const moveHighlight = (delta) => {
  const len = filteredPlatforms.value.length
  if (len === 0) return
  highlightedIndex.value = (highlightedIndex.value + delta + len) % len
}

const handleEnterKey = () => {
  const match = filteredPlatforms.value[highlightedIndex.value]
  if (match) {
    selectPlatform(match.name)
    return
  }
  if (canAddCustom.value) {
    addCustomPlatform()
  }
}

const handleClickOutside = (event) => {
  if (containerRef.value && !containerRef.value.contains(event.target)) {
    closeDropdown()
  }
}

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleClickOutside)
})
</script>

<style scoped>
.vault-platform-select {
  position: relative;
  width: 100%;
}

.vps-control {
  width: 100%;
  min-height: 48px;
  padding: 10px 13px;
  border: 1px solid rgba(145, 160, 230, 0.2);
  border-radius: 9px;
  background: rgba(6, 11, 37, 0.46);
  color: #eef0ff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s;
  outline: none;
}

.vps-control.open,
.vps-control:focus-visible {
  border-color: #ffc480;
  box-shadow: 0 0 0 3px rgba(255, 196, 128, 0.08);
}

.vps-control.invalid {
  border-color: rgba(255, 103, 139, 0.85);
  box-shadow: 0 0 0 3px rgba(255, 103, 139, 0.14);
}

.vps-value-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.vps-value {
  font-size: 14px;
  color: #eef0ff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vps-value.placeholder {
  color: #818cb9;
}

.vps-indicators {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.vps-clear-btn {
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: rgba(145, 160, 230, 0.16);
  color: #dbe2ff;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.vps-clear-btn:hover {
  background: rgba(255, 103, 139, 0.24);
  color: #ff9bad;
}

.vps-arrow {
  color: #8994c2;
  font-size: 13px;
  transition: transform 0.2s;
}

.vps-arrow.rotated {
  transform: rotate(180deg);
  color: #ffc480;
}

.vps-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  left: 0;
  z-index: 60;
  background: #0d143a;
  border: 1px solid rgba(255, 196, 128, 0.35);
  border-radius: 12px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}

.vps-search-wrap {
  padding: 10px;
  border-bottom: 1px solid rgba(145, 160, 230, 0.15);
  background: rgba(6, 11, 37, 0.7);
}

.vps-search-input {
  width: 100%;
  min-height: 40px;
  padding: 8px 11px;
  border: 1px solid rgba(145, 160, 230, 0.25);
  border-radius: 8px;
  background: rgba(15, 22, 61, 0.9);
  color: #fff;
  font-family: inherit;
  font-size: 13px;
  outline: none;
}

.vps-search-input:focus {
  border-color: #ffc480;
}

.vps-options-list {
  max-height: 240px;
  overflow-y: auto;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.vps-option {
  width: 100%;
  border: none;
  background: transparent;
  color: #dbe2ff;
  padding: 9px 11px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-family: inherit;
  font-size: 13px;
  text-align: right;
  transition: background 0.12s;
}

.vps-option.highlighted,
.vps-option:hover {
  background: rgba(145, 160, 230, 0.14);
}

.vps-option.selected {
  background: rgba(255, 196, 128, 0.16);
  color: #ffc480;
  font-weight: 700;
}

.vps-option-main {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.vps-option-name {
  text-align: left;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vps-option-cat {
  font-size: 11px;
  color: #8f9bd0;
  background: rgba(145, 160, 230, 0.1);
  padding: 2px 8px;
  border-radius: 999px;
  flex-shrink: 0;
}

.vps-empty {
  padding: 14px 12px;
  text-align: center;
  font-size: 12px;
  color: #8f9bd0;
}

.vps-add-custom-btn {
  width: 100%;
  margin-top: 4px;
  padding: 10px 12px;
  border: 1px dashed rgba(255, 196, 128, 0.55);
  border-radius: 8px;
  background: rgba(255, 196, 128, 0.12);
  color: #ffc480;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  text-align: center;
  transition: background 0.15s;
}

.vps-add-custom-btn:hover:not(:disabled) {
  background: rgba(255, 196, 128, 0.22);
}

.vps-add-custom-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}
</style>
