import { defineModule } from '~/core/module-registry'
import { auditManifest } from './manifest'
import { LogService } from './shared/services/log.service'
import { writeAuditLog, writeSystemLog } from './shared/services/server-log-writer'

export const auditModule = defineModule({
  key: auditManifest.key,
  version: auditManifest.version,
  dependencies: auditManifest.dependencies,
  manifest: auditManifest,
  exports: {
    services: {
      LogService,
      writeAuditLog,
      writeSystemLog,
    },
  },
})

export type AuditModule = typeof auditModule
