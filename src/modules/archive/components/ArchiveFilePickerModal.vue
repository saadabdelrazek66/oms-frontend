<template>
  <BaseModal
    :model-value="modelValue"
    :title="resolvedModalTitle"
    :subtitle="resolvedSubtitle"
    max-width="860px"
    @update:model-value="handleVisibilityChange"
  >
    <div class="afm-shell">
      <!-- Info Banner (optional message or archive context) -->
      <div v-if="confirmMessage" class="afm-context-banner">
        <span class="afm-context-icon">{{ mode === 'move' ? '📂' : '🗄️' }}</span>
        <div class="afm-context-copy">
          <strong>{{ itemTitle || 'العنصر المحدد' }}</strong>
          <p>{{ confirmMessage }}</p>
        </div>
      </div>

      <!-- Path Breadcrumbs & Toolbar -->
      <div class="afm-toolbar">
        <div class="afm-nav-controls">
          <button
            type="button"
            class="afm-icon-btn"
            :disabled="browsingFolderId === null"
            title="الرجوع للمجلد الأعلى"
            @click="goUpOneLevel"
          >
            ⬆️ للأعلى
          </button>

          <nav class="afm-breadcrumbs" aria-label="مسار المجلد">
            <button
              type="button"
              class="afm-crumb"
              :class="{ active: browsingFolderId === null && !searchQuery }"
              @click="openFolder(null)"
            >
              <span>🏠</span>
              <span>الأرشيف الرئيسي</span>
            </button>
            <template v-for="(crumb, idx) in activeBreadcrumbs" :key="`afm-crumb-${crumb.id}`">
              <span class="afm-crumb-sep">‹</span>
              <button
                type="button"
                class="afm-crumb"
                :class="{ active: idx === activeBreadcrumbs.length - 1 && !searchQuery }"
                @click="openFolder(crumb.id)"
              >
                <span>{{ crumb.icon || '📁' }}</span>
                <span>{{ crumb.name }}</span>
              </button>
            </template>
          </nav>
        </div>

        <div class="afm-toolbar-right">
          <div class="afm-search-box">
            <span class="afm-search-icon">🔍</span>
            <input
              v-model.trim="searchQuery"
              type="text"
              placeholder="بحث في المجلدات..."
              aria-label="بحث في المجلدات"
            />
            <button
              v-if="searchQuery"
              type="button"
              class="afm-clear-search"
              title="مسح البحث"
              @click="searchQuery = ''"
            >
              ✕
            </button>
          </div>

          <button
            v-if="canCreateFolders"
            type="button"
            class="afm-new-folder-btn"
            @click="toggleNewFolderForm"
          >
            <span>＋</span>
            <span>مجلد فرعي جديد</span>
          </button>
        </div>
      </div>

      <!-- Inline New Folder Creation Bar -->
      <form v-if="showNewFolderBar" class="afm-create-bar" @submit.prevent="submitNewFolder">
        <div class="afm-create-label">
          <span>📁 إنشاء مجلد داخل:</span>
          <strong>{{ browsingFolder ? browsingFolder.name : 'الأرشيف الرئيسي' }}</strong>
        </div>
        <div class="afm-create-controls">
          <input
            ref="newFolderInputRef"
            v-model="newFolderName"
            type="text"
            maxlength="120"
            placeholder="مثال: عملاء العقارات، مشاريع 2026..."
            required
          />
          <button type="submit" class="afm-btn-primary-sm" :disabled="creatingFolder || !newFolderName.trim()">
            {{ creatingFolder ? 'جاري الإنشاء...' : 'إنشاء وفتح' }}
          </button>
          <button type="button" class="afm-btn-ghost-sm" @click="cancelNewFolder">إلغاء</button>
        </div>
        <p v-if="createFolderError" class="afm-inline-error">{{ createFolderError }}</p>
      </form>

      <!-- Main Dual-Pane File Explorer -->
      <div class="afm-explorer">
        <!-- Sidebar Tree -->
        <aside class="afm-sidebar">
          <div class="afm-pane-title">شجرة المجلدات</div>
          <div class="afm-tree-scroll">
            <button
              type="button"
              class="afm-root-tree-btn"
              :class="{ active: highlightedOrCurrentId === null }"
              @click="openFolder(null)"
            >
              <span>🏠</span>
              <span>الأرشيف الرئيسي</span>
            </button>
            <ArchiveFolderTreeNode
              v-for="node in folderTree"
              :key="`picker-tree-${node.id}`"
              :node="node"
              :selected-id="highlightedOrCurrentId"
              @select="onTreeSelect"
            />
          </div>
        </aside>

        <!-- Folder Browser Grid -->
        <section class="afm-browser">
          <div class="afm-browser-head">
            <span class="afm-pane-title">
              {{
                searchQuery
                  ? `نتائج البحث (${displayedFolders.length})`
                  : browsingFolder
                    ? `محتويات: ${browsingFolder.icon || '📁'} ${browsingFolder.name}`
                    : 'المجلدات الرئيسية'
              }}
            </span>
            <button
              v-if="defaultModuleFolderId && selectedDestinationId !== defaultModuleFolderId"
              type="button"
              class="afm-snap-default-btn"
              @click="jumpToDefaultFolder"
            >
              ↩️ المجلد الافتراضي للوحدة
            </button>
          </div>

          <div v-if="loadingTree" class="afm-state-box">
            <span class="afm-spinner"></span>
            <p>جاري تحميل شجرة مجلدات الأرشيف...</p>
          </div>

          <div v-else-if="treeError" class="afm-state-box error">
            <p>{{ treeError }}</p>
            <button type="button" class="afm-btn-ghost-sm" @click="loadTree">إعادة المحاولة</button>
          </div>

          <div v-else-if="displayedFolders.length === 0" class="afm-state-box empty">
            <div class="afm-empty-icon">📂</div>
            <p v-if="searchQuery">لا توجد مجلدات مطابقة لعبارة "{{ searchQuery }}".</p>
            <p v-else>
              لا توجد مجلدات فرعية داخل
              <strong>{{ browsingFolder ? browsingFolder.name : 'الأرشيف الرئيسي' }}</strong>.
              <br />
              سيتم الحفظ مباشرة داخل هذا المجلد أو يمكنك إنشاء مجلد فرعي جديد.
            </p>
          </div>

          <div v-else class="afm-folder-grid">
            <div
              v-for="folder in displayedFolders"
              :key="`picker-item-${folder.id}`"
              class="afm-folder-card"
              :class="{
                selected: selectedFolderId === folder.id,
                'is-default': defaultModuleFolderId === folder.id,
              }"
              @click="selectFolderCard(folder)"
              @dblclick="openFolder(folder.id)"
            >
              <div class="afm-folder-top">
                <span class="afm-folder-emoji" :style="{ color: folder.color || '#38bdf8' }">
                  {{ folder.icon || '📁' }}
                </span>
                <span v-if="folder.is_system" class="afm-badge-sys">نظام</span>
                <span v-else class="afm-badge-custom">مخصص</span>
              </div>

              <div class="afm-folder-name" :title="folder.name">{{ folder.name }}</div>

              <div v-if="searchQuery && folder.pathLabel" class="afm-folder-path" :title="folder.pathLabel">
                {{ folder.pathLabel }}
              </div>

              <div class="afm-folder-meta">
                <span>{{ folder.total_items_count ?? folder.items_count ?? 0 }} عنصر</span>
                <span v-if="(folder.children_count ?? folder.children?.length ?? 0) > 0">
                  • {{ folder.children_count ?? folder.children?.length ?? 0 }} فرعي
                </span>
              </div>

              <button
                type="button"
                class="afm-enter-btn"
                title="الدخول داخل المجلد لعرض مجلداته الفرعية"
                @click.stop="openFolder(folder.id)"
              >
                فتح المجلد ←
              </button>
            </div>
          </div>
        </section>
      </div>

      <!-- Optional Reason Input (in Archive Mode) -->
      <div v-if="mode === 'archive'" class="afm-reason-wrap">
        <label for="afm-reason-input">سبب الأرشفة (اختياري)</label>
        <input
          id="afm-reason-input"
          v-model="reasonText"
          type="text"
          maxlength="500"
          placeholder="مثال: انتهاء المشروع، عميل متوقف، أرشفة دورية..."
        />
      </div>

      <!-- Selected Destination Summary Bar -->
      <div class="afm-destination-bar">
        <span class="afm-dest-label">مسار الحفظ المختار:</span>
        <span class="afm-dest-value">{{ selectedPathLabel }}</span>
      </div>
    </div>

    <template #footer>
      <button type="button" class="afm-btn-cancel" :disabled="loading" @click="cancelModal">
        إلغاء
      </button>
      <button
        type="button"
        class="afm-btn-confirm"
        :disabled="loading || loadingTree || !canConfirmSelection"
        @click="confirmSelection"
      >
        <span>{{ mode === 'move' ? '📂' : '🗄️' }}</span>
        <span>{{ resolvedConfirmText }}</span>
      </button>
    </template>
  </BaseModal>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue';
