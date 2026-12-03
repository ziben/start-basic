import { createFileRoute } from '@tanstack/react-router'
import { MobileHealthPage } from '~/modules/health/features/mobile/mobile-health-page'

export const Route = createFileRoute('/m/health')({
  component: MobileHealthPage,
})
