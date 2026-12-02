import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  healthPerson: { findFirst: vi.fn() },
  healthReport: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn(), delete: vi.fn() },
  healthMetricResult: { findFirst: vi.fn(), update: vi.fn() },
}))

vi.mock('@/shared/lib/db', () => ({ default: db }))

import { HealthReportService } from './health-report.service'

describe('HealthReportService CRUD, metric correction & trend', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('updates report metadata and deletes report after ownership checks', async () => {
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

    db.healthReport.findFirst.mockResolvedValueOnce({ id: 'rep-1' })
    db.healthReport.delete.mockResolvedValueOnce({ id: 'rep-1' })
    await expect(HealthReportService.deleteForUser('user-1', 'rep-1')).resolves.toEqual({
      deleted: true,
      id: 'rep-1',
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

  it('builds chronological metric trend options and points for a person', async () => {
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
            valueText: '5.1',
            numericValue: 5.1,
            unit: 'mmol/L',
            referenceRange: '3.9-6.1',
            flag: 'NORMAL',
            metric: { code: 'glucose', name: '空腹血糖' },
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
            metric: { code: 'glucose', name: '空腹血糖' },
          },
        ],
      },
    ])

    const trend = await HealthReportService.getMetricTrendForUser('user-1', { personId: 'person-1' })

    expect(trend.selectedMetricCode).toBe('glucose')
    expect(trend.metrics).toEqual([{ code: 'glucose', name: '空腹血糖', unit: 'mmol/L', pointCount: 2 }])
    expect(trend.points).toHaveLength(2)
    expect(trend.points[1]).toMatchObject({ reportId: 'rep-2', numericValue: 6.4, flag: 'HIGH' })
  })
})