import BaseModal from '@/components/ui/BaseModal.vue';
import ArchiveFolderTreeNode from './ArchiveFolderTreeNode.vue';
import archiveApi from '../api/archiveApi';
import { usePermissions } from '@/composables/usePermissions';

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  mode: { type: String, default: 'archive' }, // 'archive' | 'move'
  moduleKey: { type: String, default: '' },
  itemTitle: { type: String, default: '' },
  confirmTitle: { type: String, default: '' },
  confirmMessage: { type: String, default: '' },
  defaultReason: { type: String, default: 'أرشفة يدوية' },
  initialFolderId: { type: [Number, String, null], default: null },
  confirmButtonText: { type: String, default: '' },
  loading: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue', 'confirm', 'cancel']);

const { can } = usePermissions();

const loadingTree = ref(false);
const treeError = ref('');
const folderTree = ref([]);
const defaultFolders = ref({});
const apiCanCreateFolders = ref(false);

const browsingFolderId = ref(null);
const selectedFolderId = ref(null);
const searchQuery = ref('');
const reasonText = ref('');

const showNewFolderBar = ref(false);
const newFolderName = ref('');
const creatingFolder = ref(false);
const createFolderError = ref('');
const newFolderInputRef = ref(null);

const canCreateFolders = computed(() => apiCanCreateFolders.value || can('archive.vault'));

