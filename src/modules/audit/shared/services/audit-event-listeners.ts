import { appEventBus, type AppEventBus } from '~/modules/events'
import { writeAuditLog, type AuditLogInput } from './server-log-writer'

type AuditLogWriter = (input: AuditLogInput) => Promise<void>

/**
 * 注册跨模块领域事件审计监听器，返回统一的取消订阅函数。
 */
export function registerAuditEventListeners(
  eventBus: AppEventBus = appEventBus,
  writeAudit: AuditLogWriter = writeAuditLog
): () => void {
  const unsubscribers = [
    eventBus.on('payment.order.paid', async (payload) => {
      await writeAudit({
        actorUserId: payload.userId,
        action: 'payment.order.paid',
        targetType: 'paymentOrder',
        targetId: payload.orderId,
        success: true,
        message: `支付订单已完成: ${payload.outTradeNo}`,
        meta: {
          outTradeNo: payload.outTradeNo,
          transactionId: payload.transactionId ?? null,
          paidAt: payload.paidAt.toISOString(),
        },
      })
    }),
    eventBus.on('payment.order.closed', async (payload) => {
      await writeAudit({
        actorUserId: payload.userId,
        action: 'payment.order.closed',
        targetType: 'paymentOrder',
        targetId: payload.orderId,
        success: true,
        message: `支付订单已关闭: ${payload.outTradeNo}`,
        meta: {
          outTradeNo: payload.outTradeNo,
          closedAt: payload.closedAt.toISOString(),
        },
      })
    }),
    eventBus.on('payment.order.failed', async (payload) => {
      await writeAudit({
        actorUserId: payload.userId ?? null,
        action: 'payment.order.failed',
        targetType: 'paymentOrder',
        targetId: payload.orderId,
        success: false,
        message: payload.reason
          ? `支付订单失败 (${payload.reason}): ${payload.outTradeNo ?? payload.orderId}`
          : `支付订单失败: ${payload.outTradeNo ?? payload.orderId}`,
        meta: {
          outTradeNo: payload.outTradeNo ?? null,
          reason: payload.reason ?? null,
          failedAt: payload.failedAt.toISOString(),
        },
      })
    }),
    eventBus.on('auth.user.created', async (payload) => {
      await writeAudit({
        actorUserId: payload.userId,
        actorRole: payload.role ?? null,
        action: 'auth.user.created',
        targetType: 'user',
        targetId: payload.userId,
        success: true,
        message: `用户已创建: ${payload.email}`,
        meta: {
          email: payload.email,
          name: payload.name ?? null,
          username: payload.username ?? null,
          role: payload.role ?? null,
          createdAt: payload.createdAt ? payload.createdAt.toISOString() : null,
        },
      })
    }),
    eventBus.on('config.runtime.updated', async (payload) => {
      await writeAudit({
        actorUserId: payload.operatorId,
        action: 'config.runtime.updated',
        targetType: 'systemConfig',
        targetId: null,
        success: true,
        message: `运行时配置已刷新 (${payload.enabledConfigCount} 项启用)`,
        meta: {
          refreshedAt: payload.refreshedAt,
          operatorName: payload.operatorName,
          enabledConfigCount: payload.enabledConfigCount,
          emittedAt: payload.emittedAt.toISOString(),
        },
      })
    }),
    eventBus.on('health.report.created', async (payload) => {
      await writeAudit({
        actorUserId: payload.userId,
        action: 'health.report.created',
        targetType: 'healthReport',
        targetId: payload.reportId,
        success: true,
        message: `创建体检报告: ${payload.title} (${payload.metricCount} 项指标)`,
        meta: {
          title: payload.title,
          metricCount: payload.metricCount,
          createdAt: payload.createdAt.toISOString(),
        },
      })
    }),
    eventBus.on('health.report.deleted', async (payload) => {
      await writeAudit({
        actorUserId: payload.userId,
        action: 'health.report.deleted',
        targetType: 'healthReport',
        targetId: payload.reportId,
        success: true,
        message: `移入回收站: ${payload.title}`,
        meta: {
          title: payload.title,
          deletedAt: payload.deletedAt.toISOString(),
        },
      })
    }),
    eventBus.on('health.metric.updated', async (payload) => {
      await writeAudit({
        actorUserId: payload.userId,
        action: 'health.metric.updated',
        targetType: 'healthMetricResult',
        targetId: payload.metricId,
        success: true,
        message: `修正体检指标 ${payload.rawName}: ${payload.previousValue} -> ${payload.nextValue}`,
        meta: {
          reportId: payload.reportId,
          rawName: payload.rawName,
          previousValue: payload.previousValue,
          nextValue: payload.nextValue,
          updatedAt: payload.updatedAt.toISOString(),
        },
      })
    }),
    eventBus.on('health.catalog.merged', async (payload) => {
      await writeAudit({
        actorUserId: payload.userId,
        action: 'health.catalog.merged',
        targetType: 'healthMetricCatalog',
        targetId: payload.targetCode,
        success: true,
        message: `归并指标至 ${payload.targetName} (${payload.mergedCount} 条记录)`,
        meta: {
          sourceCatalogId: payload.sourceCatalogId,
          targetCode: payload.targetCode,
          targetName: payload.targetName,
          mergedCount: payload.mergedCount,
          mergedAt: payload.mergedAt.toISOString(),
        },
      })
    }),
  ]

  return () => {
    for (const unsubscribe of unsubscribers) {
      unsubscribe()
    }
  }
}
