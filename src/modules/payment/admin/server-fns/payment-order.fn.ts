/**
 * Payment Order ServerFn - 服务器函数层
 * [迁移自 admin/shared/server-fns/payment-order.fn.ts]
 */
import { z } from 'zod'
import { createServerFn } from '@tanstack/react-start'
import { requireAdmin } from '~/shared/server-fns/require-admin'

const ListPaymentOrdersSchema = z.object({
  page: z.number().int().positive().max(100000).optional(),
  pageSize: z.number().int().positive().max(100).optional(),
  filter: z.string().optional(),
  status: z.enum(['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED', 'CLOSED']).optional(),
  paymentMethod: z.enum(['WECHAT_JSAPI', 'WECHAT_NATIVE', 'WECHAT_H5', 'ALIPAY']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  sortBy: z.string().optional(),
  sortDir: z.enum(['asc', 'desc']).optional(),
})

const UpdatePaymentOrderStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED', 'CLOSED']),
  note: z.string().optional(),
})

const UpdatePaymentOrderSchema = z.object({
  id: z.string().min(1),
  description: z.string().optional(),
  metadata: z.any().optional(),
})

async function requirePaymentAdmin(action: string) {
  const { assertModuleEnabled } = await import('~/modules/module-flags')
  assertModuleEnabled('payment')
  return requireAdmin(action)
}

export const getPaymentOrdersFn = createServerFn({ method: 'GET' })
  .validator(ListPaymentOrdersSchema.optional().default({}))
  .handler(async ({ data }: { data: z.infer<typeof ListPaymentOrdersSchema> }) => {
    await requirePaymentAdmin('ListPaymentOrders')
    const { PaymentOrderAdminService } = await import('../services/payment-order-admin.service')
    return PaymentOrderAdminService.getList(data)
  })

export const getPaymentOrderFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }: { data: { id: string } }) => {
    await requirePaymentAdmin('GetPaymentOrderDetail')
    const { PaymentOrderAdminService } = await import('../services/payment-order-admin.service')
    return PaymentOrderAdminService.getById(data.id)
  })

export const getPaymentOrderStatsFn = createServerFn({ method: 'GET' })
  .validator(z.object({}).optional())
  .handler(async () => {
    await requirePaymentAdmin('GetPaymentOrderStats')
    const { PaymentOrderAdminService } = await import('../services/payment-order-admin.service')
    return PaymentOrderAdminService.getStats()
  })

export const updatePaymentOrderStatusFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof UpdatePaymentOrderStatusSchema>) => UpdatePaymentOrderStatusSchema.parse(data))
  .handler(async ({ data }: { data: z.infer<typeof UpdatePaymentOrderStatusSchema> }) => {
    await requirePaymentAdmin('UpdatePaymentOrderStatus')
    const { PaymentOrderAdminService } = await import('../services/payment-order-admin.service')
    const { id, ...updateData } = data
    return PaymentOrderAdminService.updateStatus(id, updateData)
  })

export const updatePaymentOrderFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof UpdatePaymentOrderSchema>) => UpdatePaymentOrderSchema.parse(data))
  .handler(async ({ data }: { data: z.infer<typeof UpdatePaymentOrderSchema> }) => {
    await requirePaymentAdmin('UpdatePaymentOrder')
    const { PaymentOrderAdminService } = await import('../services/payment-order-admin.service')
    const { id, ...updateData } = data
    return PaymentOrderAdminService.update(id, updateData)
  })
