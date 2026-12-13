/**
 * أدوات مساعدة وتجهيز رسائل وإشعارات الواتساب للمهام السريعة مع دعم القوالب الديناميكية
 */
import { useNotificationTemplates } from '../composables/useNotificationTemplates';
import { buildNotificationTimeVariables, formatDeadlineArabic } from './timeHelper';

/**
 * تحويل رقم الهاتف إلى الصيغة الدولية القياسية بدون أي رموز أو أصفار بادئة
 * @param {string|number} rawPhone 
 * @returns {string}
 */
export const formatWhatsAppPhone = (rawPhone) => {
  if (!rawPhone) return '';
  const { formatPhone } = useNotificationTemplates();
  const formatted = formatPhone(rawPhone);
  if (formatted) return formatted;

  let cleaned = String(rawPhone).replace(/\D/g, '');
  if (!cleaned) return '';

  if (cleaned.startsWith('00')) {
    cleaned = cleaned.slice(2);
  }
  if (cleaned.startsWith('01') && cleaned.length === 11) {
    cleaned = '2' + cleaned;
  } else if (cleaned.startsWith('1') && cleaned.length === 10) {
    cleaned = '20' + cleaned;
  } else if (cleaned.startsWith('05') && cleaned.length === 10) {
    cleaned = '966' + cleaned.slice(1);
  } else if (cleaned.startsWith('0')) {
    cleaned = cleaned.replace(/^0+/, '');
  }

  return cleaned;
};

/**
 * تنسيق الديدلاين باللغة العربية لعرضه بشكل لطيف داخل رسالة الواتساب
 * @param {string|Date} val 
 * @returns {string}
 */
export const formatDeadlineForMessage = (val) => {
  if (!val) return 'غير محدد';
  return formatDeadlineArabic(val);
};

/**
 * توليد تفاصيل ورسالة الواتساب ديناميكياً من قوالب النظام بناءً على نوع الحدث
 * @param {'created'|'submitted'|'approved'|'rejected'} event 
 * @param {Object} task 
 * @returns {Object} { event, disabled, phone, recipientName, recipientRole, message, title }
 */
