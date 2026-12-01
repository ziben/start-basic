import { describe, expect, it, vi } from 'vitest'
import { createAppEventBus } from './events'

describe('app events', () => {
  it('emits typed payment events', async () => {
    const bus = createAppEventBus()
    const handler = vi.fn()

    bus.on('payment.order.paid', handler)

    await bus.emit('payment.order.paid', {
      orderId: 'order_1',
      userId: 'user_1',
      outTradeNo: 'trade_1',
      transactionId: 'tx_1',
      paidAt: new Date('2026-01-01T00:00:00.000Z'),
    })

    expect(handler).toHaveBeenCalledWith(expect.objectContaining({
      orderId: 'order_1',
      transactionId: 'tx_1',
    }))
  })

  it('emits typed runtime config update events', async () => {
    const bus = createAppEventBus()
    const handler = vi.fn()

    bus.on('config.runtime.updated', handler)

    await bus.emit('config.runtime.updated', {
      refreshedAt: 123,
      operatorId: 'user_1',
      operatorName: 'Admin',
      enabledConfigCount: 2,
      emittedAt: new Date('2026-01-01T00:00:00.000Z'),
    })

    expect(handler).toHaveBeenCalledWith(expect.objectContaining({
      refreshedAt: 123,
      enabledConfigCount: 2,
    }))
  })

  it('isolates handler failures and reports via onError without blocking sibling handlers', async () => {
    const errors: Array<{ type: string; message: string }> = []
    const bus = createAppEventBus({
      onError: (err, type) => {
        errors.push({ type: String(type), message: err instanceof Error ? err.message : String(err) })
      },
    })
    const failing = vi.fn().mockRejectedValueOnce(new Error('listener boom'))
    const healthy = vi.fn()

    bus.on('auth.user.created', failing)
    bus.on('auth.user.created', healthy)

    await expect(
      bus.emit('auth.user.created', {
        userId: 'u1',
        email: 'u1@example.com',
        name: 'User 1',
      })
    ).resolves.toBeUndefined()

    expect(healthy).toHaveBeenCalledWith({
      userId: 'u1',
      email: 'u1@example.com',
      name: 'User 1',
    })
    expect(errors).toEqual([{ type: 'auth.user.created', message: 'listener boom' }])
  })
})