const folderById = computed(() => {
  const map = new Map();
  const walk = (nodes) => {
    for (const n of nodes || []) {
      map.set(Number(n.id), n);
      if (Array.isArray(n.children) && n.children.length > 0) {
        walk(n.children);
      }
    }
  };
  walk(folderTree.value);
  return map;
});

const defaultModuleFolderId = computed(() => {
  if (!props.moduleKey) return null;
  const val = defaultFolders.value?.[props.moduleKey];
  return val ? Number(val) : null;
});

const browsingFolder = computed(() =>
  browsingFolderId.value !== null ? folderById.value.get(Number(browsingFolderId.value)) || null : null
);

// Effective target folder ID:
// - Explicit highlighted subfolder card takes priority
// - Otherwise the currently opened folder
// - Otherwise (at Root), in archive mode fallback to module default if available or null
const selectedDestinationId = computed(() => {
  if (selectedFolderId.value !== null) return Number(selectedFolderId.value);
  if (browsingFolderId.value !== null) return Number(browsingFolderId.value);
  return null;
});

const highlightedOrCurrentId = computed(() => selectedDestinationId.value);

const activeBreadcrumbs = computed(() => {
  if (browsingFolderId.value === null) return [];
  const trail = [];
  let cursor = folderById.value.get(Number(browsingFolderId.value));
  const guard = new Set();
  while (cursor && !guard.has(cursor.id)) {
    guard.add(cursor.id);
    trail.unshift(cursor);
    cursor = cursor.parent_id ? folderById.value.get(Number(cursor.parent_id)) : null;
  }
  return trail;
});

