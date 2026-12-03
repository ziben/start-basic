import { createFileRoute, Outlet } from '@tanstack/react-router'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/_authenticated/_app/health/persons')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'health'),
  component: Outlet,
})
