import { describe, expect, it, vi } from 'vitest'
import {
  closePaymentOrder,
  queryPaymentOrderStatus,
  syncPaymentOrderStatus,
} from './payment-order-status.service'

const baseOrder = {
  id: 'order_1',
  userId: 'user_1',
  outTradeNo: 'trade_1',
  transactionId: null,
  amount: 100,
  status: 'PENDING' as const,
  description: 'VIP 会员',
  paymentMethod: 'WECHAT_NATIVE' as const,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  paidAt: null,
}

describe('payment order status service', () => {
  it('returns an owned order without leaking userId', async () => {
    const result = await queryPaymentOrderStatus({
      orderId: 'order_1',
      sessionUserId: 'user_1',
      prisma: {
        paymentOrder: {
          findUnique: vi.fn().mockResolvedValue(baseOrder),
        },
      },
    })

    expect(result).toEqual({
      id: 'order_1',
      outTradeNo: 'trade_1',
      transactionId: null,
      amount: 100,
      status: 'PENDING',
      description: 'VIP 会员',
      paymentMethod: 'WECHAT_NATIVE',
      createdAt: baseOrder.createdAt,
      paidAt: null,
    })
  })

  it('rejects access to another user order', async () => {
    await expect(
      queryPaymentOrderStatus({
        orderId: 'order_1',
        sessionUserId: 'user_2',
        prisma: {
          paymentOrder: {
            findUnique: vi.fn().mockResolvedValue(baseOrder),
          },
        },
      }),
    ).rejects.toThrow('Forbidden')
  })

  it('syncs a successful WeChat payment atomically and fires the success hook', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 })
    const onPaymentSuccess = vi.fn().mockResolvedValue(undefined)

    const result = await syncPaymentOrderStatus({
      orderId: 'order_1',
      sessionUserId: 'user_1',
      prisma: {
        paymentOrder: {
          findUnique: vi.fn().mockResolvedValue(baseOrder),
          updateMany,
        },
      },
      wechatPayClient: {
        queryOrderByOutTradeNo: vi.fn().mockResolvedValue({
          trade_state: 'SUCCESS',
          trade_state_desc: '支付成功',
          transaction_id: 'tx_1',
          success_time: '2026-01-01T01:00:00.000Z',
          amount: {
            total: 100,
            payer_total: 100,
            currency: 'CNY',
            payer_currency: 'CNY',
          },
        }),
      },
      onPaymentSuccess,
    })

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'order_1', status: 'PENDING' },
      data: {
        status: 'SUCCESS',
        transactionId: 'tx_1',
        paidAt: new Date('2026-01-01T01:00:00.000Z'),
      },
    })
    expect(onPaymentSuccess).toHaveBeenCalledWith(
      'order_1',
      expect.objectContaining({
        transaction_id: 'tx_1',
      }),
    )
    expect(result).toEqual({ status: 'SUCCESS', transactionId: 'tx_1' })
  })

  it('does not fire success hook again when concurrent sync loses the atomic claim', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 0 })
    const onPaymentSuccess = vi.fn().mockResolvedValue(undefined)

    const result = await syncPaymentOrderStatus({
      orderId: 'order_1',
      sessionUserId: 'user_1',
      prisma: {
        paymentOrder: {
          findUnique: vi.fn().mockResolvedValue(baseOrder),
          updateMany,
        },
      },
      wechatPayClient: {
        queryOrderByOutTradeNo: vi.fn().mockResolvedValue({
          trade_state: 'SUCCESS',
          transaction_id: 'tx_1',
          amount: {
            total: 100,
            payer_total: 100,
            currency: 'CNY',
            payer_currency: 'CNY',
          },
        }),
      },
      onPaymentSuccess,
    })

    expect(onPaymentSuccess).not.toHaveBeenCalled()
    expect(result).toEqual({ status: 'SUCCESS', transactionId: 'tx_1' })
  })

  it('rejects sync when paid amount does not match order amount', async () => {
    const updateMany = vi.fn()
    const onPaymentSuccess = vi.fn()

    const result = await syncPaymentOrderStatus({
      orderId: 'order_1',
      sessionUserId: 'user_1',
      prisma: {
        paymentOrder: {
          findUnique: vi.fn().mockResolvedValue(baseOrder),
          updateMany,
        },
      },
      wechatPayClient: {
        queryOrderByOutTradeNo: vi.fn().mockResolvedValue({
          trade_state: 'SUCCESS',
          transaction_id: 'tx_1',
          amount: {
            total: 1,
            payer_total: 1,
            currency: 'CNY',
            payer_currency: 'CNY',
          },
        }),
      },
      onPaymentSuccess,
    })

    expect(updateMany).not.toHaveBeenCalled()
    expect(onPaymentSuccess).not.toHaveBeenCalled()
    expect(result).toEqual({ status: 'UNKNOWN', message: 'Payment amount mismatch' })
  })

  it('closes a pending order locally after closing the WeChat order', async () => {
    const closeOrder = vi.fn().mockResolvedValue(undefined)
    const updateMany = vi.fn().mockResolvedValue({ count: 1 })

    const result = await closePaymentOrder({
      orderId: 'order_1',
      sessionUserId: 'user_1',
      prisma: {
        paymentOrder: {
          findUnique: vi.fn().mockResolvedValue(baseOrder),
          updateMany,
        },
      },
      wechatPayClient: { closeOrder },
    })

    expect(closeOrder).toHaveBeenCalledWith('trade_1')
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'order_1', status: 'PENDING' },
      data: { status: 'CLOSED' },
    })
    expect(result).toEqual({ success: true })
  })

  it('throws when concurrent close fails the pending condition', async () => {
    await expect(
      closePaymentOrder({
        orderId: 'order_1',
        sessionUserId: 'user_1',
        prisma: {
          paymentOrder: {
            findUnique: vi.fn().mockResolvedValue(baseOrder),
            updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          },
        },
        wechatPayClient: { closeOrder: vi.fn().mockResolvedValue(undefined) },
      }),
    ).rejects.toThrow('Only pending orders can be closed')
  })
})
