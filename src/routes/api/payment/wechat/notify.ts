import { createFileRoute } from '@tanstack/react-router'
import { type WeChatPayNotification } from '~/modules/payment/shared/lib/wechat-pay'
import { handleWeChatPayNotify, verifyWeChatPaySignature } from '~/modules/payment/shared/server-fns/notify'

const MAX_NOTIFY_BODY_BYTES = 64 * 1024

function isValidWeChatNotification(value: unknown): value is WeChatPayNotification {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  if (typeof record.event_type !== 'string') return false
  if (!record.resource || typeof record.resource !== 'object') return false
  const resource = record.resource as Record<string, unknown>
  return (
    typeof resource.ciphertext === 'string' &&
    typeof resource.nonce === 'string' &&
    typeof resource.associated_data === 'string'
  )
}

export const Route = createFileRoute('/api/payment/wechat/notify')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const contentLength = Number(request.headers.get('content-length') ?? 0)
        if (Number.isFinite(contentLength) && contentLength > MAX_NOTIFY_BODY_BYTES) {
          return new Response(JSON.stringify({ code: 'FAIL', message: '请求体过大' }), {
            status: 413,
            headers: { 'Content-Type': 'application/json' },
          })
        }

        const body = await request.text()
        if (Buffer.byteLength(body, 'utf8') > MAX_NOTIFY_BODY_BYTES) {
          return new Response(JSON.stringify({ code: 'FAIL', message: '请求体过大' }), {
            status: 413,
            headers: { 'Content-Type': 'application/json' },
          })
        }

        const headers: Record<string, string | undefined> = {
          'wechatpay-timestamp': request.headers.get('wechatpay-timestamp') ?? undefined,
          'wechatpay-nonce': request.headers.get('wechatpay-nonce') ?? undefined,
          'wechatpay-signature': request.headers.get('wechatpay-signature') ?? undefined,
          'wechatpay-serial': request.headers.get('wechatpay-serial') ?? undefined,
        }

        const isValid = await verifyWeChatPaySignature(headers, body)
        if (!isValid) {
          return new Response(JSON.stringify({ code: 'FAIL', message: '签名验证失败' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          })
        }

        let notification: unknown
        try {
          notification = JSON.parse(body)
        } catch {
          return new Response(JSON.stringify({ code: 'FAIL', message: '无效的通知报文' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          })
        }

        if (!isValidWeChatNotification(notification)) {
          return new Response(JSON.stringify({ code: 'FAIL', message: '无效的通知报文' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          })
        }

        const result = await handleWeChatPayNotify(notification)

        const status = result.code === 'SUCCESS' ? 200 : 500
        return new Response(JSON.stringify(result), {
          status,
          headers: { 'Content-Type': 'application/json' },
        })
      },
    },
  },
})
