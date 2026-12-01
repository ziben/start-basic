import type { PrismaClient } from '~/generated/prisma/client'
import type { RbacDataProvider } from '~/modules/auth/shared/lib/rbac-provider'
import { getDb } from '~/shared/lib/db'

export const rbacDataProvider: RbacDataProvider = {
  async loadAccessControlData(prisma: PrismaClient) {
    const [resources, roles] = await Promise.all([
      prisma.resource.findMany({
        include: { actions: true },
      }),
      prisma.role.findMany({
        where: { isActive: true },
        include: {
          rolePermissions: {
            include: {
              permission: {
                include: {
                  resource: true,
                  action: true,
                },
              },
            },
          },
        },
      }),
    ])

    return { resources, roles }
  },

  async getRolePermissions(prisma: PrismaClient, fullRoleName: string): Promise<string[]> {
    const role = await prisma.role.findUnique({
      where: { name: fullRoleName },
      include: {
        rolePermissions: {
          include: {
            permission: true,
          },
        },
      },
    })

    if (!role) return []
    return role.rolePermissions.map((rp) => rp.permission.code)
  },

  async getDefaultNavigationRoleNames(): Promise<string[]> {
    const db = await getDb()
    const roles = await db.role.findMany({
      where: { name: { in: ['user', 'admin'] } },
      select: { name: true },
    })
    return roles.map((role) => role.name)
  },

  async getRoleNameById(id: string): Promise<string | null> {
    const db = await getDb()
    const role = await db.role.findUnique({
      where: { id },
      select: { name: true },
    })
    return role?.name ?? null
  },
}
