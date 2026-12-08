import { z } from 'zod'
import { createServerFn } from '@tanstack/react-start'

export const getCurrentUserFn = createServerFn({ method: 'GET' })
  .validator(z.void())
  .handler(async () => {
    const { getRequestSession } = await import('~/modules/auth/shared/lib/request-session')
    const session = await getRequestSession()

    return session?.user || null
  })
