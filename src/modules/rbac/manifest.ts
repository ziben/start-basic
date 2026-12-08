import { defineManifest } from '~/core/module-registry'

export const rbacManifest = defineManifest({
  key: 'rbac',
  version: '1.0.0',
  dependencies: ['auth', 'identity', 'navigation', 'organization'],
  ownedTables: [
    'role',
    'permission',
    'resource',
    'action',
    'rolePermission',
    'organizationRole',
    'organizationRolePermission',
  ],
  navigation: [
    {
      group: '用户与权限',
      order: 2,
      items: [
        { title: '角色与模板', url: '/admin/rbac/roles', icon: 'Shield' },
        { title: '权限定义', url: '/admin/rbac/permissions', icon: 'Key' },
      ],
    },
    {
      group: '组织管理',
      order: 2,
      items: [{ title: '组织角色', url: '/admin/rbac/org-roles', icon: 'Shield' }],
    },
  ],
  exports: [
    {
      name: 'services',
      keys: ['PermissionService', 'ResourceService', 'RolePermissionService', 'RoleService'],
    },
  ],
})
