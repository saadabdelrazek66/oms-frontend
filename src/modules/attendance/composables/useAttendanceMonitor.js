import { computed, ref } from 'vue'
import api from '@/axios'
import { attendanceApi } from '../api/attendanceApi'
import {
  captureCurrentPosition,
  getDeviceFingerprintPayload,
  getStoredWebAuthnCredentialId,
  getSyncCachedDeviceFingerprint,
  toLocalDateString,
  verifyDevicePasskey,
} from '../utils/deviceAndGeo'
import { extractApiErrors, validatePresenceChallenge } from '../validation/attendanceValidator'
import { useBrowserNotifications } from '@/modules/subscriptions/composables/useBrowserNotifications'

// Shared singleton state so monitoring & presence alerts persist across all pages
const statusData = ref(null)
const pendingCheck = ref(null)
const nowTickMs = ref(Date.now())
const isInlineAlertMounted = ref(false)
const soundEnabled = ref(true)

let heartbeatTimer = null
let countdownTimer = null
let reminderTimer = null
let lastStatusFetchMs = 0
let lastAlertedCheckId = null
let lastRemindedShiftId = null
let activeTrackingAttached = false
let audioCtx = null
let originalDocTitle = null

const getAudioContext = () => {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx) {
    audioCtx = new Ctx()
  }
  return audioCtx
}

/**
 * Resume/unlock browser AudioContext on user gesture so delayed presence checks can chime reliably.
 */
export const unlockPresenceAudio = () => {
  try {
    const ctx = getAudioContext()
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
  } catch {
    // Non-blocking
  }
}

/**
 * Play a clean synthesized 3-tone alert chime using Web Audio API (no external audio asset required).
 */
export const playPresenceAlertChime = () => {
  if (!soundEnabled.value) return false
  try {
    const ctx = getAudioContext()
    if (!ctx) return false
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }

    const playTone = (freq, startOffset, duration = 0.16) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset)

      gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset)
      gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + startOffset + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ctx.currentTime + startOffset)
      osc.stop(ctx.currentTime + startOffset + duration + 0.02)
    }

    // Two gentle ascending chimes: D5 -> A5 -> D6
    ;[0, 0.45].forEach((cycleOffset) => {
      playTone(587.33, cycleOffset + 0.0)
      playTone(880.0, cycleOffset + 0.12)
      playTone(1174.66, cycleOffset + 0.24, 0.24)
    })

    return true
  } catch {
    return false
  }
}

const restoreDocumentTitle = () => {
  if (typeof document !== 'undefined' && originalDocTitle !== null) {
    document.title = originalDocTitle
    originalDocTitle = null
  }
}

const clearReminderTimer = () => {
  if (reminderTimer) {
    clearTimeout(reminderTimer)
    reminderTimer = null
  }
}

const updateDocumentTitleForCheck = (secondsLeft) => {
  if (typeof document === 'undefined') return
  if (pendingCheck.value && secondsLeft > 0) {
    if (originalDocTitle === null) {
      originalDocTitle = document.title
    }
    const m = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
    const s = String(secondsLeft % 60).padStart(2, '0')
    document.title = `🔔 تحقق تواجد (${m}:${s})`
  } else {
    restoreDocumentTitle()
  }
}

const triggerAlertEffectsForCheck = (check) => {
  if (!check || !check.id) return
  if (lastAlertedCheckId === check.id) return

  const expiresMs = check.expires_at ? new Date(check.expires_at).getTime() : 0
  const secondsLeft = Math.max(0, Math.floor((expiresMs - Date.now()) / 1000))
  if (secondsLeft <= 0) return

  lastAlertedCheckId = check.id
  playPresenceAlertChime()
  updateDocumentTitleForCheck(secondsLeft)

  clearReminderTimer()
  reminderTimer = setTimeout(() => {
    if (pendingCheck.value?.id === check.id) {
      const remSec = Math.max(0, Math.floor((new Date(check.expires_at).getTime() - Date.now()) / 1000))
      if (remSec > 5) {
        playPresenceAlertChime()
      }
    }
  }, 45000)

  const { isGranted, showBrowserNotification } = useBrowserNotifications()
  if (isGranted.value) {
    showBrowserNotification({
      title: '🔔 تحقق تواجد عشوائي مباشر',
      body: `الرمز: ${check.challenge_code} — يرجى تأكيد تواجدك قبل انتهاء المهلة.`,
      tag: `attendance-presence-${check.id}`,
      requireInteraction: true,
    })
  }
}

