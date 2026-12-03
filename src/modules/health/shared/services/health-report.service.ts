import prisma from '@/shared/lib/db'
import type { Prisma } from '~/generated/prisma/client'
import { appEventBus } from '~/modules/events'
import {
  resolveCatalogTarget,
  type ExistingCatalogEntry,
  type ResolvedCatalogTarget,
} from '../catalog/standard-metrics'
import { convertMetricValue, normalizeUnitKey, parseReferenceRangeBounds } from '../catalog/unit-normalizer'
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

export type HealthReportTypeValue = 'ANNUAL_EXAM' | 'OUTPATIENT_LAB' | 'IMAGING'
export type HealthFindingSeverityValue = 'NORMAL' | 'WATCH' | 'FOLLOW_UP' | 'URGENT'

export interface CreateHealthReportInput {
  readonly title: string
  readonly personId: string
  readonly examDate?: string
  readonly institution?: string
  readonly reportType?: HealthReportTypeValue
  readonly summaryText?: string
  readonly sourceFileName?: string
  readonly ocrText: string
}

export interface UpdateHealthReportInput {
  readonly title?: string
  readonly personId?: string | null
  readonly examDate?: string | null
  readonly institution?: string | null
  readonly reportType?: HealthReportTypeValue
  readonly summaryText?: string | null
}

export interface AddHealthFindingInput {
  readonly bodyPart: string
  readonly title: string
  readonly detail: string
  readonly severity?: HealthFindingSeverityValue
  readonly followUpMonths?: number
}

export interface AddHealthMetricInput {
  readonly rawName: string
  readonly valueText: string
  readonly unit?: string | null
  readonly referenceRange?: string | null
  readonly flag?: ParsedHealthMetricFlag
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
  readonly institution: string | null
  readonly reportType: string
  readonly summaryText: string | null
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

export type CompareMetricChangeStatus =
  | 'NEW_ABNORMAL'
  | 'PERSISTENT_ABNORMAL'
  | 'RESOLVED'
  | 'STABLE_NORMAL'
  | 'MISSING_SIDE'
  | 'UNKNOWN'

export interface HealthMetricTrendInput {
  readonly personId: string
  readonly metricCode?: string
}

export interface HealthMetricTrendOption {
  readonly code: string
  readonly name: string
  readonly category: string | null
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
  readonly normalizedValue: number | null
  readonly unitConverted: boolean
  readonly unit: string | null
  readonly referenceRange: string | null
  readonly referenceMin: number | null
  readonly referenceMax: number | null
  readonly flag: string
}

export interface HealthMetricTrendReferenceBand {
  readonly min: number | null
  readonly max: number | null
  readonly unit: string | null
}

export interface HealthTrendMedicationEvent {
  readonly id: string
  readonly name: string
  readonly dosage: string | null
  readonly status: string
  readonly startDate: Date
  readonly endDate: Date | null
  readonly dateLabel: string
}

export interface HealthMetricTrendResult {
  readonly person: { readonly id: string; readonly name: string }
  readonly selectedMetricCode: string | null
  readonly targetUnit: string | null
  readonly referenceBand: HealthMetricTrendReferenceBand
  readonly metrics: HealthMetricTrendOption[]
  readonly points: HealthMetricTrendPoint[]
  readonly medicationEvents: HealthTrendMedicationEvent[]
}

const defaultOcrProvider = new ManualTextOcrProvider()
const defaultPage = 1
const defaultPageSize = 10
const maxPageSize = 50
const ABNORMAL_FLAGS: Array<'LOW' | 'HIGH' | 'ABNORMAL'> = ['LOW', 'HIGH', 'ABNORMAL']
const ABNORMAL_FLAG_SET = new Set<string>(ABNORMAL_FLAGS)

type HealthMetricCatalogEntity = Prisma.HealthMetricCatalogGetPayload<Record<string, never>>
type HealthReportFindingEntity = Prisma.HealthReportFindingGetPayload<Record<string, never>>
type HealthReportWithMetrics = Prisma.HealthReportGetPayload<{
  include: {
    person: true
    metrics: {
      include: {
        metric: true
      }
    }
  }
}> & { findings?: HealthReportFindingEntity[] }
type PreviousReportSummary = {
  readonly id: string
  readonly title: string
  readonly examDate: Date | null
}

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

