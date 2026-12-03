import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query'
import { CACHE_TIME } from '~/shared/lib/query-client'
import type { ParsedHealthMetricFlag } from '../ocr/parse-health-report-text'
import {
  addHealthMetricFn,
  compareHealthReportsFn,
  createHealthReportFn,
  deleteHealthMetricFn,
  deleteHealthReportFn,
  extractHealthFileTextFn,
  getHealthMetricTrendFn,
  getHealthReportFn,
  listDeletedHealthReportsFn,
  listHealthCatalogFn,
  listHealthReportsFn,
  mergeHealthCatalogFn,
  previewHealthReportFn,
  restoreHealthReportFn,
  updateHealthMetricFn,
  updateHealthReportFn,
} from '../server-fns/health-report.fn'

export interface HealthReportFilters {
  readonly page?: number
  readonly pageSize?: number
  readonly filter?: string
  readonly personId?: string
}

export type HealthReportTypeOption = 'ANNUAL_EXAM' | 'OUTPATIENT_LAB' | 'IMAGING'

export interface CreateHealthReportData {
  readonly title: string
  readonly personId: string
  readonly examDate?: string
  readonly institution?: string
  readonly reportType?: HealthReportTypeOption
  readonly summaryText?: string
  readonly sourceFileName?: string
  readonly ocrText: string
}

export interface UpdateHealthReportData {
  readonly reportId: string
  readonly title?: string
  readonly personId?: string | null
  readonly examDate?: string | null
  readonly institution?: string | null
  readonly reportType?: HealthReportTypeOption
  readonly summaryText?: string | null
}

export interface AddHealthMetricData {
  readonly reportId: string
  readonly rawName: string
  readonly valueText: string
  readonly unit?: string | null
  readonly referenceRange?: string | null
  readonly flag?: ParsedHealthMetricFlag
}

export interface UpdateHealthMetricData {
  readonly reportId: string
  readonly metricId: string
  readonly valueText?: string
  readonly unit?: string | null
  readonly referenceRange?: string | null
  readonly flag?: ParsedHealthMetricFlag
}

export interface DeleteHealthMetricData {
  readonly reportId: string
  readonly metricId: string
}

export interface MergeHealthCatalogData {
  readonly sourceCatalogId: string
  readonly targetCode: string
}

export interface ExtractHealthFileTextData {
  readonly fileName: string
  readonly mimeType?: string
  readonly textContent?: string
  readonly fileBase64?: string
}

export const healthReportKeys = {
  all: ['health', 'reports'] as const,
  lists: () => [...healthReportKeys.all, 'list'] as const,
  list: (filters: HealthReportFilters) => [...healthReportKeys.lists(), filters] as const,
  deleted: () => [...healthReportKeys.all, 'deleted'] as const,
  detail: (reportId: string) => [...healthReportKeys.all, 'detail', reportId] as const,
  compare: (leftReportId: string, rightReportId: string) =>
    [...healthReportKeys.all, 'compare', leftReportId, rightReportId] as const,
  trend: (personId: string, metricCode?: string) =>
    [...healthReportKeys.all, 'trend', personId, metricCode ?? ''] as const,
  catalog: () => ['health', 'catalog'] as const,
}

export function useHealthReportsQuery(
  filters: HealthReportFilters = {}
): UseQueryResult<Awaited<ReturnType<typeof listHealthReportsFn>>> {
  return useQuery({
    queryKey: healthReportKeys.list(filters),
    queryFn: () => listHealthReportsFn({ data: filters }),
    staleTime: CACHE_TIME.SHORT,
  })
}

export function useDeletedHealthReportsQuery(
  enabled = true
): UseQueryResult<Awaited<ReturnType<typeof listDeletedHealthReportsFn>>> {
  return useQuery({
    queryKey: healthReportKeys.deleted(),
    queryFn: () => listDeletedHealthReportsFn(),
    enabled,
    staleTime: CACHE_TIME.SHORT,
  })
}

export function useHealthCatalogQuery(
  enabled = true
): UseQueryResult<Awaited<ReturnType<typeof listHealthCatalogFn>>> {
  return useQuery({
    queryKey: healthReportKeys.catalog(),
    queryFn: () => listHealthCatalogFn(),
    enabled,
    staleTime: CACHE_TIME.SHORT,
  })
}

export interface PreviewHealthReportData {
  readonly ocrText: string
  readonly sourceFileName?: string
}

export function usePreviewHealthReport(): UseMutationResult<
  Awaited<ReturnType<typeof previewHealthReportFn>>,
  Error,
  PreviewHealthReportData