function buildPathLabel(folderId) {
  if (folderId === null) {
    if (props.mode === 'archive' && defaultModuleFolderId.value) {
      const defFolder = folderById.value.get(defaultModuleFolderId.value);
      if (defFolder) {
        return `الأرشيف الرئيسي / ${defFolder.name} (افتراضي)`;
      }
    }
    return 'الأرشيف الرئيسي (المجلد الافتراضي)';
  }
  const trail = [];
  let cursor = folderById.value.get(Number(folderId));
  const guard = new Set();
  while (cursor && !guard.has(cursor.id)) {
    guard.add(cursor.id);
    trail.unshift(`${cursor.icon || '📁'} ${cursor.name}`);
    cursor = cursor.parent_id ? folderById.value.get(Number(cursor.parent_id)) : null;
  }
  return trail.length ? `الأرشيف الرئيسي / ${trail.join(' / ')}` : 'الأرشيف الرئيسي';
}

const selectedPathLabel = computed(() => buildPathLabel(selectedDestinationId.value));

const displayedFolders = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    const matches = [];
    for (const folder of folderById.value.values()) {
      if ((folder.name || '').toLowerCase().includes(q)) {
        matches.push({
          ...folder,
          pathLabel: buildPathLabel(folder.id),
        });
      }
    }
    return matches;
  }

  if (browsingFolderId.value === null) {
    return folderTree.value;
  }
  return browsingFolder.value?.children || [];
});

const resolvedModalTitle = computed(() => {
  if (props.confirmTitle) return props.confirmTitle;
  return props.mode === 'move' ? 'اختيار مجلد الوجهة في الأرشيف' : 'اختيار مكان الأرشفة في الأرشيف المركزي';
});

const resolvedSubtitle = computed(() =>
  props.mode === 'move'
    ? 'تصفح شجرة المجلدات واختر المجلد أو المجلد الفرعي المراد النقل إليه'
    : 'تصفح المجلدات أو أنشئ مجلداً فرعياً منظماً لحفظ العنصر بداخله'
);

const canConfirmSelection = computed(() => {
  if (props.mode === 'move') {
    return true; // null moves back to module root default in backend
  }
  return selectedDestinationId.value !== null || defaultModuleFolderId.value !== null;
});

const resolvedConfirmText = computed(() => {
  if (props.loading) return props.mode === 'move' ? 'جاري النقل...' : 'جاري الأرشفة...';
  if (props.confirmButtonText) return props.confirmButtonText;
  const target = selectedDestinationId.value !== null ? folderById.value.get(selectedDestinationId.value) : null;
  if (props.mode === 'move') {
    return target ? `نقل إلى "${target.name}"` : 'نقل إلى المجلد الافتراضي';
  }
  return target ? `أرشفة داخل "${target.name}"` : 'أرشفة في المجلد الافتراضي';
});

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      reasonText.value = props.defaultReason || 'أرشفة يدوية';
      searchQuery.value = '';
      showNewFolderBar.value = false;
      createFolderError.value = '';
      await loadTree();
      initializeStartLocation();
    }
  }
);

async function loadTree() {
  loadingTree.value = true;
  treeError.value = '';
  try {
    const { data } = await archiveApi.getTree();
    folderTree.value = Array.isArray(data?.tree) ? data.tree : [];
    defaultFolders.value = data?.default_folders || {};
    apiCanCreateFolders.value = Boolean(data?.can_create_folders);
  } catch (err) {
    treeError.value = err?.response?.data?.message || 'تعذر تحميل مجلدات الأرشيف';
  } finally {
    loadingTree.value = false;
  }
}

