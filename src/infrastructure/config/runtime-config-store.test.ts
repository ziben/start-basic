import { describe, expect, it, vi } from 'vitest'
import { getRuntimeConfig as getSharedRuntimeConfig } from '~/shared/config/runtime-config'
import { buildRuntimeConfigDefaults, normalizeRuntimeConfigValue } from './runtime-config-defaults'
import { createRuntimeConfigStore } from './runtime-config-store'

describe('runtime-config defaults', () => {
  it('builds defaults from env', () => {
    const defaults = buildRuntimeConfigDefaults({
      LOG_DIR: 'custom-logs',
    } as NodeJS.ProcessEnv)

    expect(defaults['log.dir']).toBe('custom-logs')
  })

  it('normalizes string array values', () => {
    const defaults = buildRuntimeConfigDefaults({} as NodeJS.ProcessEnv)
    const value = normalizeRuntimeConfigValue(
      'auth.trustedOrigins',
      'https://a.com, https://b.com',
      defaults,
    )

    expect(value).toEqual(['https://a.com', 'https://b.com'])
  })
})

describe('runtime-config store', () => {
  it('uses database values to override defaults', async () => {
    const queryRaw = vi.fn().mockResolvedValue([
      { key: 'auth.trustedOrigins', value: '["https://app.example.com"]' },
    ])

    const store = createRuntimeConfigStore({
      env: {} as NodeJS.ProcessEnv,
      getDb: async () => ({ $queryRaw: queryRaw }),
      now: () => 1,
    })

    await store.load()

    expect(store.get('auth.trustedOrigins')).toEqual(['https://app.example.com'])
  })

  it('falls back to defaults when db read fails', async () => {
    const store = createRuntimeConfigStore({
      env: {} as NodeJS.ProcessEnv,
      getDb: async () => {
        throw new Error('table missing')
      },
      now: () => 2,
      warn: vi.fn(),
    })

    await store.load()

    expect(store.get('homeRoute_mobile')).toBe('/m')
  })

  it('preserves existing loaded values when a forced refresh fails', async () => {
    let shouldFail = false
    const store = createRuntimeConfigStore({
      state: { loadedAt: 0, lastFailureAt: 0, inFlightLoad: null, values: new Map(), normalized: new Map(), tableUnavailableLogged: false },
      env: {} as NodeJS.ProcessEnv,
      getDb: async () => ({
        $queryRaw: async () => {
          if (shouldFail) throw new Error('db timeout')
          return [{ key: 'homeRoute_mobile', value: '"/custom-m"' }] as never
        },
      }),
      now: () => 10_000,
      warn: vi.fn(),
    })

    await store.load()
    expect(store.get('homeRoute_mobile')).toBe('/custom-m')

    shouldFail = true
    await store.refresh()
    expect(store.get('homeRoute_mobile')).toBe('/custom-m')
  })

  it('triggers background refresh when get() is called after TTL expires', async () => {
    let currentTime = 1_000
    let routeValue = '"/v1"'
    const store = createRuntimeConfigStore({
      state: { loadedAt: 0, lastFailureAt: 0, inFlightLoad: null, values: new Map(), normalized: new Map(), tableUnavailableLogged: false },
      env: {} as NodeJS.ProcessEnv,
      getDb: async () => ({
        $queryRaw: async () => [{ key: 'homeRoute_mobile', value: routeValue }] as never,
      }),
      now: () => currentTime,
    })

    await store.load()
    expect(store.get('homeRoute_mobile')).toBe('/v1')

    routeValue = '"/v2"'
    currentTime += 61_000
    expect(store.get('homeRoute_mobile')).toBe('/v1')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(store.get('homeRoute_mobile')).toBe('/v2')
  })
})

describe('runtime-config compatibility shim', () => {
  it('re-exports getRuntimeConfig from infrastructure entry', () => {
    expect(typeof getSharedRuntimeConfig).toBe('function')
  })
})