export const getWhatsAppPayload = (event, task = {}) => {
  const { renderTemplate, renderTitle, getTemplate } = useNotificationTemplates();

  const taskTitle = task.title || 'توجيه سريع';
  const targetDeadline = task.effective_deadline || task.deadline;
  const completedAt =
    event === 'approved'
      ? task.completed_at || task.updated_at || new Date()
      : event === 'submitted'
        ? task.submitted_at || task.updated_at || new Date()
        : null;

  const timeVars = buildNotificationTimeVariables(targetDeadline, {
    isDisplaced: Boolean(task.is_displaced),
    displacedReason: task.displaced_reason || '',
    completedAt,
  });

  const deadlineStr = timeVars.deadline;
  const assigneeName = task.assignee_name || task.assignee?.name || 'الموظف';
  const creatorName = task.creator_name || task.creator?.name || 'المدير';
  const reviewerName = task.reviewer_name || task.feedbackLogs?.[0]?.reviewer?.name || creatorName;
  const rejectionNotes = task.rejection_notes || task.feedback_text || task.feedbackLogs?.[0]?.feedback_text || '';
  const taskLink = task.id
    ? `${window.location.origin}/quick-tasks?task_id=${task.id}`
    : `${window.location.origin}/quick-tasks`;

  const templateData = {
    // الوسوم الأساسية
    task_title: taskTitle,
    deadline: deadlineStr,
    due_date: deadlineStr,
    ...timeVars,
    assignee_name: assigneeName,
    creator_name: creatorName,
    reviewer_name: reviewerName,
    rejection_notes: rejectionNotes,
    rejection_reason: rejectionNotes,
    feedback_text: rejectionNotes,
    // أسماء بديلة شائعة لتوافق كامل
    employee_name: assigneeName,
    user_name: assigneeName,
    manager_name: creatorName,
    link: taskLink,
  };

  const shiftLine = timeVars.shift_note ? `\n${timeVars.shift_note}` : '';

  const eventMap = {
    created: {
      key: 'quick_task_created',
      role: 'الموظف المُكلَّف',
      recipientName: assigneeName,
      phone: task.assignee_phone || task.assignee?.phone || '',
      defaultTitle: `مهمة سريعة جديدة (${timeVars.deadline_status}) ⚡`,
      fallback: `مرحباً ${assigneeName} 👋،\nتم إسناد مهمة سريعة جديدة لك بعنوان: *${taskTitle}*.\n⏰ *آخرك في التسليم:* ${deadlineStr}\n⌛ *الوقت المتبقي:* ${timeVars.time_remaining} (${timeVars.deadline_status})${shiftLine}\n\nيرجى الدخول للنظام والبدء فوراً قبل انتهاء المهلة.`
    },
    submitted: {
      key: 'quick_task_submitted',
      role: 'المدير / المشرف',
      recipientName: creatorName,
      phone: task.creator_phone || task.creator?.phone || '',
      defaultTitle: `تسليم مهمة سريعة (${timeVars.deadline_status}) 🚀`,
      fallback: `مرحباً ${creatorName} 👋،\nقام ${assigneeName} بتسليم المهمة السريعة: *${taskTitle}* للمراجعة.\n⏰ *الديدلاين المحدد:* ${deadlineStr}\n⌛ *موقف التسليم:* ${timeVars.time_remaining}\n🕒 *وقت التسليم:* ${timeVars.sent_at}${shiftLine}\n\nيرجى الدخول للنظام لمراجعتها واعتمادها.`
    },
    approved: {
      key: 'quick_task_approved',
      role: 'الموظف المنفذ',
      recipientName: assigneeName,
      phone: task.assignee_phone || task.assignee?.phone || '',
      defaultTitle: 'اعتماد مهمة سريعة ✅',
      fallback: `عاش يا ${assigneeName} 👏،\nتم اعتماد واكتمال المهمة السريعة: *${taskTitle}* بنجاح.\n⏰ *الموعد المحدد:* ${deadlineStr}\n⌛ *موقف الالتزام:* ${timeVars.time_remaining}\n\nشكراً لمجهودك والتزامك!`
    },
    rejected: {
      key: 'quick_task_rejected',
      role: 'الموظف المنفذ',
      recipientName: assigneeName,
      phone: task.assignee_phone || task.assignee?.phone || '',
      defaultTitle: `ملاحظات على المهمة السريعة (${timeVars.deadline_status}) ⚠️`,
      fallback: `مرحباً ${assigneeName} ⚠️،\nتم ترك ملاحظات ورفض المهمة السريعة: *${taskTitle}*.\n⏰ *آخرك لإعادة التسليم:* ${deadlineStr}\n⌛ *الموقف الزمني:* ${timeVars.time_remaining} (${timeVars.deadline_status})${shiftLine}\n\nيرجى الدخول للنظام والاستماع للملاحظات وتعديلها قبل انتهاء الوقت.`
    }
  };

  const cfg = eventMap[event];
  if (!cfg) {
    return {
      event,
      disabled: false,
      title: 'تنبيه عبر واتساب',
      recipientRole: 'المستلم',
      recipientName: assigneeName,
      phone: task.assignee_phone || '',
      message: `مرحباً بك، لديك تحديث جديد بخصوص المهمة السريعة: ${taskTitle}.`
    };
  }

  // فحص ما إذا كان القالب معطلاً من إعدادات الإدارة
  const tpl = getTemplate(cfg.key);
  if (tpl && tpl.is_enabled === false) {
    return {
      event,
      disabled: true,
      title: '',
      recipientRole: cfg.role,
      recipientName: cfg.recipientName,
      phone: cfg.phone,
      message: ''
    };
  }

  const title = renderTitle(cfg.key, templateData, cfg.defaultTitle);
  const message = renderTemplate(cfg.key, templateData, cfg.fallback, true);

  return {
    event,
    disabled: false,
    title,
    recipientRole: cfg.role,
    recipientName: cfg.recipientName,
    phone: cfg.phone,
    message
  };
};
