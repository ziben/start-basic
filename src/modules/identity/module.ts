import { defineModule } from '~/core/module-registry'
import { AccountService } from './account/services/account.service'
import { identityManifest } from './manifest'
import { SessionService } from './session/services/session.service'
import { UserService } from './users/services/user.service'

export const identityModule = defineModule({
  key: identityManifest.key,
  version: identityManifest.version,
  dependencies: identityManifest.dependencies,
  manifest: identityManifest,
  exports: {
    services: {
      AccountService,
      SessionService,
      UserService,
    },
  },
})

export type IdentityModule = typeof identityModule
