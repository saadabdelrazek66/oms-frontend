<template>
  <ArchiveFilePickerModal
    v-model="pickerState.open"
    mode="archive"
    :module-key="pickerState.moduleKey"
    :item-title="pickerState.itemTitle"
    :confirm-title="pickerState.confirmTitle"
    :confirm-message="pickerState.confirmMessage"
    :default-reason="pickerState.defaultReason"
    :initial-folder-id="pickerState.initialFolderId"
    :loading="pickerState.loading"
    @confirm="confirmArchivePicker"
    @cancel="cancelArchivePicker"
  />
</template>

<script setup>
import ArchiveFilePickerModal from './ArchiveFilePickerModal.vue';
import { useArchivePickerHost } from '../composables/useQuickArchive';

const { pickerState, confirmArchivePicker, cancelArchivePicker } = useArchivePickerHost();
</script>
