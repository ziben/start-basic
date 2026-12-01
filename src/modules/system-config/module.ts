import { defineModule } from '~/core/module-registry'
import { systemConfigManifest } from './manifest'
import { RuntimeConfigService } from './services/runtime-config.service'

export const systemConfigModule = defineModule({
  key: systemConfigManifest.key,
  version: systemConfigManifest.version,
  dependencies: systemConfigManifest.dependencies,
  manifest: systemConfigManifest,
  exports: { services: { RuntimeConfigService } },
})

export type SystemConfigModule = typeof systemConfigModule
