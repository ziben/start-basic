import { createFileRoute } from '@tanstack/react-router'
import { MobileHealthPage } from '~/modules/health/features/mobile/mobile-health-page'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/m/health')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'health'),
  component: MobileHealthPage,
})
