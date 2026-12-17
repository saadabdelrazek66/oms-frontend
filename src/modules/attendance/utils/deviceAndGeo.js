const DEVICE_SALT_KEY = 'oms_att_device_salt'
const WEBAUTHN_CRED_KEY = 'oms_att_webauthn_cred'

function fallbackHash(str) {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0')
}

async function sha256Hex(text) {
  if (typeof window !== 'undefined' && window.crypto?.subtle && window.isSecureContext) {
    const encoded = new TextEncoder().encode(text)
    const digest = await window.crypto.subtle.digest('SHA-256', encoded)
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  return `fb-${fallbackHash(text)}-${fallbackHash(text.split('').reverse().join(''))}`
}

function getOrCreateSalt() {
  try {
    let salt = localStorage.getItem(DEVICE_SALT_KEY)
    if (!salt) {
      salt = typeof crypto?.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`
      localStorage.setItem(DEVICE_SALT_KEY, salt)
    }
    return salt
  } catch {
    return 'ephemeral-device-salt'
  }
}

export function detectDeviceMetadata() {
  const ua = navigator.userAgent || ''
  let browser = 'متصفح'
  if (ua.includes('Edg/')) browser = 'Edge'
  else if (ua.includes('Chrome/')) browser = 'Chrome'
  else if (ua.includes('Firefox/')) browser = 'Firefox'
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari'

  let os = navigator.platform || 'Desktop'
  if (ua.includes('Windows')) os = 'Windows'
  else if (ua.includes('Mac OS')) os = 'macOS'
  else if (ua.includes('Android')) os = 'Android'
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS'
  else if (ua.includes('Linux')) os = 'Linux'

  return {
    device_label: `${browser} • ${os}`,
    platform: os,
  }
}

export async function getDeviceFingerprintPayload() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown'
  const raw = [
    navigator.userAgent || '',
    navigator.platform || '',
    `${window.screen?.width || 0}x${window.screen?.height || 0}x${window.screen?.colorDepth || 0}`,
    String(navigator.hardwareConcurrency || 0),
    tz,
    getOrCreateSalt(),
  ].join('|')

  const fingerprint = await sha256Hex(raw)
  const fpSlice = fingerprint.slice(0, 64)
  cachedFpValue = fpSlice
  try {
    localStorage.setItem('oms_attendance_device_fp', fpSlice)
  } catch {
    // Ignore storage failure
  }
  const meta = detectDeviceMetadata()

  return {
    device_fingerprint: fpSlice,
    device_label: meta.device_label,
    platform: meta.platform,
  }
}

export function captureCurrentPosition(timeoutMs = 10000) {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({
        ok: false,
        errorCode: 'UNSUPPORTED',
        messageAr: 'المتصفح الحالي لا يدعم خدمة تحديد الموقع الجغرافي (GPS).',
      })
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          ok: true,
          lat: Number(pos.coords.latitude.toFixed(7)),
          lng: Number(pos.coords.longitude.toFixed(7)),
          gps_accuracy_meters: Math.round(pos.coords.accuracy || 0),
        })
      },
      (err) => {
        const map = {
          1: 'تم رفض إذن الوصول للموقع الجغرافي من المتصفح.',
          2: 'تعذر تحديد الإحداثيات الجغرافية حالياً.',
          3: 'انتهت مهلة قراءة الموقع الجغرافي.',
        }
        resolve({
          ok: false,
          errorCode: err.code,
          messageAr: map[err.code] || 'تعذر قراءة الموقع الجغرافي.',
        })
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      }
    )
  })
}

export function isIpHostname(hostname = window.location.hostname) {
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) || hostname.includes(':')
}

export function isWebAuthnSupported() {
  return typeof window !== 'undefined'
    && typeof window.PublicKeyCredential !== 'undefined'
    && !!navigator.credentials
    && window.isSecureContext
}

export async function getWebAuthnAvailability() {
  if (typeof window === 'undefined' || !navigator.credentials || typeof window.PublicKeyCredential === 'undefined') {
    return {
      supported: false,
      platformAvailable: false,
      reasonCode: 'UNSUPPORTED_BROWSER',
      messageAr: 'المتصفح الحالي لا يدعم ميزة البصمة / مفاتيح الأمان (WebAuthn).',
    }
  }

  if (!window.isSecureContext) {
    return {
      supported: false,
      platformAvailable: false,
      reasonCode: 'INSECURE_CONTEXT',
      messageAr: 'ميزة البصمة تتطلب فتح الموقع عبر اتصال آمن (HTTPS أو http://localhost).',
    }
  }

  if (isIpHostname(window.location.hostname)) {
    return {
      supported: false,
      platformAvailable: false,
      reasonCode: 'IP_HOST',
      messageAr: `المتصفح يرفض تشغيل البصمة على عنوان IP (${window.location.hostname}). افتح النظام عبر http://localhost${window.location.port ? `:${window.location.port}` : ''} بدلاً منه.`,
    }
  }

  let platformAvailable = false
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      platformAvailable = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
    }
  } catch {
    platformAvailable = false
  }

  return {
    supported: true,
    platformAvailable,
    reasonCode: platformAvailable ? 'READY' : 'NO_PLATFORM_AUTH',
    messageAr: platformAvailable
      ? ''
      : 'لم يرصد المتصفح تفعيل Windows Hello / بصمة الجهاز على هذا الكمبيوتر (يمكن استخدام مفتاح أمان خارجي أو تفعيل Windows Hello PIN).',
  }
}

