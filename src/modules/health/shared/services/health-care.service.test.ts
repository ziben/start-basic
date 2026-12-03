import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  healthPerson: { findFirst: vi.fn() },
  healthReport: { findFirst: vi.fn() },
  healthReportFinding: { findFirst: vi.fn() },
  healthMedication: { findMany: vi.fn(), create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
  healthVitalLog: { findMany: vi.fn(), create: vi.fn(), findFirst: vi.fn(), delete: vi.fn() },
  healthFollowUp: { findMany: vi.fn(), create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
}))

vi.mock('@/shared/lib/db', () => ({ default: db }))

import { HealthCareService } from './health-care.service'

describe('HealthCareService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    db.healthPerson.findFirst.mockResolvedValue({ id: 'person-1' })
  })

  it('requires both systolic and diastolic values for blood pressure and assigns default units', async () => {
    await expect(
      HealthCareService.createVitalForUser('user-1', {
        personId: 'person-1',
        type: 'BLOOD_PRESSURE',
        valuePrimary: 125,
      })
    ).rejects.toThrow('血压记录需同时填写收缩压和舒张压')

    db.healthVitalLog.create.mockResolvedValueOnce({
      id: 'v-1',
      type: 'BLOOD_PRESSURE',
      valuePrimary: 125,
      valueSecondary: 82,
      unit: 'mmHg',
    })

    const created = await HealthCareService.createVitalForUser('user-1', {
      personId: 'person-1',
      type: 'BLOOD_PRESSURE',
      valuePrimary: 125,
      valueSecondary: 82,
    })

    expect(db.healthVitalLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ unit: 'mmHg', valuePrimary: 125, valueSecondary: 82 }),
      })
    )
    expect(created.id).toBe('v-1')
  })

  it('creates medications, follow-ups, and computes upcoming reminder days', async () => {
    db.healthMedication.create.mockResolvedValueOnce({ id: 'med-1', name: '氨氯地平' })
    await HealthCareService.createMedicationForUser('user-1', {
      personId: 'person-1',
      name: '氨氯地平',
      dosage: '5mg',
      startDate: '2026-01-01',
    })
    expect(db.healthMedication.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ personId: 'person-1', name: '氨氯地平', status: 'ACTIVE' }),
      })
    )

    const dueSoon = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
    db.healthFollowUp.findMany.mockResolvedValueOnce([
      {
        id: 'fu-1',
        personId: 'person-1',
        person: { name: '父亲' },
        title: '复查血压与肾功',
        dueDate: dueSoon,
      },
    ])

    const reminders = await HealthCareService.listUpcomingRemindersForUser('user-1', 30)
    expect(reminders).toHaveLength(1)
    expect(reminders[0]).toMatchObject({
      id: 'fu-1',
      personName: '父亲',
      isOverdue: false,
    })
  })

  it('queries latest 200 vitals in desc order and reverses back to chronological order', async () => {
    db.healthVitalLog.findMany.mockResolvedValueOnce([
      { id: 'v-2', measuredAt: new Date('2026-05-02T00:00:00Z'), valuePrimary: 130 },
      { id: 'v-1', measuredAt: new Date('2026-05-01T00:00:00Z'), valuePrimary: 125 },
    ])

    const logs = await HealthCareService.listVitalsForUser('user-1', { personId: 'person-1' })

    expect(db.healthVitalLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { measuredAt: 'desc' },
        take: 200,
      })
    )
    expect(logs.map((l) => l.id)).toEqual(['v-1', 'v-2'])
  })

  it('rejects physiologically invalid vital values', async () => {
    await expect(
      HealthCareService.createVitalForUser('user-1', {
        personId: 'person-1',
        type: 'BLOOD_PRESSURE',
        valuePrimary: 90,
        valueSecondary: 100,
      })
    ).rejects.toThrow('收缩压必须大于舒张压')

    await expect(
      HealthCareService.createVitalForUser('user-1', {
        personId: 'person-1',
        type: 'BLOOD_PRESSURE',
        valuePrimary: 120,
        valueSecondary: 80,
        heartRate: 300,
      })
    ).rejects.toThrow('脉搏数值超出合理范围')

    await expect(
      HealthCareService.createVitalForUser('user-1', {
        personId: 'person-1',
        type: 'SPO2',
        valuePrimary: 105,
      })
    ).rejects.toThrow('血氧饱和度应在 50%-100% 之间')

    await expect(
      HealthCareService.createVitalForUser('user-1', {
        personId: 'person-1',
        type: 'BLOOD_GLUCOSE',
        valuePrimary: 60,
      })
    ).rejects.toThrow('血糖数值超出合理范围')
  })
})
