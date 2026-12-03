import { beforeEach, expect, it, vi } from 'vitest'
import { HealthPersonService } from './health-person.service'

const db = vi.hoisted(() => ({
  findMany: vi.fn().mockResolvedValue([]),
  findFirst: vi.fn(),
  create: vi.fn().mockResolvedValue({
    id: 'person-1',
    name: '本人',
    gender: null,
    birthDate: null,
    relationLabel: null,
    note: null,
  }),
  update: vi.fn(),
}))

const mockPrisma = vi.hoisted(() => ({
  healthReport: { findMany: vi.fn().mockResolvedValue([]) },
  healthMetricResult: {
    groupBy: vi.fn().mockResolvedValue([]),
    findMany: vi.fn().mockResolvedValue([]),
    findFirst: vi.fn().mockResolvedValue(null),
  },
  healthMedication: { findMany: vi.fn().mockResolvedValue([]) },
  healthVitalLog: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn().mockResolvedValue(null) },
  healthFollowUp: { findMany: vi.fn().mockResolvedValue([]) },
}))

vi.mock('@/shared/lib/db', () => ({ default: { healthPerson: db, ...mockPrisma } }))

beforeEach(() => {
  vi.clearAllMocks()
})

it('lists only active persons owned by the current user', async () => {
  await HealthPersonService.listForUser('user-1')
  expect(db.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { ownerUserId: 'user-1', deletedAt: null } })
  )
})

it('trims the person name before creating', async () => {
  await HealthPersonService.createForUser('user-1', { name: ' 本人 ' })
  expect(db.create).toHaveBeenCalledWith(expect.objectContaining({ data: { ownerUserId: 'user-1', name: '本人' } }))
})

it('normalizes optional profile fields before creating', async () => {
  await HealthPersonService.createForUser('user-1', {
    name: ' 本人 ',
    gender: ' 女 ',
    birthDate: '1990-01-02',
    relationLabel: ' 配偶 ',
    note: ' 既往信息 ',
  })

  expect(db.create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: {
        ownerUserId: 'user-1',
        name: '本人',
        gender: '女',
        birthDate: new Date('1990-01-02T00:00:00.000Z'),
        relationLabel: '配偶',
        note: '既往信息',
      },
    })
  )
})

it('updates, soft-deletes, lists deleted, and restores a person after verifying ownership', async () => {
  db.findFirst.mockResolvedValueOnce(null)
  await expect(HealthPersonService.updateForUser('user-1', 'person-x', { name: '张三' })).rejects.toThrow(
    '健康档案人员不存在'
  )

  db.findFirst.mockResolvedValueOnce({ id: 'person-1' })
  db.update.mockResolvedValueOnce({
    id: 'person-1',
    name: '张三',
    gender: '男',
    birthDate: null,
    relationLabel: '本人',
    note: '更新备注',
    _count: { reports: 2 },
  })

  const updated = await HealthPersonService.updateForUser('user-1', 'person-1', {
    name: ' 张三 ',
    gender: ' 男 ',
    note: ' 更新备注 ',
  })
  expect(updated).toMatchObject({ id: 'person-1', name: '张三', reportCount: 2 })

  db.findFirst.mockResolvedValueOnce({ id: 'person-1' })
  db.update.mockResolvedValueOnce({ id: 'person-1' })
  await expect(HealthPersonService.deleteForUser('user-1', 'person-1')).resolves.toEqual({
    deleted: true,
    id: 'person-1',
  })
  expect(db.update).toHaveBeenLastCalledWith(
    expect.objectContaining({
      where: { id: 'person-1' },
      data: { deletedAt: expect.any(Date) },
    })
  )

  db.findMany.mockResolvedValueOnce([
    {
      id: 'person-1',
      name: '张三',
      relationLabel: '本人',
      deletedAt: new Date('2026-12-03T00:00:00.000Z'),
      _count: { reports: 2 },
    },
  ])
  const deletedList = await HealthPersonService.listDeletedForUser('user-1')
  expect(deletedList).toHaveLength(1)
  expect(deletedList[0]).toMatchObject({ id: 'person-1', name: '张三', reportCount: 2 })

  db.findFirst.mockResolvedValueOnce({ id: 'person-1' })
  db.update.mockResolvedValueOnce({
    id: 'person-1',
    name: '张三',
    gender: '男',
    birthDate: null,
    relationLabel: '本人',
    note: '更新备注',
    _count: { reports: 2 },
  })
  const restored = await HealthPersonService.restoreForUser('user-1', 'person-1')
  expect(restored).toMatchObject({ id: 'person-1', name: '张三', reportCount: 2 })
})

