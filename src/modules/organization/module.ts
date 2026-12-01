import { defineModule } from '~/core/module-registry'
import { DepartmentService } from './departments/services/department.service'
import { InvitationService } from './invitation/services/invitation.service'
import { organizationManifest } from './manifest'
import { MemberService } from './members/services/member.service'
import { OrganizationService } from './organizations/services/organization.service'

export const organizationModule = defineModule({
  key: organizationManifest.key,
  version: organizationManifest.version,
  dependencies: organizationManifest.dependencies,
  manifest: organizationManifest,
  exports: {
    services: {
      DepartmentService,
      InvitationService,
      MemberService,
      OrganizationService,
    },
  },
})

export type OrganizationModule = typeof organizationModule
