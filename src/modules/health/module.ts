import { defineModule } from '~/core/module-registry'
import { healthManifest } from './manifest'
import { HealthPersonService } from './shared/services/health-person.service'
import { HealthReportService } from './shared/services/health-report.service'

export const healthModule = defineModule({
  key: healthManifest.key,
  version: healthManifest.version,
  dependencies: healthManifest.dependencies,
  manifest: healthManifest,
  exports: {
    services: {
      HealthPersonService,
      HealthReportService,
    },
  },
})

export type HealthModule = typeof healthModule
