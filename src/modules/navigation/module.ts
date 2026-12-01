import { defineModule } from '~/core/module-registry'
import { navigationManifest } from './manifest'
import { NavGroupService } from './shared/navgroup/services/navgroup.service'
import { NavItemService } from './shared/navitem/services/navitem.service'

export const navigationModule = defineModule({
  key: navigationManifest.key,
  version: navigationManifest.version,
  dependencies: navigationManifest.dependencies,
  manifest: navigationManifest,
  exports: {
    services: {
      NavGroupService,
      NavItemService,
    },
  },
})

export type NavigationModule = typeof navigationModule
