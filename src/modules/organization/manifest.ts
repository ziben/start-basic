import { defineManifest } from '~/core/module-registry'

export const organizationManifest = defineManifest({
  key: 'organization',
  version: '1.0.0',
  dependencies: ['auth', 'identity'],
  ownedTables: ['organization', 'department', 'member', 'invitation'],
  navigation: [
    {
      group: '组织管理',
      order: 1,
      items: [
        { title: '组织列表', url: '/admin/organizations', icon: 'Building' },
        { title: '部门管理', url: '/admin/department', icon: 'Building' },
        { title: '组织成员', url: '/admin/members', icon: 'Users' },
      ],
    },
  ],
  exports: [
    {
      name: 'services',
      keys: ['DepartmentService', 'InvitationService', 'MemberService', 'OrganizationService'],
    },
  ],
})
