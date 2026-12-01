import type { QueryClient } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getModuleEnabledStatesFn: vi.fn(),
}))

vi.mock('~/shared/server-fns/module-flags.fn', () => ({
  getModuleEnabledStatesFn: mocks.getModuleEnabledStatesFn,
}))

import { assertModuleRouteEnabled } from './module-route-guard'

function createMockQueryClient(states: Record<string, boolean>) {
  return {
    fetchQuery: vi.fn(async ({ queryFn }: { queryFn: () => Promise<Record<string, boolean>> }) => {
      mocks.getModuleEnabledStatesFn.mockResolvedValue(states)
      return queryFn()
    }),
  } as unknown as QueryClient
}

describe('assertModuleRouteEnabled', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('passes when the module flag is enabled or absent', async () => {
    await expect(assertModuleRouteEnabled(createMockQueryClient({ health: true }), 'health')).resolves.toBeUndefined()
    await expect(assertModuleRouteEnabled(createMockQueryClient({}), 'health')).resolves.toBeUndefined()
  })

  it('throws a redirect to /module-disabled when the module flag is false', async () => {
    let thrown: unknown
    try {
      await assertModuleRouteEnabled(createMockQueryClient({ health: false }), 'health')
    } catch (error) {
      thrown = error
    }

    expect(thrown).toBeDefined()
    expect(thrown).toMatchObject({
      options: {
        to: '/module-disabled',
        search: { module: 'health' },
      },
    })
  })
})
