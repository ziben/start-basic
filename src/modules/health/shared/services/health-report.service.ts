import { createHash } from 'node:crypto'
import prisma from '@/shared/lib/db'
import type { Prisma } from '~/generated/prisma/client'
import { resolveHealthOcrProvider } from '../ocr/http-ocr-provider'
import { ManualTextOcrProvider } from '../ocr/manual-text-ocr-provider'
import {
  inferFlagFromRange,
  parseHealthReportText,
  parseHealthReportTextDetailed,
  parseNumericValue,
  type ParsedHealthMetric,
  type ParsedHealthMetricFlag,
  type SkippedLine,
} from '../ocr/parse-health-report-text'

export interface CreateHealthReportInput {
  readonly title: string
  readonly personId: string
  readonly examDate?: string
  readonly sourceFileName?: string
  readonly ocrText: string
}

export interface UpdateHealthReportInput {
  readonly title?: string
  readonly personId?: string | null
  readonly examDate?: string | null
}

export interface UpdateHealthMetricInput {
  readonly valueText?: string
  readonly unit?: string | null
  readonly referenceRange?: string | null
  readonly flag?: ParsedHealthMetricFlag
}

export interface ExtractHealthFileTextInput {
  readonly fileName: string
  readonly mimeType?: string
  readonly textContent?: string
  readonly fileBase64?: string
}

export interface PreviewHealthReportInput {
  readonly ocrText: string
  readonly sourceFileName?: string
  readonly personId?: string
  readonly examDate?: string
}

export interface HealthReportPreviewMetric {
  readonly rawLine: string
  readonly rawName: string
  readonly valueText: string
  readonly unit?: string
  readonly referenceRange?: string
  readonly flag: ParsedHealthMetricFlag
}

export interface HealthReportPreview {
  readonly metricCount: number
  readonly metrics: HealthReportPreviewMetric[]
  readonly skippedLines: SkippedLine[]
}

export interface ListHealthReportsInput {
  readonly page?: number
  readonly pageSize?: number
  readonly filter?: string
  readonly personId?: string
}

