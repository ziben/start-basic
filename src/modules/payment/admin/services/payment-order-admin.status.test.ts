import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  updateMany: vi.fn(),
}))

vi.mock('@/shared/lib/db', () => ({
  default: {
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        paymentOrder: {
          findUnique: mocks.findUnique,
          updateMany: mocks.updateMany,
        },
      }),
  },
}))

import { PaymentOrderAdminService } from './payment-order-admin.service'

const baseOrder = {
  id: 'order_1',
  userId: 'user_1',
  outTradeNo: 'trade_1',
  transactionId: 'tx_1',
  amount: 100,
  status: 'PENDING' as const,
  description: 'VIP',
  paymentMethod: 'WECHAT_NATIVE' as const,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  paidAt: null,
  metadata: null,
}

describe('PaymentOrderAdminService status transitions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('allows PENDING -> SUCCESS and SUCCESS -> REFUNDED', async () => {
    mocks.findUnique
      .mockResolvedValueOnce({ ...baseOrder, status: 'PENDING' })
      .mockResolvedValueOnce({ ...baseOrder, status: 'SUCCESS', paidAt: new Date() })
    mocks.updateMany.mockResolvedValueOnce({ count: 1 })

    const paid = await PaymentOrderAdminService.updateStatus('order_1', { status: 'SUCCESS' })
    expect(paid.status).toBe('SUCCESS')

    mocks.findUnique
      .mockResolvedValueOnce({ ...baseOrder, status: 'SUCCESS', paidAt: new Date() })
      .mockResolvedValueOnce({ ...baseOrder, status: 'REFUNDED', paidAt: new Date() })
    mocks.updateMany.mockResolvedValueOnce({ count: 1 })

    const refunded = await PaymentOrderAdminService.updateStatus('order_1', { status: 'REFUNDED' })
    expect(refunded.status).toBe('REFUNDED')
  })

  it('rejects reverting terminal statuses such as SUCCESS -> PENDING, REFUNDED -> PENDING, CLOSED -> SUCCESS', async () => {
    mocks.findUnique.mockResolvedValueOnce({ ...baseOrder, status: 'SUCCESS' })
    await expect(PaymentOrderAdminService.updateStatus('order_1', { status: 'PENDING' })).rejects.toThrow(
      '不允许将订单状态从 SUCCESS 变更为 PENDING'
    )

    mocks.findUnique.mockResolvedValueOnce({ ...baseOrder, status: 'REFUNDED' })
    await expect(PaymentOrderAdminService.updateStatus('order_1', { status: 'PENDING' })).rejects.toThrow(
      '不允许将订单状态从 REFUNDED 变更为 PENDING'
    )

    mocks.findUnique.mockResolvedValueOnce({ ...baseOrder, status: 'CLOSED' })
    await expect(PaymentOrderAdminService.updateStatus('order_1', { status: 'SUCCESS' })).rejects.toThrow(
      '不允许将订单状态从 CLOSED 变更为 SUCCESS'
    )
  })
})
