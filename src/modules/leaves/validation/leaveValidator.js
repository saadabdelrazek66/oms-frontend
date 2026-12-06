/**
 * Strict frontend validation mirroring backend Leaves FormRequests & LeaveRequestService.
 */

const CODE_REGEX = /^[a-z0-9_]+$/
const HEX_REGEX = /^#([a-fA-F0-9]{6}|[a-fA-F0-9]{3})$/
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/
const HALF_STEP_REGEX = /^\d+(\.(0|00|5|50))?$/
const SIGNED_HALF_STEP_REGEX = /^-?\d+(\.(0|00|5|50))?$/
export const VALID_WEEKDAYS = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday']

export const WEEKDAY_OPTIONS = [
  { value: 'saturday', label: 'السبت' },
  { value: 'sunday', label: 'الأحد' },
  { value: 'monday', label: 'الإثنين' },
  { value: 'tuesday', label: 'الثلاثاء' },
  { value: 'wednesday', label: 'الأربعاء' },
  { value: 'thursday', label: 'الخميس' },
  { value: 'friday', label: 'الجمعة' },
]

export const ALLOWED_ATTACHMENT_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'webp']
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024 // 5MB

export function extractApiErrors(error, fallback = 'حدث خطأ أثناء تنفيذ العملية.') {
  const data = error?.response?.data
  const fieldErrors = {}
  if (data?.errors && typeof data.errors === 'object') {
    for (const [k, v] of Object.entries(data.errors)) {
      fieldErrors[k] = Array.isArray(v) ? String(v[0]) : String(v)
    }
  }
  const firstFieldMsg = Object.values(fieldErrors)[0]
  return {
    message: data?.message || firstFieldMsg || fallback,
    fieldErrors,
  }
}

export function validateLeaveTypeForm(form, isEdit = false, isSystem = false) {
  const errors = {}
  const code = String(form.code || '').trim().toLowerCase()
  const name = String(form.name || '').trim()

  if (!isEdit) {
    if (!code) {
      errors.code = 'الكود المرجعي مطلوب.'
    } else if (code.length < 2 || code.length > 40) {
      errors.code = 'الكود يجب أن يكون بين حرفين و40 حرفاً.'
    } else if (!CODE_REGEX.test(code)) {
      errors.code = 'الكود يقبل حروفاً إنجليزية صغيرة وأرقاماً وشرطة سفلية (_) فقط.'
    }
  }

  if (!name) {
    errors.name = 'اسم نوع الإجازة مطلوب.'
  } else if (name.length < 2) {
    errors.name = 'الاسم يجب أن يكون حرفين على الأقل.'
  } else if (name.length > 120) {
    errors.name = 'الاسم يجب ألا يتجاوز 120 حرفاً.'
  }

  if (form.color && !HEX_REGEX.test(String(form.color).trim())) {
    errors.color = 'صيغة اللون غير صالحة (HEX).'
  }

  if (form.description && String(form.description).length > 500) {
    errors.description = 'الوصف يجب ألا يتجاوز 500 حرف.'
  }

  const source = String(form.deduction_source || '')
  if (!['independent', 'from_annual', 'unpaid'].includes(source)) {
    errors.deduction_source = 'يرجى تحديد مصدر الخصم.'
  } else if (!isSystem && source === 'from_annual' && code === 'annual') {
    errors.deduction_source = 'لا يمكن للإجازة السنوية الأساسية أن تخصم من نفسها.'
  }

  const defaultDays = Number(form.default_annual_days)
  if (Number.isNaN(defaultDays) || defaultDays < 0 || defaultDays > 365) {
    errors.default_annual_days = 'الرصيد السنوي الافتراضي يجب أن يكون بين 0 و 365 يوماً.'
  }

  const minNotice = Number(form.min_notice_days ?? 0)
  if (!Number.isInteger(minNotice) || minNotice < 0 || minNotice > 90) {
    errors.min_notice_days = 'أيام الإشعار المسبق يجب أن تكون عدداً صحيحاً بين 0 و 90.'
  }

  const backdated = Number(form.allow_backdated_days ?? 0)
  if (!Number.isInteger(backdated) || backdated < 0 || backdated > 60) {
    errors.allow_backdated_days = 'أيام الأثر الرجعي يجب أن تكون عدداً صحيحاً بين 0 و 60.'
  }

  if (!errors.min_notice_days && !errors.allow_backdated_days && minNotice > 0 && backdated > 0) {
    errors.allow_backdated_days = 'لا يمكن الجمع بين اشتراط إشعار مسبق وبين السماح بالتقديم بأثر رجعي لنفس النوع.'
  }

  if (form.max_consecutive_days !== '' && form.max_consecutive_days !== null && form.max_consecutive_days !== undefined) {
    const maxConsec = Number(form.max_consecutive_days)
    if (!Number.isInteger(maxConsec) || maxConsec < 1 || maxConsec > 365) {
      errors.max_consecutive_days = 'الحد الأقصى المتصل يجب أن يكون بين 1 و 365 يوماً.'
    }
  }

  if (form.attachment_after_days !== '' && form.attachment_after_days !== null && form.attachment_after_days !== undefined) {
    const afterDays = Number(form.attachment_after_days)
    if (!Number.isInteger(afterDays) || afterDays < 0 || afterDays > 30) {
      errors.attachment_after_days = 'عدد الأيام لإلزام المرفق يجب أن يكون بين 0 و 30 يوماً.'
    }
  }

  if (source === 'unpaid') {
    if (form.is_paid) {
      errors.is_paid = 'الإجازة بدون أجر يجب أن تكون غير مدفوعة.'
    }
    if (!errors.default_annual_days && defaultDays > 0) {
      errors.default_annual_days = 'الإجازة بدون أجر لا تحمل رصيداً سنوياً مخصصاً (يجب أن يكون 0).'
    }
  }

  return errors
}

