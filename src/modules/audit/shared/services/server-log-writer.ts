import prisma from '@/shared/lib/db'
import { randomUUID } from 'node:crypto'
import { appendFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import type { Prisma } from '~/generated/prisma/client'
import { getRuntimeConfig } from '~/infrastructure/config/runtime-config'

export type SystemLogLevel = 'debug' | 'info' | 'warn' | 'error'

export type SystemLogInput = {
  level: SystemLogLevel
  requestId?: string
  method: string
  path: string
  query?: string | null
  status: number
  durationMs: number
  ip?: string | null
  userAgent?: string | null
  userId?: string | null
  userRole?: string | null
  error?: string | null
  meta?: Prisma.InputJsonValue | null
}

function getLogDir(): string {
  return getRuntimeConfig('log.dir')
}

function getSystemLogSampleRate(): number {
  return getRuntimeConfig('log.system.sampleRate')
}

function getSystemLogSampleLevels(): Set<string> {
  return new Set(getRuntimeConfig('log.system.sampleLevels'))
}

function getLogMaxBodyBytes(): number {
  return getRuntimeConfig('log.maxBodyBytes')
}

export interface LogQueueStats {
  droppedOverflow: number
  dbWriteFailures: number
  localWriteFailures: number
}

type SystemLogEntry = Omit<SystemLogInput, 'meta'> & { meta?: Prisma.InputJsonValue | null; createdAt: Date }
type AuditLogEntry = Omit<AuditLogInput, 'meta'> & { meta?: Prisma.InputJsonValue | null; createdAt: Date }

type QueueState = {
  system: SystemLogEntry[]
  audit: AuditLogEntry[]
  scheduled: boolean
  flushing: Promise<void> | null
  consecutiveFailures: number
  stats: LogQueueStats
  ensuredDirs: Set<string>
}

const MAX_PENDING_LOGS = 5000
const POISON_ISOLATION_THRESHOLD = 3

const globalForLogs = globalThis as unknown as { __logQueue?: QueueState }

function getQueue(): QueueState {
  if (!globalForLogs.__logQueue) {
    globalForLogs.__logQueue = {
      system: [],
      audit: [],
      scheduled: false,
      flushing: null,
      consecutiveFailures: 0,
      stats: { droppedOverflow: 0, dbWriteFailures: 0, localWriteFailures: 0 },
      ensuredDirs: new Set<string>(),
    }
  }
  return globalForLogs.__logQueue
}

export function getLogQueueStats(): { pendingSystem: number; pendingAudit: number } & LogQueueStats {
  const queue = getQueue()
  return {
    pendingSystem: queue.system.length,
    pendingAudit: queue.audit.length,
    ...queue.stats,
  }
}

function enqueue<T>(queue: T[], entry: T, stats: { droppedOverflow: number }) {
  queue.push(entry)
  if (queue.length > MAX_PENDING_LOGS) {
    const dropped = queue.length - MAX_PENDING_LOGS
    queue.splice(0, dropped)
    stats.droppedOverflow += dropped
  }
}

function requeueFront<T>(queue: T[], items: T[], stats: { droppedOverflow: number }) {
  queue.unshift(...items)
  if (queue.length > MAX_PENDING_LOGS) {
    const dropped = queue.length - MAX_PENDING_LOGS
    queue.splice(0, dropped)
    stats.droppedOverflow += dropped
  }
}

export type AuditLogInput = {
  actorUserId?: string | null
  actorRole?: string | null
  organizationId?: string | null
  requestId?: string | null
  action: string
  targetType: string
  targetId?: string | null
  ip?: string | null
  userAgent?: string | null
  success?: boolean
  message?: string | null
  meta?: Prisma.InputJsonValue | null
}

function toDateKey(date: Date) {
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function resolveSafeLogDir(): string {
  const baseDir = path.resolve(process.cwd())
  const rawDir = getLogDir() || 'logs'
  const candidate = path.resolve(baseDir, rawDir)
  const rel = path.relative(baseDir, candidate)
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    console.warn('[server-log-writer] Unsafe log.dir rejected, falling back to ./logs:', rawDir)
    return path.resolve(baseDir, 'logs')
  }
  return candidate
}

async function ensureLogsDir(queue: QueueState) {
  const dir = resolveSafeLogDir()
  if (process.env.VITEST || !queue.ensuredDirs.has(dir)) {
    await mkdir(dir, { recursive: true })
    queue.ensuredDirs.add(dir)
  }
  return dir
}

async function appendJsonl(filePath: string, obj: unknown) {
  const line = `${JSON.stringify(obj)}\n`
  await appendFile(filePath, line, { encoding: 'utf8' })
}

function safeStringifyError(err: unknown) {
  if (err instanceof Error) {
    return redactString(`${err.name}: ${err.message}${err.stack ? `\n${err.stack}` : ''}`)
  }
  try {
    return redactString(JSON.stringify(err) ?? String(err))
  } catch {
    return redactString(String(err))
  }
}

function shouldSample(level: SystemLogLevel) {
  const SYSTEM_LOG_SAMPLE_LEVELS = getSystemLogSampleLevels()
  if (!SYSTEM_LOG_SAMPLE_LEVELS.has(level)) return true

  const SYSTEM_LOG_SAMPLE_RATE = getSystemLogSampleRate()
  const rate = Number.isFinite(SYSTEM_LOG_SAMPLE_RATE) ? SYSTEM_LOG_SAMPLE_RATE : 1
  if (rate >= 1) return true
  if (rate <= 0) return false
  return Math.random() < rate
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

const SENSITIVE_KEYS = new Set([
  'password',
  'pass',
  'pwd',
  'token',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'authorization',
  'cookie',
  'setcookie',
  'secret',
  'apikey',
  'apiv3key',
  'privatekey',
  'signature',
  'certificate',
  'openid',
])

const SENSITIVE_TEXT_PATTERN =
  /\b((?:password|pass|pwd|token|access[_-]?token|refresh[_-]?token|id[_-]?token|authorization|cookie|secret|api[_-]?key|api[_-]?v3[_-]?key|private[_-]?key|signature|certificate|openid))\b(\s*[:=]\s*)(?:"([^"]*)"|'([^']*)'|([^,;&\s}]+))/gi
const BEARER_PATTERN = /\bBearer\s+[^\s,;]+/gi
const PRIVATE_KEY_PATTERN = /-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/gi

export function redactString(value: string): string {
  return value
    .replace(PRIVATE_KEY_PATTERN, '[REDACTED]')
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(SENSITIVE_TEXT_PATTERN, (_match, key, separator, doubleQuoted, singleQuoted) => {
      const quote = doubleQuoted !== undefined ? '"' : singleQuoted !== undefined ? "'" : ''
      return `${key}${separator}${quote}[REDACTED]${quote}`
    })
}

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '')
  return (
    SENSITIVE_KEYS.has(normalized) ||
    normalized.endsWith('secret') ||
    normalized.endsWith('apikey') ||
    normalized.endsWith('apiv3key') ||
    normalized.endsWith('privatekey')
  )
}

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact)
  if (typeof value === 'string') return redactString(value)
  if (!isPlainObject(value)) return value

  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value)) {
    out[k] = isSensitiveKey(k) ? '[REDACTED]' : redact(v)
  }
  return out
}

