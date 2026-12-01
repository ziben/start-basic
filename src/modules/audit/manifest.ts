import { defineManifest } from '~/core/module-registry'

export const auditManifest = defineManifest({
  key: 'audit',
  version: '1.0.0',
  dependencies: ['auth'],
  ownedTables: ['auditLog', 'systemLog'],
  configKeys: [
    'log.requestBody.enabled',
    'log.dir',
    'log.system.sampleRate',
    'log.system.sampleLevels',
    'log.maxBodyBytes',
  ],
  navigation: [
    {
      group: '运维与审计',
      order: 1,
      items: [{ title: '日志与审计', url: '/admin/log', icon: 'ScrollText' }],
    },
  ],
  exports: [{ name: 'services', keys: ['LogService', 'writeAuditLog', 'writeSystemLog'] }],
})
