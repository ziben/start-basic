// src/start.ts
import { createStart } from '@tanstack/react-start'
import { metricsMiddleware } from './infrastructure/observability/request-middleware'
import { logMiddleware } from './modules/admin/shared/hooks/loggingMiddleware'
import { serverErrorMiddleware } from './shared/server-fns/error-middleware'

const enableTimingLog = import.meta.env.DEV || import.meta.env.VITE_ENABLE_CLIENT_TIMING_LOG === 'true'

export const startInstance = createStart(() => {
  return {
    requestMiddleware: [metricsMiddleware],
    functionMiddleware: enableTimingLog ? [serverErrorMiddleware, logMiddleware] : [serverErrorMiddleware],
  }
})
