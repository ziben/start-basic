const CACHE_TTL_MS = 60_000
const MAX_CACHED_LOCALES = 32

type CachedBundle = {
  expiresAt: number
  payload: Record<string, unknown>
}

const localeCache = new Map<string, CachedBundle>()

export function getCachedLocaleBundle(lng: string): Record<string, unknown> | null {
  const cached = localeCache.get(lng)
  if (!cached) return null
  if (Date.now() >= cached.expiresAt) {
    localeCache.delete(lng)
    return null
  }
  return cached.payload
}

export function setCachedLocaleBundle(lng: string, payload: Record<string, unknown>): void {
  if (localeCache.size >= MAX_CACHED_LOCALES && !localeCache.has(lng)) {
    const oldestKey = localeCache.keys().next().value
    if (oldestKey !== undefined) {
      localeCache.delete(oldestKey)
    }
  }
  localeCache.set(lng, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    payload,
  })
}

export function invalidateLocaleCache(lng?: string): void {
  if (lng) {
    localeCache.delete(lng)
  } else {
    localeCache.clear()
  }
}
