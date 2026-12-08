import { defineManifest } from '~/core/module-registry'

export const healthManifest = defineManifest({
  key: 'health',
  version: '1.0.0',
  dependencies: ['auth'],
  featureFlag: 'module.health.enabled',
  routePrefixes: ['/health', '/m/health'],
  ownedTables: [
    'healthReport',
    'healthPerson',
    'healthMetricResult',
    'healthMetricCatalog',
    'healthReportFinding',
    'healthMedication',
    'healthVitalLog',
    'healthFollowUp',
  ],
  navigation: [
    {
      group: '健康管理',
      order: 1,
      items: [
        { title: '体检报告', url: '/health/reports', icon: 'Activity' },
        { title: '人员档案', url: '/health/persons', icon: 'Users' },
        { title: '跨期比较', url: '/health/compare', icon: 'Activity' },
      ],
    },
  ],
  exports: [{ name: 'services', keys: ['HealthPersonService', 'HealthReportService'] }],
})
