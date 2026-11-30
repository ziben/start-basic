import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  userFindMany: vi.fn(),
  userUpdate: vi.fn(),
  userUpdateMany: vi.fn(),
  userDelete: vi.fn(),
  userDeleteMany: vi.fn(),
  sessionDeleteMany: vi.fn(),
  accountDeleteMany: vi.fn(),
  memberDeleteMany: vi.fn(),
  authCreateUser: vi.fn(),
}))

vi.mock('@/shared/lib/db', () => ({
  default: {
    user: {
      findUnique: mocks.userFindUnique,
      findMany: mocks.userFindMany,
      update: mocks.userUpdate,
    },
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        user: {
          update: mocks.userUpdate,
          updateMany: mocks.userUpdateMany,
          delete: mocks.userDelete,
          deleteMany: mocks.userDeleteMany,
        },
        session: {
          deleteMany: mocks.sessionDeleteMany,
        },
        account: {
          deleteMany: mocks.accountDeleteMany,
        },
        member: {
          deleteMany: mocks.memberDeleteMany,
        },
      }),
  },
}))

vi.mock('~/modules/auth/shared/lib/auth', () => ({
  auth: {
    api: {
      createUser: mocks.authCreateUser,
    },
  },
}))

import { UserService } from './user.service'

const baseUser = {
  id: 'u1',
  name: 'Alice',
  email: 'alice@example.com',
  emailVerified: true,
  image: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  role: 'user',
  banned: false,
  banReason: null,
  banExpires: null,
  username: 'alice',
  displayUsername: 'Alice',
}

describe('UserService role hierarchy & ban revocation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('prevents non-superadmin admin from creating or escalating to superadmin', async () => {
    await expect(
      UserService.create(
        { email: 's@example.com', password: 'password123', name: 'S', role: 'superadmin' },
        undefined,
        'admin'
      )
    ).rejects.toThrow('仅超级管理员可管理超级管理员账号或分配 superadmin 角色')

    mocks.userFindUnique.mockResolvedValue({ ...baseUser, role: 'user' })
    await expect(UserService.update('u1', { role: 'superadmin' }, 'admin')).rejects.toThrow(
      '仅超级管理员可管理超级管理员账号或分配 superadmin 角色'
    )
    expect(mocks.authCreateUser).not.toHaveBeenCalled()
    expect(mocks.userUpdate).not.toHaveBeenCalled()
  })

  it('prevents non-superadmin admin from modifying, deleting, or banning superadmin targets', async () => {
    mocks.userFindUnique.mockResolvedValue({ ...baseUser, id: 'sa1', role: 'superadmin' })
    await expect(UserService.update('sa1', { banned: true }, 'admin')).rejects.toThrow(
      '仅超级管理员可管理超级管理员账号或分配 superadmin 角色'
    )
    await expect(UserService.delete('sa1', 'admin')).rejects.toThrow(
      '仅超级管理员可管理超级管理员账号或分配 superadmin 角色'
    )

    mocks.userFindMany.mockResolvedValue([{ role: 'superadmin' }])
    await expect(UserService.bulkBan(['sa1'], true, 'spam', undefined, 'admin')).rejects.toThrow(
      '仅超级管理员可管理超级管理员账号或分配 superadmin 角色'
    )
    await expect(UserService.bulkDelete(['sa1'], 'admin')).rejects.toThrow(
      '仅超级管理员可管理超级管理员账号或分配 superadmin 角色'
    )
  })

  it('allows superadmin to manage superadmin accounts', async () => {
    mocks.userFindUnique.mockResolvedValue({ ...baseUser, id: 'sa1', role: 'superadmin' })
    mocks.userUpdate.mockResolvedValue({ ...baseUser, id: 'sa1', role: 'superadmin', name: 'Updated' })

    const updated = await UserService.update('sa1', { name: 'Updated' }, 'superadmin')
    expect(updated.name).toBe('Updated')
  })

  it('revokes all active sessions when banning via update or bulkBan', async () => {
    mocks.userFindUnique.mockResolvedValue({ ...baseUser, id: 'u1', role: 'user' })
    mocks.userUpdate.mockResolvedValue({ ...baseUser, id: 'u1', banned: true })

    await UserService.update('u1', { banned: true }, 'admin')
    expect(mocks.sessionDeleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } })

    vi.clearAllMocks()
    mocks.userFindMany.mockResolvedValue([{ role: 'user' }])
    mocks.userUpdateMany.mockResolvedValue({ count: 2 })

    await UserService.bulkBan(['u1', 'u2'], true, 'abuse', undefined, 'admin')
    expect(mocks.sessionDeleteMany).toHaveBeenCalledWith({ where: { userId: { in: ['u1', 'u2'] } } })
  })
})
