export type DependencyStatus = 'ok' | 'degraded' | 'skipped'

export type DependencyHealth = {
  status: DependencyStatus
  durationMs?: number
  details?: string
}

export type ReadinessReport = {
  status: 'ready' | 'not_ready'
  dependencies: {
    database: DependencyHealth
    cache: DependencyHealth
    payment: DependencyHealth
  }
}

export type ReadinessOptions = {
  env?: NodeJS.ProcessEnv
  databaseCheck?: () => Promise<void>
}

const PAYMENT_ENV_KEYS = [
  'WECHAT_APP_ID',
  'WECHAT_PAY_MCH_ID',
  'WECHAT_PAY_API_V3_KEY',
  'WECHAT_PAY_PRIVATE_KEY_PATH',
  'WECHAT_PAY_PUBLIC_KEY_PATH',
  'WECHAT_PAY_NOTIFY_URL',
]

const CACHE_ENV_KEYS = ['REDIS_URL', 'UPSTASH_REDIS_REST_URL', 'CACHE_URL']
const HEALTHCHECK_TIMEOUT_MS = 2000

function hasValue(env: NodeJS.ProcessEnv, key: string): boolean {
  return Boolean(env[key]?.trim())
}

function configurationHealth(env: NodeJS.ProcessEnv, requiredKeys: string[]): DependencyHealth {
  const configured = requiredKeys.filter((key) => hasValue(env, key))
  if (configured.length === 0) return { status: 'skipped', details: 'not configured' }
  if (configured.length === requiredKeys.length) return { status: 'ok' }

  return {
    status: 'degraded',
    details: `missing: ${requiredKeys.filter((key) => !hasValue(env, key)).join(', ')}`,
  }
}

async function httpHealth(url: string, headers?: Record<string, string>): Promise<DependencyHealth> {
  const startedAt = performance.now()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), HEALTHCHECK_TIMEOUT_MS)

  try {
    const response = await fetch(url, { headers, signal: controller.signal })
    const durationMs = Math.round(performance.now() - startedAt)
    if (response.ok) return { status: 'ok', durationMs }
    if (response.status === 401 || response.status === 403) {
      return { status: 'degraded', durationMs, details: 'unauthorized' }
    }
    return { status: 'degraded', durationMs, details: `http_${response.status}` }
  } catch {
    return { status: 'degraded', durationMs: Math.round(performance.now() - startedAt), details: 'unavailable' }
  } finally {
    clearTimeout(timeout)
  }
}

async function defaultDatabaseCheck() {
  const { getDb } = await import('../db/prisma-client')
  const db = await getDb()
  await db.$queryRaw`SELECT 1`
}

async function databaseHealth(check: () => Promise<void>): Promise<DependencyHealth> {
  const startedAt = performance.now()
  try {
    await check()
    return { status: 'ok', durationMs: Math.round(performance.now() - startedAt) }
  } catch {
    // Do not expose connection strings, driver errors, or credentials from a probe endpoint.
    return {
      status: 'degraded',
      durationMs: Math.round(performance.now() - startedAt),
      details: 'unavailable',
    }
  }
}

async function cacheHealth(env: NodeJS.ProcessEnv): Promise<DependencyHealth> {
  const restUrl = env.UPSTASH_REDIS_REST_URL?.trim()
  if (restUrl) {
    const token = env.UPSTASH_REDIS_REST_TOKEN?.trim()
    if (!token) return { status: 'degraded', details: 'missing: UPSTASH_REDIS_REST_TOKEN' }
    return httpHealth(restUrl, { authorization: `Bearer ${token}` })
  }

  const configured = CACHE_ENV_KEYS.find((key) => hasValue(env, key))
  return configured
    ? { status: 'skipped', details: 'configured; native cache probe unavailable' }
    : { status: 'skipped', details: 'in-memory' }
}

function paymentHealth(env: NodeJS.ProcessEnv): DependencyHealth {
  const health = configurationHealth(env, PAYMENT_ENV_KEYS)
  if (health.status !== 'ok') return health

  for (const key of ['WECHAT_PAY_PRIVATE_KEY_PATH', 'WECHAT_PAY_PUBLIC_KEY_PATH']) {
    if (!existsSync(env[key]!)) return { status: 'degraded', details: `missing_file: ${key}` }
  }
  return { status: 'ok', details: 'configured and certificate files exist' }
}

export async function checkReadiness(options: ReadinessOptions = {}): Promise<ReadinessReport> {
  const env = options.env ?? process.env
  const database = await databaseHealth(options.databaseCheck ?? defaultDatabaseCheck)
  const payment = paymentHealth(env)
  const cache = await cacheHealth(env)
  const ready = database.status === 'ok' && payment.status !== 'degraded'

  return {
    status: ready ? 'ready' : 'not_ready',
    dependencies: { database, cache, payment },
  }
}

export async function readinessResponse(options?: ReadinessOptions): Promise<Response> {
  const report = await checkReadiness(options)
  return Response.json(report, {
    status: report.status === 'ready' ? 200 : 503,
    headers: { 'cache-control': 'no-store' },
  })
}
import { existsSync } from 'node:fs'