const unlockAudioOnGesture = () => {
  unlockPresenceAudio()
}

let focusCheckHandler = null
let pagehideHandler = null
let presencePushHandler = null
let activityTouchHandler = null
let lastDomActivityMs = Date.now()

const markDomActive = () => {
  const now = Date.now()
  if (now - lastDomActivityMs >= 1000) {
    lastDomActivityMs = now
  }
}

const getTelemetryActivity = () => {
  const idleSeconds = Math.max(0, Math.floor((Date.now() - lastDomActivityMs) / 1000))
  const thresholdSec = Math.max(60, Number(statusData.value?.policy?.idle_threshold_minutes ?? 10) * 60)
  const isTabVisible = typeof document === 'undefined' || !document.hidden
  return {
    idle_seconds: idleSeconds,
    is_active: isTabVisible && idleSeconds < thresholdSec,
  }
}

const sendPagehideBeacon = () => {
  try {
    const rec = statusData.value?.record
    if (!rec?.check_in_at || rec?.check_out_at) return
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
    if (!token || typeof fetch === 'undefined') return

    const baseUrl = String(api.defaults.baseURL || '').replace(/\/+$/, '')
    if (!baseUrl) return

    const deviceFp = getSyncCachedDeviceFingerprint()
    const telemetry = getTelemetryActivity()
    fetch(`${baseUrl}/attendance/heartbeat`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(deviceFp ? { 'X-Device-Fingerprint': deviceFp } : {}),
      },
      body: JSON.stringify({
        event_type: 'pagehide',
        is_active: telemetry.is_active,
        idle_seconds: telemetry.idle_seconds,
        ...(deviceFp ? { device_fingerprint: deviceFp } : {}),
      }),
    }).catch(() => {})
  } catch {
    // Non-blocking on tab unload
  }
}

const attachActivityListeners = () => {
  if (activeTrackingAttached || typeof window === 'undefined') return
  window.addEventListener('keydown', unlockAudioOnGesture, { passive: true })
  window.addEventListener('click', unlockAudioOnGesture, { passive: true })

  activityTouchHandler = () => {
    markDomActive()
  }
  for (const ev of ['mousemove', 'keydown', 'mousedown', 'scroll', 'touchstart']) {
    window.addEventListener(ev, activityTouchHandler, { passive: true })
  }

  presencePushHandler = () => {
    fetchGlobalMyStatus()
  }
  window.addEventListener('oms:attendance-presence-check', presencePushHandler)

  focusCheckHandler = () => {
    markDomActive()
    if (typeof document !== 'undefined' && document.hidden) return
    refreshStatusIfStale(20000)
  }
  window.addEventListener('focus', focusCheckHandler)
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', focusCheckHandler)
  }

  pagehideHandler = () => {
    sendPagehideBeacon()
  }
  window.addEventListener('pagehide', pagehideHandler)

  activeTrackingAttached = true
}

const detachActivityListeners = () => {
  if (!activeTrackingAttached || typeof window === 'undefined') return
  window.removeEventListener('keydown', unlockAudioOnGesture)
  window.removeEventListener('click', unlockAudioOnGesture)
  if (activityTouchHandler) {
    for (const ev of ['mousemove', 'keydown', 'mousedown', 'scroll', 'touchstart']) {
      window.removeEventListener(ev, activityTouchHandler)
    }
    activityTouchHandler = null
  }
  if (presencePushHandler) {
    window.removeEventListener('oms:attendance-presence-check', presencePushHandler)
    presencePushHandler = null
  }
  if (focusCheckHandler) {
    window.removeEventListener('focus', focusCheckHandler)
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', focusCheckHandler)
    }
    focusCheckHandler = null
  }
  if (pagehideHandler) {
    window.removeEventListener('pagehide', pagehideHandler)
    pagehideHandler = null
  }
  activeTrackingAttached = false
}

const stopTimers = () => {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
  clearReminderTimer()
  restoreDocumentTitle()
  detachActivityListeners()
}

const setPendingCheckState = (check) => {
  pendingCheck.value = check || null
  if (check && check.id) {
    triggerAlertEffectsForCheck(check)
  } else {
    lastAlertedCheckId = null
    clearReminderTimer()
    restoreDocumentTitle()
  }
}

