/**
 * دالة مساعدة لتنسيق المدة الزمنية بدقة (أيام، ساعات، دقائق) باللغة العربية
 * @param {Number} diffMs - الفارق الزمني بالميللي ثانية
 * @returns {String} - نص منسق مثل "13 يوم و 4 ساعات و 20 دقيقة"
 */
export const formatDurationArabic = (diffMs) => {
  const absMs = Math.abs(diffMs);
  const totalMinutes = Math.floor(absMs / (1000 * 60));
  if (totalMinutes < 1) {
    return 'أقل من دقيقة';
  }

  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  const parts = [];

  if (days > 0) {
    if (days === 1) parts.push('1 يوم');
    else if (days === 2) parts.push('2 يوم');
    else if (days >= 3 && days <= 10) parts.push(`${days} أيام`);
    else parts.push(`${days} يوم`);
  }

  if (hours > 0) {
    if (hours === 1) parts.push('1 ساعة');
    else if (hours === 2) parts.push('2 ساعة');
    else if (hours >= 3 && hours <= 10) parts.push(`${hours} ساعات`);
    else parts.push(`${hours} ساعة`);
  }

  if (minutes > 0) {
    if (minutes === 1) parts.push('1 دقيقة');
    else if (minutes === 2) parts.push('2 دقيقة');
    else if (minutes >= 3 && minutes <= 10) parts.push(`${minutes} دقائق`);
    else parts.push(`${minutes} دقيقة`);
  }

  return parts.join(' و ');
};

/**
 * نظام تتبع وقت الاستحقاق الذكي (Smart SLA Tracker)
 *
 * @param {String} createdAt - تاريخ إنشاء المهمة/الخطة
 * @param {String} dueDate - تاريخ الاستحقاق (الديدلاين)
 * @param {String} status - الحالة الحالية للعنصر
 * @param {Number|Date|Ref} currentTimestamp - وقت اختياري للتحديث التفاعلي الحي
 * @returns {Object} - كائن يحتوي على (اللون، النسبة المئوية، الرسالة الذكية، الفروقات الزمنية)
 */
