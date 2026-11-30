import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  updateMany: vi.fn(),
  decryptNotification: vi.fn(),
  verifySignature: vi.fn(),
  getIdentity: vi.fn(() => ({ appid: 'wx_app_1', mchid: 'mch_1' })),
  firePaymentSuccessHooks: vi.fn(async () => {}),
}))

vi.mock('../../../../shared/lib/db', () => ({
  getDb: vi.fn(async () => ({
    paymentOrder: {
      findUnique: mocks.findUnique,
      updateMany: mocks.updateMany,
    },
  })),
}))

vi.mock('../lib/wechat-pay', () => ({
  getWeChatPayClient: vi.fn(async () => ({
    decryptNotification: mocks.decryptNotification,
    verifySignature: mocks.verifySignature,
    getIdentity: mocks.getIdentity,
  })),
}))

vi.mock('../lib/payment-hooks', () => ({
  firePaymentSuccessHooks: mocks.firePaymentSuccessHooks,
}))

import { handleWeChatPayNotify, verifyWeChatPaySignature } from './notify'

const sampleNotification = {
  id: 'evt_1',
  create_time: '2026-01-01T00:00:00Z',
  event_type: 'TRANSACTION.SUCCESS',
  resource_type: 'encrypt-resource',
  summary: '支付成功',
  resource: {
    algorithm: 'AEAD_AES_256_GCM',
    ciphertext: 'cipher',
    associated_data: 'assoc',
    nonce: 'nonce',
    original_type: 'transaction',
  },
}

describe('WeChat notify security', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('rejects signatures with expired or invalid timestamp', async () => {
    const expiredTs = String(Math.floor(Date.now() / 1000) - 600)
    await expect(
      verifyWeChatPaySignature(
        {
          'wechatpay-timestamp': expiredTs,
          'wechatpay-nonce': 'n1',
          'wechatpay-signature': 'sig',
          'wechatpay-serial': 'ser1',
        },
        '{}'
      )
    ).resolves.toBe(false)
    expect(mocks.verifySignature).not.toHaveBeenCalled()
  })

  it('ignores non-success event types without decrypting', async () => {
    const res = await handleWeChatPayNotify({
      ...sampleNotification,
      event_type: 'REFUND.SUCCESS',
    })

    expect(res.code).toBe('SUCCESS')
    expect(mocks.decryptNotification).not.toHaveBeenCalled()
  })

  it('rejects notifications whose appid or mchid differs from merchant identity', async () => {
    mocks.decryptNotification.mockResolvedValue({
      appid: 'wx_other',
      mchid: 'mch_1',
      out_trade_no: 'trade_1',
      trade_state: 'SUCCESS',
      transaction_id: 'tx_1',
      success_time: '2026-01-01T00:00:00Z',
      amount: { total: 100 },
    })

    const res = await handleWeChatPayNotify(sampleNotification)

    expect(res).toEqual({ code: 'FAIL', message: '商户或应用标识不匹配' })
    expect(mocks.findUnique).not.toHaveBeenCalled()
  })

  it('uses conditional pending update for failed trade states', async () => {
    mocks.decryptNotification.mockResolvedValue({
      appid: 'wx_app_1',
      mchid: 'mch_1',
      out_trade_no: 'trade_1',
      trade_state: 'CLOSED',
      transaction_id: 'tx_1',
      success_time: '2026-01-01T00:00:00Z',
      amount: { total: 100 },
    })
    mocks.findUnique.mockResolvedValue({
      id: 'order_1',
      outTradeNo: 'trade_1',
      amount: 100,
      status: 'PENDING',
    })
    mocks.updateMany.mockResolvedValue({ count: 1 })

    const res = await handleWeChatPayNotify(sampleNotification)

    expect(res.code).toBe('SUCCESS')
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: 'order_1', status: 'PENDING' },
      data: { status: 'FAILED' },
    })
  })
})