    const createdReport = await prisma.$transaction(async (tx) => {
      const person = await tx.healthPerson.findFirst({
        where: { id: input.personId, ownerUserId: userId, deletedAt: null },
        select: { id: true },
      })
      if (!person) throw new Error('健康档案人员不存在')

      const report = await tx.healthReport.create({
        data: buildReportData(userId, input, ocrResult.text, ocrResult.sourceFileName),
      })

      await createMetricRows(tx, report.id, metrics)
      return getReportByIdForUser(report.id, userId, tx)
    })

    void appEventBus.emit('health.report.created', {
      reportId: createdReport.id,
      userId,
      title: createdReport.title,
      metricCount: metrics.length,
      createdAt: new Date(),
    })

    return createdReport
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
          institution: true,
          reportType: true,
          summaryText: true,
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

  async listDeletedForUser(userId: string) {
    const rows = await prisma.healthReport.findMany({
      where: { userId, deletedAt: { not: null } },
      orderBy: { deletedAt: 'desc' },
      select: {
        id: true,
        title: true,
        examDate: true,
        sourceFileName: true,
        deletedAt: true,
        person: { select: { id: true, name: true } },
        _count: { select: { metrics: true } },
      },
    })

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      examDate: row.examDate,
      sourceFileName: row.sourceFileName,
      deletedAt: row.deletedAt,
      person: row.person,
      metricCount: row._count.metrics,
    }))
  },

  async getByIdForUser(reportId: string, userId: string) {
    return getReportByIdForUser(reportId, userId, prisma)
  },

  async updateForUser(userId: string, reportId: string, input: UpdateHealthReportInput) {
    const existing = await prisma.healthReport.findFirst({
      where: { id: reportId, userId, deletedAt: null },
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
        where: { id: input.personId, ownerUserId: userId, deletedAt: null },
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
        ...(input.institution !== undefined ? { institution: input.institution?.trim() || null } : {}),
        ...(input.reportType !== undefined ? { reportType: input.reportType } : {}),
        ...(input.summaryText !== undefined ? { summaryText: input.summaryText?.trim() || null } : {}),
      },
    })

    return getReportByIdForUser(reportId, userId, prisma)
  },

  async deleteForUser(userId: string, reportId: string) {
    const existing = await prisma.healthReport.findFirst({
      where: { id: reportId, userId, deletedAt: null },
      select: { id: true, title: true },
    })
    if (!existing) throw new Error('体检报告不存在')

    const deletedAt = new Date()
    await prisma.healthReport.update({
      where: { id: reportId },
      data: { deletedAt },
    })

    void appEventBus.emit('health.report.deleted', {
      reportId,
      userId,
      title: existing.title ?? reportId,
      deletedAt,
    })

    return { deleted: true, id: reportId }
  },

  async restoreForUser(userId: string, reportId: string) {
    const existing = await prisma.healthReport.findFirst({
      where: { id: reportId, userId, deletedAt: { not: null } },
      select: { id: true, personId: true },
    })
    if (!existing) throw new Error('已删除的体检报告不存在')

    let clearPerson = false
    if (existing.personId && typeof prisma.healthPerson?.findFirst === 'function') {
      const activePerson = await prisma.healthPerson.findFirst({
        where: { id: existing.personId, ownerUserId: userId, deletedAt: null },
        select: { id: true },
      })
      clearPerson = !activePerson
    }

    await prisma.healthReport.update({
      where: { id: reportId },
      data: {
        deletedAt: null,
        ...(clearPerson ? { personId: null } : {}),
      },
    })

    return getReportByIdForUser(reportId, userId, prisma)
  },

  async addMetricForUser(userId: string, reportId: string, input: AddHealthMetricInput) {
    const rawName = input.rawName.trim()
    if (!rawName) throw new Error('指标名称不能为空')

    const valueText = input.valueText.trim()
    if (!valueText) throw new Error('指标结果不能为空')

    const unit = input.unit?.trim() || null
    const referenceRange = input.referenceRange?.trim() || null
    const numericValue = parseNumericValue(valueText) ?? null

    let flag: ParsedHealthMetricFlag = input.flag ?? 'UNKNOWN'
    if (flag === 'UNKNOWN') {
      const inferred = inferFlagFromRange(numericValue ?? undefined, referenceRange ?? undefined)
      if (inferred !== 'UNKNOWN') {
        flag = inferred
      }
    }

    return prisma.$transaction(async (tx) => {
      const report = await tx.healthReport.findFirst({
        where: { id: reportId, userId, deletedAt: null },
        select: { id: true },
      })
      if (!report) throw new Error('体检报告不存在')

      const existingCatalogs = await loadExistingCatalogs(tx)
      const target = resolveCatalogTarget(rawName, existingCatalogs, unit ?? undefined)
      const catalog = await upsertCatalog(tx, target)

      let nextOrderIndex = 0
      if (typeof tx.healthMetricResult.aggregate === 'function') {
        const agg = await tx.healthMetricResult.aggregate({
          where: { reportId },
          _max: { orderIndex: true },
        })
        nextOrderIndex = (agg._max.orderIndex ?? -1) + 1
      }

      const rawLine = [rawName, valueText, unit, referenceRange].filter(Boolean).join(' ')
      return tx.healthMetricResult.create({
        data: {
          reportId,
          metricId: catalog.id,
          rawName,
          valueText,
          numericValue,
          unit,
          referenceRange,
          flag,
          rawLine,
          orderIndex: nextOrderIndex,
        },
        include: { metric: true },
      })
    })
  },

  async addFindingForUser(userId: string, reportId: string, input: AddHealthFindingInput) {
    const bodyPart = input.bodyPart.trim()
    const title = input.title.trim()
    const detail = input.detail.trim()
    if (!bodyPart || !title || !detail) {
      throw new Error('检查部位、发现标题与描述均不能为空')
    }

    const report = await prisma.healthReport.findFirst({
      where: { id: reportId, userId, deletedAt: null },
      select: { id: true, personId: true },
    })
    if (!report) throw new Error('体检报告不存在')

    return prisma.healthReportFinding.create({
      data: {
        reportId,
        personId: report.personId,
        bodyPart,
        title,
        detail,
        severity: input.severity ?? 'WATCH',
        followUpMonths:
          input.followUpMonths !== undefined && Number.isInteger(input.followUpMonths) && input.followUpMonths > 0
            ? input.followUpMonths
            : null,
      },
    })
  },

  async deleteFindingForUser(userId: string, reportId: string, findingId: string) {
    const existing = await prisma.healthReportFinding.findFirst({
      where: { id: findingId, reportId, report: { userId, deletedAt: null } },
      select: { id: true },
    })
    if (!existing) throw new Error('检查发现不存在')

    await prisma.healthReportFinding.delete({ where: { id: findingId } })
    return { deleted: true, id: findingId }
  },

  async updateMetricForUser(userId: string, reportId: string, metricId: string, input: UpdateHealthMetricInput) {
    const existing = await prisma.healthMetricResult.findFirst({
      where: { id: metricId, reportId, report: { userId, deletedAt: null } },
      select: {
        id: true,
        rawName: true,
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

    const updated = await prisma.healthMetricResult.update({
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

    void appEventBus.emit('health.metric.updated', {
      reportId,
      metricId,
      userId,
      rawName: existing.rawName ?? metricId,
      previousValue: existing.valueText,
      nextValue: nextValueText,
      updatedAt: new Date(),
    })

    return updated
  },

  async deleteMetricForUser(userId: string, reportId: string, metricId: string) {
    const existing = await prisma.healthMetricResult.findFirst({
      where: { id: metricId, reportId, report: { userId, deletedAt: null } },
      select: { id: true },
    })
    if (!existing) throw new Error('体检指标不存在')

    await prisma.healthMetricResult.delete({ where: { id: metricId } })
    return { deleted: true, id: metricId }
  },

  async compareForUser(userId: string, input: CompareHealthReportsInput) {
    const reports = await prisma.healthReport.findMany({
      where: { userId, deletedAt: null, id: { in: [input.leftReportId, input.rightReportId] } },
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

    const comparedMetrics = [...codes].map((code) => {
      const leftMetric = leftByCode.get(code)
      const rightMetric = rightByCode.get(code)
      const leftUnit = leftMetric?.unit ?? null
      const rightUnit = rightMetric?.unit ?? null
      const leftNum = leftMetric?.numericValue
      const rightNum = rightMetric?.numericValue
      const hasLeftNum = typeof leftNum === 'number' && Number.isFinite(leftNum)
      const hasRightNum = typeof rightNum === 'number' && Number.isFinite(rightNum)

      let comparable = false
      let unitConverted = false
      let comparisonUnit: string | null = null
      let delta: number | null = null
      let deltaPercent: number | null = null

      if (leftMetric && rightMetric) {
        if (hasLeftNum && hasRightNum) {
          const conversion = convertMetricValue(rightNum, rightUnit, leftUnit, code)
          if (conversion) {
            comparable = true
            unitConverted = conversion.converted
            comparisonUnit = leftUnit ?? rightUnit ?? null
            delta = Number((conversion.value - leftNum).toFixed(4))
            deltaPercent =
              leftNum !== 0 ? Number((((conversion.value - leftNum) / Math.abs(leftNum)) * 100).toFixed(2)) : null
          }
        } else if ((!leftUnit && !rightUnit) || (leftUnit && rightUnit && normalizeUnitKey(leftUnit) === normalizeUnitKey(rightUnit))) {
          comparable = true
          comparisonUnit = leftUnit ?? rightUnit ?? null
        }
      }

      const changeStatus = resolveChangeStatus(leftMetric, rightMetric)

      return {
        code,
        name:
          leftMetric?.metric?.name ??
          rightMetric?.metric?.name ??
          leftMetric?.rawName ??
          rightMetric?.rawName ??
          code,
        category: leftMetric?.metric?.category ?? rightMetric?.metric?.category ?? null,
        unit: comparisonUnit ?? leftUnit ?? rightUnit ?? null,
        comparable,
        unitConverted,
        comparisonUnit,
        changeStatus,
        delta,
        deltaPercent,
        left: toMetricSide(leftMetric),
        right: toMetricSide(rightMetric),
      }
    })

    const summary = {
      total: comparedMetrics.length,
      newAbnormal: comparedMetrics.filter((item) => item.changeStatus === 'NEW_ABNORMAL').length,
      persistentAbnormal: comparedMetrics.filter((item) => item.changeStatus === 'PERSISTENT_ABNORMAL').length,
      resolved: comparedMetrics.filter((item) => item.changeStatus === 'RESOLVED').length,
      significantChange: comparedMetrics.filter(
        (item) => item.deltaPercent !== null && Math.abs(item.deltaPercent) >= 20
      ).length,
    }

    return {
      person: left.person,
      leftReport: { id: left.id, title: left.title, examDate: left.examDate },
      rightReport: { id: right.id, title: right.title, examDate: right.examDate },
      summary,
      metrics: comparedMetrics,
    }
  },

  async getMetricTrendForUser(userId: string, input: HealthMetricTrendInput): Promise<HealthMetricTrendResult> {
    const person = await prisma.healthPerson.findFirst({
      where: { id: input.personId, ownerUserId: userId, deletedAt: null },
      select: { id: true, name: true },
    })
    if (!person) throw new Error('健康档案人员不存在')

    const reports = await prisma.healthReport.findMany({
      where: { userId, personId: input.personId, deletedAt: null },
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
      { code: string; name: string; category: string | null; unit: string | null; pointCount: number; hasNumeric: boolean }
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
            category: metric.metric?.category ?? null,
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
          if (!existing.category && metric.metric?.category) existing.category = metric.metric.category
        }
      }
    }

    const options = [...optionMap.values()]
    const selectedMetricCode =
      input.metricCode && optionMap.has(input.metricCode)
        ? input.metricCode
        : (options.find((item) => item.hasNumeric)?.code ?? options[0]?.code ?? null)

    const matchedEntries: Array<{
      reportId: string
      reportTitle: string
      examDate: Date | null
      dateLabel: string
      metric: HealthReportWithMetrics['metrics'][number]
    }> = []

    if (selectedMetricCode) {
      for (const report of reports) {
        const matched = report.metrics.find((metric) => (metric.metric?.code ?? metric.rawName) === selectedMetricCode)
        if (!matched) continue
        const dateValue = report.examDate ?? report.createdAt
        matchedEntries.push({
          reportId: report.id,
          reportTitle: report.title,
          examDate: report.examDate,
          dateLabel: new Date(dateValue).toLocaleDateString('zh-CN'),
          metric: matched,
        })
      }
    }

    let targetUnit: string | null = null
    for (let i = matchedEntries.length - 1; i >= 0; i -= 1) {
      const candidateUnit = matchedEntries[i]?.metric.unit?.trim()
      if (candidateUnit) {
        targetUnit = candidateUnit
        break
      }
    }

    const points: HealthMetricTrendPoint[] = matchedEntries.map(({ reportId, reportTitle, examDate, dateLabel, metric }) => {
      const numericValue = metric.numericValue
      const hasNum = typeof numericValue === 'number' && Number.isFinite(numericValue)
      let normalizedValue: number | null = null
      let unitConverted = false

      if (hasNum) {
        if (targetUnit) {
          const conv = convertMetricValue(numericValue, metric.unit, targetUnit, selectedMetricCode ?? undefined)
          if (conv) {
            normalizedValue = conv.value
            unitConverted = conv.converted
          }
        } else {
          normalizedValue = numericValue
        }
      }

      const rawBounds = parseReferenceRangeBounds(metric.referenceRange)
      let referenceMin: number | null = rawBounds?.min ?? null
      let referenceMax: number | null = rawBounds?.max ?? null

      if (rawBounds && targetUnit && metric.unit && normalizeUnitKey(metric.unit) !== normalizeUnitKey(targetUnit)) {
        if (rawBounds.min !== null) {
          const convertedMin = convertMetricValue(rawBounds.min, metric.unit, targetUnit, selectedMetricCode ?? undefined)
          referenceMin = convertedMin ? convertedMin.value : null
        }
        if (rawBounds.max !== null) {
          const convertedMax = convertMetricValue(rawBounds.max, metric.unit, targetUnit, selectedMetricCode ?? undefined)
          referenceMax = convertedMax ? convertedMax.value : null
        }
      }

      return {
        reportId,
        reportTitle,
        examDate,
        dateLabel,
        valueText: metric.valueText,
        numericValue,
        normalizedValue,
        unitConverted,
        unit: metric.unit,
        referenceRange: metric.referenceRange,
        referenceMin,
        referenceMax,
        flag: metric.flag,
      }
    })

    let referenceBand: HealthMetricTrendReferenceBand = { min: null, max: null, unit: targetUnit }
    for (let i = points.length - 1; i >= 0; i -= 1) {
      const pt = points[i]
      if (pt && (pt.referenceMin !== null || pt.referenceMax !== null)) {
        referenceBand = {
          min: pt.referenceMin,
          max: pt.referenceMax,
          unit: targetUnit ?? pt.unit,
        }
        break
      }
    }

    const medications =
      typeof (prisma as { healthMedication?: { findMany?: unknown } }).healthMedication?.findMany === 'function'
        ? await prisma.healthMedication.findMany({
            where: { personId: input.personId },
            orderBy: { startDate: 'asc' },
          })
        : []

    return {
      person,
      selectedMetricCode,
      targetUnit,
      referenceBand,
      metrics: options.map(({ code, name, category, unit, pointCount }) => ({
        code,
        name,
        category,
        unit,
        pointCount,
      })),
      points,
      medicationEvents: medications.map((med) => ({
        id: med.id,
        name: med.name,
        dosage: med.dosage,
        status: med.status,
        startDate: med.startDate,
        endDate: med.endDate,
        dateLabel: new Date(med.startDate).toLocaleDateString('zh-CN'),
      })),
    }
  },
}

function resolveChangeStatus(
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
    ...(input.institution?.trim() ? { institution: input.institution.trim() } : {}),
    ...(input.reportType ? { reportType: input.reportType } : {}),
    ...(input.summaryText?.trim() ? { summaryText: input.summaryText.trim() } : {}),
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
    deletedAt: null,
    ...(personId ? { personId } : {}),
    ...(q ? { OR: [{ title: { contains: q } }, { sourceFileName: { contains: q } }] } : {}),
  }
}

function toListItem(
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

async function loadExistingCatalogs(tx: Prisma.TransactionClient): Promise<ExistingCatalogEntry[]> {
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

async function createMetricRows(
  tx: Prisma.TransactionClient,
  reportId: string,
  metrics: ParsedHealthMetric[]
): Promise<void> {
  if (metrics.length === 0) return

  const existingCatalogs = await loadExistingCatalogs(tx)
  const catalogByCode = new Map<string, HealthMetricCatalogEntity>()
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

async function upsertCatalog(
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

async function getReportByIdForUser(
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
