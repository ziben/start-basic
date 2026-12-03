import { describe, expect, it } from 'vitest'
import {
  findStandardMetricByCode,
  matchStandardMetric,
  normalizeMetricAliasKey,
  resolveCatalogTarget,
} from './standard-metrics'

describe('standard health metric catalog', () => {
  it('normalizes metric aliases and matches standard metrics with or without parentheses', () => {
    expect(normalizeMetricAliasKey(' 谷丙转氨酶（ALT） ')).toBe('谷丙转氨酶(alt)')
    expect(matchStandardMetric('ALT')?.code).toBe('alt')
    expect(matchStandardMetric('谷丙转氨酶')?.code).toBe('alt')
    expect(matchStandardMetric('谷丙转氨酶（ALT）')?.code).toBe('alt')
    expect(matchStandardMetric('糖化血红蛋白A1c')?.code).toBe('hba1c')
    expect(findStandardMetricByCode('ldl_c')?.name).toBe('低密度脂蛋白胆固醇')
  })

  it('prefers existing catalog aliases before falling back to preset dictionary or hash code', () => {
    const resolvedFromDb = resolveCatalogTarget('某医院特检转氨酶', [
      {
        id: 'cat-alt',
        code: 'alt',
        name: '谷丙转氨酶',
        category: '肝功能',
        defaultUnit: 'U/L',
        aliases: ['ALT', '某医院特检转氨酶'],
      },
    ])

    expect(resolvedFromDb).toMatchObject({
      code: 'alt',
      name: '谷丙转氨酶',
      existingId: 'cat-alt',
    })

    const resolvedSymbol = resolveCatalogTarget('***')
    expect(resolvedSymbol.code).toMatch(/^m_[a-f0-9]{12}$/)
    expect(resolvedSymbol.category).toBeNull()
  })

  it('upgrades legacy uncategorized catalog entries to preset standard metrics', () => {
    const resolved = resolveCatalogTarget('空腹血糖', [
      {
        id: 'legacy-fpg',
        code: '空腹血糖',
        name: '空腹血糖',
        category: null,
        defaultUnit: 'mmol/L',
        aliases: ['空腹血糖'],
      },
    ])

    expect(resolved).toMatchObject({
      code: 'fpg',
      name: '空腹血糖',
      category: '血糖代谢',
    })
  })
})
