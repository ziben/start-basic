import { describe, expect, it, vi } from 'vitest'
import { runDeployPreflight, type PreflightDeps } from './preflight'

function baseDeps(overrides: Partial<PreflightDeps> = {}): PreflightDeps {
  return {
    env: {
      BETTER_AUTH_SECRET: 'a-very-long-secret-string-for-preflight-32chars',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/start_basic',
    },
    existsSync: () => true,
    readdirSync: () => ['app-123.js', 'app-123.css'],
    readFileSync: () => 'export function render() { return null }',
    runMigrationStatus: () => ({ status: 0 }),
    fetchImpl: vi.fn().mockResolvedValue(new Response('ok', { status: 200 })) as unknown as typeof fetch,
    ...overrides,
  }
}

describe('runDeployPreflight', () => {
  it('passes when env, build artifacts, migrations, and optional health check succeed', async () => {
    const result = await runDeployPreflight(
      baseDeps({
        env: {
          BETTER_AUTH_SECRET: 'a-very-long-secret-string-for-preflight-32chars',
          DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/start_basic',
          DEPLOY_HEALTHCHECK_URL: 'http://127.0.0.1:3000/api/metrics',
        },
      })
    )

    expect(result).toEqual({ passed: true, failures: [] })
  })

  it('fails when BETTER_AUTH_SECRET or DATABASE_URL are missing or too short', async () => {
    const missing = await runDeployPreflight(baseDeps({ env: {} }))
    expect(missing.passed).toBe(false)
    expect(missing.failures).toContain('missing BETTER_AUTH_SECRET')
    expect(missing.failures).toContain('missing DATABASE_URL')

    const shortSecret = await runDeployPreflight(
      baseDeps({
        env: {
          BETTER_AUTH_SECRET: 'too-short',
          DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/start_basic',
        },
      })
    )
    expect(shortSecret.failures).toContain('BETTER_AUTH_SECRET must be at least 32 characters')
  })

  it('fails when build outputs are missing or contain dev runtime jsxDEV artifacts', async () => {
    const missingBuild = await runDeployPreflight(
      baseDeps({
        existsSync: (path) => path !== 'dist/server/server.js',
      })
    )
    expect(missingBuild.failures).toContain('missing build output: dist/server/server.js')

    const jsxDevLeak = await runDeployPreflight(
      baseDeps({
        readFileSync: () => 'import { jsxDEV } from "react/jsx-dev-runtime"; jsxDEV("div", {})',
      })
    )
    expect(jsxDevLeak.failures).toContain(
      'dist/client contains development runtime artifacts (rebuild with NODE_ENV=production)'
    )
  })

  it('fails when prisma migrations fail or health check returns non-2xx / rejects', async () => {
    const migrationFail = await runDeployPreflight(
      baseDeps({
        runMigrationStatus: () => ({ status: 1 }),
      })
    )
    expect(migrationFail.failures).toContain('database migrations are not ready')

    const unhealthy = await runDeployPreflight(
      baseDeps({
        env: {
          BETTER_AUTH_SECRET: 'a-very-long-secret-string-for-preflight-32chars',
          DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/start_basic',
          DEPLOY_HEALTHCHECK_URL: 'http://127.0.0.1:3000/health',
        },
        fetchImpl: vi.fn().mockResolvedValue(new Response('bad', { status: 503 })) as unknown as typeof fetch,
      })
    )
    expect(unhealthy.failures).toContain('health check returned HTTP 503')

    const unreachable = await runDeployPreflight(
      baseDeps({
        env: {
          BETTER_AUTH_SECRET: 'a-very-long-secret-string-for-preflight-32chars',
          DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/start_basic',
          DEPLOY_HEALTHCHECK_URL: 'http://127.0.0.1:3000/health',
        },
        fetchImpl: vi.fn().mockRejectedValue(new Error('ECONNREFUSED')) as unknown as typeof fetch,
      })
    )
    expect(unreachable.failures).toContain('health check unavailable')
  })
})
