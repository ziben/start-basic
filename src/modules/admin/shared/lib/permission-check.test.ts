import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  hasPermission: vi.fn(),
  userHasPermission: vi.fn(),
}))

vi.mock('@/shared/lib/db', () => ({
  default: {
    user: {
      findUnique: mocks.findUnique,
    },
  },
}))

vi.mock('~/modules/auth/shared/lib/auth', () => ({
  auth: {
    api: {
      hasPermission: mocks.hasPermission,
      userHasPermission: mocks.userHasPermission,
    },
  },
}))

import { checkOrgPermission, requirePermission } from './permission-check'

describe('permission-check', () => {
  beforeEach(() => {
    mocks.findUnique.mockReset()
    mocks.hasPermission.mockReset()
    mocks.userHasPermission.mockReset()
  })

  it('returns false when organization hasPermission returns { success: false }', async () => {
    mocks.hasPermission.mockResolvedValue({ success: false, error: 'forbidden' })

    const allowed = await checkOrgPermission('user-1', 'org-1', 'member:update')

    expect(allowed).toBe(false)
    expect(mocks.hasPermission).toHaveBeenCalledWith({
      headers: undefined,
      body: {
        organizationId: 'org-1',
        permissions: { member: ['update'] },
      },
    })
  })

  it('returns true only when organization hasPermission succeeds', async () => {
    mocks.hasPermission.mockResolvedValue({ success: true })

    await expect(checkOrgPermission('user-1', 'org-1', 'member:update')).resolves.toBe(true)
  })

  it('does not treat substring roles such as org-admin or subadmin as admin bypass', async () => {
    mocks.findUnique.mockResolvedValue({ role: 'org-admin, subadmin' })
    mocks.userHasPermission.mockResolvedValue({ success: false })

    await expect(requirePermission('user-2', 'user:delete')).rejects.toThrow('权限不足：需要 user:delete 权限')
    expect(mocks.userHasPermission).toHaveBeenCalledWith({
      headers: undefined,
      body: {
        userId: 'user-2',
        permissions: { user: ['delete'] },
      },
    })
  })

  it('allows exact admin or superadmin tokens without calling granular check', async () => {
    mocks.findUnique.mockResolvedValue({ role: 'user, superadmin' })

    await expect(requirePermission('user-3', 'user:delete')).resolves.toBeUndefined()
    expect(mocks.userHasPermission).not.toHaveBeenCalled()
  })
})
