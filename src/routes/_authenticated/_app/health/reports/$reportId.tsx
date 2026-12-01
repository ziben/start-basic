import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { HealthReportDetailPage } from '~/modules/health/features/reports/health-report-detail-page'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/_authenticated/_app/health/reports/$reportId')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'health'),
  component: RouteComponent,
})

function RouteComponent(): ReactElement {
  const { reportId } = Route.useParams()
  return <HealthReportDetailPage reportId={reportId} />
}
