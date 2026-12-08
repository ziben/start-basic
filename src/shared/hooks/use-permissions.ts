/**
 * 权限控制 Hooks
 * 用于前端权限检查和控制
 */

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '~/modules/auth/shared/hooks/use-auth'
import { CACHE_TIME } from '~/shared/lib/query-client'
import { permissionsQueryKeys } from '../lib/query-keys'
import { getUserPermissionsFn } from '../server-fns/permissions.fn'

/**
 * Hook: 获取用户权限列表
 */
export function usePermissions(organizationId?: string, enabled = true) {
  const { data: session } = useAuth()
  const user = session?.user

  return useQuery({
    queryKey: permissionsQueryKeys.list(user?.id, organizationId),
    queryFn: () => getUserPermissionsFn({ data: { organizationId } }),
    enabled: !!user && enabled,
    staleTime: CACHE_TIME.MEDIUM,
  })
}

/**
 * Hook: 检查单个权限（直接复用 usePermissions 缓存，避免额外请求）
 */
export function usePermission(permission: string, organizationId?: string) {
  const query = usePermissions(organizationId, Boolean(permission))

  const data = useMemo(() => {
    if (!permission || query.data === undefined) return undefined
    return query.data.includes(permission)
  }, [permission, query.data])

  return {
    ...query,
    data,
  }
}

/**
 * Hook: 检查多个权限（任一满足）
 */
export function useAnyPermission(permissions: string[], organizationId?: string) {
  const { data: userPermissions, isLoading } = usePermissions(organizationId)

  const hasPermission = permissions.some((p) => userPermissions?.includes(p))

  return { hasPermission, isLoading }
}

/**
 * Hook: 检查多个权限（全部满足）
 */
export function useAllPermissions(permissions: string[], organizationId?: string) {
  const { data: userPermissions, isLoading } = usePermissions(organizationId)

  const hasPermission = permissions.every((p) => userPermissions?.includes(p))

  return { hasPermission, isLoading }
}

/**
 * Hook: 批量权限映射（单次请求）
 */
export function usePermissionsMap(permissions: string[], organizationId?: string) {
  const { data: userPermissions, isLoading } = usePermissions(organizationId)

  const permissionSet = useMemo(() => new Set(userPermissions || []), [userPermissions])
  const map = useMemo(
    () => Object.fromEntries(permissions.map((permission) => [permission, permissionSet.has(permission)])),
    [permissions, permissionSet]
  )

  return { map, isLoading }
}

/**
 * Hook: 检查是否是管理员
 */
export function useIsAdmin() {
  const { data: session } = useAuth()
  const user = session?.user

  const isAdmin = ['admin', 'superadmin'].includes(user?.role || '')

  return { isAdmin, isSuperAdmin: user?.role === 'superadmin' }
}