export function validateHolidayForm(form) {
  const errors = {}
  const name = String(form.name || '').trim()
  const dateStr = String(form.holiday_date || '').trim()

  if (!name || name.length < 2) {
    errors.name = 'اسم العطلة الرسمية مطلوب (حرفان على الأقل).'
  } else if (name.length > 150) {
    errors.name = 'اسم العطلة يجب ألا يتجاوز 150 حرفاً.'
  }

  if (!dateStr || !DATE_REGEX.test(dateStr)) {
    errors.holiday_date = 'يرجى تحديد تاريخ صحيح بصيغة YYYY-MM-DD.'
  }

  if (form.notes && String(form.notes).length > 500) {
    errors.notes = 'الملاحظات يجب ألا تتجاوز 500 حرف.'
  }

  return errors
}

export function validateWeekendDays(weekendDays) {
  if (weekendDays === null || weekendDays === undefined || weekendDays.length === 0) {
    return ''
  }
  if (!Array.isArray(weekendDays)) {
    return 'صيغة أيام العطلة غير صالحة.'
  }
  const invalid = weekendDays.find((d) => !VALID_WEEKDAYS.includes(d))
  if (invalid) {
    return 'أحد أيام الأسبوع المختارة غير صالح.'
  }
  if (weekendDays.length > 6) {
    return 'يجب أن يتبقى يوم عمل واحد على الأقل أسبوعياً (الحد الأقصى للعطلة 6 أيام).'
  }
  return ''
}

