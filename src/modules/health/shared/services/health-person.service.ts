import prisma from '@/shared/lib/db'

export interface CreateHealthPersonInput {
  readonly name: string
  readonly gender?: string
  readonly birthDate?: string
  readonly relationLabel?: string
  readonly note?: string
}

export interface UpdateHealthPersonInput {
  readonly name?: string
  readonly gender?: string | null
  readonly birthDate?: string | null
  readonly relationLabel?: string | null
  readonly note?: string | null
}

const personSelect = {
  id: true,
  name: true,
  gender: true,
  birthDate: true,
  relationLabel: true,
  note: true,
  _count: { select: { reports: true } },
} as const

function toPersonDto(row: {
  id: string
  name: string
  gender: string | null
  birthDate: Date | null
  relationLabel: string | null
  note: string | null
  _count?: { reports: number }
}) {
  return {
    id: row.id,
    name: row.name,
    gender: row.gender,
    birthDate: row.birthDate,
    relationLabel: row.relationLabel,
    note: row.note,
    reportCount: row._count?.reports ?? 0,
  }
}

export const HealthPersonService = {
  async listForUser(userId: string) {
    const rows = await prisma.healthPerson.findMany({
      where: { ownerUserId: userId },
      orderBy: [{ name: 'asc' }, { createdAt: 'asc' }],
      select: personSelect,
    })
    return rows.map(toPersonDto)
  },

  async createForUser(userId: string, input: CreateHealthPersonInput) {
    const name = input.name.trim()
    if (!name) throw new Error('健康档案人员姓名不能为空')

    const gender = input.gender?.trim()
    const relationLabel = input.relationLabel?.trim()
    const note = input.note?.trim()

    const created = await prisma.healthPerson.create({
      data: {
        ownerUserId: userId,
        name,
        ...(gender ? { gender } : {}),
        ...(input.birthDate ? { birthDate: parseDateOnly(input.birthDate) } : {}),
        ...(relationLabel ? { relationLabel } : {}),
        ...(note ? { note } : {}),
      },
      select: {
        id: true,
        name: true,
        gender: true,
        birthDate: true,
        relationLabel: true,
        note: true,
      },
    })

    return toPersonDto(created)
  },

  async updateForUser(userId: string, personId: string, input: UpdateHealthPersonInput) {
    const existing = await prisma.healthPerson.findFirst({
      where: { id: personId, ownerUserId: userId },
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

    const updated = await prisma.healthPerson.update({
      where: { id: personId },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(input.gender !== undefined ? { gender: input.gender?.trim() || null } : {}),
        ...(birthDate !== undefined ? { birthDate } : {}),
        ...(input.relationLabel !== undefined
          ? { relationLabel: input.relationLabel?.trim() || null }
          : {}),
        ...(input.note !== undefined ? { note: input.note?.trim() || null } : {}),
      },
      select: personSelect,
    })

    return toPersonDto(updated)
  },

  async deleteForUser(userId: string, personId: string) {
    const existing = await prisma.healthPerson.findFirst({
      where: { id: personId, ownerUserId: userId },
      select: { id: true },
    })
    if (!existing) {
      throw new Error('健康档案人员不存在')
    }

    await prisma.healthPerson.delete({ where: { id: personId } })
    return { deleted: true, id: personId }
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
