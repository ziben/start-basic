/**
 * Role API Hooks - React Query 封装
 *
 * 已重构以对接新的 rbac.fn.ts 和系统角色逻辑
 * [迁移自 admin/shared/hooks/use-role-api.ts]
 */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { permissionsQueryKeys, roleQueryKeys } from '~/shared/lib/query-keys'
import {
  createRoleFn,
  updateRoleFn,
  deleteRoleFn,
  assignPermissionsFn,
} from '../../server-fns/rbac.fn'

export { useRoles, useAllRoles, useRole, useAssignRoleNavGroups } from '~/shared/hooks/use-role-queries'

// ============ Mutation Hooks ============

/**
 * 创建系统角色
 */
export function useCreateRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: any) => {
      return await createRoleFn({ data })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: roleQueryKeys.all })
    },
  })
}

/**
 * 更新系统角色
 */
export function useUpdateRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string; [key: string]: any }) => {
      return await updateRoleFn({ data: { id, ...data } })
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: roleQueryKeys.all })
      queryClient.invalidateQueries({ queryKey: roleQueryKeys.detail(variables.id) })
    },
  })
}

/**
 * 删除系统角色
 */
export function useDeleteRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      return await deleteRoleFn({ data: { id } })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: roleQueryKeys.all })
    },
  })
}

/**
 * 分配系统角色权限
 */
export function useAssignRolePermissions() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ roleId, permissionIds }: { roleId: string; permissionIds: string[] }) => {
      return await assignPermissionsFn({ data: { roleId, permissionIds } })
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: roleQueryKeys.detail(variables.roleId) })
      // 同时也失效角色列表，因为权限数量等可能在列表中显示
      queryClient.invalidateQueries({ queryKey: roleQueryKeys.all })
      queryClient.invalidateQueries({ queryKey: permissionsQueryKeys.all })
      queryClient.invalidateQueries({ queryKey: permissionsQueryKeys.checkAll })
    },
  })
}
