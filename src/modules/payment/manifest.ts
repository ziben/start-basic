import { defineManifest } from '~/core/module-registry'

export const paymentManifest = defineManifest({
  key: 'payment',
  version: '1.0.0',
  dependencies: ['auth', 'identity'],
  featureFlag: 'module.payment.enabled',
  routePrefixes: ['/admin/payment', '/api/v1/payment', '/api/payment'],
  ownedTables: ['paymentOrder'],
  navigation: [
    {
      group: '业务管理',
      order: 1,
      items: [{ title: '支付订单', url: '/admin/payment/orders', icon: 'CreditCard' }],
    },
  ],
  exports: [
    {
      name: 'services',
      keys: ['createPrepayOrder', 'queryPaymentOrderStatus', 'syncPaymentOrderStatus', 'closePaymentOrder'],
    },
    { name: 'events', keys: ['orderPaid', 'orderClosed', 'orderFailed'] },
  ],
})