export const getDeadlineStatus = (createdAt, dueDate, status, currentTimestamp = null) => {
  // 1. التعامل مع العناصر المكتملة أولاً
  const completedStatuses = ['completed', 'مكتمل', 'مكتملة', 'تم النشر', 'published'];

  if (completedStatuses.includes(status)) {
    return {
      class: 'dl-completed', // تم التسليم
      percentage: 100,
      message: 'تم التسليم بنجاح ✅',
      isOverdue: false,
    };
  }

  // 2. التعامل مع العناصر التي ليس لها موعد محدد
  if (!dueDate) {
    return {
      class: 'dl-no-date',
      percentage: 0,
      message: 'بدون موعد تسليم',
      isOverdue: false,
    };
  }

  // 3. الحسابات الزمنية وتجهيز التواريخ
  const cleanCreatedAt = createdAt ? String(createdAt).replace(' ', 'T') : null;
  const cleanDueDate = dueDate ? String(dueDate).replace(' ', 'T') : null;

  const rawStartTime = cleanCreatedAt ? new Date(cleanCreatedAt).getTime() : NaN;
  const hasTime = cleanDueDate && cleanDueDate.includes(':');

  let end;
  if (hasTime) {
    end = new Date(cleanDueDate).getTime();
  } else {
    const d = new Date(cleanDueDate);
    d.setHours(23, 59, 59, 999);
    end = d.getTime();
  }

  // حماية ضد التواريخ غير الصالحة
  if (isNaN(end)) {
    return {
      class: 'dl-no-date',
      percentage: 0,
      message: 'تاريخ غير محدد',
      isOverdue: false,
    };
  }

  let now;
  if (currentTimestamp) {
    if (typeof currentTimestamp === 'object' && 'value' in currentTimestamp) {
      now = Number(currentTimestamp.value);
    } else {
      now = new Date(currentTimestamp).getTime();
    }
  } else {
    now = Date.now();
  }
  if (isNaN(now)) now = Date.now();

  let start = isNaN(rawStartTime) ? end - 24 * 60 * 60 * 1000 : rawStartTime;
  if (start >= end) {
    start = end - 24 * 60 * 60 * 1000;
  }

  // إجمالي الوقت المتاح للمهمة
  const totalDuration = end - start > 0 ? end - start : 1;
  // الوقت المنقضي حتى الآن
  const elapsed = now - start;

  // حساب النسبة المئوية للوقت المنقضي
  let percentage = (elapsed / totalDuration) * 100;
  if (percentage < 0) percentage = 0; // حماية إذا كان تاريخ الإنشاء في المستقبل

  // الفارق الزمني (بالموجب يعني لسه في وقت، بالسالب يعني متأخر)
  const timeDiff = end - now;
  const isOverdue = timeDiff < 0;
  const absDiff = Math.abs(timeDiff);

  const totalMinutes = Math.floor(absDiff / (1000 * 60));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  const durationText = formatDurationArabic(absDiff);

  let message = '';
  let colorClass = '';

  // 4. توزيع الألوان والرسائل بناءً على النسبة والوقت
  if (isOverdue) {
    // ---- حالة التأخير (تجاوز 100%) ----
    percentage = 100; // تثبيت الشريط عند 100%

    if (days < 2) {
      colorClass = 'dl-late'; // تأخير بسيط (أحمر عادي)
      message = `متأخر (${durationText}) ⚠️`;
    } else {
      colorClass = 'dl-critical'; // تأخير حرج (أحمر داكن / نابض)
      message = `تأخير حرج! (${durationText}) 🚨`;
    }
  } else {
    // ---- حالة الأمان (لم يتجاوز الوقت) ----
    if (percentage < 50) {
      colorClass = 'dl-safe'; // أخضر (في السليم)
      message = `متبقي ${durationText} 🟢`;
    } else if (percentage < 75) {
      colorClass = 'dl-warning'; // أصفر (انتباه)
      message = `متبقي ${durationText} 🟡`;
    } else if (percentage < 90) {
      colorClass = 'dl-danger'; // برتقالي (اقترب جداً)
      message = `اقترب الموعد! متبقي ${durationText} 🟠`;
    } else {
      colorClass = 'dl-urgent'; // أحمر (اللحظات الأخيرة)
      message = `عاجل جداً! متبقي ${durationText} 🔴`;
    }
  }

  return {
    class: colorClass,
    percentage: Math.min(percentage, 100), // ضمان ألا تتجاوز النسبة 100 في الـ UI
    message,
    isOverdue,
    days,
    hours,
    minutes,
    durationText,
  };
};

const ARABIC_WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const pad2 = (n) => String(n).padStart(2, '0');

