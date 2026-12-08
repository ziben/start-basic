import { createFileRoute } from '@tanstack/react-router'
import { HealthPersonsPage } from '~/modules/health/features/persons/health-persons-page'
import { healthPersonKeys } from '~/modules/health/shared/hooks/use-health-persons'
import { listHealthPersonsFn } from '~/modules/health/shared/server-fns/health-person.fn'
import { CACHE_TIME } from '~/shared/lib/query-client'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/_authenticated/_app/health/persons/')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'health'),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({
      queryKey: healthPersonKeys.list(),
      queryFn: () => listHealthPersonsFn(),
      staleTime: CACHE_TIME.SHORT,
    }),
  component: HealthPersonsPage,
})
