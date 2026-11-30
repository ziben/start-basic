import { createFileRoute } from '@tanstack/react-router'
import { messages } from '~/i18n'

const LOCALE_PATTERN = /^[a-zA-Z]{2,5}(?:-[a-zA-Z0-9]{2,8})?$/
const CACHE_TTL_MS = 60_000
const MAX_CACHED_LOCALES = 32

type CachedBundle = {
  expiresAt: number
  payload: Record<string, unknown>
}

const localeCache = new Map<string, CachedBundle>()

export function isValidLocaleParam(lng: string | undefined): lng is string {
  return typeof lng === 'string' && LOCALE_PATTERN.test(lng)
}

export function resolveFallbackBundle(lng: string): Record<string, unknown> {
  if (!Object.hasOwn(messages, lng)) {
    return {}
  }
  const bundle = messages[lng as keyof typeof messages]
  return bundle && typeof bundle === 'object' ? (bundle as Record<string, unknown>) : {}
}

function getCachedBundle(lng: string): Record<string, unknown> | null {
  const cached = localeCache.get(lng)
  if (!cached) return null
  if (Date.now() >= cached.expiresAt) {
    localeCache.delete(lng)
    return null
  }
  return cached.payload
}

function setCachedBundle(lng: string, payload: Record<string, unknown>): void {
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

export const Route = createFileRoute('/api/i18n/$lng')({
  server: {
    handlers: {
      GET: async ({ params }: { params: { lng?: string } }) => {
        const { lng } = params
        if (!isValidLocaleParam(lng)) {
          return new Response('Invalid locale', { status: 400 })
        }

        const cached = getCachedBundle(lng)
        if (cached) {
          return Response.json(cached, {
            headers: { 'Cache-Control': 'public, max-age=300' },
          })
        }

        try {
          try {
            const prisma = (await import('@/shared/lib/db')).default
            const rows = await prisma.translation.findMany({
              where: { locale: lng },
              select: { key: true, value: true },
            })

            if (rows && rows.length > 0) {
              const result: Record<string, string> = {}
              for (const r of rows) result[r.key] = r.value
              setCachedBundle(lng, result)
              return Response.json(result, {
                headers: { 'Cache-Control': 'public, max-age=300' },
              })
            }
          } catch (dbErr) {
            console.warn('translation table read failed, falling back to bundled messages', dbErr)
          }

          const bundle = resolveFallbackBundle(lng)
          setCachedBundle(lng, bundle)
          return Response.json(bundle, {
            headers: { 'Cache-Control': 'public, max-age=300' },
          })
        } catch (err) {
          console.error('Failed to load translations for', lng, err)
          return new Response('Failed to load translations', { status: 500 })
        }
      },
    },
  },
})
