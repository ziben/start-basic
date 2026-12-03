import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query'
import { CACHE_TIME } from '~/shared/lib/query-client'
import {
  createHealthPersonFn,
  deleteHealthPersonFn,
  listDeletedHealthPersonsFn,
  listHealthPersonsFn,
  restoreHealthPersonFn,
  updateHealthPersonFn,
} from '../server-fns/health-person.fn'

export interface CreateHealthPersonData {
  readonly name: string
  readonly gender?: string
  readonly birthDate?: string
  readonly relationLabel?: string
  readonly heightCm?: number
  readonly bloodType?: string
  readonly allergies?: string[]
  readonly chronicConditions?: string[]
  readonly note?: string
}

export interface UpdateHealthPersonData {
  readonly personId: string
  readonly name?: string
  readonly gender?: string | null
  readonly birthDate?: string | null
  readonly relationLabel?: string | null
  readonly heightCm?: number | null
  readonly bloodType?: string | null
  readonly allergies?: string[] | null
  readonly chronicConditions?: string[] | null
  readonly note?: string | null
}

export const healthPersonKeys = {
  all: ['health', 'persons'] as const,
  list: () => [...healthPersonKeys.all, 'list'] as const,
  deleted: () => [...healthPersonKeys.all, 'deleted'] as const,
}

export function useHealthPersonsQuery(): UseQueryResult<Awaited<ReturnType<typeof listHealthPersonsFn>>> {
  return useQuery({
    queryKey: healthPersonKeys.list(),
    queryFn: () => listHealthPersonsFn(),
    staleTime: CACHE_TIME.SHORT,
  })
}

export function useDeletedHealthPersonsQuery(
  enabled = true
): UseQueryResult<Awaited<ReturnType<typeof listDeletedHealthPersonsFn>>> {
  return useQuery({
    queryKey: healthPersonKeys.deleted(),
    queryFn: () => listDeletedHealthPersonsFn(),
    enabled,
    staleTime: CACHE_TIME.SHORT,
  })
}

export function useCreateHealthPerson(): UseMutationResult<
  Awaited<ReturnType<typeof createHealthPersonFn>>,
  Error,
  CreateHealthPersonData
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateHealthPersonData) => createHealthPersonFn({ data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: healthPersonKeys.all })
    },
  })
}

export function useUpdateHealthPerson(): UseMutationResult<
  Awaited<ReturnType<typeof updateHealthPersonFn>>,
  Error,
  UpdateHealthPersonData
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateHealthPersonData) => updateHealthPersonFn({ data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: healthPersonKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['health', 'reports'] })
    },
  })
}

export function useDeleteHealthPerson(): UseMutationResult<
  Awaited<ReturnType<typeof deleteHealthPersonFn>>,
  Error,
  string
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (personId: string) => deleteHealthPersonFn({ data: { personId } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: healthPersonKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['health', 'reports'] })
    },
  })
}

export function useRestoreHealthPerson(): UseMutationResult<
  Awaited<ReturnType<typeof restoreHealthPersonFn>>,
  Error,
  string
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (personId: string) => restoreHealthPersonFn({ data: { personId } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: healthPersonKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['health', 'reports'] })
    },
  })
}
