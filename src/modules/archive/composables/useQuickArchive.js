import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import archiveApi from '../api/archiveApi';
import { useAlert } from '@/composables/useAlert';

const archivingId = ref(null);

const pickerState = reactive({
  open: false,
  loading: false,
  moduleKey: '',
  itemTitle: '',
  confirmTitle: '',
  confirmMessage: '',
  defaultReason: 'أرشفة يدوية سريعة',
  initialFolderId: null,
});

const lastFolderByModule = reactive({});
let activeTask = null;

/**
 * Shared composable for File-Manager-style archiving & navigating to Archive Drive.
 */
export function useQuickArchive() {
  const router = useRouter();
  const { success, error, warning } = useAlert();

  function archiveItem({
    moduleKey,
    id,
    title,
    defaultReason = 'أرشفة يدوية سريعة',
    confirmTitle = 'أرشفة العنصر واختيار مكان الحفظ',
    confirmMessage = null,
    initialFolderId = null,
    onSuccess,
  }) {
    if (!moduleKey || !id || archivingId.value || pickerState.open) {
      return Promise.resolve(false);
    }

    const rememberedFolderId =
      initialFolderId !== null && initialFolderId !== undefined
        ? initialFolderId
        : lastFolderByModule[moduleKey] ?? null;

    pickerState.moduleKey = moduleKey;
    pickerState.itemTitle = title || `#${id}`;
    pickerState.confirmTitle = confirmTitle;
    pickerState.confirmMessage =
      confirmMessage ||
      `سيختفي "${title || `#${id}`}" من الشاشة التشغيلية الحالية ويُنقل إلى المجلد الذي تختاره داخل الأرشيف المركزي، مع إمكانية استعادته في أي وقت.`;
    pickerState.defaultReason = defaultReason || 'أرشفة يدوية سريعة';
    pickerState.initialFolderId = rememberedFolderId;
    pickerState.loading = false;
    pickerState.open = true;

    return new Promise((resolve) => {
      activeTask = {
        moduleKey,
        id,
        onSuccess,
        resolve,
        notify: { success, error, warning },
      };
    });
  }

  function openArchive(moduleKey = null, folderId = null) {
    const query = {};
    if (folderId !== null && folderId !== undefined) {
      query.folder_id = String(folderId);
    } else if (moduleKey) {
      query.module = moduleKey;
    }

    router.push({
      path: '/archive',
      query: Object.keys(query).length > 0 ? query : undefined,
    });
  }

  return {
    archivingId,
    archiveItem,
    openArchive,
  };
}

export function useArchivePickerHost() {
  async function confirmArchivePicker(selection) {
    if (!activeTask || pickerState.loading) return;

    const task = activeTask;
    const targetFolderId = selection?.folderId ?? null;
    const reason = selection?.reason || pickerState.defaultReason || 'أرشفة يدوية سريعة';

    pickerState.loading = true;
    archivingId.value = `${task.moduleKey}:${task.id}`;

    try {
      const { data } = await archiveApi.archiveItems({
        module_key: task.moduleKey,
        id: task.id,
        folder_id: targetFolderId,
        reason,
      });

      const savedFolderId = data?.folder_id ?? targetFolderId;
      if (savedFolderId) {
        lastFolderByModule[task.moduleKey] = Number(savedFolderId);
      }

      const folderName = data?.folder?.name || selection?.folder?.name || '';
      const baseMsg = data?.message || 'تم نقل العنصر إلى الأرشيف بنجاح';
      task.notify.success(folderName ? `${baseMsg} (في مجلد: ${folderName})` : baseMsg);

      if (Array.isArray(data?.warnings) && data.warnings.length > 0 && typeof task.notify.warning === 'function') {
        task.notify.warning(data.warnings.join(' '));
      }

      pickerState.open = false;
      pickerState.loading = false;
      archivingId.value = null;
      activeTask = null;

      if (typeof task.onSuccess === 'function') {
        task.onSuccess(task.id, data);
      }
      task.resolve(true);
    } catch (err) {
      pickerState.open = false;
      pickerState.loading = false;
      archivingId.value = null;
      activeTask = null;

      task.notify.error(err?.response?.data?.message || 'تعذر أرشفة العنصر');
      task.resolve(false);
    }
  }

  function cancelArchivePicker() {
    if (pickerState.loading) return;
    pickerState.open = false;
    if (activeTask) {
      const task = activeTask;
      activeTask = null;
      task.resolve(false);
    }
  }

  return {
    pickerState,
    confirmArchivePicker,
    cancelArchivePicker,
  };
}

export default useQuickArchive;