export interface HealthReportListItem {
  readonly id: string
  readonly title: string
  readonly examDate: Date | null
  readonly sourceFileName: string | null
  readonly person: { readonly id: string; readonly name: string } | null
  readonly status: string
  readonly metricCount: number
  readonly abnormalCount: number
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface CompareHealthReportsInput {
  readonly leftReportId: string
  readonly rightReportId: string
}

export interface HealthMetricTrendInput {
  readonly personId: string
  readonly metricCode?: string
}

export interface HealthMetricTrendOption {
  readonly code: string
  readonly name: string
  readonly unit: string | null
  readonly pointCount: number
}

export interface HealthMetricTrendPoint {
  readonly reportId: string
  readonly reportTitle: string
  readonly examDate: Date | null
  readonly dateLabel: string
  readonly valueText: string
  readonly numericValue: number | null
  readonly unit: string | null
  readonly referenceRange: string | null
  readonly flag: string
}

export interface HealthMetricTrendResult {
  readonly person: { readonly id: string; readonly name: string }
  readonly selectedMetricCode: string | null
  readonly metrics: HealthMetricTrendOption[]
  readonly points: HealthMetricTrendPoint[]
}

const defaultOcrProvider = new ManualTextOcrProvider()
const defaultPage = 1
const defaultPageSize = 10
const maxPageSize = 50
const ABNORMAL_FLAGS: Array<'LOW' | 'HIGH' | 'ABNORMAL'> = ['LOW', 'HIGH', 'ABNORMAL']

type HealthMetricCatalogEntity = Prisma.HealthMetricCatalogGetPayload<Record<string, never>>
type HealthReportWithMetrics = Prisma.HealthReportGetPayload<{
  include: {
    person: true
    metrics: {
      include: {
        metric: true
      }
    }
  }
}>

export const HealthReportService = {
  /** 入库前的纯解析预览：只读 OCR 文本，不做任何数据库读写 */
  async previewForUser(input: PreviewHealthReportInput): Promise<HealthReportPreview> {
    const ocrResult = await defaultOcrProvider.extractText({
      text: input.ocrText,
      sourceFileName: input.sourceFileName,
    })
    const { metrics, skippedLines } = parseHealthReportTextDetailed(ocrResult.text)

    return {
      metricCount: metrics.length,
      metrics: metrics.map((metric) => ({
        rawLine: metric.rawLine,
        rawName: metric.rawName,
        valueText: metric.valueText,
        unit: metric.unit,
        referenceRange: metric.referenceRange,
        flag: metric.flag,
      })),
      skippedLines,
    }
  },

  async extractTextFromFile(input: ExtractHealthFileTextInput) {
    if (input.textContent !== undefined) {
      return defaultOcrProvider.extractText({
        text: input.textContent,
        sourceFileName: input.fileName,
      })
    }

    const provider = resolveHealthOcrProvider({
      sourceFileName: input.fileName,
      mimeType: input.mimeType,
      fileBase64: input.fileBase64,
    })
    return provider.extractText({
      sourceFileName: input.fileName,
      mimeType: input.mimeType,
      fileBase64: input.fileBase64,
    })
  },

  async createFromManualText(userId: string, input: CreateHealthReportInput) {
    const ocrResult = await defaultOcrProvider.extractText({
      text: input.ocrText,
      sourceFileName: input.sourceFileName,
    })
    const metrics = parseHealthReportText(ocrResult.text)

    if (metrics.length === 0) {
      throw new Error('未能从 OCR 文本中解析出体检指标')
    }

    return prisma.$transaction(async (tx) => {
      const person = await tx.healthPerson.findFirst({
        where: { id: input.personId, ownerUserId: userId },
        select: { id: true },
      })
      if (!person) throw new Error('健康档案人员不存在')

      const report = await tx.healthReport.create({
        data: buildReportData(userId, input, ocrResult.text, ocrResult.sourceFileName),
      })

      await createMetricRows(tx, report.id, metrics)
      return getReportByIdForUser(report.id, userId, tx)
    })
  },

  async listForUser(userId: string, input: ListHealthReportsInput = {}) {
    const page = normalizePage(input.page)
    const pageSize = normalizePageSize(input.pageSize)
    const filter = input.filter ?? ''
    const where = buildReportWhere(userId, filter, input.personId)

    const [total, reports] = await Promise.all([
      prisma.healthReport.count({ where }),
      prisma.healthReport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          title: true,
          examDate: true,
          sourceFileName: true,
          person: { select: { id: true, name: true } },
          status: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { metrics: true } },
        },
      }),
    ])

    const reportIds = reports.map((report) => report.id)
    const abnormalByReportId = new Map<string, number>()
    if (reportIds.length > 0 && typeof prisma.healthMetricResult?.groupBy === 'function') {
      const grouped = await prisma.healthMetricResult.groupBy({
        by: ['reportId'],
        where: {
          reportId: { in: reportIds },
          flag: { in: ABNORMAL_FLAGS },
        },
        _count: { _all: true },
      })
      for (const row of grouped) {
        abnormalByReportId.set(row.reportId, row._count._all)
      }
    }

    return {
      items: reports.map((report) => toListItem(report, abnormalByReportId.get(report.id) ?? 0)),
      total,
      page,
      pageSize,
      pageCount: Math.ceil(total / pageSize),
    }
  },

  async getByIdForUser(reportId: string, userId: string) {
    return getReportByIdForUser(reportId, userId, prisma)
  },

  async updateForUser(userId: string, reportId: string, input: UpdateHealthReportInput) {
    const existing = await prisma.healthReport.findFirst({
      where: { id: reportId, userId },
      select: { id: true },
    })
    if (!existing) throw new Error('体检报告不存在')

    let nextTitle: string | undefined
    if (input.title !== undefined) {
      const trimmed = input.title.trim()
      if (!trimmed) throw new Error('报告标题不能为空')
      nextTitle = trimmed
    }

    if (input.personId !== undefined && input.personId !== null) {
      const person = await prisma.healthPerson.findFirst({
        where: { id: input.personId, ownerUserId: userId },
        select: { id: true },
      })
      if (!person) throw new Error('健康档案人员不存在')
    }

    const nextExamDate =
      input.examDate === undefined
        ? undefined
        : input.examDate === null || input.examDate === ''
          ? null
          : parseExamDate(input.examDate)

    await prisma.healthReport.update({
      where: { id: reportId },
      data: {
        ...(nextTitle !== undefined ? { title: nextTitle } : {}),
        ...(input.personId !== undefined ? { personId: input.personId } : {}),
        ...(nextExamDate !== undefined ? { examDate: nextExamDate } : {}),
      },
    })

    return getReportByIdForUser(reportId, userId, prisma)
  },

  async deleteForUser(userId: string, reportId: string) {
    const existing = await prisma.healthReport.findFirst({
      where: { id: reportId, userId },
      select: { id: true },
    })
    if (!existing) throw new Error('体检报告不存在')

    await prisma.healthReport.delete({ where: { id: reportId } })
    return { deleted: true, id: reportId }
  },

  async updateMetricForUser(userId: string, reportId: string, metricId: string, input: UpdateHealthMetricInput) {
    const existing = await prisma.healthMetricResult.findFirst({
      where: { id: metricId, reportId, report: { userId } },
      select: {
        id: true,
        valueText: true,
        unit: true,
        referenceRange: true,
        flag: true,
      },
    })
    if (!existing) throw new Error('体检指标不存在')

    const nextValueText = input.valueText !== undefined ? input.valueText.trim() : existing.valueText
    if (!nextValueText) throw new Error('指标结果不能为空')

    const nextNumericValue = parseNumericValue(nextValueText) ?? null
    const nextReferenceRange =
      input.referenceRange !== undefined ? input.referenceRange?.trim() || null : existing.referenceRange
    const nextUnit = input.unit !== undefined ? input.unit?.trim() || null : existing.unit

    let nextFlag: ParsedHealthMetricFlag = input.flag ?? (existing.flag as ParsedHealthMetricFlag)
    if (input.flag === undefined && (input.valueText !== undefined || input.referenceRange !== undefined)) {
      const inferred = inferFlagFromRange(nextNumericValue ?? undefined, nextReferenceRange ?? undefined)
      if (inferred !== 'UNKNOWN') {
        nextFlag = inferred
      }
    }

    return prisma.healthMetricResult.update({
      where: { id: metricId },
      data: {
        valueText: nextValueText,
        numericValue: nextNumericValue,
        unit: nextUnit,
        referenceRange: nextReferenceRange,
        flag: nextFlag,
      },
      include: { metric: true },
    })
  },

  async compareForUser(userId: string, input: CompareHealthReportsInput) {
    const reports = await prisma.healthReport.findMany({
      where: { userId, id: { in: [input.leftReportId, input.rightReportId] } },
      include: {
        person: { select: { id: true, name: true } },
        metrics: { orderBy: { orderIndex: 'asc' }, include: { metric: true } },
      },
    })

    if (reports.length !== 2) throw new Error('体检报告不存在')
    const left = reports.find((report) => report.id === input.leftReportId)
    const right = reports.find((report) => report.id === input.rightReportId)
    if (!left || !right) throw new Error('体检报告不存在')
    if (!left.personId || left.personId !== right.personId) {
      throw new Error('只能比较同一人员的体检报告')
    }

    const codes = new Set([...left.metrics, ...right.metrics].map((metric) => metric.metric?.code ?? metric.rawName))
    const leftByCode = new Map(left.metrics.map((metric) => [metric.metric?.code ?? metric.rawName, metric]))
    const rightByCode = new Map(right.metrics.map((metric) => [metric.metric?.code ?? metric.rawName, metric]))

    return {
      person: left.person,
      leftReport: { id: left.id, title: left.title, examDate: left.examDate },
      rightReport: { id: right.id, title: right.title, examDate: right.examDate },
      metrics: [...codes].map((code) => {
        const leftMetric = leftByCode.get(code)
        const rightMetric = rightByCode.get(code)
        const comparable = compatibleUnits(leftMetric?.unit, rightMetric?.unit)
        const leftNum = leftMetric?.numericValue
        const rightNum = rightMetric?.numericValue
        const canDiff =
          comparable &&
          typeof leftNum === 'number' &&
          Number.isFinite(leftNum) &&
          typeof rightNum === 'number' &&
          Number.isFinite(rightNum)
        const delta = canDiff ? Number((rightNum - leftNum).toFixed(4)) : null
        const deltaPercent =
          canDiff && leftNum !== 0 ? Number((((rightNum - leftNum) / Math.abs(leftNum)) * 100).toFixed(2)) : null

        return {
          code,
          name:
            leftMetric?.metric?.name ??
            rightMetric?.metric?.name ??
            leftMetric?.rawName ??
            rightMetric?.rawName ??
            code,
          unit: leftMetric?.unit ?? rightMetric?.unit ?? null,
          comparable,
          delta,
          deltaPercent,
          left: toMetricSide(leftMetric),
          right: toMetricSide(rightMetric),
        }
      }),
    }
  },

  async getMetricTrendForUser(userId: string, input: HealthMetricTrendInput): Promise<HealthMetricTrendResult> {
    const person = await prisma.healthPerson.findFirst({
      where: { id: input.personId, ownerUserId: userId },
      select: { id: true, name: true },
    })
    if (!person) throw new Error('健康档案人员不存在')

    const reports = await prisma.healthReport.findMany({
      where: { userId, personId: input.personId },
      orderBy: [{ examDate: 'asc' }, { createdAt: 'asc' }],
      include: {
        metrics: {
          orderBy: { orderIndex: 'asc' },
          include: { metric: true },
        },
      },
    })

    const optionMap = new Map<
      string,
      { code: string; name: string; unit: string | null; pointCount: number; hasNumeric: boolean }
    >()

    for (const report of reports) {
      const seenInReport = new Set<string>()
      for (const metric of report.metrics) {
        const code = metric.metric?.code ?? metric.rawName
        const existing = optionMap.get(code)
        const hasNumeric = typeof metric.numericValue === 'number' && Number.isFinite(metric.numericValue)
        if (!existing) {
          optionMap.set(code, {
            code,
            name: metric.metric?.name ?? metric.rawName,
            unit: metric.unit ?? null,
            pointCount: 1,
            hasNumeric,
          })
          seenInReport.add(code)
        } else {
          if (!seenInReport.has(code)) {
            existing.pointCount += 1
            seenInReport.add(code)
          }
          if (hasNumeric) existing.hasNumeric = true
          if (!existing.unit && metric.unit) existing.unit = metric.unit
        }
      }
    }

    const options = [...optionMap.values()]
    const selectedMetricCode =
      input.metricCode && optionMap.has(input.metricCode)
        ? input.metricCode
        : (options.find((item) => item.hasNumeric)?.code ?? options[0]?.code ?? null)

    const points: HealthMetricTrendPoint[] = []
    if (selectedMetricCode) {
      for (const report of reports) {
        const matched = report.metrics.find((metric) => (metric.metric?.code ?? metric.rawName) === selectedMetricCode)
        if (!matched) continue
        const dateValue = report.examDate ?? report.createdAt
        points.push({
          reportId: report.id,
          reportTitle: report.title,
          examDate: report.examDate,
          dateLabel: new Date(dateValue).toLocaleDateString('zh-CN'),
          valueText: matched.valueText,
          numericValue: matched.numericValue,
          unit: matched.unit,
          referenceRange: matched.referenceRange,
          flag: matched.flag,
        })
      }
    }

    return {
      person,
      selectedMetricCode,
      metrics: options.map(({ code, name, unit, pointCount }) => ({ code, name, unit, pointCount })),
      points,
    }
  },
}

