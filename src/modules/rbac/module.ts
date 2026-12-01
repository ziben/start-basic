import { defineModule } from '~/core/module-registry'
import { registerRbacProvider } from '~/modules/auth/shared/lib/rbac-provider'
import { rbacManifest } from './manifest'
import { PermissionService } from './permissions/services/permission.service'
import { ResourceService } from './permissions/services/rbac-resource.service'
import { RolePermissionService } from './permissions/services/role-permission.service'
import { rbacDataProvider } from './services/rbac-provider.service'
import { RoleService } from './system-roles/services/role.service'

export const rbacModule = defineModule({
  key: rbacManifest.key,
  version: rbacManifest.version,
  dependencies: rbacManifest.dependencies,
  manifest: rbacManifest,
  exports: {
    services: {
      PermissionService,
      ResourceService,
      RolePermissionService,
      RoleService,
    },
  },
  setup() {
    registerRbacProvider(rbacDataProvider)
  },
})

export type RbacModule = typeof rbacModule
