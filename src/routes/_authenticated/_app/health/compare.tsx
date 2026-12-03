import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { HealthReportComparisonPage } from '~/modules/health/features/comparison/health-report-comparison-page'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

const CompareSearchSchema = z.object({
  personId: z.string().optional(),
  leftReportId: z.string().optional(),
  rightReportId: z.string().optional(),
  tab: z.enum(['compare', 'trend']).optional(),
})

export const Route = createFileRoute('/_authenticated/_app/health/compare')({
  validateSearch: CompareSearchSchema,
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'health'),
  component: RouteComponent,
})

function RouteComponent(): ReactElement {
  const search = Route.useSearch()
  return (
    <HealthReportComparisonPage
      initialPersonId={search.personId}
      initialLeftReportId={search.leftReportId}
      initialRightReportId={search.rightReportId}
      initialTab={search.tab}
    />
  )
}
