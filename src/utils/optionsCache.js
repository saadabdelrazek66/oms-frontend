import api from '@/axios'

const DEFAULT_TTL_MS = 120_000
const memoryCache = new Map()
const inFlight = new Map()

function buildKey(url, config = {}) {
  const params = config?.params
    ? Object.entries(config.params).sort(([a], [b]) => a.localeCompare(b))
    : []
  const userId = localStorage.getItem('user_id') || 'anon'
  return `${userId}:${url}:${JSON.stringify(params)}`
}

/**
 * Fetch lightweight `/options` lookups with short-lived in-memory caching
 * and automatic deduplication of concurrent in-flight calls.
 */
export async function getCachedOptions(url, config = {}, ttlMs = DEFAULT_TTL_MS) {
  const key = buildKey(url, config)
  const now = Date.now()
  const cached = memoryCache.get(key)

  if (cached && cached.expiresAt > now) {
    return { data: cached.payload }
  }

  if (inFlight.has(key)) {
    return inFlight.get(key)
  }

  const requestPromise = api
    .get(url, config)
    .then((response) => {
      memoryCache.set(key, {
        payload: response.data,
        expiresAt: Date.now() + ttlMs,
      })
      return response
    })
    .finally(() => {
      inFlight.delete(key)
    })

  inFlight.set(key, requestPromise)
  return requestPromise
}

/**
 * Clear cached `/options` entries matching a URL substring (or all if omitted).
 */
export function invalidateOptionsCache(urlPrefix = '') {
  if (!urlPrefix) {
    memoryCache.clear()
    inFlight.clear()
    return
  }

  for (const key of memoryCache.keys()) {
    if (key.includes(`:${urlPrefix}`)) {
      memoryCache.delete(key)
    }
  }
}
