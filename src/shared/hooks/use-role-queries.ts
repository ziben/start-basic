import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { assignRoleNavGroupsFn } from '~/modules/navigation/shared/server-fns/role-nav-groups.fn'
import { getRoleFn, getRolesFn } from '~/modules/rbac/server-fns/rbac.fn'
import { roleQueryKeys, sidebarQueryKeys } from '~/shared/lib/query-keys'

/**
 * 获取系统角色列表（支持分页和过滤）
 */
export function useRoles(
  params: { page?: number; pageSize?: number; filter?: string } = {},
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: roleQueryKeys.list(params),
    queryFn: async () => {
      return await getRolesFn({ data: params })
    },
    enabled: options?.enabled ?? true,
    placeholderData: (previousData) => previousData,
  })
}

/**
 * 获取所有系统角色（不分页，通常用于下拉选择或关联管理）
 */
export function useAllRoles() {
  return useQuery({
    queryKey: roleQueryKeys.allList(),
    queryFn: async () => {
      const result = await getRolesFn({ data: { page: 1, pageSize: 100 } })
      const items = [...result.items]
      for (let page = 2; page <= result.pageCount; page++) {
        const next = await getRolesFn({ data: { page, pageSize: 100 } })
        items.push(...next.items)
      }
      return items
    },
  })
}

/**
 * 获取单个系统角色详情
 */
export function useRole(id?: string) {
  return useQuery({
    queryKey: roleQueryKeys.detail(id ?? ''),
    queryFn: async () => {
      if (!id) return null
      return await getRoleFn({ data: { id } })
    },
    enabled: !!id,
  })
}

/**
 * 分配系统角色导航组
 */
export function useAssignRoleNavGroups() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, navGroupIds }: { id: string; navGroupIds: string[] }) => {
      return await assignRoleNavGroupsFn({ data: { id, navGroupIds } })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: roleQueryKeys.all })
      queryClient.invalidateQueries({ queryKey: sidebarQueryKeys.all })
    },
  })
}
