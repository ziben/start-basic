import { createFileRoute } from '@tanstack/react-router'
import { HealthReportComparisonPage } from '~/modules/health/features/comparison/health-report-comparison-page'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/_authenticated/_app/health/compare')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'health'),
  component: HealthReportComparisonPage,
})