export async function readRequestBodySafe(request: Request) {
  const contentType = request.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) return null

  try {
    const text = await request.clone().text()
    const LOG_MAX_BODY_BYTES = getLogMaxBodyBytes()
    const clipped = text.length > LOG_MAX_BODY_BYTES ? text.slice(0, LOG_MAX_BODY_BYTES) : text
    try {
      return redact(JSON.parse(clipped))
    } catch {
      return clipped
    }
  } catch {
    return null
  }
}

export function createRequestId() {
  return randomUUID()
}

export function getIpFromRequest(request: Request) {
  const xff = request.headers.get('x-forwarded-for')
  if (xff) return xff.split(',')[0]?.trim() || null
  return request.headers.get('x-real-ip') || null
}

export function getUserAgentFromRequest(request: Request) {
  return request.headers.get('user-agent') || null
}

/**
 * 将 TanStack Start 的服务器函数路径还原为易读的函数名
 */
export function getFriendlyFunctionName(pathStr: string): string {
  if (pathStr.startsWith('/_serverFn/')) {
    try {
      const base64 = pathStr.substring('/_serverFn/'.length)
      const buffer = Buffer.from(base64, 'base64')
      const decoded = JSON.parse(buffer.toString('utf8'))
      if (decoded.export) {
        return `[ServerFn] ${decoded.export.replace(/_createServerFn_handler$/, '')}`
      }
    } catch {
      // 忽略解码错误
    }
  }
  return pathStr
}

export async function writeSystemLog(input: SystemLogInput) {
  const now = new Date()
  if (!shouldSample(input.level)) return

  const queue = getQueue()
  const normalized = {
    ...input,
    query: input.query ? redactString(input.query) : input.query,
    error: input.error ? redactString(input.error) : input.error,
    meta: redact(input.meta) as Prisma.InputJsonValue | null | undefined,
  }
  const entry = {
    ...normalized,
    createdAt: now.toISOString(),
  }

  try {
    const dir = await ensureLogsDir(queue)
    const filePath = path.join(dir, `system-${toDateKey(now)}-${input.level}.jsonl`)
    await appendJsonl(filePath, entry)
  } catch {
    queue.stats.localWriteFailures += 1
  }

  enqueue(
    queue.system,
    {
      ...normalized,
      meta: normalized.meta ?? null,
      createdAt: now,
    },
    queue.stats
  )
  scheduleFlush()
}

