import { z } from 'zod'
import { createServerFn } from '@tanstack/react-start'
import { ServiceError } from '~/shared/utils/service-error'

export const checkOrgPermissionFn = createServerFn({ method: 'GET' })
  .validator(z.object({ organizationId: z.string().min(1), resource: z.string().min(1), action: z.string().min(1) }))
  .handler(async ({ data }: { data: { organizationId: string; resource: string; action: string } }) => {
    const { getRequest } = await import('@tanstack/react-start/server')
    const { auth } = await import('~/modules/auth/shared/lib/auth')
    const { getRequestSession } = await import('~/modules/auth/shared/lib/request-session')

    const request = getRequest()
    if (!request) throw new ServiceError('UNAUTHORIZED')

    const session = await getRequestSession()
    if (!session?.user || session.user.banned) return false

    // 使用 better-auth 的组织 hasPermission API
    try {
      const result = await auth.api.hasPermission({
        headers: request.headers,
        body: {
          organizationId: data.organizationId,
          permissions: {
            [data.resource]: [data.action],
          },
        },
      })

      return result?.success === true
    } catch (error) {
      console.error('组织权限检查失败:', error)
      return false
    }
  })

export const getOrgRoleFn = createServerFn({ method: 'GET' })
  .validator(z.object({ organizationId: z.string().min(1) }))
  .handler(async ({ data }: { data: { organizationId: string } }) => {
    const { getRequestSession } = await import('~/modules/auth/shared/lib/request-session')

    const session = await getRequestSession()
    if (!session?.user || session.user.banned) return null

    const prisma = (await import('@/shared/lib/db')).default

    const member = await prisma.member.findFirst({
      where: {
        userId: session.user.id,
        organizationId: data.organizationId,
      },
      select: { role: true },
    })

    return member?.role || null
  })
