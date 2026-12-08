import { createFileRoute } from '@tanstack/react-router'
import { HealthReportsPage } from '~/modules/health/features/reports/health-reports-page'
import { healthPersonKeys } from '~/modules/health/shared/hooks/use-health-persons'
import { healthReportKeys } from '~/modules/health/shared/hooks/use-health-reports'
import { listHealthPersonsFn } from '~/modules/health/shared/server-fns/health-person.fn'
import { listHealthReportsFn } from '~/modules/health/shared/server-fns/health-report.fn'
import { CACHE_TIME } from '~/shared/lib/query-client'

const DEFAULT_REPORT_FILTERS = { page: 1, pageSize: 10, filter: '' } as const

export const Route = createFileRoute('/_authenticated/_app/health/reports/')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData({
        queryKey: healthReportKeys.list(DEFAULT_REPORT_FILTERS),
        queryFn: () => listHealthReportsFn({ data: DEFAULT_REPORT_FILTERS }),
        staleTime: CACHE_TIME.SHORT,
      }),
      context.queryClient.ensureQueryData({
        queryKey: healthPersonKeys.list(),
        queryFn: () => listHealthPersonsFn(),
        staleTime: CACHE_TIME.SHORT,
      }),
    ]),
  component: HealthReportsPage,
})