function initializeStartLocation() {
  const preferredId =
    props.initialFolderId !== null && props.initialFolderId !== undefined && props.initialFolderId !== ''
      ? Number(props.initialFolderId)
      : defaultModuleFolderId.value;

  if (preferredId && folderById.value.has(preferredId)) {
    browsingFolderId.value = preferredId;
    selectedFolderId.value = null;
    return;
  }

  browsingFolderId.value = null;
  selectedFolderId.value = null;
}

function openFolder(folderId) {
  searchQuery.value = '';
  browsingFolderId.value = folderId !== null ? Number(folderId) : null;
  selectedFolderId.value = null;
}

function selectFolderCard(folder) {
  selectedFolderId.value = Number(folder.id);
}

function onTreeSelect(node) {
  searchQuery.value = '';
  // Selecting from tree both enters that folder and sets it as destination
  browsingFolderId.value = Number(node.id);
  selectedFolderId.value = Number(node.id);
}

function goUpOneLevel() {
  if (!browsingFolder.value) return;
  const parentId = browsingFolder.value.parent_id ? Number(browsingFolder.value.parent_id) : null;
  browsingFolderId.value = parentId;
  selectedFolderId.value = null;
}

function jumpToDefaultFolder() {
  if (!defaultModuleFolderId.value || !folderById.value.has(defaultModuleFolderId.value)) return;
  browsingFolderId.value = Number(defaultModuleFolderId.value);
  selectedFolderId.value = null;
}

async function toggleNewFolderForm() {
  showNewFolderBar.value = !showNewFolderBar.value;
  createFolderError.value = '';
  if (showNewFolderBar.value) {
    newFolderName.value = '';
    await nextTick();
    newFolderInputRef.value?.focus();
  }
}

function cancelNewFolder() {
  showNewFolderBar.value = false;
  newFolderName.value = '';
  createFolderError.value = '';
}

async function submitNewFolder() {
  const cleanName = newFolderName.value.trim();
  if (!cleanName || creatingFolder.value) return;

  creatingFolder.value = true;
  createFolderError.value = '';
  try {
    const { data } = await archiveApi.createFolder({
      name: cleanName,
      parent_id: browsingFolderId.value ?? null,
    });

    const created = data?.data;
    await loadTree();

    if (created?.id) {
      browsingFolderId.value = Number(created.id);
      selectedFolderId.value = Number(created.id);
    }

    showNewFolderBar.value = false;
    newFolderName.value = '';
  } catch (err) {
    createFolderError.value = err?.response?.data?.message || 'تعذر إنشاء المجلد الفرعي';
  } finally {
    creatingFolder.value = false;
  }
}

function handleVisibilityChange(val) {
  if (!val) {
    cancelModal();
  }
}

function cancelModal() {
  if (props.loading) return;
  emit('update:modelValue', false);
  emit('cancel');
}

function confirmSelection() {
  const finalFolderId =
    selectedDestinationId.value !== null ? selectedDestinationId.value : defaultModuleFolderId.value;
  const finalFolder = finalFolderId !== null ? folderById.value.get(Number(finalFolderId)) || null : null;

  emit('confirm', {
    folderId: finalFolderId,
    folder: finalFolder,
    pathLabel: buildPathLabel(finalFolderId),
    reason: reasonText.value.trim() || props.defaultReason || 'أرشفة يدوية',
  });
}
</script>

<style scoped>
.afm-shell {
  display: flex;
  flex-direction: column;
  gap: 12px;
  direction: rtl;
  color: #e2e8f0;
}

.afm-context-banner {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.22);
}

.afm-context-icon {
  font-size: 1.35rem;
  line-height: 1.2;
}

.afm-context-copy strong {
  display: block;
  color: #f8fafc;
  font-size: 0.92rem;
  margin-bottom: 2px;
}

.afm-context-copy p {
  margin: 0;
  color: #94a3b8;
  font-size: 0.8rem;
  line-height: 1.45;
}

