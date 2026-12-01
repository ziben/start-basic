import { defineModule } from '~/core/module-registry'
import { identityManifest } from './manifest'

export const identityModule = defineModule({
  key: identityManifest.key,
  version: identityManifest.version,
  dependencies: identityManifest.dependencies,
  manifest: identityManifest,
})

export type IdentityModule = typeof identityModule
