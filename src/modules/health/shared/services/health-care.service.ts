import prisma from '@/shared/lib/db'
import { appEventBus } from '~/modules/events'

export type HealthMedicationStatusType = 'ACTIVE' | 'PAUSED' | 'STOPPED'
export type HealthVitalTypeValue = 'BLOOD_PRESSURE' | 'BLOOD_GLUCOSE' | 'WEIGHT' | 'HEART_RATE' | 'SPO2'
export type HealthFollowUpStatusType = 'PENDING' | 'COMPLETED' | 'DISMISSED'

export interface CreateHealthMedicationInput {
  readonly personId: string
  readonly name: string
  readonly dosage?: string
  readonly frequency?: string
  readonly purpose?: string
  readonly startDate: string
  readonly endDate?: string
  readonly status?: HealthMedicationStatusType
  readonly note?: string
}

export interface UpdateHealthMedicationInput {
  readonly name?: string
  readonly dosage?: string | null
  readonly frequency?: string | null
  readonly purpose?: string | null
  readonly startDate?: string
  readonly endDate?: string | null
  readonly status?: HealthMedicationStatusType
  readonly note?: string | null
}

export interface CreateHealthVitalInput {
  readonly personId: string
  readonly type: HealthVitalTypeValue
  readonly measuredAt?: string
  readonly context?: string
  readonly valuePrimary: number
  readonly valueSecondary?: number
  readonly heartRate?: number
  readonly unit?: string
  readonly note?: string
}

export interface CreateHealthFollowUpInput {
  readonly personId: string
  readonly reportId?: string
  readonly findingId?: string
  readonly title: string
  readonly dueDate: string
  readonly note?: string
}

const DEFAULT_VITAL_UNITS: Record<HealthVitalTypeValue, string> = {
  BLOOD_PRESSURE: 'mmHg',
  BLOOD_GLUCOSE: 'mmol/L',
  WEIGHT: 'kg',
  HEART_RATE: '次/分',
  SPO2: '%',
}

async function assertPersonOwned(userId: string, personId: string): Promise<void> {
  const person = await prisma.healthPerson.findFirst({
    where: { id: personId, ownerUserId: userId, deletedAt: null },
    select: { id: true },
  })
  if (!person) {
    throw new Error('健康档案人员不存在')
  }
}

function parseDateValue(value: string, label: string): Date {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`${label}格式不正确`)
  }
  return parsed
}

function validateVitalValues(
  type: HealthVitalTypeValue,
  valuePrimary: number,
  valueSecondary: number | undefined,
  heartRate: number | undefined,
  unit: string
): void {
  if (!Number.isFinite(valuePrimary) || valuePrimary <= 0) {
    throw new Error('测量数值必须大于 0')
  }

  if (type === 'BLOOD_PRESSURE') {
    if (valueSecondary === undefined || !Number.isFinite(valueSecondary) || valueSecondary <= 0) {
      throw new Error('血压记录需同时填写收缩压和舒张压')
    }
    if (valuePrimary < 40 || valuePrimary > 300) {
      throw new Error('收缩压数值超出合理范围（40-300 mmHg）')
    }
    if (valueSecondary < 20 || valueSecondary > 200) {
      throw new Error('舒张压数值超出合理范围（20-200 mmHg）')
    }
    if (valuePrimary <= valueSecondary) {
      throw new Error('收缩压必须大于舒张压')
    }
    if (heartRate !== undefined && (!Number.isInteger(heartRate) || heartRate < 20 || heartRate > 250)) {
      throw new Error('脉搏数值超出合理范围（20-250 次/分）')
    }
    return
  }

  if (type === 'BLOOD_GLUCOSE') {
    const isMgDl = unit.toLowerCase().includes('mg')
    const [minVal, maxVal, unitHint] = isMgDl ? [10, 800, 'mg/dL'] : [0.5, 45, 'mmol/L']
    if (valuePrimary < minVal || valuePrimary > maxVal) {
      throw new Error(`血糖数值超出合理范围（${minVal}-${maxVal} ${unitHint}）`)
    }
    return
  }

  if (type === 'WEIGHT') {
    if (valuePrimary < 1 || valuePrimary > 400) {
      throw new Error('体重数值超出合理范围（1-400 kg）')
    }
    return
  }

  if (type === 'HEART_RATE') {
    if (valuePrimary < 20 || valuePrimary > 250) {
      throw new Error('心率数值超出合理范围（20-250 次/分）')
    }
    return
  }

  if (type === 'SPO2' && (valuePrimary < 50 || valuePrimary > 100)) {
    throw new Error('血氧饱和度应在 50%-100% 之间')
  }
}

