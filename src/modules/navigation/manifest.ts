import { defineManifest } from '~/core/module-registry'

export const navigationManifest = defineManifest({
  key: 'navigation',
  version: '1.0.0',
  dependencies: ['auth'],
  ownedTables: ['navGroup', 'navItem', 'roleNavGroup', 'userRoleNavGroup'],
  navigation: [
    {
      group: '系统配置',
      order: 2,
      items: [{ title: '菜单管理', url: '/admin/navigation', icon: 'Menu' }],
    },
    {
      group: '用户与权限',
      order: 3,
      items: [{ title: '角色菜单配置', url: '/admin/rolenavgroup', icon: 'Menu' }],
    },
  ],
  exports: [{ name: 'services', keys: ['NavGroupService', 'NavItemService'] }],
})
