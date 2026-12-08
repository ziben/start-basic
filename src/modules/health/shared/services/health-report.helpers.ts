import type { Prisma } from '~/generated/prisma/client'
import {
  resolveCatalogTarget,
  type ExistingCatalogEntry,
  type ResolvedCatalogTarget,
} from '../catalog/standard-metrics'
import type { ParsedHealthMetric } from '../ocr/parse-health-report-text'
import type {
  CompareMetricChangeStatus,
  CreateHealthReportInput,
  HealthMetricCatalogEntity,
  HealthReportFindingEntity,
  HealthReportListItem,
  HealthReportWithMetrics,
  PreviousReportSummary,
} from './health-report.types'

export const DEFAULT_PAGE = 1
export const DEFAULT_PAGE_SIZE = 10
export const MAX_PAGE_SIZE = 50
export const ABNORMAL_FLAGS: Array<'LOW' | 'HIGH' | 'ABNORMAL'> = ['LOW', 'HIGH', 'ABNORMAL']
export const ABNORMAL_FLAG_SET = new Set<string>(ABNORMAL_FLAGS)

export function resolveChangeStatus(
  leftMetric: { flag: string } | undefined,
  rightMetric: { flag: string } | undefined
): CompareMetricChangeStatus {
  if (!leftMetric || !rightMetric) return 'MISSING_SIDE'

  const leftAbnormal = ABNORMAL_FLAG_SET.has(leftMetric.flag)
  const rightAbnormal = ABNORMAL_FLAG_SET.has(rightMetric.flag)

  if (!leftAbnormal && rightAbnormal) return 'NEW_ABNORMAL'
  if (leftAbnormal && rightAbnormal) return 'PERSISTENT_ABNORMAL'
  if (leftAbnormal && !rightAbnormal && rightMetric.flag === 'NORMAL') return 'RESOLVED'
  if (!leftAbnormal && !rightAbnormal && leftMetric.flag === 'NORMAL' && rightMetric.flag === 'NORMAL') {
    return 'STABLE_NORMAL'
  }
  return 'UNKNOWN'
}

export function buildReportData(
  userId: string,
  input: CreateHealthReportInput,
  ocrText: string,
  sourceFileName?: string
): Prisma.HealthReportCreateInput {
  return {
    user: { connect: { id: userId } },
    person: { connect: { id: input.personId } },
    title: input.title.trim(),
    examDate: parseExamDate(input.examDate),
    ...(input.institution?.trim() ? { institution: input.institution.trim() } : {}),
    ...(input.reportType ? { reportType: input.reportType } : {}),
    ...(input.summaryText?.trim() ? { summaryText: input.summaryText.trim() } : {}),
    sourceFileName,
    ocrText,
    status: 'PARSED',
  }
}

export function normalizePage(page?: number): number {
  return Number.isInteger(page) && page && page > 0 ? page : DEFAULT_PAGE
}

export function normalizePageSize(pageSize?: number): number {
  if (!Number.isInteger(pageSize) || !pageSize || pageSize < 1) return DEFAULT_PAGE_SIZE
  return Math.min(pageSize, MAX_PAGE_SIZE)
}

export function parseExamDate(examDate?: string): Date | undefined {
  if (!examDate) return undefined

  const parsed = new Date(examDate)
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('体检日期格式不正确')
  }

  return parsed
}

export function buildReportWhere(userId: string, filter: string, personId?: string): Prisma.HealthReportWhereInput {
  const q = filter.trim()
  return {
    userId,
    deletedAt: null,
    ...(personId ? { personId } : {}),
    ...(q ? { OR: [{ title: { contains: q } }, { sourceFileName: { contains: q } }] } : {}),
  }
}

export function toListItem(
  report: {
    id: string
    title: string
    examDate: Date | null
    institution?: string | null
    reportType?: string
    summaryText?: string | null
    sourceFileName: string | null
    person: { id: string; name: string } | null
    status: string
    createdAt: Date
    updatedAt: Date
    _count: { metrics: number }
  },
  abnormalCount: number
): HealthReportListItem {
  return {
    id: report.id,
    title: report.title,
    examDate: report.examDate,
    institution: report.institution ?? null,
    reportType: report.reportType ?? 'ANNUAL_EXAM',
    summaryText: report.summaryText ?? null,
    sourceFileName: report.sourceFileName,
    person: report.person,
    status: report.status,
    metricCount: report._count.metrics,
    abnormalCount,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  }
}

