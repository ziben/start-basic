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
  delete: vi.fn(),
}))

vi.mock('@/shared/lib/db', () => ({ default: { healthPerson: db } }))

beforeEach(() => {
  vi.clearAllMocks()
})

it('lists only persons owned by the current user', async () => {
  await HealthPersonService.listForUser('user-1')
  expect(db.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { ownerUserId: 'user-1' } }))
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

it('updates and deletes a person only after verifying ownership', async () => {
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
  db.delete.mockResolvedValueOnce({ id: 'person-1' })
  await expect(HealthPersonService.deleteForUser('user-1', 'person-1')).resolves.toEqual({
    deleted: true,
    id: 'person-1',
  })
})
