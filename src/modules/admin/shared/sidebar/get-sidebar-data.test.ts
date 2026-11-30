import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  navGroupFindMany: vi.fn(),
  userFindUnique: vi.fn(),
  organizationFindMany: vi.fn(),
}))

vi.mock('@/shared/lib/db', () => ({
  default: {
    navGroup: {
      findMany: mocks.navGroupFindMany,
    },
    user: {
      findUnique: mocks.userFindUnique,
    },
    organization: {
      findMany: mocks.organizationFindMany,
    },
  },
}))

import { getSidebarData } from './server-utils'

describe('getSidebarData', () => {
  beforeEach(() => {
    mocks.navGroupFindMany.mockReset()
    mocks.userFindUnique.mockReset()
    mocks.organizationFindMany.mockReset()
  })

  it('does not query organizations when userId is undefined', async () => {
    mocks.navGroupFindMany.mockResolvedValue([
      {
        id: 'g-1',
        title: '概览',
        orderIndex: 1,
        navItems: [
          {
            id: 'i-1',
            title: '控制台',
            url: '/dashboard',
            icon: 'LayoutDashboard',
            badge: null,
            orderIndex: 1,
            children: [],
          },
        ],
        roleNavGroups: [],
        userRoleNavGroups: [],
      },
    ])

    await getSidebarData(undefined, 'public', 'APP')

    expect(mocks.organizationFindMany).not.toHaveBeenCalled()
    expect(mocks.userFindUnique).not.toHaveBeenCalled()
  })

  it('queries all userRoleNavGroups without visible=true filter and hides visible=false groups', async () => {
    mocks.navGroupFindMany.mockResolvedValue([
      {
        id: 'g-hidden',
        title: '隐藏分组',
        orderIndex: 1,
        navItems: [
          {
            id: 'i-1',
            title: '隐藏项',
            url: '/hidden',
            icon: 'Lock',
            badge: null,
            orderIndex: 1,
            children: [],
          },
        ],
        roleNavGroups: [],
        userRoleNavGroups: [{ userId: 'u-1', visible: false }],
      },
      {
        id: 'g-visible',
        title: '可见分组',
        orderIndex: 2,
        navItems: [
          {
            id: 'i-2',
            title: '控制台',
            url: '/dashboard',
            icon: 'LayoutDashboard',
            badge: null,
            orderIndex: 1,
            children: [],
          },
        ],
        roleNavGroups: [],
        userRoleNavGroups: [{ userId: 'u-1', visible: true }],
      },
    ])
    mocks.userFindUnique.mockResolvedValue({ id: 'u-1', role: 'user', name: 'Alice', email: 'a@b.com', image: null })
    mocks.organizationFindMany.mockResolvedValue([])

    const data = await getSidebarData('u-1', 'user', 'APP')

    expect(mocks.navGroupFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          userRoleNavGroups: { where: { userId: 'u-1' } },
        }),
      })
    )
    expect(data.navGroups.map((g) => g.title)).toEqual(['可见分组'])
  })
})