function translateWebAuthnError(err, platformAvailable = true) {
  const name = err?.name || ''
  if (name === 'NotAllowedError') {
    if (!platformAvailable) {
      return 'تعذر إتمام البصمة: لم يتم تفعيل Windows Hello / بصمة على هذا الجهاز أو تم إغلاق النافذة قبل الربط.'
    }
    return 'تم إلغاء نافذة البصمة أو انتهت المهلة المسموحة (تأكد من إتمام التحقق في نافذة الويندوز/المتصفح).'
  }
  if (name === 'SecurityError') {
    return 'المتصفح منع البصمة لأسباب أمنية (تأكد من استخدام localhost أو HTTPS وليس عنوان IP).'
  }
  if (name === 'InvalidStateError') {
    return 'هذا الجهاز مسجل بالفعل بمفتاح أمان مطابق.'
  }
  if (name === 'NotSupportedError') {
    return 'خوارزمية التشفير أو أداة التحقق غير مدعومة على هذا الجهاز.'
  }
  return err?.message || 'تعذر إتمام التحقق بالبصمة (WebAuthn).'
}

let cachedFpValue = null

export function setCachedDeviceFingerprint(fp) {
  if (fp) cachedFpValue = String(fp)
}

export function getSyncCachedDeviceFingerprint() {
  if (cachedFpValue) return cachedFpValue
  try {
    return localStorage.getItem('oms_attendance_device_fp') || null
  } catch {
    return null
  }
}

export function getStoredWebAuthnCredentialId() {
  try {
    return localStorage.getItem(WEBAUTHN_CRED_KEY) || null
  } catch {
    return null
  }
}

function bufferToBase64Url(buf) {
  const bytes = new Uint8Array(buf)
  let str = ''
  bytes.forEach((b) => {
    str += String.fromCharCode(b)
  })
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToBuffer(base64url) {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const base64 = (base64url + pad).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const arr = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) {
    arr[i] = raw.charCodeAt(i)
  }
  return arr.buffer
}

export async function registerDevicePasskey(user, fetchChallengeFn, deviceFingerprint = null) {
  const availability = await getWebAuthnAvailability()
  if (!availability.supported) {
    throw new Error(availability.messageAr)
  }

  if (typeof fetchChallengeFn !== 'function') {
    throw new Error('تعذر الاتصال بالخادم لإصدار تحدي التوثيق الأمني.')
  }

  const challengeRes = await fetchChallengeFn({
    purpose: 'register',
    ...(deviceFingerprint ? { device_fingerprint: deviceFingerprint } : {}),
  })
  const serverChallenge = challengeRes?.data?.data || challengeRes?.data || {}
  if (!serverChallenge.challenge_id || !serverChallenge.challenge) {
    throw new Error('فشل الخادم في إصدار التحدي الأمني لربط البصمة.')
  }

  const challenge = base64UrlToBuffer(serverChallenge.challenge)
  const userIdBytes = new TextEncoder().encode(`oms-user-${user?.id || '0'}`)

  const authenticatorSelection = availability.platformAvailable
    ? {
        authenticatorAttachment: 'platform',
        userVerification: 'preferred',
        residentKey: 'preferred',
      }
    : {
        userVerification: 'preferred',
      }

  let credential
  try {
    credential = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: serverChallenge.rp_name || 'OMS Attendance',
          id: serverChallenge.rp_id || window.location.hostname,
        },
        user: {
          id: userIdBytes,
          name: user?.email || `user-${user?.id || '0'}@oms.local`,
          displayName: user?.name || 'OMS Employee',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection,
        timeout: serverChallenge.timeout || 60000,
      },
    })
  } catch (err) {
    throw new Error(translateWebAuthnError(err, availability.platformAvailable))
  }

  if (!credential || !credential.response) {
    throw new Error('لم يكتمل إنشاء مفتاح الأمان على هذا الجهاز.')
  }

  const spkiBuffer = credential.response.getPublicKey?.()
  if (!spkiBuffer) {
    throw new Error('المتصفح الحالي لا يدعم استخراج المفتاح العام (SPKI). يرجى استخدام Chrome أو Edge المحدّث.')
  }

  const credentialId = credential.id || bufferToBase64Url(credential.rawId)
  const alg = credential.response.getPublicKeyAlgorithm?.() ?? -7
  try {
    localStorage.setItem(WEBAUTHN_CRED_KEY, credentialId)
  } catch {
    // Ignore storage failure
  }

  return {
    challenge_id: serverChallenge.challenge_id,
    webauthn_credential_id: credentialId,
    webauthn_public_key: bufferToBase64Url(spkiBuffer),
    webauthn_public_key_alg: alg,
    client_data_json: bufferToBase64Url(credential.response.clientDataJSON),
  }
}

