import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  healthMetricResult: {
    groupBy: vi.fn(),
    updateMany: vi.fn(),
  },
  healthMetricCatalog: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    upsert: vi.fn(),
    update: vi.fn(),
  },
  $transaction: vi.fn(),
}))

vi.mock('@/shared/lib/db', () => ({ default: db }))

import { HealthCatalogService } from './health-catalog.service'

describe('HealthCatalogService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    db.$transaction.mockImplementation(async (cb: (tx: typeof db) => Promise<unknown>) => cb(db))
  })

  it('lists user-scoped catalog items with usage counts and standard options', async () => {
    db.healthMetricResult.groupBy.mockResolvedValueOnce([
      { metricId: 'cat-1', _count: { _all: 3 } },
      { metricId: 'cat-2', _count: { _all: 1 } },
    ])
    db.healthMetricCatalog.findMany.mockResolvedValueOnce([
      {
        id: 'cat-1',
        code: 'alt',
        name: '谷丙转氨酶',
        category: '肝功能',
        defaultUnit: 'U/L',
        aliases: ['ALT'],
      },
      {
        id: 'cat-2',
        code: 'custom_alt',
        name: '丙氨酶特检',
        category: null,
        defaultUnit: 'U/L',
        aliases: ['丙氨酶特检'],
      },
    ])

    const result = await HealthCatalogService.listForUser('user-1')
    expect(result.items).toEqual([
      expect.objectContaining({ id: 'cat-1', code: 'alt', usageCount: 3, isStandard: true }),
      expect.objectContaining({ id: 'cat-2', code: 'custom_alt', usageCount: 1, isStandard: false }),
    ])
    expect(result.standardOptions.length).toBeGreaterThan(20)
  })

  it('merges a custom metric into a standard metric strictly scoped to the requesting user', async () => {
    db.healthMetricCatalog.findUnique.mockResolvedValueOnce({
      id: 'cat-custom',
      code: 'custom_alt',
      name: '丙氨酶特检',
      category: null,
      defaultUnit: 'U/L',
      aliases: ['丙氨酶特检'],
    })
    db.healthMetricCatalog.upsert.mockResolvedValueOnce({
      id: 'cat-alt',
      code: 'alt',
      name: '谷丙转氨酶',
      category: '肝功能',
      defaultUnit: 'U/L',
      aliases: ['ALT', '丙氨酸氨基转移酶'],
    })
    db.healthMetricResult.updateMany.mockResolvedValueOnce({ count: 2 })
    db.healthMetricCatalog.update.mockResolvedValueOnce({
      id: 'cat-alt',
      code: 'alt',
      name: '谷丙转氨酶',
      category: '肝功能',
      defaultUnit: 'U/L',
      aliases: ['ALT', '丙氨酸氨基转移酶', '丙氨酶特检'],
    })

    const res = await HealthCatalogService.mergeMetricForUser('user-1', {
      sourceCatalogId: 'cat-custom',
      targetCode: 'alt',
    })

    expect(db.healthMetricResult.updateMany).toHaveBeenCalledWith({
      where: {
        metricId: 'cat-custom',
        report: { userId: 'user-1' },
      },
      data: { metricId: 'cat-alt' },
    })
    expect(res.mergedCount).toBe(2)
    expect(res.targetCatalog.aliases).toContain('丙氨酶特检')
  })
})
