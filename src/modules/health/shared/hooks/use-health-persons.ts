import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query'
import { CACHE_TIME } from '~/shared/lib/query-client'
import {
  createHealthPersonFn,
  deleteHealthPersonFn,
  listHealthPersonsFn,
  updateHealthPersonFn,
} from '../server-fns/health-person.fn'

export interface CreateHealthPersonData {
  readonly name: string
  readonly gender?: string
  readonly birthDate?: string
  readonly relationLabel?: string
  readonly note?: string
}

export interface UpdateHealthPersonData {
  readonly personId: string
  readonly name?: string
  readonly gender?: string | null
  readonly birthDate?: string | null
  readonly relationLabel?: string | null
  readonly note?: string | null
}

export const healthPersonKeys = {
  all: ['health', 'persons'] as const,
  list: () => [...healthPersonKeys.all, 'list'] as const,
}

export function useHealthPersonsQuery(): UseQueryResult<Awaited<ReturnType<typeof listHealthPersonsFn>>> {
  return useQuery({
    queryKey: healthPersonKeys.list(),
    queryFn: () => listHealthPersonsFn(),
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
