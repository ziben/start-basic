import { defineManifest } from '~/core/module-registry'

export const systemConfigManifest = defineManifest({
  key: 'system-config',
  version: '1.0.0',
  dependencies: ['auth'],
  ownedTables: ['systemConfig', 'systemConfigChange'],
  configKeys: ['homeRoute_mobile'],
  navigation: [
    {
      group: '系统配置',
      order: 1,
      items: [{ title: '系统设置', url: '/admin/system-config', icon: 'Settings' }],
    },
  ],
  exports: [{ name: 'services', keys: ['RuntimeConfigService'] }],
})