.afm-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.afm-nav-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 240px;
  overflow: hidden;
}

.afm-icon-btn {
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(30, 41, 59, 0.75);
  color: #e2e8f0;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.afm-icon-btn:hover:not(:disabled) {
  border-color: rgba(56, 189, 248, 0.45);
  background: rgba(56, 189, 248, 0.12);
}

.afm-icon-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.afm-breadcrumbs {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  padding: 2px 0;
  scrollbar-width: thin;
}

.afm-crumb {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 0.8rem;
  white-space: nowrap;
  cursor: pointer;
}

.afm-crumb:hover {
  background: rgba(148, 163, 184, 0.14);
  color: #f8fafc;
}

.afm-crumb.active {
  background: rgba(56, 189, 248, 0.15);
  color: #7dd3fc;
  font-weight: 600;
}

.afm-crumb-sep {
  color: #64748b;
  font-size: 0.85rem;
}

.afm-toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.afm-search-box {
  position: relative;
  display: flex;
  align-items: center;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 9px;
  padding: 0 10px;
}

.afm-search-icon {
  font-size: 0.78rem;
  opacity: 0.75;
}

.afm-search-box input {
  width: 155px;
  padding: 6px 6px;
  border: none;
  background: transparent;
  color: #f8fafc;
  font-size: 0.8rem;
  outline: none;
}

.afm-clear-search {
  border: none;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  font-size: 0.75rem;
  padding: 2px;
}

.afm-new-folder-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  border-radius: 9px;
  border: 1px solid rgba(99, 102, 241, 0.45);
  background: rgba(99, 102, 241, 0.18);
  color: #c7d2fe;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.afm-new-folder-btn:hover {
  background: rgba(99, 102, 241, 0.28);
  color: #ffffff;
}

.afm-create-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(99, 102, 241, 0.1);
  border: 1px solid rgba(99, 102, 241, 0.3);
}

.afm-create-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  color: #cbd5e1;
}

.afm-create-label strong {
  color: #a5b4fc;
}

.afm-create-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.afm-create-controls input {
  flex: 1;
  min-width: 200px;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.9);
  color: #f8fafc;
  font-size: 0.84rem;
  outline: none;
}

.afm-create-controls input:focus {
  border-color: #6366f1;
}

.afm-inline-error {
  margin: 0;
  color: #fca5a5;
  font-size: 0.78rem;
}

.afm-explorer {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  gap: 12px;
  height: clamp(250px, 42vh, 350px);
  overflow: hidden;
}

.afm-sidebar {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  height: 100%;
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 12px;
  padding: 10px;
  overflow: hidden;
}

.afm-pane-title {
  flex-shrink: 0;
  font-size: 0.76rem;
  font-weight: 700;
  color: #94a3b8;
  margin-bottom: 8px;
}

.afm-tree-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-left: 2px;
}

.afm-root-tree-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: #cbd5e1;
  font-size: 0.84rem;
  text-align: right;
  cursor: pointer;
}

.afm-root-tree-btn:hover {
  background: rgba(148, 163, 184, 0.12);
}

.afm-root-tree-btn.active {
  background: linear-gradient(135deg, rgba(56, 189, 248, 0.18), rgba(99, 102, 241, 0.2));
  color: #e0f2fe;
  box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.35);
}

.afm-browser {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  height: 100%;
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 12px;
  padding: 10px 12px;
  overflow: hidden;
}

.afm-browser-head {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.afm-browser-head .afm-pane-title {
  margin-bottom: 0;
}

.afm-snap-default-btn {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  background: rgba(56, 189, 248, 0.1);
  color: #7dd3fc;
  font-size: 0.74rem;
  cursor: pointer;
}

.afm-snap-default-btn:hover {
  background: rgba(56, 189, 248, 0.2);
}

.afm-folder-grid {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 9px;
  align-content: start;
  padding-left: 2px;
}

.afm-folder-card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px;
  border-radius: 11px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(30, 41, 59, 0.55);
  cursor: pointer;
  transition: all 0.15s ease;
  user-select: none;
}

