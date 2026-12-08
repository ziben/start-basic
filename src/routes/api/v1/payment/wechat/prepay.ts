import { createFileRoute } from '@tanstack/react-router'
import { auth } from '~/modules/auth/shared/lib/auth'
import { getWeChatOpenId } from '~/modules/identity/account/services/account.service'
import { assertModuleEnabled } from '~/modules/module-flags'
import { PrepayRequestSchema } from '~/modules/payment/shared/schemas/prepay'
import { createPrepayOrder } from '~/modules/payment/shared/services/create-prepay-order.service'
import { getDb } from '~/shared/lib/db'
import { toSafeError, ServiceError } from '~/shared/utils/service-error'

export const Route = createFileRoute('/api/v1/payment/wechat/prepay')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          assertModuleEnabled('payment')
          const session = await auth.api.getSession({ headers: request.headers })

          if (!session?.user) {
            return new Response(JSON.stringify({ error: 'Unauthorized' }), {
              status: 401,
              headers: { 'Content-Type': 'application/json' },
            })
          }

          if (session.user.banned) {
            return new Response(JSON.stringify({ error: '账号已被封禁' }), {
              status: 403,
              headers: { 'Content-Type': 'application/json' },
            })
          }

          let bodyRaw: unknown
          try {
            bodyRaw = await request.json()
          } catch {
            return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
              status: 400,
              headers: { 'Content-Type': 'application/json' },
            })
          }

          const parsed = PrepayRequestSchema.safeParse(bodyRaw)
          if (!parsed.success) {
            return new Response(JSON.stringify({ error: 'Validation failed', details: parsed.error.issues }), {
              status: 400,
              headers: { 'Content-Type': 'application/json' },
            })
          }

          const notifyUrl = process.env.WECHAT_PAY_NOTIFY_URL?.trim()
          if (!notifyUrl) {
            console.error('[API prepay error]: WECHAT_PAY_NOTIFY_URL is not configured')
            return new Response(JSON.stringify({ error: 'Payment service is not configured' }), {
              status: 500,
              headers: { 'Content-Type': 'application/json' },
            })
          }

          const prisma = await getDb()
          const { getWeChatPayClient } = await import('~/modules/payment/shared/lib/wechat-pay')
          const wechatPayClient = await getWeChatPayClient()
          const result = await createPrepayOrder(parsed.data, {
            sessionUserId: session.user.id,
            notifyUrl,
            prisma,
            getWeChatOpenId,
            wechatPayClient,
          })

          return new Response(JSON.stringify(result), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        } catch (error) {
          console.error('[API prepay error]:', error)
          if (error instanceof ServiceError) {
            const safe = toSafeError(error)
            return new Response(JSON.stringify({ error: safe.message }), {
              status: safe.status,
              headers: { 'Content-Type': 'application/json' },
            })
          }
          return new Response(JSON.stringify({ error: 'Internal Server Error' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          })
        }
      },
    },
  },
})
