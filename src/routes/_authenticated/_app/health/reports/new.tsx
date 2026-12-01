import { createFileRoute } from '@tanstack/react-router'
import { NewHealthReportPage } from '~/modules/health/features/reports/new-health-report-page'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/_authenticated/_app/health/reports/new')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'health'),
  component: NewHealthReportPage,
})