const sendHeartbeat = async () => {
  const rec = statusData.value?.record
  if (!rec?.check_in_at || rec?.check_out_at) return

  // Connected session heartbeat with real browser telemetry (idle/active tracking)
  try {
    const telemetry = getTelemetryActivity()
    const hbPayload = {
      is_active: telemetry.is_active,
      idle_seconds: telemetry.idle_seconds,
    }

    const isOnsite = statusData.value?.work_type !== 'remote'
    const mode = statusData.value?.policy?.onsite_verification_mode || 'either'
    if (isOnsite && mode !== 'ip_only' && typeof navigator !== 'undefined' && navigator.permissions?.query) {
      try {
        const perm = await navigator.permissions.query({ name: 'geolocation' })
        if (perm?.state === 'granted') {
          const geo = await captureCurrentPosition(4500)
          if (geo.ok) {
            hbPayload.lat = geo.lat
            hbPayload.lng = geo.lng
            hbPayload.gps_accuracy_meters = geo.gps_accuracy_meters
          }
        }
      } catch {
        // Ignore permissions API unavailability
      }
    }

    const res = await attendanceApi.heartbeat(hbPayload)
    const payload = res.data?.data
    if (payload?.record && statusData.value) {
      statusData.value = {
        ...statusData.value,
        record: { ...statusData.value.record, ...payload.record },
        pending_presence_check: payload.active_pending_check || null,
      }
    }
    setPendingCheckState(payload?.active_pending_check || null)
  } catch {
    // Non-blocking background heartbeat
  }
}

const computeShiftEndMs = (context) => {
  const rec = context?.record
  if (!rec?.work_date) return null
  const workDate = toLocalDateString(rec.work_date) || String(context?.work_date || '').slice(0, 10)
  if (!workDate) return null
  const startRaw = String(rec.expected_start_time || context?.expected_start_time || '09:00:00').slice(0, 8)
  const endRaw = String(rec.expected_end_time || context?.expected_end_time || '17:00:00').slice(0, 8)
  const startMs = new Date(`${workDate}T${startRaw}`).getTime()
  let endMs = new Date(`${workDate}T${endRaw}`).getTime()
  if (Number.isNaN(endMs)) return null
  if (!Number.isNaN(startMs) && endMs <= startMs) {
    endMs += 24 * 60 * 60 * 1000
  }
  return endMs
}

const evaluateCheckoutReminder = () => {
  const ctx = statusData.value
  const rec = ctx?.record
  if (!rec?.id || !rec?.check_in_at || rec?.check_out_at) return false
  if (ctx?.policy?.checkout_reminder_enabled === false) return false

  const endMs = computeShiftEndMs(ctx)
  if (!endMs) return false
  const delayMin = Math.max(5, Number(ctx?.policy?.checkout_reminder_delay_minutes ?? 20))
  const triggerAtMs = endMs + delayMin * 60 * 1000
  if (nowTickMs.value < triggerAtMs) return false

  if (lastRemindedShiftId !== rec.id) {
    lastRemindedShiftId = rec.id
    const { isGranted, showBrowserNotification } = useBrowserNotifications()
    if (isGranted.value) {
      showBrowserNotification({
        title: '⏰ تذكير بتسجيل الانصراف',
        body: 'انتهى وقت الشيفت الرسمي وما زالت جلسة حضورك مفتوحة. تذكر تسجيل الانصراف عند المغادرة.',
        tag: `attendance-checkout-reminder-${rec.id}`,
      })
    }
  }
  return true
}

const syncMonitorFromStatus = (context) => {
  statusData.value = context
  lastStatusFetchMs = Date.now()
  setPendingCheckState(context?.pending_presence_check || null)

  const rec = context?.record
  const isShiftActive = Boolean(rec?.check_in_at && !rec?.check_out_at)

  if (!isShiftActive) {
    stopTimers()
    return
  }

  attachActivityListeners()

  const intervalSec = Math.max(30, Number(context?.policy?.heartbeat_interval_seconds || 300))
  if (!heartbeatTimer) {
    heartbeatTimer = setInterval(sendHeartbeat, intervalSec * 1000)
  }

  if (!countdownTimer) {
    countdownTimer = setInterval(() => {
      nowTickMs.value = Date.now()
      if (pendingCheck.value?.expires_at) {
        const left = Math.max(0, Math.floor((new Date(pendingCheck.value.expires_at).getTime() - nowTickMs.value) / 1000))
        updateDocumentTitleForCheck(left)
      }
      evaluateCheckoutReminder()
    }, 1000)
  }
}

