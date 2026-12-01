import { createFileRoute } from '@tanstack/react-router'
import { HealthReportsPage } from '~/modules/health/features/reports/health-reports-page'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/_authenticated/_app/health/reports')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'health'),
  component: HealthReportsPage,
})