export function toMetricSide(
  metric:
    | {
        valueText: string
        numericValue: number | null
        unit: string | null
        flag: string
      }
    | undefined
) {
  if (!metric) return null
  return {
    valueText: metric.valueText,
    numericValue: metric.numericValue,
    unit: metric.unit,
    flag: metric.flag,
  }
}

export async function loadExistingCatalogs(tx: Prisma.TransactionClient): Promise<ExistingCatalogEntry[]> {
  if (typeof tx.healthMetricCatalog?.findMany !== 'function') {
    return []
  }

  return tx.healthMetricCatalog.findMany({
    select: {
      id: true,
      code: true,
      name: true,
      category: true,
      defaultUnit: true,
      aliases: true,
    },
  })
}

export async function upsertCatalog(
  tx: Prisma.TransactionClient,
  target: ResolvedCatalogTarget
): Promise<HealthMetricCatalogEntity> {
  return tx.healthMetricCatalog.upsert({
    where: { code: target.code },
    update: {},
    create: {
      code: target.code,
      name: target.name,
      category: target.category,
      defaultUnit: target.defaultUnit,
      aliases: target.aliases,
    },
  })
}

export async function createMetricRows(
  tx: Prisma.TransactionClient,
  reportId: string,
  metrics: ParsedHealthMetric[]
): Promise<void> {
  if (metrics.length === 0) return

  const existingCatalogs = await loadExistingCatalogs(tx)
  const catalogByCode = new Map<string, HealthMetricCatalogEntity>(
    existingCatalogs.map((entry) => [
      entry.code,
      {
        ...entry,
        aliases: Array.isArray(entry.aliases) ? entry.aliases : [],
      } as unknown as HealthMetricCatalogEntity,
    ])
  )
  const rows: Array<Prisma.HealthMetricResultCreateManyInput> = []

  for (const metric of metrics) {
    const target = resolveCatalogTarget(metric.rawName, existingCatalogs, metric.unit)
    let catalog = catalogByCode.get(target.code)
    if (!catalog) {
      catalog = await upsertCatalog(tx, target)
      catalogByCode.set(target.code, catalog)
    }

    rows.push({
      reportId,
      metricId: catalog.id,
      rawName: metric.rawName,
      valueText: metric.valueText,
      numericValue: metric.numericValue,
      unit: metric.unit,
      referenceRange: metric.referenceRange,
      flag: metric.flag,
      rawLine: metric.rawLine,
      orderIndex: metric.orderIndex,
    })
  }

  await tx.healthMetricResult.createMany({ data: rows })
}

export async function getReportByIdForUser(
  reportId: string,
  userId: string,
  client: Pick<Prisma.TransactionClient, 'healthReport'>
): Promise<
  HealthReportWithMetrics & {
    findings: HealthReportFindingEntity[]
    previousReport: PreviousReportSummary | null
  }
> {
  const report = await client.healthReport.findFirst({
    where: { id: reportId, userId, deletedAt: null },
    include: {
      person: true,
      metrics: {
        orderBy: { orderIndex: 'asc' },
        include: { metric: true },
      },
      findings: {
        orderBy: { createdAt: 'asc' },
      },
    },
  })

  if (!report) {
    throw new Error('体检报告不存在')
  }

  let previousReport: PreviousReportSummary | null = null
  if (report.personId && typeof client.healthReport.findFirst === 'function') {
    const timeWhere: Prisma.HealthReportWhereInput = report.examDate
      ? {
          OR: [
            { examDate: { lt: report.examDate } },
            { examDate: null, createdAt: { lt: report.createdAt } },
          ],
        }
      : { createdAt: { lt: report.createdAt } }

    const prev = await client.healthReport.findFirst({
      where: {
        userId,
        personId: report.personId,
        deletedAt: null,
        id: { not: report.id },
        ...timeWhere,
      },
      orderBy: [{ examDate: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        title: true,
        examDate: true,
      },
    })
    previousReport = prev ?? null
  }

  const findings = Array.isArray((report as { findings?: HealthReportFindingEntity[] }).findings)
    ? ((report as { findings?: HealthReportFindingEntity[] }).findings as HealthReportFindingEntity[])
    : []

  return {
    ...report,
    findings,
    previousReport,
  }
}
