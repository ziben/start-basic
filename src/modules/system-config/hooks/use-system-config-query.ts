import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query'
import {
  createRuntimeConfigFn,
  deleteRuntimeConfigFn,
  getRuntimeConfigHistoryFn,
  listRuntimeConfigsFn,
  refreshRuntimeConfigFn,
  updateRuntimeConfigFn,
} from '~/modules/system-config/server-fns/runtime-config.fn'
import { moduleFlagsQueryKeys, runtimeConfigQueryKeys, sidebarQueryKeys } from '~/shared/lib/query-keys'
import type { SystemConfig, SystemConfigChange, ConfigValueType } from '../data/schema'
import {
  useSystemConfigsOptimisticUpdate,
  createSystemConfigUpdateFn,
  createSystemConfigDeleteFn,
} from './use-system-configs-optimistic-update'

export { usePublicConfigs } from '~/shared/hooks/use-public-configs'

// ─── List ─────────────────────────────────────────────────────────────────────

export function useSystemConfigs(): UseQueryResult<SystemConfig[], Error> {
  return useQuery<SystemConfig[]>({
    queryKey: runtimeConfigQueryKeys.list(),
    queryFn: async () => {
      const result = await listRuntimeConfigsFn()
      return result as SystemConfig[]
    },
  })
}

// ─── Create ───────────────────────────────────────────────────────────────────

export type CreateSystemConfigPayload = {
  key: string
  value: string
  category: string
  valueType: ConfigValueType
  isSecret?: boolean
  isPublic?: boolean
  isEnabled?: boolean
  description?: string | null
}

export function useCreateSystemConfig(): UseMutationResult<SystemConfig, Error, CreateSystemConfigPayload> {
  const qc = useQueryClient()
  return useMutation<SystemConfig, Error, CreateSystemConfigPayload>({
    mutationFn: async (payload) => {
      const result = await createRuntimeConfigFn({ data: payload })
      return result as SystemConfig
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: runtimeConfigQueryKeys.all })
      void qc.invalidateQueries({ queryKey: moduleFlagsQueryKeys.all })
      void qc.invalidateQueries({ queryKey: sidebarQueryKeys.all })
    },
  })
}

// ─── History ──────────────────────────────────────────────────────────────────

export function useSystemConfigHistory(
  configId?: string,
  options?: { enabled?: boolean }
): UseQueryResult<SystemConfigChange[], Error> {
  return useQuery<SystemConfigChange[]>({
    queryKey: runtimeConfigQueryKeys.history(configId ?? 'none'),
    enabled: Boolean(configId) && (options?.enabled ?? true),
    queryFn: async () => {
      if (!configId) return []
      const result = await getRuntimeConfigHistoryFn({ data: { configId } })
      return result as SystemConfigChange[]
    },
  })
}

// ─── Update ───────────────────────────────────────────────────────────────────

export type UpdateSystemConfigPayload = {
  id: string
  value?: string
  valueType?: ConfigValueType
  isEnabled?: boolean
  isPublic?: boolean
  description?: string | null
  note?: string
}

export function useUpdateSystemConfig() {
  const qc = useQueryClient()
  const { getOptimisticMutationOptions } = useSystemConfigsOptimisticUpdate()
  const optimisticOptions = getOptimisticMutationOptions<UpdateSystemConfigPayload>({
    queryKey: runtimeConfigQueryKeys.all,
    updateFn: (configs, payload) => createSystemConfigUpdateFn(configs, payload),
  })

  return useMutation({
    mutationFn: async (payload: UpdateSystemConfigPayload) => {
      const result = await updateRuntimeConfigFn({ data: payload })
      return result as SystemConfig
    },
    ...optimisticOptions,
    onSettled: async () => {
      await optimisticOptions.onSettled()
      await Promise.all([
        qc.invalidateQueries({ queryKey: moduleFlagsQueryKeys.all }),
        qc.invalidateQueries({ queryKey: sidebarQueryKeys.all }),
      ])
    },
  })
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export function useDeleteSystemConfig() {
  const qc = useQueryClient()
  const { getOptimisticMutationOptions } = useSystemConfigsOptimisticUpdate()
  const optimisticOptions = getOptimisticMutationOptions<{ id: string }>({
    queryKey: runtimeConfigQueryKeys.all,
    updateFn: (configs, payload) => createSystemConfigDeleteFn(configs, payload.id),
  })

  return useMutation({
    mutationFn: async (payload: { id: string }) => {
      const result = await deleteRuntimeConfigFn({ data: payload })
      return result as { success: true }
    },
    ...optimisticOptions,
    onSettled: async () => {
      await optimisticOptions.onSettled()
      await Promise.all([
        qc.invalidateQueries({ queryKey: moduleFlagsQueryKeys.all }),
        qc.invalidateQueries({ queryKey: sidebarQueryKeys.all }),
      ])
    },
  })
}

// ─── Refresh ──────────────────────────────────────────────────────────────────

export function useRefreshSystemConfig(): UseMutationResult<{ success: true; refreshedAt: number }, Error, void> {
  const qc = useQueryClient()
  return useMutation<{ success: true; refreshedAt: number }, Error, void>({
    mutationFn: async () => {
      const result = await refreshRuntimeConfigFn()
      return result as { success: true; refreshedAt: number }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: runtimeConfigQueryKeys.all })
      void qc.invalidateQueries({ queryKey: moduleFlagsQueryKeys.all })
      void qc.invalidateQueries({ queryKey: sidebarQueryKeys.all })
    },
  })
}
