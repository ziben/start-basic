import { defineManifest } from '~/core/module-registry'

export const identityManifest = defineManifest({
  key: 'identity',
  version: '1.0.0',
  dependencies: ['auth'],
  ownedTables: ['user', 'account', 'session', 'userPreference'],
  navigation: [
    {
      group: '用户与权限',
      order: 1,
      items: [
        { title: '用户管理', url: '/admin/users', icon: 'Users' },
        { title: '账号管理', url: '/admin/account', icon: 'UserCog' },
        { title: '会话管理', url: '/admin/session', icon: 'Lock' },
      ],
    },
  ],
  exports: [
    {
      name: 'services',
      keys: ['AccountService', 'SessionService', 'UserPreferenceService', 'UserService'],
    },
  ],
})
