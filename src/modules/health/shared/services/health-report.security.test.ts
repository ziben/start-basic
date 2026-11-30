import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  personFindFirst: vi.fn(),
  reportCreate: vi.fn(),
  reportFindFirst: vi.fn(),
  catalogUpsert: vi.fn(),
  metricCreateMany: vi.fn(),
}))

vi.mock('@/shared/lib/db', () => ({
  default: {
    healthPerson: {
      findFirst: mocks.personFindFirst,
    },
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        healthPerson: {
          findFirst: mocks.personFindFirst,
        },
        healthReport: {
          create: mocks.reportCreate,
          findFirst: mocks.reportFindFirst,
        },
        healthMetricCatalog: {
          upsert: mocks.catalogUpsert,
        },
        healthMetricResult: {
          createMany: mocks.metricCreateMany,
        },
      }),
  },
}))

import { HealthReportService } from './health-report.service'

describe('HealthReportService security & batching', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('does not overwrite existing global metric catalog entries and batches metric inserts', async () => {
    mocks.personFindFirst.mockResolvedValue({ id: 'person-1' })
    mocks.reportCreate.mockResolvedValue({ id: 'report-1' })
    mocks.catalogUpsert.mockResolvedValue({ id: 'cat-1' })
    mocks.metricCreateMany.mockResolvedValue({ count: 2 })
    mocks.reportFindFirst.mockResolvedValue({
      id: 'report-1',
      title: '2026 体检',
      examDate: null,
      sourceType: 'MANUAL',
      sourceFileName: null,
      ocrText: '',
      status: 'READY',
      personId: 'person-1',
      person: { id: 'person-1', name: '张三', relation: 'SELF' },
      metrics: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    await HealthReportService.createFromManualText('user-1', {
      title: '2026 体检',
      personId: 'person-1',
      ocrText: '白细胞计数 5.2 10^9/L 3.5-9.5\n*** 10 mg/L 0-20',
    })

    expect(mocks.catalogUpsert).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        update: {},
      })
    )
    expect(mocks.catalogUpsert).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { code: expect.stringMatching(/^m_[a-f0-9]{12}$/) },
        update: {},
      })
    )
    expect(mocks.metricCreateMany).toHaveBeenCalledTimes(1)
    expect(mocks.metricCreateMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({ reportId: 'report-1', rawName: '白细胞计数' }),
        expect.objectContaining({ reportId: 'report-1', rawName: '***' }),
      ]),
    })
  })
})
