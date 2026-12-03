import { createEventBus, type EventBus, type EventBusOptions } from '~/core/event-bus'

/**
 * 全局领域事件契约。
 * 模块可通过 `declare module '~/modules/events' { interface AppEvents { ... } }` 扩展。
 */
export interface AppEvents {
  'auth.user.created': {
    userId: string
    email: string
    name?: string
    username?: string
    role?: string
    createdAt?: Date
  }
  'payment.order.paid': {
    orderId: string
    userId: string
    outTradeNo: string
    transactionId?: string
    paidAt: Date
  }
  'payment.order.closed': {
    orderId: string
    userId: string
    outTradeNo: string
    closedAt: Date
  }
  'payment.order.failed': {
    orderId: string
    userId?: string
    outTradeNo?: string
    reason?: string
    failedAt: Date
  }
  'config.runtime.updated': {
    refreshedAt: number
    operatorId: string | null
    operatorName: string | null
    enabledConfigCount: number
    emittedAt: Date
  }
  'health.report.created': {
    reportId: string
    userId: string
    title: string
    metricCount: number
    createdAt: Date
  }
  'health.report.deleted': {
    reportId: string
    userId: string
    title: string
    deletedAt: Date
  }
  'health.metric.updated': {
    reportId: string
    metricId: string
    userId: string
    rawName: string
    previousValue: string
    nextValue: string
    updatedAt: Date
  }
  'health.catalog.merged': {
    userId: string
    sourceCatalogId: string
    targetCode: string
    targetName: string
    mergedCount: number
    mergedAt: Date
  }
}

export type AppEventBus = EventBus<AppEvents>

export function createAppEventBus(options?: EventBusOptions<AppEvents>): AppEventBus {
  return createEventBus<AppEvents>(options)
}

export const appEventBus = createAppEventBus()
