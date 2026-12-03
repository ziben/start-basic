import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query'
import { CACHE_TIME } from '~/shared/lib/query-client'
import { dashboardQueryKeys } from '~/shared/lib/query-keys'
import {
  addHealthFindingFn,
  createHealthFollowUpFn,
  createHealthMedicationFn,
  createHealthVitalFn,
  deleteHealthFindingFn,
  deleteHealthFollowUpFn,
  deleteHealthMedicationFn,
  deleteHealthVitalFn,
  getHealthPersonProfileFn,
  listHealthFollowUpsFn,
  listHealthVitalsFn,
  updateHealthFollowUpStatusFn,
  updateHealthMedicationFn,
} from '../server-fns/health-care.fn'
import type {
  HealthFollowUpStatusType,
  HealthMedicationStatusType,
  HealthVitalTypeValue,
} from '../services/health-care.service'
import type { HealthFindingSeverityValue } from '../services/health-report.service'
import { healthReportKeys } from './use-health-reports'

export const healthCareKeys = {
  all: ['health', 'care'] as const,
  profile: (personId: string) => [...healthCareKeys.all, 'profile', personId] as const,
  vitals: (personId: string, type?: HealthVitalTypeValue) =>
    [...healthCareKeys.all, 'vitals', personId, type ?? 'ALL'] as const,
  followUps: (personId?: string) => [...healthCareKeys.all, 'followUps', personId ?? 'ALL'] as const,
}

export function useHealthPersonProfileQuery(
  personId: string
): UseQueryResult<Awaited<ReturnType<typeof getHealthPersonProfileFn>>> {
  return useQuery({
    queryKey: healthCareKeys.profile(personId),
    queryFn: () => getHealthPersonProfileFn({ data: { personId } }),
    enabled: personId.length > 0,
    staleTime: CACHE_TIME.SHORT,
  })
}

export function useHealthVitalsQuery(
  personId: string,
  type?: HealthVitalTypeValue
): UseQueryResult<Awaited<ReturnType<typeof listHealthVitalsFn>>> {
  return useQuery({
    queryKey: healthCareKeys.vitals(personId, type),
    queryFn: () => listHealthVitalsFn({ data: { personId, type } }),
    enabled: personId.length > 0,
    staleTime: CACHE_TIME.SHORT,
  })
}

export function useHealthFollowUpsQuery(
  personId?: string
): UseQueryResult<Awaited<ReturnType<typeof listHealthFollowUpsFn>>> {
  return useQuery({
    queryKey: healthCareKeys.followUps(personId),
    queryFn: () => listHealthFollowUpsFn({ data: personId ? { personId } : {} }),
    staleTime: CACHE_TIME.SHORT,
  })
}

export interface AddHealthFindingData {
  readonly reportId: string
  readonly bodyPart: string
  readonly title: string
  readonly detail: string
  readonly severity?: HealthFindingSeverityValue
  readonly followUpMonths?: number
}

export function useAddHealthFinding(): UseMutationResult<
  Awaited<ReturnType<typeof addHealthFindingFn>>,
  Error,
  AddHealthFindingData
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: AddHealthFindingData) => addHealthFindingFn({ data }),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.detail(variables.reportId) })
      void queryClient.invalidateQueries({ queryKey: healthCareKeys.all })
    },
  })
}

export function useDeleteHealthFinding(): UseMutationResult<
  Awaited<ReturnType<typeof deleteHealthFindingFn>>,
  Error,
  { readonly reportId: string; readonly findingId: string }
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data) => deleteHealthFindingFn({ data }),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.detail(variables.reportId) })
      void queryClient.invalidateQueries({ queryKey: healthCareKeys.all })
    },
  })
}

export interface CreateHealthMedicationData {
  readonly personId: string
  readonly name: string
  readonly dosage?: string
  readonly frequency?: string
  readonly purpose?: string
  readonly startDate: string
  readonly endDate?: string
  readonly status?: HealthMedicationStatusType
  readonly note?: string
}

export function useCreateHealthMedication(): UseMutationResult<
  Awaited<ReturnType<typeof createHealthMedicationFn>>,
  Error,
  CreateHealthMedicationData
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data) => createHealthMedicationFn({ data }),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: healthCareKeys.profile(variables.personId) })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.all })
    },
  })
}

export interface UpdateHealthMedicationData {
  readonly medicationId: string
  readonly personId?: string
  readonly name?: string
  readonly dosage?: string | null
  readonly frequency?: string | null
  readonly purpose?: string | null
  readonly startDate?: string
  readonly endDate?: string | null
  readonly status?: HealthMedicationStatusType
  readonly note?: string | null
}

export function useUpdateHealthMedication(): UseMutationResult<
  Awaited<ReturnType<typeof updateHealthMedicationFn>>,
  Error,
  UpdateHealthMedicationData
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ personId: _personId, ...data }) => updateHealthMedicationFn({ data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: healthCareKeys.all })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.all })
    },
  })
}

export function useDeleteHealthMedication(): UseMutationResult<
  Awaited<ReturnType<typeof deleteHealthMedicationFn>>,
  Error,
  { readonly medicationId: string }
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data) => deleteHealthMedicationFn({ data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: healthCareKeys.all })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.all })
    },
  })
}

export interface CreateHealthVitalData {
  readonly personId: string
  readonly type: HealthVitalTypeValue
  readonly measuredAt?: string
  readonly context?: string
  readonly valuePrimary: number
  readonly valueSecondary?: number
  readonly heartRate?: number
  readonly unit?: string
  readonly note?: string
}

export function useCreateHealthVital(): UseMutationResult<
  Awaited<ReturnType<typeof createHealthVitalFn>>,
  Error,
  CreateHealthVitalData
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data) => createHealthVitalFn({ data }),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: healthCareKeys.profile(variables.personId) })
      void queryClient.invalidateQueries({ queryKey: healthCareKeys.all })
    },
  })
}

export function useDeleteHealthVital(): UseMutationResult<
  Awaited<ReturnType<typeof deleteHealthVitalFn>>,
  Error,
  { readonly vitalId: string }
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data) => deleteHealthVitalFn({ data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: healthCareKeys.all })
    },
  })
}

export interface CreateHealthFollowUpData {
  readonly personId: string
  readonly reportId?: string
  readonly findingId?: string
  readonly title: string
  readonly dueDate: string
  readonly note?: string
}

export function useCreateHealthFollowUp(): UseMutationResult<
  Awaited<ReturnType<typeof createHealthFollowUpFn>>,
  Error,
  CreateHealthFollowUpData
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data) => createHealthFollowUpFn({ data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: healthCareKeys.all })
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.main() })
    },
  })
}

export function useUpdateHealthFollowUpStatus(): UseMutationResult<
  Awaited<ReturnType<typeof updateHealthFollowUpStatusFn>>,
  Error,
  { readonly followUpId: string; readonly status: HealthFollowUpStatusType; readonly completedReportId?: string | null }
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data) => updateHealthFollowUpStatusFn({ data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: healthCareKeys.all })
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.main() })
    },
  })
}

export function useDeleteHealthFollowUp(): UseMutationResult<
  Awaited<ReturnType<typeof deleteHealthFollowUpFn>>,
  Error,
  { readonly followUpId: string }
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data) => deleteHealthFollowUpFn({ data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: healthCareKeys.all })
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.main() })
    },
  })
}
