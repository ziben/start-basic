import { logger } from '@/shared/utils/logger'
import { createMiddleware } from '@tanstack/react-start'

const enableClientTimingLog = import.meta.env.DEV || import.meta.env.VITE_ENABLE_CLIENT_TIMING_LOG === 'true'

const preLogMiddleware = createMiddleware({ type: 'function' })
  .client(async (ctx) => {
    const clientTime = enableClientTimingLog ? new Date() : undefined

    return ctx.next({
      context: { clientTime },
      sendContext: { clientTime },
    })
  })
  .server(async (ctx) => {
    const serverTime = enableClientTimingLog ? new Date() : undefined
    const clientTime = ctx.context?.clientTime
    const durationToServer = clientTime && serverTime ? serverTime.getTime() - clientTime.getTime() : undefined

    return ctx.next({
      context: {
        ...ctx.context,
        serverTime,
        durationToServer,
      },
      sendContext: {
        serverTime,
        durationToServer,
      },
    })
  })

export const logMiddleware = createMiddleware({ type: 'function' })
  .middleware([preLogMiddleware])
  .client(async (ctx) => {
    if (!enableClientTimingLog) return ctx.next()
    const res = await ctx.next()
    const now = new Date()
    const { clientTime, serverTime, durationToServer } = res.context ?? {}

    const durationTotal = clientTime ? now.getTime() - clientTime.getTime() : undefined
    const durationFromServer = serverTime ? now.getTime() - serverTime.getTime() : undefined

    logger.debug('Client Req/Res:', {
      durationTotal,
      durationToServer,
      durationFromServer,
    })

    return res
  })
