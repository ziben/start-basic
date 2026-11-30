import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn(),
}))

vi.mock('@/shared/lib/db', () => ({
  default: {
    department: {
      findUnique: mocks.findUnique,
      update: mocks.update,
    },
  },
}))

import { DepartmentService } from './department.service'

describe('DepartmentService update tree guards', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('rejects setting a department as its own parent', async () => {
    mocks.findUnique.mockResolvedValueOnce({
      id: 'd1',
      organizationId: 'org1',
      parentId: null,
      level: 1,
    })

    await expect(DepartmentService.update('d1', { parentId: 'd1' })).rejects.toThrow('不能将部门自身设为父部门')
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('rejects setting a parent from another organization', async () => {
    mocks.findUnique
      .mockResolvedValueOnce({ id: 'd1', organizationId: 'org1', parentId: null, level: 1 })
      .mockResolvedValueOnce({ id: 'd_other', organizationId: 'org2', parentId: null, level: 1 })

    await expect(DepartmentService.update('d1', { parentId: 'd_other' })).rejects.toThrow('父部门必须属于同一组织')
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('rejects indirect cycle when assigning a descendant as parent', async () => {
    mocks.findUnique
      .mockResolvedValueOnce({ id: 'd1', organizationId: 'org1', parentId: null, level: 1 })
      .mockResolvedValueOnce({ id: 'd3', organizationId: 'org1', parentId: 'd2', level: 3 })
      .mockResolvedValueOnce({ id: 'd2', organizationId: 'org1', parentId: 'd1', level: 2 })

    await expect(DepartmentService.update('d1', { parentId: 'd3' })).rejects.toThrow(
      '不能将子部门设为父部门（检测到循环引用）'
    )
    expect(mocks.update).not.toHaveBeenCalled()
  })
})
