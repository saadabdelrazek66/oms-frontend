import api from '../axios'

function parseContentDispositionFilename(header = '') {
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ''))
    } catch {
      // Fallback to ascii filename
    }
  }

  const asciiMatch = /filename="?([^";]+)"?/i.exec(header)
  if (asciiMatch?.[1]) {
    return asciiMatch[1].trim()
  }

  return `client_vault_${new Date().toISOString().slice(0, 10)}.xlsx`
}

export async function extractBlobApiError(error, fallbackMessage = 'تعذر تصدير ملف الإكسل.') {
  const data = error?.response?.data
  if (data instanceof Blob) {
    try {
      const text = await data.text()
      const parsed = JSON.parse(text)
      if (parsed?.errors && typeof parsed.errors === 'object') {
        const firstGroup = Object.values(parsed.errors)[0]
        if (Array.isArray(firstGroup) && firstGroup[0]) {
          return String(firstGroup[0])
        }
      }
      if (parsed?.message) {
        return String(parsed.message)
      }
    } catch {
      // Ignore parse errors and return fallback
    }
  }
  return error?.response?.data?.message || fallbackMessage
}

/**
 * Calls POST /api/vault/export-excel with the verified X-Vault-Pin header
 * and triggers a native browser download of the generated .xlsx workbook.
 */
export async function downloadVaultExcel(payload, vaultPin) {
  const response = await api.post('/vault/export-excel', payload, {
    headers: { 'X-Vault-Pin': vaultPin },
    responseType: 'blob',
  })

  const fileName = parseContentDispositionFilename(response.headers?.['content-disposition'] || '')
  const blob = new Blob([response.data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })

  const blobUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1500)

  return fileName
}