it('loads lean profile with latest vitals reversed and aggregated abnormal counts', async () => {
  db.findFirst.mockResolvedValueOnce({
    id: 'person-1',
    name: '父亲',
    gender: '男',
    birthDate: new Date('1960-01-01T00:00:00.000Z'),
    relationLabel: '父亲',
    heightCm: 170,
    bloodType: 'A',
    allergies: ['青霉素'],
    chronicConditions: ['高血压'],
    note: null,
    _count: { reports: 2 },
  })
  mockPrisma.healthReport.findMany.mockResolvedValueOnce([
    {
      id: 'rep-2',
      title: '2026 体检',
      examDate: new Date('2026-05-01T00:00:00.000Z'),
      institution: '协和',
      reportType: 'ANNUAL_EXAM',
      summaryText: null,
      createdAt: new Date('2026-05-01T00:00:00.000Z'),
      findings: [],
      _count: { metrics: 12, findings: 0 },
    },
    {
      id: 'rep-1',
      title: '2025 体检',
      examDate: new Date('2025-05-01T00:00:00.000Z'),
      institution: '协和',
      reportType: 'ANNUAL_EXAM',
      summaryText: null,
      createdAt: new Date('2025-05-01T00:00:00.000Z'),
      findings: [],
      _count: { metrics: 10, findings: 0 },
    },
  ])
  mockPrisma.healthVitalLog.findMany.mockResolvedValueOnce([
    { id: 'v-2', type: 'BLOOD_PRESSURE', measuredAt: new Date('2026-05-02T00:00:00.000Z'), valuePrimary: 132 },
    { id: 'v-1', type: 'BLOOD_PRESSURE', measuredAt: new Date('2026-05-01T00:00:00.000Z'), valuePrimary: 128 },
  ])
  mockPrisma.healthVitalLog.findFirst.mockResolvedValueOnce({ valuePrimary: 70 })
  mockPrisma.healthMetricResult.groupBy.mockResolvedValueOnce([{ reportId: 'rep-2', _count: { _all: 1 } }])
  mockPrisma.healthMetricResult.findMany.mockResolvedValueOnce([
    {
      id: 'm-1',
      reportId: 'rep-2',
      rawName: '空腹血糖',
      valueText: '6.8',
      unit: 'mmol/L',
      referenceRange: '3.9-6.1',
      flag: 'HIGH',
      metric: { category: '血糖代谢' },
    },
  ])

  const profile = await HealthPersonService.getProfileForUser('user-1', 'person-1')

  expect(mockPrisma.healthVitalLog.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ orderBy: { measuredAt: 'desc' }, take: 200 })
  )
  expect(profile.vitalLogs.map((v) => v.id)).toEqual(['v-1', 'v-2'])
  expect(profile.person.bmi).toBe(24.2)
  expect(profile.reports[0]).toMatchObject({ id: 'rep-2', metricCount: 12, abnormalCount: 1 })
  expect(profile.reports[1]).toMatchObject({ id: 'rep-1', metricCount: 10, abnormalCount: 0 })
  expect(profile.recentAbnormalHistory).toHaveLength(1)
  expect(mockPrisma.healthMetricResult.findFirst).not.toHaveBeenCalled()
})
