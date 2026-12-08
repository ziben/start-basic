/**
 * Permission Check - 权限检查工具函数
 * 基于 better-auth 的角色系统 + 自定义细粒度权限
 */

import prisma from '@/shared/lib/db'
import { auth } from '~/modules/auth/shared/lib/auth'

type AuthHeaders = Headers | Record<string, string>

const USER_PERMISSIONS_CACHE_TTL_MS = 60_000
const userPermissionsCache = new Map<string, { expiresAt: number; permissions: string[] }>()

export function clearUserPermissionsCache(userId?: string): void {
  if (!userId) {
    userPermissionsCache.clear()
    return
  }
  for (const key of userPermissionsCache.keys()) {
    if (key.startsWith(`${userId}:`)) {
      userPermissionsCache.delete(key)
    }
  }
}

function toPermissionObject(permission: string) {
  const [resource, action] = permission.split(':')
  if (!resource || !action) return null
  return { [resource]: [action] }
}

export async function checkGlobalPermission(
  userId: string,
  permission: string,
  headers?: AuthHeaders
): Promise<boolean> {
  try {
    const permissions = toPermissionObject(permission)
    if (!permissions) return false

    const result = await auth.api.userHasPermission({
      headers,
      body: {
        userId,
        permissions,
      },
    })

    return result?.success ?? false
  } catch (error) {
    console.error('全局权限检查失败:', error)
    return false
  }
}

function buildRoleNameCandidates(role: string, scope: 'GLOBAL' | 'ORGANIZATION'): string[] {
  const normalizedRole = role.replace(/^(GLOBAL|ORGANIZATION):/, '')
  const names = [`${scope}:${normalizedRole}`, normalizedRole]
  if (scope === 'ORGANIZATION') {
    names.push(`org-${normalizedRole}`)
  }
  return names
}

/**
 * 批量获取多个角色的权限列表（避免 N+1，且避免不可走索引的 endsWith 模糊匹配）
 */
async function getRolesPermissions(roles: string[], scope: 'GLOBAL' | 'ORGANIZATION' = 'GLOBAL'): Promise<string[]> {
  if (roles.length === 0) return []
  try {
    const candidates = Array.from(new Set(roles.flatMap((role) => buildRoleNameCandidates(role, scope))))

    if (typeof prisma.role.findMany === 'function') {
      const dbRoles = await prisma.role.findMany({
        where: {
          scope,
          name: { in: candidates },
        },
        select: {
          rolePermissions: {
            select: {
              permission: {
                select: { code: true },
              },
            },
          },
        },
      })
      return dbRoles.flatMap((dbRole) => dbRole.rolePermissions.map((rp) => rp.permission.code))
    }

    // 兼容仅 mock 了 role.findFirst 的单元测试
    const permissions: string[] = []
    for (const role of roles) {
      const roleNames = buildRoleNameCandidates(role, scope)
      const dbRole = await prisma.role.findFirst({
        where: {
          scope,
          name: { in: roleNames },
        },
        include: {
          rolePermissions: {
            include: {
              permission: true,
            },
          },
        },
      })
      if (dbRole) {
        permissions.push(...dbRole.rolePermissions.map((rp) => rp.permission.code))
      }
    }
    return permissions
  } catch (error) {
    console.error(`批量获取角色权限失败:`, error)
    return []
  }
}

/**
 * 检查用户在组织中的权限
 */
export async function checkOrgPermission(
  _userId: string,
  organizationId: string,
  permission: string,
  headers?: AuthHeaders
): Promise<boolean> {
  try {
    const permissions = toPermissionObject(permission)
    if (!permissions) return false

    const result = await auth.api.hasPermission({
      headers,
      body: {
        organizationId,
        permissions,
      },
    })

    return result?.success === true
  } catch (error) {
    console.error('组织权限检查失败:', error)
    return false
  }
}

/**
 * 通用权限检查（自动判断全局或组织）
 */
export async function checkPermission(
  userId: string,
  permissionName: string,
  options?: {
    organizationId?: string
    departmentId?: string
  },
  headers?: AuthHeaders
): Promise<boolean> {
  if (options?.organizationId) {
    return await checkOrgPermission(userId, options.organizationId, permissionName, headers)
  }
  return await checkGlobalPermission(userId, permissionName, headers)
}

/**
 * 要求用户有指定权限（用于 ServerFn）
 */
export async function requirePermission(
  userId: string,
  permissionName: string,
  options?: {
    organizationId?: string
    departmentId?: string
  },
  headers?: AuthHeaders
) {
  const userRole = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  })
  const roles = (userRole?.role ?? '')
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean)
  const isSuperAdminOrAdmin = roles.some((r) => r === 'admin' || r === 'superadmin')
  if (isSuperAdminOrAdmin) {
    return
  }

  const hasPermission = await checkPermission(userId, permissionName, options, headers)

  if (!hasPermission) {
    throw new Error(`权限不足：需要 ${permissionName} 权限`)
  }
}

/**
 * 获取用户的所有权限
 */
export async function getUserPermissions(userId: string, organizationId?: string): Promise<string[]> {
  const useCache = !process.env.VITEST && process.env.NODE_ENV !== 'test'
  const cacheKey = `${userId}:${organizationId ?? ''}`
  if (useCache) {
    const cached = userPermissionsCache.get(cacheKey)
    if (cached && Date.now() < cached.expiresAt) {
      return cached.permissions
    }
  }

  try {
    const [user, member] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { role: true },
      }),
      organizationId
        ? prisma.member.findFirst({
            where: { userId, organizationId },
            select: { role: true },
          })
        : Promise.resolve(null),
    ])

    const globalRoles = user?.role
      ? user.role
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean)
      : []

    const [globalPerms, orgPerms] = await Promise.all([
      getRolesPermissions(globalRoles, 'GLOBAL'),
      member?.role ? getRolesPermissions([member.role], 'ORGANIZATION') : Promise.resolve([]),
    ])

    const deduped = [...new Set([...globalPerms, ...orgPerms])]
    if (useCache) {
      userPermissionsCache.set(cacheKey, {
        expiresAt: Date.now() + USER_PERMISSIONS_CACHE_TTL_MS,
        permissions: deduped,
      })
    }
    return deduped
  } catch (error) {
    console.error('获取用户权限失败:', error)
    return []
  }
}

/**
 * 检查用户是否有任一权限
 */
export async function checkAnyPermission(
  userId: string,
  permissionNames: string[],
  options?: {
    organizationId?: string
  }
): Promise<boolean> {
  const userPermissions = await getUserPermissions(userId, options?.organizationId)

  return permissionNames.some((name) => userPermissions.includes(name))
}

/**
 * 检查用户是否有所有权限
 */
export async function checkAllPermissions(
  userId: string,
  permissionNames: string[],
  options?: {
    organizationId?: string
  }
): Promise<boolean> {
  const userPermissions = await getUserPermissions(userId, options?.organizationId)

  return permissionNames.every((name) => userPermissions.includes(name))
}
