import { createFileRoute } from '@tanstack/react-router'
import { HealthPersonsPage } from '~/modules/health/features/persons/health-persons-page'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/_authenticated/_app/health/persons/')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'health'),
  component: HealthPersonsPage,
})
