import prisma from '@/shared/lib/db'
import { convertMetricValue, normalizeUnitKey, parseReferenceRangeBounds } from '../catalog/unit-normalizer'
import { resolveChangeStatus, toMetricSide } from './health-report.helpers'
import type {
  CompareHealthReportsInput,
  HealthMetricTrendInput,
  HealthMetricTrendPoint,
  HealthMetricTrendReferenceBand,
  HealthMetricTrendResult,
} from './health-report.types'

export async function compareHealthReportsForUser(userId: string, input: CompareHealthReportsInput) {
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
      } else if (
        (!leftUnit && !rightUnit) ||
        (leftUnit && rightUnit && normalizeUnitKey(leftUnit) === normalizeUnitKey(rightUnit))
      ) {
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
}

export async function getHealthMetricTrendForUser(
  userId: string,
  input: HealthMetricTrendInput
): Promise<HealthMetricTrendResult> {
  const person = await prisma.healthPerson.findFirst({
    where: { id: input.personId, ownerUserId: userId, deletedAt: null },
    select: { id: true, name: true },
  })
  if (!person) throw new Error('健康档案人员不存在')

  const reports = await prisma.healthReport.findMany({
    where: { userId, personId: input.personId, deletedAt: null },
    orderBy: [{ examDate: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      title: true,
      examDate: true,
      createdAt: true,
      metrics: {
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          rawName: true,
          valueText: true,
          numericValue: true,
          unit: true,
          referenceRange: true,
          flag: true,
          metric: {
            select: {
              code: true,
              name: true,
              category: true,
            },
          },
        },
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
    metric: (typeof reports)[number]['metrics'][number]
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

  const points: HealthMetricTrendPoint[] = matchedEntries.map(
    ({ reportId, reportTitle, examDate, dateLabel, metric }) => {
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
    }
  )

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
}
