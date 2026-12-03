import prisma from '@/shared/lib/db'
import type { Prisma } from '~/generated/prisma/client'

export interface CreateHealthPersonInput {
  readonly name: string
  readonly gender?: string
  readonly birthDate?: string
  readonly relationLabel?: string
  readonly heightCm?: number
  readonly bloodType?: string
  readonly allergies?: string[]
  readonly chronicConditions?: string[]
  readonly note?: string
}

export interface UpdateHealthPersonInput {
  readonly name?: string
  readonly gender?: string | null
  readonly birthDate?: string | null
  readonly relationLabel?: string | null
  readonly heightCm?: number | null
  readonly bloodType?: string | null
  readonly allergies?: string[] | null
  readonly chronicConditions?: string[] | null
  readonly note?: string | null
}

const personSelect = {
  id: true,
  name: true,
  gender: true,
  birthDate: true,
  relationLabel: true,
  heightCm: true,
  bloodType: true,
  allergies: true,
  chronicConditions: true,
  note: true,
  _count: { select: { reports: { where: { deletedAt: null } } } },
} as const

function extractStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
}

function normalizeTagList(values: readonly string[] | undefined): string[] {
  if (!values) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of values) {
    const trimmed = item.trim()
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    result.push(trimmed)
  }
  return result
}

function computeAgeYears(birthDate: Date | null): number | null {
  if (!birthDate) return null
  const now = new Date()
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear()
  const monthDiff = now.getUTCMonth() - birthDate.getUTCMonth()
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < birthDate.getUTCDate())) {
    age -= 1
  }
  return age >= 0 ? age : null
}

function toPersonDto(row: {
  id: string
  name: string
  gender: string | null
  birthDate: Date | null
  relationLabel: string | null
  heightCm?: number | null
  bloodType?: string | null
  allergies?: unknown
  chronicConditions?: unknown
  note: string | null
  _count?: { reports: number }
}) {
  return {
    id: row.id,
    name: row.name,
    gender: row.gender,
    birthDate: row.birthDate,
    relationLabel: row.relationLabel,
    heightCm: row.heightCm ?? null,
    bloodType: row.bloodType ?? null,
    allergies: extractStringArray(row.allergies),
    chronicConditions: extractStringArray(row.chronicConditions),
    note: row.note,
    reportCount: row._count?.reports ?? 0,
  }
}

