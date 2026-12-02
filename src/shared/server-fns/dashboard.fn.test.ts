import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockDb = vi.hoisted(() => ({
  healthPerson: { count: vi.fn() },
  healthReport: { count: vi.fn(), findMany: vi.fn() },
  healthMetricResult: { count: vi.fn(), groupBy: vi.fn() },
  questionBank: { count: vi.fn() },
  bankQuestion: { count: vi.fn() },
  questionPaper: { count: vi.fn(), findMany: vi.fn() },
  questionImportBatch: { findMany: vi.fn() },
  auditLog: { findMany: vi.fn() },
  user: { count: vi.fn() },
  session: { count: vi.fn() },
  systemLog: { findMany: vi.fn() },
  paymentOrder: { aggregate: vi.fn() },
}))

vi.mock('~/shared/lib/db', () => ({
  getDb: vi.fn().mockResolvedValue(mockDb),
}))

import {
  buildTrafficBuckets,
  computePercentile,
  getAdminDashboardSummary,
  getMainDashboardSummary,
} from '../services/dashboard.service'

describe('dashboard.service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('computes main dashboard counts, monthly series, and abnormal report counts', async () => {
    const now = new Date()
    mockDb.healthPerson.count.mockResolvedValue(3)
    mockDb.healthReport.count.mockResolvedValue(4)
    mockDb.healthMetricResult.count.mockResolvedValueOnce(25).mockResolvedValueOnce(5)
    mockDb.healthReport.findMany
      .mockResolvedValueOnce([
        {
          id: 'rep-1',
          title: '2026 年度体检',
          examDate: now,
          createdAt: now,
          person: { name: '张三' },
          _count: { metrics: 12 },
        },
      ])
      .mockResolvedValueOnce([{ createdAt: now }, { createdAt: now }])
    mockDb.questionBank.count.mockResolvedValue(2)
    mockDb.bankQuestion.count.mockResolvedValue(48)
    mockDb.questionPaper.count.mockResolvedValue(3)
    mockDb.questionPaper.findMany.mockResolvedValue([{ createdAt: now }])
    mockDb.questionImportBatch.findMany.mockResolvedValue([])
    mockDb.auditLog.findMany.mockResolvedValue([
      {
        id: 'log-1',
        action: 'health.report.created',
        targetType: 'HealthReport',
        success: true,
        message: '新增报告',
        createdAt: now,
      },
    ])
    mockDb.healthMetricResult.groupBy.mockResolvedValue([{ reportId: 'rep-1', _count: { _all: 2 } }])

    const summary = await getMainDashboardSummary('user-1')

    expect(summary.health).toEqual({
      personCount: 3,
      reportCount: 4,
      metricCount: 25,
      abnormalMetricCount: 5,
    })
    expect(summary.questionBank).toEqual({
      bankCount: 2,
      questionCount: 48,
      paperCount: 3,
    })
    expect(summary.monthlyActivity).toHaveLength(6)
    expect(summary.monthlyActivity[5]).toMatchObject({
      healthReports: 2,
      questionActivity: 1,
      total: 3,
    })
    expect(summary.recentReports[0]).toMatchObject({
      id: 'rep-1',
      personName: '张三',
      metricCount: 12,
      abnormalCount: 2,
    })
    expect(summary.recentActivities).toHaveLength(1)
  })

  it('computes admin dashboard metrics, p95 latency, availability, and traffic buckets', async () => {
    const now = new Date()
    mockDb.user.count.mockResolvedValueOnce(12).mockResolvedValueOnce(4)
    mockDb.session.count.mockResolvedValue(5)
    mockDb.systemLog.findMany.mockResolvedValue([
      { createdAt: now, durationMs: 20, status: 200 },
      { createdAt: now, durationMs: 40, status: 200 },
      { createdAt: now, durationMs: 120, status: 500 },
      { createdAt: now, durationMs: 60, status: 200 },
    ])
    mockDb.paymentOrder.aggregate.mockResolvedValue({
      _count: { _all: 3 },
      _sum: { amount: 29900 },
    })
    mockDb.healthReport.count.mockResolvedValue(9)
    mockDb.questionBank.count.mockResolvedValue(6)
    mockDb.auditLog.findMany.mockResolvedValue([
      {
        id: 'audit-1',
        action: 'UpdateSystemConfig',
        targetType: 'ServerFn',
        success: true,
        message: 'ok',
        createdAt: now,
        actorUser: { email: 'admin@example.com', name: 'Admin' },
      },
    ])

    const summary = await getAdminDashboardSummary()

    expect(summary.users).toEqual({ total: 12, newLast30Days: 4, activeSessions: 5 })
    expect(summary.traffic24h).toMatchObject({
      requests: 4,
      avgLatencyMs: 60,
      p95LatencyMs: 120,
      errorCount: 1,
      availabilityPercent: 75,
    })
    expect(summary.traffic24h.buckets).toHaveLength(8)
    expect(summary.business).toEqual({
      paidOrdersCount: 3,
      paidAmountFen: 29900,
      totalHealthReports: 9,
      totalQuestionBanks: 6,
    })
    expect(summary.recentLogs[0]?.user).toBe('admin@example.com')
  })

  it('handles empty latency sets and buckets deterministically', () => {
    expect(computePercentile([], 95)).toBe(0)
    expect(computePercentile([10, 50, 100], 95)).toBe(100)
    expect(buildTrafficBuckets([], new Date('2026-12-02T12:00:00Z'))).toHaveLength(8)
  })
})
