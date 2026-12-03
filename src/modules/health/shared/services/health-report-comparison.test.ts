import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HealthReportService } from './health-report.service'

const db = vi.hoisted(() => ({ findMany: vi.fn() }))
vi.mock('@/shared/lib/db', () => ({ default: { healthReport: db } }))

function report(id: string, personId: string, metrics: Array<Record<string, unknown>>) {
  return {
    id,
    title: id,
    examDate: null,
    personId,
    person: { id: personId, name: '本人' },
    metrics,
  }
}

function metric(
  unit: string | null,
  valueText: string,
  options: { code?: string; name?: string; flag?: string; category?: string | null } = {}
) {
  return {
    rawName: options.name ?? '空腹血糖',
    valueText,
    numericValue: Number.isFinite(Number(valueText)) ? Number(valueText) : null,
    unit,
    flag: options.flag ?? 'NORMAL',
    metric: {
      code: options.code ?? 'fpg',
      name: options.name ?? '空腹血糖',
      category: options.category ?? '血糖代谢',
    },
  }
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('compareForUser', () => {
  it('shows both results and computes delta when the same metric uses the same unit', async () => {
    db.findMany.mockResolvedValue([
      report('left', 'person-1', [metric('mmol/L', '5.0')]),
      report('right', 'person-1', [metric('mmol/L', '5.6')]),
    ])

    const result = await HealthReportService.compareForUser('user-1', {
      leftReportId: 'left',
      rightReportId: 'right',
    })

    expect(result.metrics[0]).toMatchObject({
      code: 'fpg',
      comparable: true,
      unitConverted: false,
      delta: 0.6,
      left: { valueText: '5.0', unit: 'mmol/L' },
      right: { valueText: '5.6', unit: 'mmol/L' },
    })
  })

  it('auto-converts compatible clinical units while preserving original display values', async () => {
    db.findMany.mockResolvedValue([
      report('left', 'person-1', [metric('mmol/L', '5.0', { flag: 'NORMAL' })]),
      report('right', 'person-1', [metric('mg/dL', '108.1092', { flag: 'HIGH' })]),
    ])

    const result = await HealthReportService.compareForUser('user-1', {
      leftReportId: 'left',
      rightReportId: 'right',
    })

    expect(result.metrics[0]).toMatchObject({
      comparable: true,
      unitConverted: true,
      comparisonUnit: 'mmol/L',
      changeStatus: 'NEW_ABNORMAL',
      delta: 1,
      deltaPercent: 20,
      left: { valueText: '5.0', unit: 'mmol/L' },
      right: { valueText: '108.1092', unit: 'mg/dL' },
    })
    expect(result.summary).toEqual({
      total: 1,
      newAbnormal: 1,
      persistentAbnormal: 0,
      resolved: 0,
      significantChange: 1,
    })
  })

  it('marks incompatible units as non-comparable while keeping both sides', async () => {
    db.findMany.mockResolvedValue([
      report('left', 'person-1', [metric('mmol/L', '5.0')]),
      report('right', 'person-1', [metric('U/L', '90')]),
    ])

    const result = await HealthReportService.compareForUser('user-1', {
      leftReportId: 'left',
      rightReportId: 'right',
    })

    expect(result.metrics[0]).toMatchObject({
      comparable: false,
      unitConverted: false,
      delta: null,
      left: { valueText: '5.0', unit: 'mmol/L' },
      right: { valueText: '90', unit: 'U/L' },
    })
  })

  it('computes change summary across new, persistent, resolved, and missing metrics', async () => {
    db.findMany.mockResolvedValue([
      report('left', 'person-1', [
        metric('U/L', '30', { code: 'alt', name: '谷丙转氨酶', flag: 'NORMAL' }),
        metric('U/L', '55', { code: 'ast', name: '谷草转氨酶', flag: 'HIGH' }),
        metric('g/L', '115', { code: 'hgb', name: '血红蛋白', flag: 'LOW' }),
      ]),
      report('right', 'person-1', [
        metric('U/L', '60', { code: 'alt', name: '谷丙转氨酶', flag: 'HIGH' }),
        metric('U/L', '65', { code: 'ast', name: '谷草转氨酶', flag: 'HIGH' }),
        metric('g/L', '140', { code: 'hgb', name: '血红蛋白', flag: 'NORMAL' }),
        metric('mmol/L', '5.2', { code: 'fpg', name: '空腹血糖', flag: 'NORMAL' }),
      ]),
    ])

    const result = await HealthReportService.compareForUser('user-1', {
      leftReportId: 'left',
      rightReportId: 'right',
    })

    expect(result.summary).toEqual({
      total: 4,
      newAbnormal: 1,
      persistentAbnormal: 1,
      resolved: 1,
      significantChange: 2,
    })
    expect(result.metrics.find((m) => m.code === 'fpg')).toMatchObject({
      comparable: false,
      changeStatus: 'MISSING_SIDE',
      left: null,
      right: { valueText: '5.2', unit: 'mmol/L' },
    })
  })

  it('keeps values when only one side carries a unit', async () => {
    db.findMany.mockResolvedValue([
      report('left', 'person-1', [metric(null, '阳性')]),
      report('right', 'person-1', [metric('mmol/L', '5.6')]),
    ])

    const result = await HealthReportService.compareForUser('user-1', {
      leftReportId: 'left',
      rightReportId: 'right',
    })

    expect(result.metrics[0]).toMatchObject({
      comparable: false,
      left: { valueText: '阳性', unit: null },
      right: { valueText: '5.6', unit: 'mmol/L' },
    })
  })

  it('rejects reports that do not both belong to the requesting user', async () => {
    db.findMany.mockResolvedValue([report('left', 'person-1', [metric('mmol/L', '5.0')])])

    await expect(
      HealthReportService.compareForUser('user-1', { leftReportId: 'left', rightReportId: 'other-users-report' })
    ).rejects.toThrow('体检报告不存在')
  })

  it('rejects comparing reports of different persons', async () => {
    db.findMany.mockResolvedValue([
      report('left', 'person-1', [metric('mmol/L', '5.0')]),
      report('right', 'person-2', [metric('mmol/L', '5.6')]),
    ])

    await expect(
      HealthReportService.compareForUser('user-1', { leftReportId: 'left', rightReportId: 'right' })
    ).rejects.toThrow('只能比较同一人员的体检报告')
  })
})