export const formatClockLabelAr = (dateObj = new Date()) => {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (Number.isNaN(d.getTime())) return '';
  const period = d.getHours() >= 12 ? 'م' : 'ص';
  const h12 = d.getHours() % 12 || 12;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(h12)}:${pad2(d.getMinutes())} ${period}`;
};

export const formatDeadlineArabic = (rawValue) => {
  if (!rawValue) return 'غير محدد';
  const str = String(rawValue).trim();
  const clean = str.replace(' ', 'T');
  const hasExplicitTime = str.includes(':') && !str.endsWith('00:00:00');
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return str;

  const weekday = ARABIC_WEEKDAYS[d.getDay()] || '';
  const datePart = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  if (!hasExplicitTime) {
    return `${weekday} ${datePart} (نهاية اليوم)`;
  }

  const period = d.getHours() >= 12 ? 'م' : 'ص';
  const h12 = d.getHours() % 12 || 12;
  return `${weekday} ${datePart} - ${pad2(h12)}:${pad2(d.getMinutes())} ${period}`;
};

/**
 * إنتاج متغيرات الوقت والديدلاين الموحدة لقوالب الإشعارات والواتساب في الواجهة الأمامية
 * بما يطابق صيغة الباك إند: deadline, time_remaining, deadline_status, shift_note, sent_at
 */
export const buildNotificationTimeVariables = (rawDeadline, options = {}) => {
  const {
    isDisplaced = false,
    displacedReason = '',
    completedAt = null,
    now = new Date(),
    fallbackLabel = 'غير محدد',
  } = options;

  const sentAt = formatClockLabelAr(now);
  const shiftNote = isDisplaced
    ? displacedReason
      ? `🔄 *مراعاة التشفيت:* ${displacedReason}`
      : '🔄 *مراعاة التشفيت:* الموعد أعلاه يعكس الموعد العادل بعد ترحيل الساعات'
    : '';

  if (!rawDeadline) {
    return {
      deadline: fallbackLabel,
      time_remaining: fallbackLabel,
      deadline_status: 'بدون موعد ⚪',
      shift_note: shiftNote,
      sent_at: sentAt,
    };
  }

  const rawStr = String(rawDeadline).trim();
  const hasTime = rawStr.includes(':') && !rawStr.endsWith('00:00:00');
  const endDate = new Date(rawStr.replace(' ', 'T'));
  if (!hasTime && !Number.isNaN(endDate.getTime())) {
    endDate.setHours(23, 59, 59, 999);
  }

  if (Number.isNaN(endDate.getTime())) {
    return {
      deadline: fallbackLabel,
      time_remaining: fallbackLabel,
      deadline_status: 'بدون موعد ⚪',
      shift_note: shiftNote,
      sent_at: sentAt,
    };
  }

  const deadlineStr = formatDeadlineArabic(rawDeadline);

  if (completedAt) {
    const doneDate = new Date(String(completedAt).replace(' ', 'T'));
    const diffMs = !Number.isNaN(doneDate.getTime()) ? doneDate.getTime() - endDate.getTime() : 0;
    if (diffMs <= 0) {
      return {
        deadline: deadlineStr,
        time_remaining: 'تم التسليم في الموعد ✅',
        deadline_status: 'منجز في الموعد ✅',
        shift_note: shiftNote,
        sent_at: sentAt,
      };
    }
    return {
      deadline: deadlineStr,
      time_remaining: `تم التسليم متأخراً بـ ${formatDurationArabic(diffMs)} ⚠️`,
      deadline_status: 'سُلّم متأخراً ⚠️',
      shift_note: shiftNote,
      sent_at: sentAt,
    };
  }

  const diffMs = endDate.getTime() - (now instanceof Date ? now.getTime() : new Date(now).getTime());
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 0) {
    return {
      deadline: deadlineStr,
      time_remaining: `متأخر منذ ${formatDurationArabic(Math.abs(diffMs))} 🔴`,
      deadline_status: isDisplaced ? 'متأخر (بعد التشفيت) 🔴' : 'متأخر 🔴',
      shift_note: shiftNote,
      sent_at: sentAt,
    };
  }

  const remainingText = formatDurationArabic(diffMs);
  let status = isDisplaced ? 'ضمن الموعد (مُرحّل بالتشفيت) 🔄' : 'ضمن الموعد 🟢';
  if (diffMin <= 120) {
    status = isDisplaced ? 'عاجل - أقل من ساعتين (مشفت) 🔥' : 'عاجل - أقل من ساعتين 🔥';
  } else if (diffMin <= 480) {
    status = isDisplaced ? 'اقترب الموعد (مشفت) 🔄' : 'اقترب الموعد 🟡';
  }

  return {
    deadline: deadlineStr,
    time_remaining: `متبقي ${remainingText} ⏳`,
    deadline_status: status,
    shift_note: shiftNote,
    sent_at: sentAt,
  };
};
