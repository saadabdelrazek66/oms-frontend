import { computed, onUnmounted, ref } from 'vue'
import { attendanceApi } from '../api/attendanceApi'

/**
 * Tracks browser activity (mouse/keyboard/scroll/visibility) during an active shift,
 * dispatches periodic heartbeats, and surfaces live random presence checks.
 */
export function useAttendanceMonitor() {
  const statusData = ref(null)
  const pendingCheck = ref(null)
  const nowTickMs = ref(Date.now())

  let heartbeatTimer = null
  let countdownTimer = null
  let lastInteractionMs = Date.now()
  let activeTrackingAttached = false

  const markActivity = () => {
    lastInteractionMs = Date.now()
  }

  const attachActivityListeners = () => {
    if (activeTrackingAttached || typeof window === 'undefined') return
    window.addEventListener('mousemove', markActivity, { passive: true })
    window.addEventListener('keydown', markActivity, { passive: true })
    window.addEventListener('click', markActivity, { passive: true })
    window.addEventListener('scroll', markActivity, { passive: true })
    activeTrackingAttached = true
  }

  const detachActivityListeners = () => {
    if (!activeTrackingAttached || typeof window === 'undefined') return
    window.removeEventListener('mousemove', markActivity)
    window.removeEventListener('keydown', markActivity)
    window.removeEventListener('click', markActivity)
    window.removeEventListener('scroll', markActivity)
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
    detachActivityListeners()
  }

  const sendHeartbeat = async () => {
    const rec = statusData.value?.record
    if (!rec?.check_in_at || rec?.check_out_at) return

    const idleSeconds = Math.max(0, Math.floor((Date.now() - lastInteractionMs) / 1000))
    const idleThresholdSec = Number(statusData.value?.policy?.idle_threshold_minutes || 10) * 60
    const isActive = !document.hidden && idleSeconds < idleThresholdSec

    try {
      const res = await attendanceApi.heartbeat({
        is_active: isActive,
        idle_seconds: idleSeconds,
      })
      const payload = res.data?.data
      if (payload?.record && statusData.value) {
        statusData.value = {
          ...statusData.value,
          record: { ...statusData.value.record, ...payload.record },
          pending_presence_check: payload.active_pending_check || null,
        }
      }
      pendingCheck.value = payload?.active_pending_check || null
    } catch {
      // Non-blocking background heartbeat
    }
  }

  const syncMonitorFromStatus = (context) => {
    statusData.value = context
    pendingCheck.value = context?.pending_presence_check || null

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
      }, 1000)
    }
  }

  const pendingCheckSecondsLeft = computed(() => {
    if (!pendingCheck.value?.expires_at) return 0
    const expires = new Date(pendingCheck.value.expires_at).getTime()
    return Math.max(0, Math.floor((expires - nowTickMs.value) / 1000))
  })

  const isOnBreak = computed(() => Boolean(statusData.value?.active_break && !statusData.value?.active_break?.ended_at))

  onUnmounted(stopTimers)

  return {
    statusData,
    pendingCheck,
    pendingCheckSecondsLeft,
    isOnBreak,
    nowTickMs,
    syncMonitorFromStatus,
    sendHeartbeat,
    stopTimers,
  }
}
