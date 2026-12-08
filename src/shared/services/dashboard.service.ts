import { getDb } from '~/shared/lib/db'

export interface MonthlyActivityPoint {
  readonly monthKey: string
  readonly label: string
  readonly healthReports: number
  readonly questionActivity: number
  readonly total: number
}

export interface MainDashboardRecentReport {
  readonly id: string
  readonly title: string
  readonly examDate: string | null
  readonly createdAt: string
  readonly personName: string | null
  readonly metricCount: number
  readonly abnormalCount: number
}

export interface MainDashboardRecentActivity {
  readonly id: string
  readonly action: string
  readonly targetType: string
  readonly success: boolean
  readonly message: string | null
  readonly createdAt: string
}

export interface MainDashboardUpcomingFollowUp {
  readonly id: string
  readonly personId: string
  readonly personName: string
  readonly title: string
  readonly dueDate: string
  readonly isOverdue: boolean
  readonly daysUntilDue: number
}

export interface MainDashboardSummary {
  readonly generatedAt: string
  readonly health: {
    readonly personCount: number
    readonly reportCount: number
    readonly metricCount: number
    readonly abnormalMetricCount: number
  }
  readonly questionBank: {
    readonly bankCount: number
    readonly questionCount: number
    readonly paperCount: number
  }
  readonly monthlyActivity: MonthlyActivityPoint[]
  readonly recentReports: MainDashboardRecentReport[]
  readonly recentActivities: MainDashboardRecentActivity[]
  readonly upcomingFollowUps?: MainDashboardUpcomingFollowUp[]
}

export interface AdminTrafficBucket {
  readonly time: string
  readonly requests: number
  readonly latency: number
  readonly errors: number
}

export interface AdminRecentAuditLog {
  readonly id: string
  readonly action: string
  readonly targetType: string
  readonly user: string
  readonly success: boolean
  readonly message: string | null
  readonly createdAt: string
}

export interface AdminDashboardSummary {
  readonly generatedAt: string
  readonly users: {
    readonly total: number
    readonly newLast30Days: number
    readonly activeSessions: number
  }
  readonly traffic24h: {
    readonly requests: number
    readonly avgLatencyMs: number
    readonly p95LatencyMs: number
    readonly errorCount: number
    readonly availabilityPercent: number
    readonly buckets: AdminTrafficBucket[]
  }
  readonly business: {
    readonly paidOrdersCount: number
    readonly paidAmountFen: number
    readonly totalHealthReports: number
    readonly totalQuestionBanks: number
  }
  readonly recentLogs: AdminRecentAuditLog[]
}

const ABNORMAL_FLAGS = ['LOW', 'HIGH', 'ABNORMAL'] as const