export async function verifyDevicePasskey(credentialId, fetchChallengeFn, deviceFingerprint = null) {
  const availability = await getWebAuthnAvailability()
  if (!availability.supported) {
    throw new Error(availability.messageAr)
  }

  if (typeof fetchChallengeFn !== 'function') {
    throw new Error('تعذر الاتصال بالخادم لإصدار تحدي التوثيق الأمني.')
  }

  const challengeRes = await fetchChallengeFn({
    purpose: 'assertion',
    ...(deviceFingerprint ? { device_fingerprint: deviceFingerprint } : {}),
  })
  const serverChallenge = challengeRes?.data?.data || challengeRes?.data || {}
  if (!serverChallenge.challenge_id || !serverChallenge.challenge) {
    throw new Error('فشل الخادم في إصدار التحدي الأمني للتحقق من البصمة.')
  }

  const serverAllowed = Array.isArray(serverChallenge.allow_credentials)
    ? serverChallenge.allow_credentials
    : []
  const targetId = credentialId || getStoredWebAuthnCredentialId() || serverAllowed[0]
  if (!targetId) {
    throw new Error('لا يوجد مفتاح أمان (WebAuthn) مربوط بهذا المتصفح بعد. يرجى النزول إلى قسم "أجهزتي المعتمدة وبصمة الأمان" وربط البصمة بجهازك أولاً ثم إعادة المحاولة.')
  }

  const allowIds = Array.from(new Set([targetId, ...serverAllowed].filter(Boolean)))

  let assertion
  try {
    assertion = await navigator.credentials.get({
      publicKey: {
        challenge: base64UrlToBuffer(serverChallenge.challenge),
        rpId: serverChallenge.rp_id || window.location.hostname,
        allowCredentials: allowIds.map((id) => ({
          type: 'public-key',
          id: base64UrlToBuffer(id),
        })),
        userVerification: 'preferred',
        timeout: serverChallenge.timeout || 45000,
      },
    })
  } catch (err) {
    throw new Error(translateWebAuthnError(err, availability.platformAvailable))
  }

  if (!assertion || !assertion.response) {
    throw new Error('تعذر إتمام التحقق بالبصمة (WebAuthn).')
  }

  const usedCredentialId = assertion.id || bufferToBase64Url(assertion.rawId)
  try {
    localStorage.setItem(WEBAUTHN_CRED_KEY, usedCredentialId)
  } catch {
    // Ignore storage failure
  }

  return {
    webauthn_verified: true,
    webauthn_challenge_id: serverChallenge.challenge_id,
    webauthn_credential_id: usedCredentialId,
    webauthn_client_data_json: bufferToBase64Url(assertion.response.clientDataJSON),
    webauthn_authenticator_data: bufferToBase64Url(assertion.response.authenticatorData),
    webauthn_signature: bufferToBase64Url(assertion.response.signature),
  }
}

export function formatMinutesAr(minutes) {
  const mins = Math.max(0, Math.round(Number(minutes || 0)))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h === 0) return `${m} د`
  if (m === 0) return `${h} س`
  return `${h} س ${m} د`
}

export function toLocalDateString(rawDate) {
  if (!rawDate) return ''
  const str = String(rawDate).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str
  }
  const dt = new Date(str)
  if (Number.isNaN(dt.getTime())) {
    return str.slice(0, 10)
  }
  const pad = (n) => String(n).padStart(2, '0')
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`
}

export function formatClockTime(isoString) {
  if (!isoString) return '—'
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
}
