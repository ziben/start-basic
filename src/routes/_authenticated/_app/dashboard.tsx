import { createFileRoute } from '@tanstack/react-router'
import { Dashboard } from '~/modules/dashboard'
import { CACHE_TIME } from '~/shared/lib/query-client'
import { dashboardQueryKeys } from '~/shared/lib/query-keys'
import { getMainDashboardSummaryFn } from '~/shared/server-fns/dashboard.fn'

export const Route = createFileRoute('/_authenticated/_app/dashboard')({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({
      queryKey: dashboardQueryKeys.main(),
      queryFn: () => getMainDashboardSummaryFn(),
      staleTime: CACHE_TIME.SHORT,
    }),
  component: Dashboard,
})