function buildReportData(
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
    sourceFileName,
    ocrText,
    status: 'PARSED',
  }
}

function normalizePage(page?: number): number {
  return Number.isInteger(page) && page && page > 0 ? page : defaultPage
}

function normalizePageSize(pageSize?: number): number {
  if (!Number.isInteger(pageSize) || !pageSize || pageSize < 1) return defaultPageSize
  return Math.min(pageSize, maxPageSize)
}

function parseExamDate(examDate?: string): Date | undefined {
  if (!examDate) return undefined

  const parsed = new Date(examDate)
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('体检日期格式不正确')
  }

  return parsed
}

function buildReportWhere(userId: string, filter: string, personId?: string): Prisma.HealthReportWhereInput {
  const q = filter.trim()
  return {
    userId,
    ...(personId ? { personId } : {}),
    ...(q ? { OR: [{ title: { contains: q } }, { sourceFileName: { contains: q } }] } : {}),
  }
}

function toListItem(
  report: {
    id: string
    title: string
    examDate: Date | null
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
    sourceFileName: report.sourceFileName,
    person: report.person,
    status: report.status,
    metricCount: report._count.metrics,
    abnormalCount,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  }
}

function toMetricSide(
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

function compatibleUnits(left: string | null | undefined, right: string | null | undefined): boolean {
  if (!left || !right) return !left && !right
  return left.replace(/\s+/g, '').toLowerCase() === right.replace(/\s+/g, '').toLowerCase()
}

async function createMetricRows(
  tx: Prisma.TransactionClient,
  reportId: string,
  metrics: ParsedHealthMetric[]
): Promise<void> {
  if (metrics.length === 0) return

  const catalogByCode = new Map<string, HealthMetricCatalogEntity>()
  const rows: Array<Prisma.HealthMetricResultCreateManyInput> = []

  for (const metric of metrics) {
    const code = metricCode(metric.rawName)
    let catalog = catalogByCode.get(code)
    if (!catalog) {
      catalog = await upsertCatalog(tx, metric, code)
      catalogByCode.set(code, catalog)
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

async function upsertCatalog(
  tx: Prisma.TransactionClient,
  metric: ParsedHealthMetric,
  code: string
): Promise<HealthMetricCatalogEntity> {
  return tx.healthMetricCatalog.upsert({
    where: { code },
    update: {},
    create: {
      code,
      name: metric.rawName,
      defaultUnit: metric.unit,
      aliases: [metric.rawName],
    },
  })
}

function metricCode(rawName: string): string {
  const normalized = rawName
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^\p{L}\p{N}_-]/gu, '')

  if (normalized.length > 0) {
    return normalized
  }

  return `m_${createHash('sha256').update(rawName.trim()).digest('hex').slice(0, 12)}`
}

async function getReportByIdForUser(
  reportId: string,
  userId: string,
  client: Pick<Prisma.TransactionClient, 'healthReport'>
): Promise<HealthReportWithMetrics> {
  const report = await client.healthReport.findFirst({
    where: { id: reportId, userId },
    include: {
      person: true,
      metrics: {
        orderBy: { orderIndex: 'asc' },
        include: { metric: true },
      },
    },
  })

  if (!report) {
    throw new Error('体检报告不存在')
  }

  return report
}
