/**
 * Extracts a clean display string from a stored phone/email entry
 * (handles both plain strings and structured objects like { number, has_whatsapp }).
 */
export function extractContactText(
  entry,
  preferredKeys = ['number', 'phone', 'email', 'address', 'value'],
) {
  if (entry == null) return ''
  if (typeof entry === 'string' || typeof entry === 'number') {
    return String(entry).trim()
  }
  if (typeof entry === 'object') {
    for (const key of preferredKeys) {
      const val = entry[key]
      if (val != null && String(val).trim() !== '') {
        return String(val).trim()
      }
    }
  }
  return ''
}

export function extractContactList(
  raw,
  preferredKeys = ['number', 'phone', 'email', 'address', 'value'],
) {
  let source = raw
  if (typeof source === 'string') {
    const trimmed = source.trim()
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        source = JSON.parse(trimmed)
      } catch {
        // Keep raw string when it is not valid JSON
      }
    }
  }

  if (!Array.isArray(source)) {
    const single = extractContactText(source, preferredKeys)
    return single ? [single] : []
  }

  return source
    .map((item) => extractContactText(item, preferredKeys))
    .filter((val) => val !== '')
}

export function extractFirstPhone(client) {
  return extractContactList(client?.phones, ['number', 'phone', 'value'])[0] || ''
}

export function extractFirstEmail(client) {
  return extractContactList(client?.emails, ['email', 'address', 'value'])[0] || ''
}
