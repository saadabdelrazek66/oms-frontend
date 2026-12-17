/**
 * Strict frontend validation mirroring backend Attendance FormRequests & anti-fraud rules.
 */

const IPV4_PART = '(25[0-5]|2[0-4]\\d|1\\d{2}|[1-9]?\\d)'
const IPV4_REGEX = new RegExp(`^${IPV4_PART}(\\.${IPV4_PART}){3}$`)
const IPV4_WILDCARD_REGEX = /^(\*|(25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d))(\.(\*|(25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d))){1,3}$/
const IPV6_BASIC_REGEX = /^[0-9a-fA-F:]+$/
const CHALLENGE_REGEX = /^[A-Za-z0-9]{4,12}$/

export const VALID_ONSITE_MODES = ['both', 'either', 'ip_only', 'gps_only']
export const VALID_RESOLUTION_TYPES = [
  'manual_checkout',
  'excused_half_day',
  'forgot_checkout_penalty',
  'system_correction',
]

export function extractApiErrors(error, fallback = 'حدث خطأ أثناء تنفيذ العملية.') {
  const data = error?.response?.data
  const fieldErrors = {}
  if (data?.errors && typeof data.errors === 'object') {
    for (const [k, v] of Object.entries(data.errors)) {
      fieldErrors[k] = Array.isArray(v) ? String(v[0]) : String(v)
    }
  }
  const firstFieldMsg = Object.values(fieldErrors)[0]
  const rawErrMsg = typeof error?.message === 'string' ? error.message.trim() : ''
  const isArabicClientMsg = /[\u0600-\u06FF]/.test(rawErrMsg)
  const isNetworkErr = !error?.response && (error?.code === 'ERR_NETWORK' || error?.isAxiosError)

  let resolvedMessage = firstFieldMsg || data?.message || ''
  if (!resolvedMessage) {
    if (isArabicClientMsg) {
      resolvedMessage = rawErrMsg
    } else if (isNetworkErr) {
      resolvedMessage = 'تعذر الاتصال بالخادم، يرجى التأكد من اتصالك بالشبكة والمحاولة مجدداً.'
    } else {
      if (rawErrMsg) {
        console.error('[Attendance Error]', error)
      }
      resolvedMessage = fallback
    }
  }

  return {
    message: resolvedMessage,
    fieldErrors,
  }
}

export function isValidIpRule(raw) {
  const rule = String(raw || '').trim()
  if (!rule) return false

  if (rule.includes('/')) {
    const parts = rule.split('/')
    if (parts.length !== 2) return false
    const [ip, maskStr] = parts
    if (!/^\d+$/.test(maskStr)) return false
    const mask = Number(maskStr)

    if (IPV4_REGEX.test(ip)) {
      return mask >= 0 && mask <= 32
    }
    if (ip.includes(':') && IPV6_BASIC_REGEX.test(ip)) {
      return mask >= 0 && mask <= 128
    }
    return false
  }

  if (rule.includes('*')) {
    return IPV4_WILDCARD_REGEX.test(rule)
  }

  if (IPV4_REGEX.test(rule)) return true
  if (rule.includes(':') && IPV6_BASIC_REGEX.test(rule)) return true
  return false
}

