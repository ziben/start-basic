import { defineModule } from '~/core/module-registry'
import { auditManifest } from './manifest'
import { registerAuditEventListeners } from './shared/services/audit-event-listeners'
import { LogService } from './shared/services/log.service'
import { writeAuditLog, writeSystemLog } from './shared/services/server-log-writer'

let listenersRegistered = false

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
  setup() {
    if (listenersRegistered) return
    listenersRegistered = true
    registerAuditEventListeners()
  },
})

export type AuditModule = typeof auditModule
