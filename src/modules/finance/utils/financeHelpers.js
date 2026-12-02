import alertService from '@/services/alertService'

/**
 * Formats a Date instance as local YYYY-MM-DD (avoids UTC shift from toISOString).
 */
export function formatLocalDate(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Formats a Date instance as local YYYY-MM.
 */
export function formatLocalMonth(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

/**
 * Formats current date/time in formal Arabic locale for printed finance documents.
 */
export function formatArabicDateTime(d = new Date()) {
  return d.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Copies official notification/voucher text to clipboard and displays toast feedback.
 */
export async function copyToClipboard(
  text,
  successMsg = 'تم النسخ إلى الحافظة بنجاح.',
  errorMsg = 'تعذر النسخ التلقائي إلى الحافظة.',
) {
  if (!text) return false
  try {
    await navigator.clipboard.writeText(text)
    alertService.toast(successMsg, 'success')
    return true
  } catch (err) {
    console.error('Clipboard copy failed:', err)
    alertService.toast(errorMsg, 'error')
    return false
  }
}

/**
 * Triggers a browser file download from an Axios blob response, extracting filename
 * from Content-Disposition when provided.
 */
export function downloadBlobResponse(
  response,
  fallbackFilename,
  mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
) {
  let fileName = fallbackFilename
  const disposition = response?.headers?.['content-disposition']
  if (disposition && disposition.indexOf('filename=') !== -1) {
    const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/)
    if (match && match[1]) {
      try {
        fileName = decodeURIComponent(match[1].replace(/['"]/g, ''))
      } catch {
        fileName = match[1].replace(/['"]/g, '')
      }
    }
  }

  const blob = mimeType ? new Blob([response.data], { type: mimeType }) : new Blob([response.data])
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(url)
}

export const EXPENSE_CYCLE_OPTIONS = [
  { value: 'unscheduled', label: 'غير محدد / متكرر بالاستخدام (مثل الكهرباء)', months: 1 },
  { value: 'monthly', label: 'شهري (يخص شهر الدفع)', months: 1 },
  { value: 'quarterly', label: 'ربع سنوي (موزع على 3 شهور)', months: 3 },
  { value: 'semi_annual', label: 'نصف سنوي (موزع على 6 شهور)', months: 6 },
  { value: 'annual', label: 'سنوي (موزع على 12 شهراً)', months: 12 },
  { value: 'biennial', label: 'كل سنتين (موزع على 24 شهراً)', months: 24 },
  { value: 'custom', label: 'مدة مخصصة (تحديد عدد الأشهر)', months: 1 },
]

export function getCycleDefaultMonths(cycle, customMonths = 1) {
  if (cycle === 'custom') {
    const parsed = parseInt(customMonths, 10)
    return Number.isFinite(parsed) && parsed >= 1 ? Math.min(120, parsed) : 1
  }
  const found = EXPENSE_CYCLE_OPTIONS.find((opt) => opt.value === cycle)
  return found ? found.months : 1
}

export function addMonthsToYearMonth(yearMonth, offset) {
  if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) return ''
  const [yStr, mStr] = yearMonth.split('-')
  const baseIndex = Number(yStr) * 12 + (Number(mStr) - 1) + Number(offset)
  const targetYear = Math.floor(baseIndex / 12)
  const targetMonth = (baseIndex % 12) + 1
  return `${targetYear}-${String(targetMonth).padStart(2, '0')}`
}

export function buildExpenseScheduleSummary(amount, months, startMonth) {
  const numAmount = Number(amount || 0)
  const totalMonths = Math.max(1, parseInt(months, 10) || 1)
  const monthlyShare = totalMonths > 0 ? Math.floor((numAmount / totalMonths) * 100) / 100 : 0
  const start = startMonth && /^\d{4}-\d{2}$/.test(startMonth) ? startMonth : formatLocalMonth()
  const end = addMonthsToYearMonth(start, totalMonths - 1)

  return {
    totalAmount: numAmount,
    totalMonths,
    monthlyShare,
    startMonth: start,
    endMonth: end,
    isSpread: totalMonths > 1,
  }
}