export function validatePolicyForm(form) {
  const errors = {}

  const officeName = String(form.office_name || '').trim()
  if (!officeName) {
    errors.office_name = 'اسم مقر الشركة مطلوب.'
  } else if (officeName.length < 2) {
    errors.office_name = 'اسم مقر الشركة يجب أن يكون حرفين على الأقل.'
  } else if (officeName.length > 150) {
    errors.office_name = 'اسم مقر الشركة يجب ألا يتجاوز 150 حرفاً.'
  }

  const mode = String(form.onsite_verification_mode || '')
  if (!VALID_ONSITE_MODES.includes(mode)) {
    errors.onsite_verification_mode = 'وضع التحقق غير صالح.'
  }

  const grace = Number(form.grace_minutes)
  if (Number.isNaN(grace) || grace < 0 || grace > 120) {
    errors.grace_minutes = 'فترة السماح يجب أن تكون بين 0 و 120 دقيقة.'
  }

  const earlyGrace = Number(form.early_leave_grace_minutes ?? 10)
  if (Number.isNaN(earlyGrace) || earlyGrace < 0 || earlyGrace > 120) {
    errors.early_leave_grace_minutes = 'فترة السماح للانصراف المبكر يجب أن تكون بين 0 و 120 دقيقة.'
  }

  const maxBreak = Number(form.max_break_minutes_per_day ?? 60)
  if (Number.isNaN(maxBreak) || maxBreak < 0 || maxBreak > 240) {
    errors.max_break_minutes_per_day = 'الحد اليومي للاستراحات يجب أن يكون بين 0 و 240 دقيقة.'
  }

  const otThreshold = Number(form.overtime_threshold_minutes ?? 15)
  if (Number.isNaN(otThreshold) || otThreshold < 0 || otThreshold > 180) {
    errors.overtime_threshold_minutes = 'حد احتساب الوقت الإضافي يجب أن يكون بين 0 و 180 دقيقة.'
  }

  const absFactor = Number(form.unexcused_absence_deduction_days ?? 1)
  if (Number.isNaN(absFactor) || absFactor < 0 || absFactor > 3) {
    errors.unexcused_absence_deduction_days = 'معامل خصم يوم الغياب يجب أن يكون بين 0 و 3 أيام.'
  }

  const lateFree = Number(form.late_monthly_free_minutes ?? 45)
  if (Number.isNaN(lateFree) || lateFree < 0 || lateFree > 600) {
    errors.late_monthly_free_minutes = 'رصيد دقائق التأخير المجاني يجب أن يكون بين 0 و 600 دقيقة.'
  }

  const lateUnitMin = Number(form.late_minutes_per_deduction_unit ?? 60)
  if (Number.isNaN(lateUnitMin) || lateUnitMin < 5 || lateUnitMin > 480) {
    errors.late_minutes_per_deduction_unit = 'وحدة دقائق الخصم يجب أن تكون بين 5 و 480 دقيقة.'
  }

  const lateUnitHrs = Number(form.late_deduction_unit_hours ?? 1)
  if (Number.isNaN(lateUnitHrs) || lateUnitHrs < 0 || lateUnitHrs > 8) {
    errors.late_deduction_unit_hours = 'ساعات الخصم لكل وحدة يجب أن تكون بين 0 و 8 ساعات.'
  }

  const autoClose = Number(form.auto_close_incomplete_after_hours)
  if (Number.isNaN(autoClose) || autoClose < 6 || autoClose > 48) {
    errors.auto_close_incomplete_after_hours = 'مدة الإغلاق التلقائي يجب أن تكون بين 6 و 48 ساعة.'
  }

  const allowance = Number(form.monthly_forgot_checkout_allowance)
  if (Number.isNaN(allowance) || allowance < 0 || allowance > 10) {
    errors.monthly_forgot_checkout_allowance = 'رصيد السماح الشهري لنسيان الانصراف يجب أن يكون بين 0 و 10.'
  }

  const reminderDelay = Number(form.checkout_reminder_delay_minutes)
  if (Number.isNaN(reminderDelay) || reminderDelay < 5 || reminderDelay > 180) {
    errors.checkout_reminder_delay_minutes = 'مهلة التذكير بالانصراف يجب أن تكون بين 5 و 180 دقيقة.'
  }

  const ips = Array.isArray(form.allowed_office_ips) ? form.allowed_office_ips : []
  const invalidIp = ips.find((entry) => !isValidIpRule(entry))
  if (invalidIp) {
    errors.allowed_office_ips = `صيغة الـ IP غير صالحة: ${invalidIp}`
  }

  const hasLat = form.office_latitude !== null && form.office_latitude !== '' && form.office_latitude !== undefined
  const hasLng = form.office_longitude !== null && form.office_longitude !== '' && form.office_longitude !== undefined

  if (hasLat !== hasLng) {
    if (!hasLat) errors.office_latitude = 'يرجى إدخال خط العرض مع خط الطول.'
    if (!hasLng) errors.office_longitude = 'يرجى إدخال خط الطول مع خط العرض.'
  } else if (hasLat && hasLng) {
    const lat = Number(form.office_latitude)
    const lng = Number(form.office_longitude)
    if (Number.isNaN(lat) || lat < -90 || lat > 90) {
      errors.office_latitude = 'خط العرض يجب أن يكون بين -90 و 90.'
    }
    if (Number.isNaN(lng) || lng < -180 || lng > 180) {
      errors.office_longitude = 'خط الطول يجب أن يكون بين -180 و 180.'
    }
    if (!errors.office_latitude && !errors.office_longitude && Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) {
      errors.office_latitude = 'إحداثيات (0, 0) غير صالحة لمقر الشركة.'
    }
  }

  if ((mode === 'ip_only' || mode === 'both') && ips.length === 0) {
    errors.allowed_office_ips = 'يجب إضافة عنوان IP واحد على الأقل لتفعيل هذا الوضع.'
  }

  if ((mode === 'gps_only' || mode === 'both') && (!hasLat || !hasLng)) {
    errors.office_latitude = errors.office_latitude || 'يجب تحديد إحداثيات GPS للمقر لتفعيل هذا الوضع.'
  }

  if (mode === 'either' && ips.length === 0 && (!hasLat || !hasLng)) {
    errors.onsite_verification_mode = 'في الوضع المرن يجب ضبط عناوين IP الشركة أو إحداثيات GPS على الأقل.'
  }

  const radius = Number(form.office_radius_meters)
  if (Number.isNaN(radius) || radius < 20 || radius > 5000) {
    errors.office_radius_meters = 'نصف القطر المسموح يجب أن يكون بين 20 و 5000 متر.'
  }

  const maxAcc = Number(form.max_gps_accuracy_meters)
  if (Number.isNaN(maxAcc) || maxAcc < 10 || maxAcc > 5000) {
    errors.max_gps_accuracy_meters = 'أقصى دقة GPS يجب أن تكون بين 10 و 5000 متر.'
  }

  const hb = Number(form.heartbeat_interval_seconds)
  if (Number.isNaN(hb) || hb < 30 || hb > 1800) {
    errors.heartbeat_interval_seconds = 'فترة النبضة يجب أن تكون بين 30 و 1800 ثانية.'
  }

  const checksCount = Number(form.remote_presence_checks_count)
  if (form.remote_presence_checks_enabled) {
    if (Number.isNaN(checksCount) || checksCount < 1 || checksCount > 6) {
      errors.remote_presence_checks_count = 'عند تفعيل تحديات التواجد يجب أن يكون العدد بين 1 و 6.'
    }
  } else if (Number.isNaN(checksCount) || checksCount < 0 || checksCount > 6) {
    errors.remote_presence_checks_count = 'العدد يجب أن يكون بين 0 و 6.'
  }

  const timeout = Number(form.presence_check_timeout_minutes)
  if (Number.isNaN(timeout) || timeout < 2 || timeout > 60) {
    errors.presence_check_timeout_minutes = 'مهلة الرد يجب أن تكون بين 2 و 60 دقيقة.'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export function validatePresenceChallenge(code) {
  const cleaned = String(code || '').trim().toUpperCase()
  if (!cleaned) {
    return 'يرجى إدخال رمز تأكيد التواجد.'
  }
  if (!CHALLENGE_REGEX.test(cleaned)) {
    return 'رمز التحقق يجب أن يكون 4 إلى 12 حرفاً أو رقماً إنجليزياً فقط.'
  }
  return ''
}

export function validateBreakNotes(notes) {
  const val = String(notes || '').trim()
  if (val.length > 255) {
    return 'ملاحظة الاستراحة يجب ألا تتجاوز 255 حرفاً.'
  }
  return ''
}

export function validateFraudNote(note) {
  const val = String(note || '').trim()
  if (val.length > 500) {
    return 'ملاحظة المراجعة يجب ألا تتجاوز 500 حرف.'
  }
  return ''
}

function validateCheckoutTimestampAgainstRecord(dateTimeStr, record, requiredMsg) {
  if (!dateTimeStr) {
    return requiredMsg
  }
  const outMs = new Date(dateTimeStr).getTime()
  if (Number.isNaN(outMs)) {
    return 'صيغة وقت الانصراف غير صالحة.'
  }
  if (outMs > Date.now() + 5 * 60 * 1000) {
    return 'وقت الانصراف لا يمكن أن يكون في المستقبل.'
  }
  if (record?.check_in_at) {
    const inMs = new Date(record.check_in_at).getTime()
    if (!Number.isNaN(inMs)) {
      if (outMs <= inMs) {
        return 'وقت الانصراف يجب أن يكون بعد وقت الحضور الفعلي.'
      }
      if ((outMs - inMs) > 24 * 60 * 60 * 1000) {
        return 'الفارق بين الحضور والانصراف لا يمكن أن يتجاوز 24 ساعة.'
      }
    }
  }
  return ''
}

export function validateRegularizationForm(form, record) {
  const errors = {}
  const timeErr = validateCheckoutTimestampAgainstRecord(
    form?.requested_check_out_at,
    record,
    'يرجى تحديد وقت الانصراف الفعلي.'
  )
  if (timeErr) {
    errors.requested_check_out_at = timeErr
  }

  const reason = String(form?.regularization_reason || '').trim()
  if (reason.length < 5) {
    errors.regularization_reason = 'يرجى كتابة سبب واضح (5 أحرف على الأقل).'
  } else if (reason.length > 500) {
    errors.regularization_reason = 'سبب التسوية يجب ألا يتجاوز 500 حرف.'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export function validateResolveRecordForm(form, record) {
  const errors = {}
  const resType = String(form?.resolution_type || '')

  if (!VALID_RESOLUTION_TYPES.includes(resType)) {
    errors.resolution_type = 'يرجى اختيار نوع تسوية معتمد.'
  }

  if (resType === 'manual_checkout') {
    const timeErr = validateCheckoutTimestampAgainstRecord(
      form?.check_out_at,
      record,
      'وقت الانصراف مطلوب لاعتماد التسوية اليدوية.'
    )
    if (timeErr) {
      errors.check_out_at = timeErr
    }
  }

  const notes = String(form?.resolution_notes || '').trim()
  if (notes.length > 500) {
    errors.resolution_notes = 'ملاحظة التسوية يجب ألا تتجاوز 500 حرف.'
  } else if (['excused_half_day', 'forgot_checkout_penalty'].includes(resType) && notes.length < 5) {
    errors.resolution_notes = 'يرجى كتابة ملاحظة توضيحية (5 أحرف على الأقل).'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export function validateLocationForm(branch) {
  const errors = {}

  const name = String(branch?.name || '').trim()
  if (!name) {
    errors.name = 'اسم الفرع أو المقر مطلوب.'
  } else if (name.length < 2) {
    errors.name = 'اسم الفرع يجب أن يكون حرفين على الأقل.'
  } else if (name.length > 150) {
    errors.name = 'اسم الفرع يجب ألا يتجاوز 150 حرفاً.'
  }

  const code = String(branch?.code || '').trim()
  if (code && (!/^[A-Za-z0-9_-]+$/.test(code) || code.length > 40)) {
    errors.code = 'كود الفرع يقبل حروفاً وأرقاماً إنجليزية وشرطة فقط بحد أقصى 40 حرفاً.'
  }

  const radius = Number(branch?.radius_meters)
  if (Number.isNaN(radius) || radius < 20 || radius > 5000) {
    errors.radius_meters = 'نصف القطر المسموح يجب أن يكون بين 20 و 5000 متر.'
  }

  const ips = Array.isArray(branch?.allowed_ips) ? branch.allowed_ips : []
  const invalidIp = ips.find((entry) => !isValidIpRule(entry))
  if (invalidIp) {
    errors.allowed_ips = `صيغة الـ IP غير صالحة: ${invalidIp}`
  }

  const hasLat = branch?.latitude !== null && branch?.latitude !== '' && branch?.latitude !== undefined
  const hasLng = branch?.longitude !== null && branch?.longitude !== '' && branch?.longitude !== undefined

  if (hasLat !== hasLng) {
    if (!hasLat) errors.latitude = 'يرجى إدخال خط العرض مع خط الطول.'
    if (!hasLng) errors.longitude = 'يرجى إدخال خط الطول مع خط العرض.'
  } else if (hasLat && hasLng) {
    const lat = Number(branch.latitude)
    const lng = Number(branch.longitude)
    if (Number.isNaN(lat) || lat < -90 || lat > 90) {
      errors.latitude = 'خط العرض يجب أن يكون بين -90 و 90.'
    }
    if (Number.isNaN(lng) || lng < -180 || lng > 180) {
      errors.longitude = 'خط الطول يجب أن يكون بين -180 و 180.'
    }
    if (!errors.latitude && !errors.longitude && Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) {
      errors.latitude = 'إحداثيات (0, 0) غير صالحة لمقر الفرع.'
    }
  }

  if (ips.length === 0 && (!hasLat || !hasLng)) {
    errors.allowed_ips = 'يجب تحديد عنوان IP أو إحداثيات GPS على الأقل للفرع.'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}