export function validateBalanceAdjustForm(form, balance) {
  const errors = {}
  const deltaStr = String(form.days_delta ?? '').trim()
  const deltaNum = Number(deltaStr)
  const reason = String(form.reason || '').trim()

  if (!deltaStr || Number.isNaN(deltaNum)) {
    errors.days_delta = 'يرجى إدخال قيمة التسوية بالأيام.'
  } else if (deltaNum === 0) {
    errors.days_delta = 'قيمة التسوية لا يمكن أن تكون صفراً.'
  } else if (deltaNum < -365 || deltaNum > 365) {
    errors.days_delta = 'قيمة التسوية يجب أن تكون بين -365 و 365.'
  } else if (!SIGNED_HALF_STEP_REGEX.test(deltaStr)) {
    errors.days_delta = 'يُسمح فقط بالأيام الكاملة أو أنصاف الأيام (مثل 1 أو 1.5 أو -2).'
  } else if (balance) {
    const allocated = Number(balance.allocated_days || 0)
    const carry = Number(balance.carried_over_days || 0)
    const adjusted = Number(balance.adjusted_days || 0)
    const obligated = Number(balance.used_days || 0) + Number(balance.pending_days || 0)
    const projectedTotal = allocated + carry + adjusted + deltaNum
    if (projectedTotal + 0.0001 < obligated) {
      errors.days_delta = `إجمالي الرصيد بعد التسوية (${projectedTotal.toFixed(2)}) لا يمكن أن يقل عن الأيام المستخدمة والمحجوزة (${obligated.toFixed(2)}).`
    }
  }

  if (!reason) {
    errors.reason = 'سبب التسوية مطلوب لأغراض الرقابة والتدقيق.'
  } else if (reason.length < 5) {
    errors.reason = 'سبب التسوية يجب أن يحتوي على 5 أحرف على الأقل.'
  } else if (reason.length > 500) {
    errors.reason = 'سبب التسوية يجب ألا يتجاوز 500 حرف.'
  }

  return errors
}

export function validateBalanceUpdateForm(form, balance) {
  const errors = {}
  const allocStr = String(form.allocated_days ?? '').trim()
  const carryStr = String(form.carried_over_days ?? '').trim()
  const allocNum = Number(allocStr)
  const carryNum = Number(carryStr)

  if (!allocStr || Number.isNaN(allocNum) || allocNum < 0 || allocNum > 365 || !HALF_STEP_REGEX.test(allocStr)) {
    errors.allocated_days = 'المخصص السنوي يجب أن يكون رقماً صحيحاً أو بنصف يوم (0..365).'
  }
  if (!carryStr || Number.isNaN(carryNum) || carryNum < 0 || carryNum > 365 || !HALF_STEP_REGEX.test(carryStr)) {
    errors.carried_over_days = 'المرحل يجب أن يكون رقماً صحيحاً أو بنصف يوم (0..365).'
  }

  if (!errors.allocated_days && !errors.carried_over_days && balance) {
    const adjusted = Number(balance.adjusted_days || 0)
    const obligated = Number(balance.used_days || 0) + Number(balance.pending_days || 0)
    const projectedTotal = allocNum + carryNum + adjusted
    if (projectedTotal + 0.0001 < obligated) {
      errors.allocated_days = `إجمالي الرصيد (${projectedTotal.toFixed(2)}) لا يمكن أن يقل عن المستخدم والمحجوز (${obligated.toFixed(2)}).`
    }
  }

  return errors
}

