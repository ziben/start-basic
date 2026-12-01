import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  flags: new Map<string, boolean>(),
}))

vi.mock('~/infrastructure/config/runtime-config', () => ({
  getRuntimeConfig: (key: string) => state.flags.get(key) ?? true,
}))

import {
  assertModuleEnabled,
  filterNavGroupsByModuleFlags,
  isModuleEnabled,
  isRouteEnabledForModules,
} from './module-flags'

describe('module-flags', () => {
  beforeEach(() => {
    state.flags.clear()
  })

  it('defaults optional modules and core modules to enabled', () => {
    expect(isModuleEnabled('auth')).toBe(true)
    expect(isModuleEnabled('payment')).toBe(true)
    expect(isModuleEnabled('health')).toBe(true)
    expect(isModuleEnabled('question-bank')).toBe(true)
    expect(isRouteEnabledForModules('/health/reports')).toBe(true)
    expect(() => assertModuleEnabled('payment')).not.toThrow()
  })

  it('blocks disabled optional modules, routes, and filters their sidebar entries', () => {
    state.flags.set('module.health.enabled', false)
    state.flags.set('module.payment.enabled', false)

    expect(isModuleEnabled('health')).toBe(false)
    expect(isRouteEnabledForModules('/health/reports')).toBe(false)
    expect(isRouteEnabledForModules('/admin/payment/orders')).toBe(false)
    expect(isRouteEnabledForModules('/admin/dashboard')).toBe(true)
    expect(() => assertModuleEnabled('health')).toThrowError('模块 "health" 当前已禁用')

    const filtered = filterNavGroupsByModuleFlags([
      {
        title: '概览',
        items: [{ title: '系统概览', url: '/admin/dashboard' }],
      },
      {
        title: '健康管理',
        items: [
          { title: '体检报告', url: '/health/reports' },
          { title: '人员档案', url: '/health/persons' },
        ],
      },
    ])

    expect(filtered).toEqual([
      {
        title: '概览',
        items: [{ title: '系统概览', url: '/admin/dashboard' }],
      },
    ])
  })
})
