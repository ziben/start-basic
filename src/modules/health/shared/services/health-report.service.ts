import prisma from '@/shared/lib/db'
import { appEventBus } from '~/modules/events'
import { resolveCatalogTarget } from '../catalog/standard-metrics'
import { resolveHealthOcrProvider } from '../ocr/http-ocr-provider'
import { ManualTextOcrProvider } from '../ocr/manual-text-ocr-provider'
import {
  inferFlagFromRange,
  parseHealthReportText,
  parseHealthReportTextDetailed,
  parseNumericValue,
  type ParsedHealthMetricFlag,
} from '../ocr/parse-health-report-text'
import { compareHealthReportsForUser, getHealthMetricTrendForUser } from './health-report-analytics.service'
import {
  ABNORMAL_FLAGS,
  buildReportData,
  buildReportWhere,
  createMetricRows,
  getReportByIdForUser,
  loadExistingCatalogs,
  normalizePage,
  normalizePageSize,
  parseExamDate,
  toListItem,
  upsertCatalog,
} from './health-report.helpers'
import type {
  AddHealthFindingInput,
  AddHealthMetricInput,
  CompareHealthReportsInput,
  CreateHealthReportInput,
  ExtractHealthFileTextInput,
  HealthMetricTrendInput,
  HealthMetricTrendResult,
  HealthReportPreview,
  ListHealthReportsInput,
  PreviewHealthReportInput,
  UpdateHealthMetricInput,
  UpdateHealthReportInput,
} from './health-report.types'

export * from './health-report.types'

const defaultOcrProvider = new ManualTextOcrProvider()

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
    return compareHealthReportsForUser(userId, input)
  },

  async getMetricTrendForUser(userId: string, input: HealthMetricTrendInput): Promise<HealthMetricTrendResult> {
    return getHealthMetricTrendForUser(userId, input)
  },
}