.afm-folder-card:hover {
  border-color: rgba(56, 189, 248, 0.4);
  background: rgba(30, 41, 59, 0.85);
}

.afm-folder-card.selected {
  border-color: #38bdf8;
  background: linear-gradient(145deg, rgba(56, 189, 248, 0.18), rgba(99, 102, 241, 0.16));
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.35);
}

.afm-folder-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.afm-folder-emoji {
  font-size: 1.35rem;
}

.afm-badge-sys,
.afm-badge-custom {
  font-size: 0.65rem;
  padding: 1px 6px;
  border-radius: 999px;
}

.afm-badge-sys {
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
}

.afm-badge-custom {
  background: rgba(168, 85, 247, 0.16);
  color: #d8b4fe;
}

.afm-folder-name {
  font-size: 0.84rem;
  font-weight: 600;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.afm-folder-path {
  font-size: 0.7rem;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.afm-folder-meta {
  font-size: 0.72rem;
  color: #94a3b8;
}

.afm-enter-btn {
  margin-top: auto;
  align-self: flex-start;
  padding: 2px 7px;
  border: none;
  border-radius: 6px;
  background: rgba(148, 163, 184, 0.14);
  color: #cbd5e1;
  font-size: 0.72rem;
  cursor: pointer;
}

.afm-enter-btn:hover {
  background: rgba(56, 189, 248, 0.22);
  color: #e0f2fe;
}

.afm-state-box {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 8px;
  padding: 20px;
  color: #94a3b8;
  font-size: 0.84rem;
}

.afm-state-box.error {
  color: #fca5a5;
}

.afm-empty-icon {
  font-size: 2rem;
  opacity: 0.8;
}

.afm-spinner {
  width: 22px;
  height: 22px;
  border: 2px solid rgba(56, 189, 248, 0.25);
  border-top-color: #38bdf8;
  border-radius: 50%;
  animation: afm-spin 0.7s linear infinite;
}

@keyframes afm-spin {
  to {
    transform: rotate(360deg);
  }
}

.afm-reason-wrap {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.afm-reason-wrap label {
  font-size: 0.78rem;
  color: #cbd5e1;
  font-weight: 600;
}

.afm-reason-wrap input {
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.8);
  color: #f8fafc;
  font-size: 0.84rem;
  outline: none;
}

.afm-reason-wrap input:focus {
  border-color: #38bdf8;
}

.afm-destination-bar {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 9px 12px;
  border-radius: 10px;
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.25);
  font-size: 0.82rem;
  overflow-wrap: anywhere;
}

.afm-dest-label {
  color: #6ee7b7;
  font-weight: 700;
}

.afm-dest-value {
  color: #ecfdf5;
  font-weight: 500;
}

.afm-btn-primary-sm,
.afm-btn-ghost-sm,
.afm-btn-cancel,
.afm-btn-confirm {
  padding: 7px 14px;
  border-radius: 9px;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  border: none;
  transition: all 0.15s ease;
}

.afm-btn-primary-sm {
  background: #6366f1;
  color: #fff;
}

.afm-btn-ghost-sm,
.afm-btn-cancel {
  background: rgba(148, 163, 184, 0.14);
  color: #e2e8f0;
}

.afm-btn-confirm {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: linear-gradient(135deg, #0284c7, #6366f1);
  color: #ffffff;
}

.afm-btn-confirm:hover:not(:disabled) {
  filter: brightness(1.08);
}

.afm-btn-confirm:disabled,
.afm-btn-cancel:disabled,
.afm-btn-primary-sm:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .afm-explorer {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto;
    height: auto;
    overflow: visible;
  }

  .afm-sidebar {
    height: 165px;
  }

  .afm-browser {
    height: 240px;
  }
}
</style>
