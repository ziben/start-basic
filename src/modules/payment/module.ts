import { defineModule } from '~/core/module-registry'
import { paymentManifest } from './manifest'
import { createPrepayOrder } from './shared/services/create-prepay-order.service'
import {
  closePaymentOrder,
  queryPaymentOrderStatus,
  syncPaymentOrderStatus,
} from './shared/services/payment-order-status.service'

export const paymentModule = defineModule({
  key: paymentManifest.key,
  version: paymentManifest.version,
  dependencies: paymentManifest.dependencies,
  manifest: paymentManifest,
  exports: {
    services: {
      createPrepayOrder,
      queryPaymentOrderStatus,
      syncPaymentOrderStatus,
      closePaymentOrder,
    },
    events: {
      orderPaid: 'payment.order.paid',
      orderClosed: 'payment.order.closed',
      orderFailed: 'payment.order.failed',
    },
  },
})

export type PaymentModule = typeof paymentModule
