import { describe, expect, it, vi } from 'vitest'
import { createAppEventBus } from '~/modules/events'
import { registerAuditEventListeners } from './audit-event-listeners'

describe('audit event listeners', () => {
  it('writes audit entries for all subscribed domain events and unsubscribes cleanly', async () => {
    const bus = createAppEventBus()
    const writeAudit = vi.fn().mockResolvedValue(undefined)

    const unsubscribe = registerAuditEventListeners(bus, writeAudit)

    await bus.emit('payment.order.paid', {
      orderId: 'ord_1',
      userId: 'user_1',
      outTradeNo: 'trade_1',
      transactionId: 'tx_1',
      paidAt: new Date('2026-01-01T00:00:00.000Z'),
    })
    await bus.emit('payment.order.closed', {
      orderId: 'ord_2',
      userId: 'user_1',
      outTradeNo: 'trade_2',
      closedAt: new Date('2026-01-01T00:01:00.000Z'),
    })
    await bus.emit('payment.order.failed', {
      orderId: 'ord_3',
      userId: 'user_1',
      outTradeNo: 'trade_3',
      reason: 'PAYERROR',
      failedAt: new Date('2026-01-01T00:02:00.000Z'),
    })
    await bus.emit('auth.user.created', {
      userId: 'user_2',
      email: 'new@example.com',
      name: 'New User',
      role: 'user',
      createdAt: new Date('2026-01-01T00:03:00.000Z'),
    })
    await bus.emit('config.runtime.updated', {
      refreshedAt: 1700000000000,
      operatorId: 'admin_1',
      operatorName: 'Admin',
      enabledConfigCount: 5,
      emittedAt: new Date('2026-01-01T00:04:00.000Z'),
    })
    await bus.emit('health.report.created', {
      reportId: 'rep_1',
      userId: 'user_1',
      title: '2026 年度体检',
      metricCount: 12,
      createdAt: new Date('2026-01-01T00:05:00.000Z'),
    })
    await bus.emit('health.metric.updated', {
      reportId: 'rep_1',
      metricId: 'met_1',
      userId: 'user_1',
      rawName: '空腹血糖',
      previousValue: '5.0',
      nextValue: '6.2',
      updatedAt: new Date('2026-01-01T00:06:00.000Z'),
    })

    expect(writeAudit).toHaveBeenCalledTimes(7)
    expect(writeAudit).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        actorUserId: 'user_1',
        action: 'payment.order.paid',
        targetType: 'paymentOrder',
        targetId: 'ord_1',
        success: true,
      })
    )
    expect(writeAudit).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        actorUserId: 'user_1',
        action: 'payment.order.closed',
        targetType: 'paymentOrder',
        targetId: 'ord_2',
        success: true,
      })
    )
    expect(writeAudit).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        actorUserId: 'user_1',
        action: 'payment.order.failed',
        targetType: 'paymentOrder',
        targetId: 'ord_3',
        success: false,
      })
    )
    expect(writeAudit).toHaveBeenNthCalledWith(
      4,
      expect.objectContaining({
        actorUserId: 'user_2',
        action: 'auth.user.created',
        targetType: 'user',
        targetId: 'user_2',
        success: true,
      })
    )
    expect(writeAudit).toHaveBeenNthCalledWith(
      5,
      expect.objectContaining({
        actorUserId: 'admin_1',
        action: 'config.runtime.updated',
        targetType: 'systemConfig',
        targetId: null,
        success: true,
      })
    )
    expect(writeAudit).toHaveBeenNthCalledWith(
      6,
      expect.objectContaining({
        actorUserId: 'user_1',
        action: 'health.report.created',
        targetType: 'healthReport',
        targetId: 'rep_1',
        success: true,
      })
    )
    expect(writeAudit).toHaveBeenNthCalledWith(
      7,
      expect.objectContaining({
        actorUserId: 'user_1',
        action: 'health.metric.updated',
        targetType: 'healthMetricResult',
        targetId: 'met_1',
        success: true,
      })
    )

    writeAudit.mockClear()
    unsubscribe()

    await bus.emit('payment.order.paid', {
      orderId: 'ord_4',
      userId: 'user_1',
      outTradeNo: 'trade_4',
      paidAt: new Date('2026-01-01T00:05:00.000Z'),
    })
    expect(writeAudit).not.toHaveBeenCalled()
  })
})
