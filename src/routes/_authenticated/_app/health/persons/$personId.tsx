import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { HealthPersonProfilePage } from '~/modules/health/features/persons/health-person-profile-page'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/_authenticated/_app/health/persons/$personId')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'health'),
  component: RouteComponent,
})

function RouteComponent(): ReactElement {
  const { personId } = Route.useParams()
  return <HealthPersonProfilePage personId={personId} />
}