const fetchGlobalMyStatus = async () => {
  try {
    const res = await attendanceApi.getMyStatus()
    const payload = res.data?.data
    if (payload) {
      syncMonitorFromStatus(payload)
    }
    return payload
  } catch {
    return null
  }
}

const refreshStatusIfStale = (maxAgeMs = 25000) => {
  if (Date.now() - lastStatusFetchMs < maxAgeMs) return
  fetchGlobalMyStatus()
}

/**
 * Tracks browser activity (mouse/keyboard/scroll/visibility) during an active shift,
 * dispatches periodic heartbeats, and surfaces live audible + global presence checks.
 */
export function useAttendanceMonitor() {
  const pendingCheckSecondsLeft = computed(() => {
    if (!pendingCheck.value?.expires_at) return 0
    const expires = new Date(pendingCheck.value.expires_at).getTime()
    return Math.max(0, Math.floor((expires - nowTickMs.value) / 1000))
  })

  const formattedCountdown = computed(() => {
    const sec = pendingCheckSecondsLeft.value
    const m = String(Math.floor(sec / 60)).padStart(2, '0')
    const s = String(sec % 60).padStart(2, '0')
    return `${m}:${s}`
  })

  const isOnBreak = computed(() => Boolean(statusData.value?.active_break && !statusData.value?.active_break?.ended_at))

  const needsCheckoutReminder = computed(() => {
    const ctx = statusData.value
    const rec = ctx?.record
    if (!rec?.check_in_at || rec?.check_out_at) return false
    if (ctx?.policy?.checkout_reminder_enabled === false) return false
    const endMs = computeShiftEndMs(ctx)
    if (!endMs) return false
    const delayMin = Math.max(5, Number(ctx?.policy?.checkout_reminder_delay_minutes ?? 20))
    return nowTickMs.value >= endMs + delayMin * 60 * 1000
  })

  const pendingIncompleteRecords = computed(() => statusData.value?.pending_incomplete_records || [])

  const respondToActiveCheck = async (challengeCode) => {
    if (!pendingCheck.value) {
      return { ok: false, message: 'لا يوجد تحقق تواجد نشط حالياً.' }
    }

    const cErr = validatePresenceChallenge(challengeCode)
    if (cErr) {
      return { ok: false, fieldError: cErr, message: cErr }
    }

    try {
      let webauthnPayload = {}
      if (statusData.value?.work_type === 'remote' && statusData.value?.policy?.require_webauthn_for_remote) {
        const dev = await getDeviceFingerprintPayload().catch(() => null)
        webauthnPayload = await verifyDevicePasskey(
          getStoredWebAuthnCredentialId(),
          (params) => attendanceApi.getWebAuthnChallenge(params),
          dev?.device_fingerprint || null
        )
      }

      const res = await attendanceApi.respondPresenceCheck(pendingCheck.value.id, {
        challenge_code: String(challengeCode || '').trim().toUpperCase(),
        ...webauthnPayload,
      })

      await fetchGlobalMyStatus()
      return { ok: true, message: res.data?.message || 'تم تأكيد تواجدك بنجاح.' }
    } catch (err) {
      const parsed = extractApiErrors(err, 'تعذر تأكيد التواجد.')
      await fetchGlobalMyStatus()
      return {
        ok: false,
        fieldError: parsed.fieldErrors?.challenge_code || '',
        message: parsed.message,
      }
    }
  }

  return {
    statusData,
    pendingCheck,
    pendingCheckSecondsLeft,
    formattedCountdown,
    isOnBreak,
    needsCheckoutReminder,
    pendingIncompleteRecords,
    nowTickMs,
    soundEnabled,
    isInlineAlertMounted,
    syncMonitorFromStatus,
    fetchGlobalMyStatus,
    refreshStatusIfStale,
    respondToActiveCheck,
    sendHeartbeat,
    stopTimers,
    playPresenceAlertChime,
    unlockPresenceAudio,
  }
}