export const HealthPersonService = {
  async listForUser(userId: string) {
    const rows = await prisma.healthPerson.findMany({
      where: { ownerUserId: userId, deletedAt: null },
      orderBy: [{ name: 'asc' }, { createdAt: 'asc' }],
      select: personSelect,
    })
    return rows.map(toPersonDto)
  },

  async listDeletedForUser(userId: string) {
    const rows = await prisma.healthPerson.findMany({
      where: { ownerUserId: userId, deletedAt: { not: null } },
      orderBy: { deletedAt: 'desc' },
      select: {
        id: true,
        name: true,
        relationLabel: true,
        deletedAt: true,
        _count: { select: { reports: { where: { deletedAt: null } } } },
      },
    })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      relationLabel: row.relationLabel,
      deletedAt: row.deletedAt,
      reportCount: row._count.reports,
    }))
  },

  async getProfileForUser(userId: string, personId: string) {
    const personRow = await prisma.healthPerson.findFirst({
      where: { id: personId, ownerUserId: userId, deletedAt: null },
      select: personSelect,
    })
    if (!personRow) {
      throw new Error('健康档案人员不存在')
    }

    const since180Days = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000)

    const [reports, medications, recentVitalRowsDesc, latestWeightVital, followUps] = await Promise.all([
      prisma.healthReport.findMany({
        where: { userId, personId, deletedAt: null },
        orderBy: [{ examDate: 'desc' }, { createdAt: 'desc' }],
        select: {
          id: true,
          title: true,
          examDate: true,
          institution: true,
          reportType: true,
          summaryText: true,
          createdAt: true,
          findings: {
            orderBy: { createdAt: 'asc' },
          },
          _count: {
            select: {
              metrics: true,
              findings: true,
            },
          },
        },
      }),
      prisma.healthMedication.findMany({
        where: { personId },
        orderBy: [{ status: 'asc' }, { startDate: 'desc' }],
      }),
      prisma.healthVitalLog.findMany({
        where: { personId, measuredAt: { gte: since180Days } },
        orderBy: { measuredAt: 'desc' },
        take: 200,
      }),
      prisma.healthVitalLog.findFirst({
        where: { personId, type: 'WEIGHT' },
        orderBy: { measuredAt: 'desc' },
        select: { valuePrimary: true },
      }),
      prisma.healthFollowUp.findMany({
        where: { personId },
        orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
      }),
    ])

    const vitalLogs = [...recentVitalRowsDesc].reverse()
    const reportIds = reports.map((r) => r.id)
    const recentReportIds = reports.slice(0, 3).map((r) => r.id)

    const [abnormalCounts, recentAbnormalRows, fallbackWeightMetric] = await Promise.all([
      reportIds.length > 0
        ? prisma.healthMetricResult.groupBy({
            by: ['reportId'],
            where: {
              reportId: { in: reportIds },
              flag: { in: ['LOW', 'HIGH', 'ABNORMAL'] },
            },
            _count: { _all: true },
          })
        : Promise.resolve([]),
      recentReportIds.length > 0
        ? prisma.healthMetricResult.findMany({
            where: {
              reportId: { in: recentReportIds },
              flag: { in: ['LOW', 'HIGH', 'ABNORMAL'] },
            },
            orderBy: { orderIndex: 'asc' },
            include: { metric: true },
          })
        : Promise.resolve([]),
      latestWeightVital === null && reportIds.length > 0
        ? prisma.healthMetricResult.findFirst({
            where: {
              report: { userId, personId, deletedAt: null },
              metric: { code: 'weight' },
              numericValue: { not: null },
            },
            orderBy: [{ report: { examDate: 'desc' } }, { report: { createdAt: 'desc' } }],
            select: { numericValue: true },
          })
        : Promise.resolve(null),
    ])

    type RecentAbnormalRow = (typeof recentAbnormalRows)[number]
    const abnormalCountMap = new Map(abnormalCounts.map((item) => [item.reportId, item._count._all]))
    const recentAbnormalsByReport = new Map<string, RecentAbnormalRow[]>()
    for (const metric of recentAbnormalRows) {
      const bucket = recentAbnormalsByReport.get(metric.reportId)
      if (bucket) {
        bucket.push(metric)
      } else {
        recentAbnormalsByReport.set(metric.reportId, [metric])
      }
    }

    const personDto = toPersonDto(personRow)
    const latestWeightKg = latestWeightVital?.valuePrimary ?? fallbackWeightMetric?.numericValue ?? null
    const bmi =
      personDto.heightCm && personDto.heightCm > 0 && latestWeightKg && latestWeightKg > 0
        ? Number((latestWeightKg / (personDto.heightCm / 100) ** 2).toFixed(1))
        : null

    const latestReport = reports[0]
    const latestAbnormalMetrics = latestReport
      ? (recentAbnormalsByReport.get(latestReport.id) ?? []).map((m) => ({
          id: m.id,
          reportId: latestReport.id,
          reportTitle: latestReport.title,
          rawName: m.rawName,
          category: m.metric?.category ?? null,
          valueText: m.valueText,
          unit: m.unit,
          referenceRange: m.referenceRange,
          flag: m.flag,
        }))
      : []

    const recentAbnormalHistory = reports
      .slice(0, 3)
      .map((report) => ({
        reportId: report.id,
        title: report.title,
        examDate: report.examDate,
        institution: report.institution,
        abnormalMetrics: (recentAbnormalsByReport.get(report.id) ?? []).map((m) => ({
          id: m.id,
          rawName: m.rawName,
          valueText: m.valueText,
          unit: m.unit,
          referenceRange: m.referenceRange,
          flag: m.flag,
        })),
      }))
      .filter((entry) => entry.abnormalMetrics.length > 0)

    const findings = reports.flatMap((report) =>
      report.findings.map((finding) => ({
        id: finding.id,
        reportId: report.id,
        reportTitle: report.title,
        examDate: report.examDate,
        bodyPart: finding.bodyPart,
        title: finding.title,
        detail: finding.detail,
        severity: finding.severity,
        followUpMonths: finding.followUpMonths,
        createdAt: finding.createdAt,
      }))
    )

    return {
      person: {
        ...personDto,
        ageYears: computeAgeYears(personDto.birthDate),
        latestWeightKg,
        bmi,
      },
      latestAbnormalMetrics,
      recentAbnormalHistory,
      reports: reports.map((report) => ({
        id: report.id,
        title: report.title,
        examDate: report.examDate,
        institution: report.institution,
        reportType: report.reportType,
        summaryText: report.summaryText,
        metricCount: report._count.metrics,
        abnormalCount: abnormalCountMap.get(report.id) ?? 0,
        findingCount: report._count.findings,
        createdAt: report.createdAt,
      })),
      findings,
      medications,
      vitalLogs,
      followUps,
    }
  },

  async createForUser(userId: string, input: CreateHealthPersonInput) {
    const name = input.name.trim()
    if (!name) throw new Error('健康档案人员姓名不能为空')

    const gender = input.gender?.trim()
    const relationLabel = input.relationLabel?.trim()
    const bloodType = input.bloodType?.trim()
    const note = input.note?.trim()
    const allergies = normalizeTagList(input.allergies)
    const chronicConditions = normalizeTagList(input.chronicConditions)

    const created = await prisma.healthPerson.create({
      data: {
        ownerUserId: userId,
        name,
        ...(gender ? { gender } : {}),
        ...(input.birthDate ? { birthDate: parseDateOnly(input.birthDate) } : {}),
        ...(relationLabel ? { relationLabel } : {}),
        ...(input.heightCm !== undefined && Number.isFinite(input.heightCm) ? { heightCm: input.heightCm } : {}),
        ...(bloodType ? { bloodType } : {}),
        ...(allergies.length > 0 ? { allergies: allergies as Prisma.InputJsonValue } : {}),
        ...(chronicConditions.length > 0
          ? { chronicConditions: chronicConditions as Prisma.InputJsonValue }
          : {}),
        ...(note ? { note } : {}),
      },
      select: {
        id: true,
        name: true,
        gender: true,
        birthDate: true,
        relationLabel: true,
        heightCm: true,
        bloodType: true,
        allergies: true,
        chronicConditions: true,
        note: true,
      },
    })

    return toPersonDto(created)
  },

  async updateForUser(userId: string, personId: string, input: UpdateHealthPersonInput) {
    const existing = await prisma.healthPerson.findFirst({
      where: { id: personId, ownerUserId: userId, deletedAt: null },
      select: { id: true },
    })
    if (!existing) {
      throw new Error('健康档案人员不存在')
    }

    let name: string | undefined
    if (input.name !== undefined) {
      const trimmed = input.name.trim()
      if (!trimmed) throw new Error('健康档案人员姓名不能为空')
      name = trimmed
    }

    const birthDate =
      input.birthDate === undefined
        ? undefined
        : input.birthDate === null || input.birthDate === ''
          ? null
          : parseDateOnly(input.birthDate)

    const allergies =
      input.allergies === undefined
        ? undefined
        : input.allergies === null
          ? []
          : normalizeTagList(input.allergies)

    const chronicConditions =
      input.chronicConditions === undefined
        ? undefined
        : input.chronicConditions === null
          ? []
          : normalizeTagList(input.chronicConditions)

    const updated = await prisma.healthPerson.update({
      where: { id: personId },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(input.gender !== undefined ? { gender: input.gender?.trim() || null } : {}),
        ...(birthDate !== undefined ? { birthDate } : {}),
        ...(input.relationLabel !== undefined
          ? { relationLabel: input.relationLabel?.trim() || null }
          : {}),
        ...(input.heightCm !== undefined ? { heightCm: input.heightCm } : {}),
        ...(input.bloodType !== undefined ? { bloodType: input.bloodType?.trim() || null } : {}),
        ...(allergies !== undefined ? { allergies: allergies as Prisma.InputJsonValue } : {}),
        ...(chronicConditions !== undefined
          ? { chronicConditions: chronicConditions as Prisma.InputJsonValue }
          : {}),
        ...(input.note !== undefined ? { note: input.note?.trim() || null } : {}),
      },
      select: personSelect,
    })

    return toPersonDto(updated)
  },

  async deleteForUser(userId: string, personId: string) {
    const existing = await prisma.healthPerson.findFirst({
      where: { id: personId, ownerUserId: userId, deletedAt: null },
      select: { id: true },
    })
    if (!existing) {
      throw new Error('健康档案人员不存在')
    }

    await prisma.healthPerson.update({
      where: { id: personId },
      data: { deletedAt: new Date() },
    })
    return { deleted: true, id: personId }
  },

  async restoreForUser(userId: string, personId: string) {
    const existing = await prisma.healthPerson.findFirst({
      where: { id: personId, ownerUserId: userId, deletedAt: { not: null } },
      select: { id: true },
    })
    if (!existing) {
      throw new Error('已删除的健康档案人员不存在')
    }

    const restored = await prisma.healthPerson.update({
      where: { id: personId },
      data: { deletedAt: null },
      select: personSelect,
    })
    return toPersonDto(restored)
  },
}

function parseDateOnly(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('出生日期格式不正确')
  }

  const parsed = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error('出生日期格式不正确')
  }
  return parsed
}