export async function writeAuditLog(input: AuditLogInput) {
  const now = new Date()
  const queue = getQueue()
  const normalized = {
    ...input,
    requestId: input.requestId ?? createRequestId(),
    organizationId: input.organizationId ?? null,
    message: input.message ? redactString(input.message) : input.message,
    meta: redact(input.meta) as Prisma.InputJsonValue | null | undefined,
    success: input.success ?? true,
  }
  const entry = {
    ...normalized,
    createdAt: now.toISOString(),
  }

  try {
    const dir = await ensureLogsDir(queue)
    const filePath = path.join(dir, `audit-${toDateKey(now)}.jsonl`)
    await appendJsonl(filePath, entry)
  } catch {
    queue.stats.localWriteFailures += 1
  }

  enqueue(
    queue.audit,
    {
      ...normalized,
      meta: normalized.meta ?? null,
      createdAt: now,
    },
    queue.stats
  )
  scheduleFlush()
}

export function toErrorString(err: unknown) {
  return safeStringifyError(err)
}

function nextFlushDelayMs(queue: QueueState): number {
  if (queue.consecutiveFailures <= 0) return 100
  return Math.min(30_000, 100 * 2 ** Math.min(queue.consecutiveFailures, 9))
}

function scheduleFlush() {
  const queue = getQueue()
  if (queue.scheduled) return
  queue.scheduled = true
  setTimeout(() => {
    void flushDb().finally(() => {
      const q = getQueue()
      q.scheduled = false
      if (q.system.length > 0 || q.audit.length > 0) scheduleFlush()
    })
  }, nextFlushDelayMs(queue))
}

export async function flushLogs(): Promise<{ remainingSystem: number; remainingAudit: number }> {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const queue = getQueue()
    if (queue.system.length === 0 && queue.audit.length === 0) break
    const before = queue.system.length + queue.audit.length
    await flushDb()
    if (queue.system.length + queue.audit.length >= before) break
  }
  const queue = getQueue()
  return { remainingSystem: queue.system.length, remainingAudit: queue.audit.length }
}

function mapSystemRow(s: SystemLogEntry) {
  return {
    level: s.level,
    requestId: s.requestId,
    method: s.method,
    path: s.path,
    query: s.query ?? undefined,
    status: s.status,
    durationMs: s.durationMs,
    ip: s.ip ?? undefined,
    userAgent: s.userAgent ?? undefined,
    userId: s.userId ?? undefined,
    userRole: s.userRole ?? undefined,
    error: s.error ?? undefined,
    meta: s.meta ?? undefined,
    createdAt: s.createdAt,
  }
}

function mapAuditRow(a: AuditLogEntry) {
  return {
    actorUserId: a.actorUserId ?? undefined,
    actorRole: a.actorRole ?? undefined,
    organizationId: a.organizationId ?? undefined,
    requestId: a.requestId ?? undefined,
    action: a.action,
    targetType: a.targetType,
    targetId: a.targetId ?? undefined,
    ip: a.ip ?? undefined,
    userAgent: a.userAgent ?? undefined,
    success: a.success ?? true,
    message: a.message ?? undefined,
    meta: a.meta ?? undefined,
    createdAt: a.createdAt,
  }
}

async function flushBatchWithIsolation<T>(
  batch: T[],
  pendingQueue: T[],
  queue: QueueState,
  insertMany: (rows: T[]) => Promise<unknown>
): Promise<boolean> {
  if (batch.length === 0) return true

  try {
    await insertMany(batch)
    return true
  } catch {
    queue.stats.dbWriteFailures += 1
    queue.consecutiveFailures += 1

    if (queue.consecutiveFailures >= POISON_ISOLATION_THRESHOLD && batch.length > 1) {
      let anySucceeded = false
      const failedRows: T[] = []
      for (const item of batch) {
        try {
          await insertMany([item])
          anySucceeded = true
        } catch {
          failedRows.push(item)
        }
      }

      if (anySucceeded) {
        // 数据库本身可用，失败行视为毒丸数据已记录于本地 JSONL，丢弃以免永久阻塞队列
        return true
      }

      requeueFront(pendingQueue, failedRows, queue.stats)
      return false
    }

    requeueFront(pendingQueue, batch, queue.stats)
    return false
  }
}

async function runFlushDb(): Promise<void> {
  const queue = getQueue()
  const system = queue.system.splice(0, 200)
  const audit = queue.audit.splice(0, 200)

  const systemOk = await flushBatchWithIsolation(system, queue.system, queue, (rows) =>
    prisma.systemLog.createMany({ data: rows.map(mapSystemRow) })
  )

  const auditOk = await flushBatchWithIsolation(audit, queue.audit, queue, (rows) =>
    prisma.auditLog.createMany({ data: rows.map(mapAuditRow) })
  )

  if (systemOk && auditOk) {
    queue.consecutiveFailures = 0
  }
}

async function flushDb(): Promise<void> {
  const queue = getQueue()
  if (queue.flushing) {
    return queue.flushing
  }

  queue.flushing = runFlushDb().finally(() => {
    queue.flushing = null
  })
  return queue.flushing
}
