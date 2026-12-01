import { defineManifest } from '~/core/module-registry'

export const authManifest = defineManifest({
  key: 'auth',
  version: '1.0.0',
  dependencies: [],
  ownedTables: [
    'user',
    'account',
    'session',
    'verification',
    'member',
    'role',
    'rolePermission',
    'organizationRole',
    'organizationRolePermission',
  ],
  configKeys: ['auth.trustedOrigins'],
  betterAuth: {
    serverPluginIds: ['bearer', 'username', 'organization', 'admin', 'wechat-oauth', 'user-created-hooks'],
    clientPluginIds: ['username', 'admin', 'organization', 'wechat-oauth'],
  },
  exports: [{ name: 'runtime', keys: ['auth', 'getAuth'] }],
})