export const HealthCareService = {
  // === 用药记录 ===
  async listMedicationsForUser(userId: string, personId: string) {
    await assertPersonOwned(userId, personId)
    return prisma.healthMedication.findMany({
      where: { personId },
      orderBy: [{ status: 'asc' }, { startDate: 'desc' }],
    })
  },

  async createMedicationForUser(userId: string, input: CreateHealthMedicationInput) {
    await assertPersonOwned(userId, input.personId)
    const name = input.name.trim()
    if (!name) throw new Error('药品名称不能为空')

    const startDate = parseDateValue(input.startDate, '开始日期')
    const endDate = input.endDate ? parseDateValue(input.endDate, '结束日期') : null

    return prisma.healthMedication.create({
      data: {
        personId: input.personId,
        name,
        dosage: input.dosage?.trim() || null,
        frequency: input.frequency?.trim() || null,
        purpose: input.purpose?.trim() || null,
        startDate,
        endDate,
        status: input.status ?? 'ACTIVE',
        note: input.note?.trim() || null,
      },
    })
  },

  async updateMedicationForUser(userId: string, medicationId: string, input: UpdateHealthMedicationInput) {
    const existing = await prisma.healthMedication.findFirst({
      where: { id: medicationId, person: { ownerUserId: userId, deletedAt: null } },
      select: { id: true },
    })
    if (!existing) throw new Error('用药记录不存在')

    let name: string | undefined
    if (input.name !== undefined) {
      const trimmed = input.name.trim()
      if (!trimmed) throw new Error('药品名称不能为空')
      name = trimmed
    }

    const startDate = input.startDate !== undefined ? parseDateValue(input.startDate, '开始日期') : undefined
    const endDate =
      input.endDate === undefined
        ? undefined
        : input.endDate === null || input.endDate === ''
          ? null
          : parseDateValue(input.endDate, '结束日期')

    return prisma.healthMedication.update({
      where: { id: medicationId },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(input.dosage !== undefined ? { dosage: input.dosage?.trim() || null } : {}),
        ...(input.frequency !== undefined ? { frequency: input.frequency?.trim() || null } : {}),
        ...(input.purpose !== undefined ? { purpose: input.purpose?.trim() || null } : {}),
        ...(startDate !== undefined ? { startDate } : {}),
        ...(endDate !== undefined ? { endDate } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.note !== undefined ? { note: input.note?.trim() || null } : {}),
      },
    })
  },

  async deleteMedicationForUser(userId: string, medicationId: string) {
    const existing = await prisma.healthMedication.findFirst({
      where: { id: medicationId, person: { ownerUserId: userId, deletedAt: null } },
      select: { id: true },
    })
    if (!existing) throw new Error('用药记录不存在')

    await prisma.healthMedication.delete({ where: { id: medicationId } })
    return { deleted: true, id: medicationId }
  },

  // === 日常体征自测 ===
  async listVitalsForUser(
    userId: string,
    input: { readonly personId: string; readonly type?: HealthVitalTypeValue; readonly days?: number }
  ) {
    await assertPersonOwned(userId, input.personId)
    const days = input.days && input.days > 0 ? Math.min(input.days, 365) : 180
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

    const rows = await prisma.healthVitalLog.findMany({
      where: {
        personId: input.personId,
        measuredAt: { gte: since },
        ...(input.type ? { type: input.type } : {}),
      },
      orderBy: { measuredAt: 'desc' },
      take: 200,
    })

    return rows.reverse()
  },

  async createVitalForUser(userId: string, input: CreateHealthVitalInput) {
    await assertPersonOwned(userId, input.personId)
    const unit = input.unit?.trim() || DEFAULT_VITAL_UNITS[input.type]
    validateVitalValues(input.type, input.valuePrimary, input.valueSecondary, input.heartRate, unit)

    const measuredAt = input.measuredAt ? parseDateValue(input.measuredAt, '测量时间') : new Date()

    const created = await prisma.healthVitalLog.create({
      data: {
        personId: input.personId,
        type: input.type,
        measuredAt,
        context: input.context?.trim() || null,
        valuePrimary: input.valuePrimary,
        valueSecondary:
          input.valueSecondary !== undefined && Number.isFinite(input.valueSecondary) ? input.valueSecondary : null,
        heartRate:
          input.heartRate !== undefined && Number.isInteger(input.heartRate) && input.heartRate > 0
            ? input.heartRate
            : null,
        unit,
        note: input.note?.trim() || null,
      },
    })

    return created
  },

  async deleteVitalForUser(userId: string, vitalId: string) {
    const existing = await prisma.healthVitalLog.findFirst({
      where: { id: vitalId, person: { ownerUserId: userId, deletedAt: null } },
      select: { id: true },
    })
    if (!existing) throw new Error('体征记录不存在')

    await prisma.healthVitalLog.delete({ where: { id: vitalId } })
    return { deleted: true, id: vitalId }
  },

  // === 复查与随访计划 ===
  async listFollowUpsForUser(userId: string, personId?: string) {
    if (personId) {
      await assertPersonOwned(userId, personId)
    }

    return prisma.healthFollowUp.findMany({
      where: {
        person: { ownerUserId: userId, deletedAt: null },
        ...(personId ? { personId } : {}),
      },
      include: {
        person: { select: { id: true, name: true } },
      },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
    })
  },

  async listUpcomingRemindersForUser(userId: string, withinDays = 30) {
    const horizon = new Date(Date.now() + withinDays * 24 * 60 * 60 * 1000)
    const rows = await prisma.healthFollowUp.findMany({
      where: {
        status: 'PENDING',
        dueDate: { lte: horizon },
        person: { ownerUserId: userId, deletedAt: null },
      },
      include: {
        person: { select: { id: true, name: true } },
      },
      orderBy: { dueDate: 'asc' },
      take: 10,
    })

    const nowMs = Date.now()
    const dayMs = 24 * 60 * 60 * 1000

    return rows.map((row) => {
      const diffDays = Math.ceil((row.dueDate.getTime() - nowMs) / dayMs)
      return {
        id: row.id,
        personId: row.personId,
        personName: row.person.name,
        title: row.title,
        dueDate: row.dueDate.toISOString(),
        isOverdue: diffDays < 0,
        daysUntilDue: diffDays,
      }
    })
  },

  async createFollowUpForUser(userId: string, input: CreateHealthFollowUpInput) {
    await assertPersonOwned(userId, input.personId)
    const title = input.title.trim()
    if (!title) throw new Error('复查计划标题不能为空')

    const dueDate = parseDateValue(input.dueDate, '复查日期')

    if (input.reportId) {
      const report = await prisma.healthReport.findFirst({
        where: { id: input.reportId, userId, deletedAt: null },
        select: { id: true },
      })
      if (!report) throw new Error('关联体检报告不存在')
    }

    if (input.findingId) {
      const finding = await prisma.healthReportFinding.findFirst({
        where: { id: input.findingId, report: { userId, deletedAt: null } },
        select: { id: true },
      })
      if (!finding) throw new Error('关联检查发现不存在')
    }

    return prisma.healthFollowUp.create({
      data: {
        personId: input.personId,
        reportId: input.reportId || null,
        findingId: input.findingId || null,
        title,
        dueDate,
        note: input.note?.trim() || null,
      },
    })
  },

  async updateFollowUpStatusForUser(
    userId: string,
    followUpId: string,
    input: { readonly status: HealthFollowUpStatusType; readonly completedReportId?: string | null }
  ) {
    const existing = await prisma.healthFollowUp.findFirst({
      where: { id: followUpId, person: { ownerUserId: userId, deletedAt: null } },
      select: { id: true },
    })
    if (!existing) throw new Error('复查计划不存在')

    if (input.completedReportId) {
      const report = await prisma.healthReport.findFirst({
        where: { id: input.completedReportId, userId, deletedAt: null },
        select: { id: true },
      })
      if (!report) throw new Error('关联完成报告不存在')
    }

    return prisma.healthFollowUp.update({
      where: { id: followUpId },
      data: {
        status: input.status,
        ...(input.completedReportId !== undefined ? { completedReportId: input.completedReportId || null } : {}),
      },
    })
  },

  async deleteFollowUpForUser(userId: string, followUpId: string) {
    const existing = await prisma.healthFollowUp.findFirst({
      where: { id: followUpId, person: { ownerUserId: userId, deletedAt: null } },
      select: { id: true },
    })
    if (!existing) throw new Error('复查计划不存在')

    await prisma.healthFollowUp.delete({ where: { id: followUpId } })
    return { deleted: true, id: followUpId }
  },
}

// Re-export bus reference check helper if needed
export { appEventBus }
