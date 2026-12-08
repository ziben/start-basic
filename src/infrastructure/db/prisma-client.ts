import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '~/generated/prisma/client'
import { getDatabaseUrl } from './database-url'
import { recordSlowQuery } from '../observability/metrics'

const globalForPrisma = globalThis as unknown as { __prismaClient?: PrismaClient }

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback
}

function getOrCreatePrismaClient(): PrismaClient {
  if (globalForPrisma.__prismaClient) {
    return globalForPrisma.__prismaClient
  }

  const isVercel = Boolean(process.env.VERCEL)
  const adapter = new PrismaPg({
    connectionString: getDatabaseUrl(),
    max: parsePositiveInt(process.env.DB_POOL_MAX, isVercel ? 5 : 20),
    idleTimeoutMillis: parsePositiveInt(process.env.DB_POOL_IDLE_TIMEOUT_MS, isVercel ? 10_000 : 30_000),
    connectionTimeoutMillis: parsePositiveInt(process.env.DB_POOL_CONNECT_TIMEOUT_MS, 10_000),
  })

  const enableQueryEvents =
    process.env.NODE_ENV !== 'production' || process.env.ENABLE_SLOW_QUERY_LOG === 'true'

  let client: PrismaClient
  if (enableQueryEvents) {
    const observed = new PrismaClient({ adapter, log: [{ emit: 'event', level: 'query' }] })
    observed.$on('query', (event) => recordSlowQuery(event.duration))
    client = observed
  } else {
    client = new PrismaClient({ adapter })
  }
  globalForPrisma.__prismaClient = client
  return client
}

export async function getDb(): Promise<PrismaClient> {
  return getOrCreatePrismaClient()
}

export function getDbSync(): PrismaClient {
  return getOrCreatePrismaClient()
}

export async function disconnectDb(): Promise<void> {
  const client = globalForPrisma.__prismaClient
  if (!client) return
  globalForPrisma.__prismaClient = undefined
  await client.$disconnect()
}

const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    if (prop === 'then') return undefined
    const client = getOrCreatePrismaClient()
    const value = (client as PrismaClient & Record<PropertyKey, unknown>)[prop]
    return typeof value === 'function' ? value.bind(client) : value
  },
})

export default prisma
