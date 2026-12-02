import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

export interface PreflightDeps {
  readonly env?: Record<string, string | undefined>
  readonly existsSync?: (path: string) => boolean
  readonly readdirSync?: (path: string) => string[]
  readonly readFileSync?: (path: string, encoding: BufferEncoding) => string
  readonly runMigrationStatus?: () => { status: number | null; error?: Error }
  readonly fetchImpl?: typeof fetch
}

export interface PreflightResult {
  readonly passed: boolean
  readonly failures: string[]
}

export async function runDeployPreflight(deps: PreflightDeps = {}): Promise<PreflightResult> {
  const env = deps.env ?? process.env
  const hasPath = deps.existsSync ?? existsSync
  const listDir = deps.readdirSync ?? ((dir: string) => readdirSync(dir))
  const readText = deps.readFileSync ?? ((file: string, encoding: BufferEncoding) => readFileSync(file, encoding))
  const fetchFn = deps.fetchImpl ?? fetch

  const failures: string[] = []

  const requireEnv = (name: string): string | undefined => {
    const value = env[name]?.trim()
    if (!value) failures.push(`missing ${name}`)
    return value
  }

  const secret = requireEnv('BETTER_AUTH_SECRET')
  requireEnv('DATABASE_URL')
  if (secret && secret.length < 32) {
    failures.push('BETTER_AUTH_SECRET must be at least 32 characters')
  }

  for (const path of ['dist/client', 'dist/server/server.js']) {
    if (!hasPath(path)) failures.push(`missing build output: ${path}`)
  }

  const clientAssetsDir = 'dist/client/assets'
  if (hasPath(clientAssetsDir)) {
    const files = listDir(clientAssetsDir)
    const hasDevRuntime =
      files.some((file) => file.includes('jsx-dev-runtime')) ||
      files
        .filter((file) => file.endsWith('.js'))
        .some((file) => readText(join(clientAssetsDir, file), 'utf8').includes('jsxDEV('))
    if (hasDevRuntime) {
      failures.push('dist/client contains development runtime artifacts (rebuild with NODE_ENV=production)')
    }
  }

  const migration = deps.runMigrationStatus
    ? deps.runMigrationStatus()
    : process.platform === 'win32'
      ? spawnSync(
          env.ComSpec ?? 'cmd.exe',
          ['/d', '/s', '/c', 'pnpm exec prisma migrate status --schema db/prisma/schema.prisma'],
          { encoding: 'utf8', timeout: 120_000 }
        )
      : spawnSync('pnpm', ['exec', 'prisma', 'migrate', 'status', '--schema', 'db/prisma/schema.prisma'], {
          encoding: 'utf8',
          timeout: 120_000,
        })

  if (migration.status !== 0 || migration.error) {
    failures.push('database migrations are not ready')
  }

  const healthUrl = env.DEPLOY_HEALTHCHECK_URL?.trim()
  if (healthUrl) {
    try {
      const response = await fetchFn(healthUrl, { signal: AbortSignal.timeout(5_000) })
      if (!response.ok) failures.push(`health check returned HTTP ${response.status}`)
    } catch {
      failures.push('health check unavailable')
    }
  }

  return {
    passed: failures.length === 0,
    failures,
  }
}
