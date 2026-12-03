import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  healthPerson: { findFirst: vi.fn() },
  healthReport: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
  healthMetricCatalog: { findMany: vi.fn(), upsert: vi.fn() },
  healthMetricResult: {
    findFirst: vi.fn(),
    aggregate: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  $transaction: vi.fn(),
}))

vi.mock('@/shared/lib/db', () => ({ default: db }))

import { HealthReportService } from './health-report.service'

describe('HealthReportService CRUD, metric correction & trend', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    db.$transaction.mockImplementation(async (cb: (tx: typeof db) => Promise<unknown>) => cb(db))
  })

  it('updates report metadata, soft-deletes, and restores a report after ownership checks', async () => {
    db.healthReport.findFirst.mockResolvedValueOnce(null)
    await expect(HealthReportService.updateForUser('user-1', 'rep-x', { title: '新标题' })).rejects.toThrow(
      '体检报告不存在'
    )

    db.healthReport.findFirst.mockResolvedValueOnce({ id: 'rep-1' }).mockResolvedValueOnce({
      id: 'rep-1',
      title: '新标题',
      examDate: new Date('2026-10-01T00:00:00.000Z'),
      person: null,
      metrics: [],
    })
    db.healthReport.update.mockResolvedValueOnce({ id: 'rep-1' })

    const updated = await HealthReportService.updateForUser('user-1', 'rep-1', {
      title: ' 新标题 ',
      examDate: '2026-10-01',
    })
    expect(updated.title).toBe('新标题')
    expect(updated.previousReport).toBeNull()

    db.healthReport.findFirst.mockResolvedValueOnce({ id: 'rep-1' })
    db.healthReport.update.mockResolvedValueOnce({ id: 'rep-1' })
    await expect(HealthReportService.deleteForUser('user-1', 'rep-1')).resolves.toEqual({
      deleted: true,
      id: 'rep-1',
    })
    expect(db.healthReport.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: 'rep-1' },
        data: { deletedAt: expect.any(Date) },
      })
    )

    db.healthReport.findFirst.mockResolvedValueOnce({ id: 'rep-1', personId: null }).mockResolvedValueOnce({
      id: 'rep-1',
      title: '新标题',
      examDate: null,
      personId: null,
      person: null,
      metrics: [],
    })
    db.healthReport.update.mockResolvedValueOnce({ id: 'rep-1' })
    const restored = await HealthReportService.restoreForUser('user-1', 'rep-1')
    expect(restored.id).toBe('rep-1')
    expect(db.healthReport.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: 'rep-1' },
        data: { deletedAt: null },
      })
    )
  })

  it('includes previousReport summary when loading a report belonging to a person', async () => {
    db.healthReport.findFirst
      .mockResolvedValueOnce({
        id: 'rep-2',
        title: '2026 体检',
        personId: 'person-1',
        examDate: new Date('2026-06-01T00:00:00.000Z'),
        createdAt: new Date('2026-06-02T00:00:00.000Z'),
        person: { id: 'person-1', name: '本人' },
        metrics: [],
      })
      .mockResolvedValueOnce({
        id: 'rep-1',
        title: '2025 体检',
        examDate: new Date('2025-06-01T00:00:00.000Z'),
      })

    const detail = await HealthReportService.getByIdForUser('rep-2', 'user-1')
    expect(detail.previousReport).toEqual({
      id: 'rep-1',
      title: '2025 体检',
      examDate: new Date('2025-06-01T00:00:00.000Z'),
    })
  })

  it('adds and deletes a single metric inside a report', async () => {
    db.healthReport.findFirst.mockResolvedValueOnce({ id: 'rep-1' })
    db.healthMetricCatalog.findMany.mockResolvedValueOnce([])
    db.healthMetricCatalog.upsert.mockResolvedValueOnce({ id: 'cat-hba1c' })
    db.healthMetricResult.aggregate.mockResolvedValueOnce({ _max: { orderIndex: 4 } })
    db.healthMetricResult.create.mockResolvedValueOnce({
      id: 'm-new',
      rawName: '糖化血红蛋白',
      valueText: '6.8',
      numericValue: 6.8,
      unit: '%',
      referenceRange: '4.0-6.0',
      flag: 'HIGH',
      orderIndex: 5,
    })

    const added = await HealthReportService.addMetricForUser('user-1', 'rep-1', {
      rawName: '糖化血红蛋白',
      valueText: '6.8',
      unit: '%',
      referenceRange: '4.0-6.0',
    })
    expect(added).toMatchObject({ id: 'm-new', flag: 'HIGH', orderIndex: 5 })

    db.healthMetricResult.findFirst.mockResolvedValueOnce({ id: 'm-new' })
    db.healthMetricResult.delete.mockResolvedValueOnce({ id: 'm-new' })
    await expect(HealthReportService.deleteMetricForUser('user-1', 'rep-1', 'm-new')).resolves.toEqual({
      deleted: true,
      id: 'm-new',
    })
  })

  it('recomputes numericValue and infers flag when updating a metric', async () => {
    db.healthMetricResult.findFirst.mockResolvedValueOnce({
      id: 'm-1',
      valueText: '5.0',
      unit: 'mmol/L',
      referenceRange: '3.9-6.1',
      flag: 'NORMAL',
    })
    db.healthMetricResult.update.mockResolvedValueOnce({
      id: 'm-1',
      valueText: '7.2',
      numericValue: 7.2,
      unit: 'mmol/L',
      referenceRange: '3.9-6.1',
      flag: 'HIGH',
    })

    await HealthReportService.updateMetricForUser('user-1', 'rep-1', 'm-1', {
      valueText: '7.2',
    })

    expect(db.healthMetricResult.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          valueText: '7.2',
          numericValue: 7.2,
          flag: 'HIGH',
        }),
      })
    )
  })

  it('builds chronological metric trend with referenceBand and cross-unit normalization', async () => {
    db.healthPerson.findFirst.mockResolvedValueOnce({ id: 'person-1', name: '本人' })
    db.healthReport.findMany.mockResolvedValueOnce([
      {
        id: 'rep-1',
        title: '2025 体检',
        examDate: new Date('2025-05-01T00:00:00.000Z'),
        createdAt: new Date('2025-05-02T00:00:00.000Z'),
        metrics: [
          {
            rawName: '空腹血糖',
            valueText: '90.091',
            numericValue: 90.091,
            unit: 'mg/dL',
            referenceRange: '70-110',
            flag: 'NORMAL',
            metric: { code: 'fpg', name: '空腹血糖', category: '血糖代谢' },
          },
        ],
      },
      {
        id: 'rep-2',
        title: '2026 体检',
        examDate: new Date('2026-05-01T00:00:00.000Z'),
        createdAt: new Date('2026-05-02T00:00:00.000Z'),
        metrics: [
          {
            rawName: '空腹血糖',
            valueText: '6.4',
            numericValue: 6.4,
            unit: 'mmol/L',
            referenceRange: '3.9-6.1',
            flag: 'HIGH',
            metric: { code: 'fpg', name: '空腹血糖', category: '血糖代谢' },
          },
        ],
      },
    ])

    const trend = await HealthReportService.getMetricTrendForUser('user-1', { personId: 'person-1' })

    expect(trend.selectedMetricCode).toBe('fpg')
    expect(trend.targetUnit).toBe('mmol/L')
    expect(trend.referenceBand).toEqual({ min: 3.9, max: 6.1, unit: 'mmol/L' })
    expect(trend.metrics).toEqual([
      { code: 'fpg', name: '空腹血糖', category: '血糖代谢', unit: 'mg/dL', pointCount: 2 },
    ])
    expect(trend.points[0]).toMatchObject({
      reportId: 'rep-1',
      numericValue: 90.091,
      normalizedValue: 5,
      unitConverted: true,
    })
    expect(trend.points[1]).toMatchObject({
      reportId: 'rep-2',
      numericValue: 6.4,
      normalizedValue: 6.4,
      unitConverted: false,
      flag: 'HIGH',
    })
  })
})