> {
  return useMutation({
    mutationFn: (data: PreviewHealthReportData) => previewHealthReportFn({ data }),
  })
}

export function useExtractHealthFileText(): UseMutationResult<
  Awaited<ReturnType<typeof extractHealthFileTextFn>>,
  Error,
  ExtractHealthFileTextData
> {
  return useMutation({
    mutationFn: (data: ExtractHealthFileTextData) => extractHealthFileTextFn({ data }),
  })
}

export function useHealthReportQuery(reportId: string): UseQueryResult<Awaited<ReturnType<typeof getHealthReportFn>>> {
  return useQuery({
    queryKey: healthReportKeys.detail(reportId),
    queryFn: () => getHealthReportFn({ data: { reportId } }),
    enabled: reportId.length > 0,
  })
}

export function useCompareHealthReportsQuery(leftReportId: string, rightReportId: string) {
  return useQuery({
    queryKey: healthReportKeys.compare(leftReportId, rightReportId),
    queryFn: () => compareHealthReportsFn({ data: { leftReportId, rightReportId } }),
    enabled: leftReportId.length > 0 && rightReportId.length > 0 && leftReportId !== rightReportId,
    staleTime: CACHE_TIME.SHORT,
  })
}

export function useHealthMetricTrendQuery(personId: string, metricCode?: string) {
  return useQuery({
    queryKey: healthReportKeys.trend(personId, metricCode),
    queryFn: () => getHealthMetricTrendFn({ data: { personId, metricCode: metricCode || undefined } }),
    enabled: personId.length > 0,
    staleTime: CACHE_TIME.SHORT,
  })
}

export function useCreateHealthReport(): UseMutationResult<
  Awaited<ReturnType<typeof createHealthReportFn>>,
  Error,
  CreateHealthReportData
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateHealthReportData) => createHealthReportFn({ data }),
    onSuccess: (report) => {
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.all })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.catalog() })
      queryClient.setQueryData(healthReportKeys.detail(report.id), report)
    },
  })
}

export function useUpdateHealthReport(): UseMutationResult<
  Awaited<ReturnType<typeof updateHealthReportFn>>,
  Error,
  UpdateHealthReportData
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateHealthReportData) => updateHealthReportFn({ data }),
    onSuccess: (report) => {
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.all })
      queryClient.setQueryData(healthReportKeys.detail(report.id), report)
    },
  })
}

export function useDeleteHealthReport(): UseMutationResult<
  Awaited<ReturnType<typeof deleteHealthReportFn>>,
  Error,
  string
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (reportId: string) => deleteHealthReportFn({ data: { reportId } }),
    onSuccess: (_res, reportId) => {
      queryClient.removeQueries({ queryKey: healthReportKeys.detail(reportId) })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['health', 'persons'] })
    },
  })
}

export function useRestoreHealthReport(): UseMutationResult<
  Awaited<ReturnType<typeof restoreHealthReportFn>>,
  Error,
  string
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (reportId: string) => restoreHealthReportFn({ data: { reportId } }),
    onSuccess: (report) => {
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['health', 'persons'] })
      queryClient.setQueryData(healthReportKeys.detail(report.id), report)
    },
  })
}

export function useAddHealthMetric(): UseMutationResult<
  Awaited<ReturnType<typeof addHealthMetricFn>>,
  Error,
  AddHealthMetricData
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: AddHealthMetricData) => addHealthMetricFn({ data }),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.detail(variables.reportId) })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.all })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.catalog() })
    },
  })
}

export function useUpdateHealthMetric(): UseMutationResult<
  Awaited<ReturnType<typeof updateHealthMetricFn>>,
  Error,
  UpdateHealthMetricData
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateHealthMetricData) => updateHealthMetricFn({ data }),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.detail(variables.reportId) })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.all })
    },
  })
}

export function useDeleteHealthMetric(): UseMutationResult<
  Awaited<ReturnType<typeof deleteHealthMetricFn>>,
  Error,
  DeleteHealthMetricData
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: DeleteHealthMetricData) => deleteHealthMetricFn({ data }),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.detail(variables.reportId) })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.all })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.catalog() })
    },
  })
}

export function useMergeHealthCatalog(): UseMutationResult<
  Awaited<ReturnType<typeof mergeHealthCatalogFn>>,
  Error,
  MergeHealthCatalogData
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: MergeHealthCatalogData) => mergeHealthCatalogFn({ data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.catalog() })
      void queryClient.invalidateQueries({ queryKey: healthReportKeys.all })
    },
  })
}