export function buildMonthlyWindow(now: Date, months = 6): Array<{ key: string; label: string; start: Date }> {
  const result: Array<{ key: string; label: string; start: Date }> = []
  const baseYear = now.getUTCFullYear()
  const baseMonth = now.getUTCMonth()

  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const start = new Date(Date.UTC(baseYear, baseMonth - offset, 1, 0, 0, 0, 0))
    const key = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, '0')}`
    const label = `${start.getUTCMonth() + 1}月`
    result.push({ key, label, start })
  }

  return result
}

export function computePercentile(values: readonly number[], percentile: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((percentile / 100) * sorted.length) - 1))
  return Math.round(sorted[index] ?? 0)
}

export function buildTrafficBuckets(
  logs: ReadonlyArray<{ createdAt: Date; durationMs: number; status: number }>,
  now: Date
): AdminTrafficBucket[] {
  const startOfDay = new Date(now)
  startOfDay.setMinutes(0, 0, 0)
  startOfDay.setHours(startOfDay.getHours() - 21)

  const buckets = Array.from({ length: 8 }, (_, index) => {
    const slot = new Date(startOfDay.getTime() + index * 3 * 60 * 60 * 1000)
    const hour = String(slot.getHours()).padStart(2, '0')
    return {
      time: `${hour}:00`,
      slotStart: slot.getTime(),
      slotEnd: slot.getTime() + 3 * 60 * 60 * 1000,
      requests: 0,
      latencySum: 0,
      errors: 0,
    }
  })

  for (const log of logs) {
    const ts = log.createdAt.getTime()
    const bucket = buckets.find((entry) => ts >= entry.slotStart && ts < entry.slotEnd) ?? buckets[buckets.length - 1]
    if (!bucket) continue
    bucket.requests += 1
    bucket.latencySum += log.durationMs
    if (log.status >= 500) {
      bucket.errors += 1
    }
  }

  return buckets.map((bucket) => ({
    time: bucket.time,
    requests: bucket.requests,
    latency: bucket.requests > 0 ? Math.round(bucket.latencySum / bucket.requests) : 0,
    errors: bucket.errors,
  }))
}

type RawSqlDb = {
  $queryRaw: <T = unknown>(strings: TemplateStringsArray, ...values: unknown[]) => Promise<T>
}

function hasQueryRaw(db: unknown): boolean {
  return typeof (db as { $queryRaw?: unknown })?.$queryRaw === 'function'
}

export async function getMainDashboardSummary(userId: string): Promise<MainDashboardSummary> {
  const db = await getDb()
  const now = new Date()
  const months = buildMonthlyWindow(now, 6)
  const rangeStart = months[0]?.start ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1))

  const followUpHorizon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
  const rawDb = hasQueryRaw(db) ? (db as unknown as RawSqlDb) : null

  const [
    personCount,
    reportCount,
    metricCount,
    abnormalMetricCount,
    recentReportsRaw,
    bankCount,
    questionCount,
    paperCount,
    monthlyReportsAgg,
    monthlyPapersAgg,
    monthlyImportsAgg,
    recentAuditRows,
    upcomingFollowUpsRaw,
  ] = await Promise.all([
    db.healthPerson.count({ where: { ownerUserId: userId, deletedAt: null } }),
    db.healthReport.count({ where: { userId, deletedAt: null } }),
    db.healthMetricResult.count({ where: { report: { userId, deletedAt: null } } }),
    db.healthMetricResult.count({
      where: {
        report: { userId, deletedAt: null },
        flag: { in: [...ABNORMAL_FLAGS] },
      },
    }),
    db.healthReport.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: {
        id: true,
        title: true,
        examDate: true,
        createdAt: true,
        person: { select: { name: true } },
        _count: { select: { metrics: true } },
      },
    }),
    db.questionBank.count({ where: { ownerId: userId, archived: false } }),
    db.bankQuestion.count({ where: { bank: { ownerId: userId, archived: false } } }),
    db.questionPaper.count({ where: { ownerId: userId, archived: false } }),
    rawDb
      ? rawDb.$queryRaw<Array<{ key: string; count: number }>>`
          SELECT to_char("createdAt" AT TIME ZONE 'UTC', 'YYYY-MM') AS key, COUNT(*)::int AS count
          FROM "health_report"
          WHERE "userId" = ${userId} AND "deletedAt" IS NULL AND "createdAt" >= ${rangeStart}
          GROUP BY 1
        `
      : db.healthReport.findMany({
          where: { userId, deletedAt: null, createdAt: { gte: rangeStart } },
          select: { createdAt: true },
        }),
    rawDb
      ? rawDb.$queryRaw<Array<{ key: string; count: number }>>`
          SELECT to_char("createdAt" AT TIME ZONE 'UTC', 'YYYY-MM') AS key, COUNT(*)::int AS count
          FROM "question_paper"
          WHERE "ownerId" = ${userId} AND "createdAt" >= ${rangeStart}
          GROUP BY 1
        `
      : db.questionPaper.findMany({
          where: { ownerId: userId, createdAt: { gte: rangeStart } },
          select: { createdAt: true },
        }),
    rawDb
      ? rawDb.$queryRaw<Array<{ key: string; count: number }>>`
          SELECT to_char("createdAt" AT TIME ZONE 'UTC', 'YYYY-MM') AS key, COUNT(*)::int AS count
          FROM "question_import_batch"
          WHERE "actorId" = ${userId} AND "createdAt" >= ${rangeStart}
          GROUP BY 1
        `
      : db.questionImportBatch.findMany({
          where: { actorId: userId, createdAt: { gte: rangeStart } },
          select: { createdAt: true },
        }),
    db.auditLog.findMany({
      where: { actorUserId: userId },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: {
        id: true,
        action: true,
        targetType: true,
        success: true,
        message: true,
        createdAt: true,
      },
    }),
    typeof (db as { healthFollowUp?: { findMany?: unknown } }).healthFollowUp?.findMany === 'function'
      ? db.healthFollowUp.findMany({
          where: {
            status: 'PENDING',
            dueDate: { lte: followUpHorizon },
            person: { ownerUserId: userId, deletedAt: null },
          },
          include: {
            person: { select: { name: true } },
          },
          orderBy: { dueDate: 'asc' },
          take: 6,
        })
      : Promise.resolve([]),
  ])

  const recentReportIds = recentReportsRaw.map((report) => report.id)
  const abnormalGrouped =
    recentReportIds.length > 0
      ? await db.healthMetricResult.groupBy({
          by: ['reportId'],
          where: {
            reportId: { in: recentReportIds },
            flag: { in: [...ABNORMAL_FLAGS] },
          },
          _count: { _all: true },
        })
      : []

  const abnormalByReportId = new Map(abnormalGrouped.map((row) => [row.reportId, row._count._all]))

  const monthMap = new Map(
    months.map((m) => [m.key, { monthKey: m.key, label: m.label, healthReports: 0, questionActivity: 0 }])
  )

  for (const row of monthlyReportsAgg) {
    if ('key' in row) {
      const entry = monthMap.get(row.key)
      if (entry) entry.healthReports += Number(row.count)
    } else {
      const key = `${row.createdAt.getUTCFullYear()}-${String(row.createdAt.getUTCMonth() + 1).padStart(2, '0')}`
      const entry = monthMap.get(key)
      if (entry) entry.healthReports += 1
    }
  }
  for (const row of [...monthlyPapersAgg, ...monthlyImportsAgg]) {
    if ('key' in row) {
      const entry = monthMap.get(row.key)
      if (entry) entry.questionActivity += Number(row.count)
    } else {
      const key = `${row.createdAt.getUTCFullYear()}-${String(row.createdAt.getUTCMonth() + 1).padStart(2, '0')}`
      const entry = monthMap.get(key)
      if (entry) entry.questionActivity += 1
    }
  }

  const dayMs = 24 * 60 * 60 * 1000
  const nowMs = now.getTime()

  return {
    generatedAt: now.toISOString(),
    health: {
      personCount,
      reportCount,
      metricCount,
      abnormalMetricCount,
    },
    questionBank: {
      bankCount,
      questionCount,
      paperCount,
    },
    monthlyActivity: [...monthMap.values()].map((item) => ({
      ...item,
      total: item.healthReports + item.questionActivity,
    })),
    recentReports: recentReportsRaw.map((report) => ({
      id: report.id,
      title: report.title,
      examDate: report.examDate ? report.examDate.toISOString() : null,
      createdAt: report.createdAt.toISOString(),
      personName: report.person?.name ?? null,
      metricCount: report._count.metrics,
      abnormalCount: abnormalByReportId.get(report.id) ?? 0,
    })),
    recentActivities: recentAuditRows.map((row) => ({
      id: row.id,
      action: row.action,
      targetType: row.targetType,
      success: row.success,
      message: row.message,
      createdAt: row.createdAt.toISOString(),
    })),
    upcomingFollowUps: upcomingFollowUpsRaw.map((item) => {
      const daysUntilDue = Math.ceil((item.dueDate.getTime() - nowMs) / dayMs)
      return {
        id: item.id,
        personId: item.personId,
        personName: item.person.name,
        title: item.title,
        dueDate: item.dueDate.toISOString(),
        isOverdue: daysUntilDue < 0,
        daysUntilDue,
      }
    }),
  }
}

export async function getAdminDashboardSummary(): Promise<AdminDashboardSummary> {
  const db = await getDb()
  const now = new Date()
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const rawDb = hasQueryRaw(db) ? (db as unknown as RawSqlDb) : null

  const bucketOrigin = new Date(now)
  bucketOrigin.setMinutes(0, 0, 0)
  bucketOrigin.setHours(bucketOrigin.getHours() - 21)

  const [
    totalUsers,
    newLast30Days,
    activeSessions,
    trafficSummaryOrLogs,
    trafficBucketRows,
    paidAggregate,
    totalHealthReports,
    totalQuestionBanks,
    recentAuditLogs,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
    db.session.count({ where: { expiresAt: { gt: now } } }),
    rawDb
      ? rawDb.$queryRaw<
          Array<{ requests: number; errorCount: number; avgLatencyMs: number; p95LatencyMs: number }>
        >`
          SELECT
            COUNT(*)::int AS requests,
            COALESCE(SUM(CASE WHEN "status" >= 500 THEN 1 ELSE 0 END), 0)::int AS "errorCount",
            COALESCE(ROUND(AVG("durationMs")), 0)::int AS "avgLatencyMs",
            COALESCE(ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY "durationMs")), 0)::int AS "p95LatencyMs"
          FROM "system_log"
          WHERE "createdAt" >= ${oneDayAgo}
        `
      : db.systemLog.findMany({
          where: { createdAt: { gte: oneDayAgo } },
          select: { createdAt: true, durationMs: true, status: true },
        }),
    rawDb
      ? rawDb.$queryRaw<
          Array<{ bucketIndex: number; requests: number; avgLatencyMs: number; errors: number }>
        >`
          SELECT
            LEAST(7, GREATEST(0, FLOOR(EXTRACT(EPOCH FROM ("createdAt" - ${bucketOrigin})) / 10800)::int)) AS "bucketIndex",
            COUNT(*)::int AS requests,
            COALESCE(ROUND(AVG("durationMs")), 0)::int AS "avgLatencyMs",
            COALESCE(SUM(CASE WHEN "status" >= 500 THEN 1 ELSE 0 END), 0)::int AS errors
          FROM "system_log"
          WHERE "createdAt" >= ${oneDayAgo}
          GROUP BY 1
        `
      : Promise.resolve(null),
    db.paymentOrder.aggregate({
      where: { status: 'SUCCESS' },
      _count: { _all: true },
      _sum: { amount: true },
    }),
    db.healthReport.count({ where: { deletedAt: null } }),
    db.questionBank.count({ where: { archived: false } }),
    db.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: {
        id: true,
        action: true,
        targetType: true,
        success: true,
        message: true,
        createdAt: true,
        actorUser: { select: { email: true, name: true } },
      },
    }),
  ])

  let requests: number
  let errorCount: number
  let avgLatencyMs: number
  let p95LatencyMs: number
  let buckets: AdminTrafficBucket[]

  if (rawDb && trafficBucketRows !== null) {
    const summaryRow = (
      trafficSummaryOrLogs as Array<{
        requests: number
        errorCount: number
        avgLatencyMs: number
        p95LatencyMs: number
      }>
    )[0]
    requests = Number(summaryRow?.requests ?? 0)
    errorCount = Number(summaryRow?.errorCount ?? 0)
    avgLatencyMs = Number(summaryRow?.avgLatencyMs ?? 0)
    p95LatencyMs = Number(summaryRow?.p95LatencyMs ?? 0)

    const byIndex = new Map(trafficBucketRows.map((row) => [Number(row.bucketIndex), row]))
    buckets = Array.from({ length: 8 }, (_, index) => {
      const slot = new Date(bucketOrigin.getTime() + index * 3 * 60 * 60 * 1000)
      const hour = String(slot.getHours()).padStart(2, '0')
      const hit = byIndex.get(index)
      return {
        time: `${hour}:00`,
        requests: Number(hit?.requests ?? 0),
        latency: Number(hit?.avgLatencyMs ?? 0),
        errors: Number(hit?.errors ?? 0),
      }
    })
  } else {
    const logs24h = trafficSummaryOrLogs as Array<{ createdAt: Date; durationMs: number; status: number }>
    const durations = logs24h.map((log) => log.durationMs)
    requests = logs24h.length
    errorCount = logs24h.filter((log) => log.status >= 500).length
    avgLatencyMs =
      requests > 0 ? Math.round(durations.reduce((acc, value) => acc + value, 0) / requests) : 0
    p95LatencyMs = computePercentile(durations, 95)
    buckets = buildTrafficBuckets(logs24h, now)
  }

  const availabilityPercent =
    requests > 0 ? Number((((requests - errorCount) / requests) * 100).toFixed(2)) : 100

  return {
    generatedAt: now.toISOString(),
    users: {
      total: totalUsers,
      newLast30Days,
      activeSessions,
    },
    traffic24h: {
      requests,
      avgLatencyMs,
      p95LatencyMs,
      errorCount,
      availabilityPercent,
      buckets,
    },
    business: {
      paidOrdersCount: paidAggregate._count._all,
      paidAmountFen: paidAggregate._sum.amount ?? 0,
      totalHealthReports,
      totalQuestionBanks,
    },
    recentLogs: recentAuditLogs.map((row) => ({
      id: row.id,
      action: row.action,
      targetType: row.targetType,
      user: row.actorUser?.email ?? row.actorUser?.name ?? 'system',
      success: row.success,
      message: row.message,
      createdAt: row.createdAt.toISOString(),
    })),
  }
}