export function validateLeaveRequestForm(form, leaveType, options = {}) {
  const errors = {}
  const { allowNoticeOverride = false, requiresAttachmentNow = false, attachmentFile = null } = options

  if (!form.leave_type_id || !leaveType) {
    errors.leave_type_id = 'يرجى اختيار نوع الإجازة.'
    return errors
  }

  const startStr = String(form.start_date || '').trim()
  const endStr = String(form.end_date || '').trim()

  if (!DATE_REGEX.test(startStr)) {
    errors.start_date = 'يرجى تحديد تاريخ بداية صحيح.'
  }
  if (!DATE_REGEX.test(endStr)) {
    errors.end_date = 'يرجى تحديد تاريخ نهاية صحيح.'
  }

  if (!errors.start_date && !errors.end_date) {
    const start = new Date(`${startStr}T00:00:00`)
    const end = new Date(`${endStr}T00:00:00`)
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    if (end < start) {
      errors.end_date = 'تاريخ نهاية الإجازة يجب أن يكون مساوياً أو لاحقاً لتاريخ البداية.'
    } else if (start.getFullYear() !== end.getFullYear()) {
      errors.end_date = 'لا يمكن للطلب الواحد أن يمتد عبر سنتين مختلفتين؛ يرجى تقديم طلب منفصل لكل سنة.'
    }

    const diffCalDays = Math.round((end - start) / 86400000) + 1
    if (diffCalDays > 180) {
      errors.end_date = 'المدة المختارة تتجاوز الحد الأقصى المسموح به للطلب الواحد (180 يوماً).'
    }

    const daysAhead = Math.round((start - today) / 86400000)
    const minNotice = Number(leaveType.min_notice_days || 0)
    const backdated = Number(leaveType.allow_backdated_days || 0)

    if (minNotice > 0 && !allowNoticeOverride && daysAhead < minNotice) {
      const earliest = new Date(today)
      earliest.setDate(earliest.getDate() + minNotice)
      const earliestStr = `${earliest.getFullYear()}-${String(earliest.getMonth() + 1).padStart(2, '0')}-${String(earliest.getDate()).padStart(2, '0')}`
      errors.start_date = `يتطلب هذا النوع التقديم قبل الموعد بـ ${minNotice} أيام على الأقل (أقرب تاريخ متاح: ${earliestStr}).`
    } else if (minNotice === 0 && daysAhead < 0 && Math.abs(daysAhead) > backdated) {
      errors.start_date = backdated > 0
        ? `لا يُسمح بالتقديم بأثر رجعي لأكثر من ${backdated} يوم/أيام لهذا النوع.`
        : 'هذا النوع لا يسمح بالتقديم بأثر رجعي لتواريخ ماضية.'
    }

    if (form.is_half_day) {
      if (!leaveType.allow_half_day) {
        errors.is_half_day = 'نوع الإجازة المحدد لا يدعم نظام نصف اليوم.'
      } else if (startStr !== endStr) {
        errors.is_half_day = 'نصف اليوم متاح فقط عند اختيار يوم واحد.'
      }
      if (!form.half_day_period) {
        errors.half_day_period = 'يرجى تحديد فترة نصف اليوم (صباحاً أم مساءً).'
      }
    }
  }

  const reason = String(form.reason || '').trim()
  if (!reason) {
    errors.reason = 'يرجى توضيح سبب طلب الإجازة.'
  } else if (reason.length < 5) {
    errors.reason = 'سبب الإجازة يجب أن يكون 5 أحرف على الأقل.'
  } else if (reason.length > 1000) {
    errors.reason = 'سبب الإجازة يجب ألا يتجاوز 1000 حرف.'
  }

  if (attachmentFile) {
    const ext = String(attachmentFile.name || '').split('.').pop()?.toLowerCase() || ''
    if (!ALLOWED_ATTACHMENT_EXTENSIONS.includes(ext)) {
      errors.attachment = 'صيغة المرفق غير مدعومة (المسموح: PDF، JPG، PNG، WEBP).'
    } else if (attachmentFile.size > MAX_ATTACHMENT_BYTES) {
      errors.attachment = 'حجم المرفق يجب ألا يتجاوز 5 ميجابايت.'
    }
  } else if (requiresAttachmentNow) {
    errors.attachment = 'إرفاق التقرير أو المستند الطبي إلزامي لهذا الطلب.'
  }

  return errors
}

export function validateReasonText(reason, label = 'السبب') {
  const val = String(reason || '').trim()
  if (!val) return `يرجى كتابة ${label}.`
  if (val.length < 5) return `${label} يجب أن يحتوي على 5 أحرف على الأقل.`
  if (val.length > 1000) return `${label} يجب ألا يتجاوز 1000 حرف.`
  return ''
}
