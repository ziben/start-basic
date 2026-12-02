import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { initRuntimeConfig } from '~/infrastructure/config/runtime-config'
import { loadLocalEnv } from '~/infrastructure/env/load-local-env'
import { flushLogs } from '~/modules/audit/shared/services/server-log-writer'
import { getAuth } from '~/modules/auth/shared/lib/auth'
import { getDefaultNavigationRoleNames, getRoleNameById } from '~/modules/auth/shared/services/role.service'
import { HealthPersonService } from '~/modules/health/shared/services/health-person.service'
import { HealthReportService } from '~/modules/health/shared/services/health-report.service'
import { UserPreferenceService } from '~/modules/identity/preferences/services/user-preference.service'
import { UserService } from '~/modules/identity/users/services/user.service'
import { moduleRegistry } from '~/modules'
import { assertModuleEnabled, isModuleEnabled } from '~/modules/module-flags'
import { onPaymentSuccess } from '~/modules/payment/shared/server-fns/notify'
import { closePaymentOrder, syncPaymentOrderStatus } from '~/modules/payment/shared/services/payment-order-status.service'
import { QuestionBankService } from '~/modules/question-bank/shared/services/question-bank.service'
import { RuntimeConfigService, SECRET_MASK } from '~/modules/system-config/services/runtime-config.service'
import { disconnectDb, getDb } from '~/shared/lib/db'

if (process.env.RUN_DB_INTEGRATION_TESTS === 'true') {
  loadLocalEnv()
}

const shouldRunDbIntegration =
  process.env.RUN_DB_INTEGRATION_TESTS === 'true' && Boolean(process.env.DATABASE_URL?.trim())

describe.runIf(shouldRunDbIntegration)('PostgreSQL integration smoke suite', () => {
  const runId = randomUUID().slice(0, 8)
  const testStartTime = new Date()
  const createdUserIds = new Set<string>()
  const createdOrgIds = new Set<string>()
  const createdOrderIds = new Set<string>()
  const createdConfigIds = new Set<string>()
  const createdHealthPersonIds = new Set<string>()
  const createdBankIds = new Set<string>()

  let originalHealthFlagConfig:
    | { id: string; value: string; valueType: 'BOOLEAN' | 'STRING' | 'NUMBER' | 'JSON' | 'STRING_ARRAY'; isEnabled: boolean }
    | null = null

  beforeAll(async () => {
    process.env.BETTER_AUTH_SECRET ||= `integration-test-secret-${runId}-min-32-chars`
    await initRuntimeConfig({ force: true })
    await moduleRegistry.initializeAll()
  })

  afterAll(async () => {
    const db = await getDb()

    if (originalHealthFlagConfig) {
      await db.systemConfig
        .update({
          where: { id: originalHealthFlagConfig.id },
          data: {
            value: originalHealthFlagConfig.value,
            valueType: originalHealthFlagConfig.valueType,
            isEnabled: originalHealthFlagConfig.isEnabled,
          },
        })
        .catch(() => undefined)
    }

    if (createdBankIds.size > 0) {
      await db.questionBank.deleteMany({ where: { id: { in: [...createdBankIds] } } }).catch(() => undefined)
    }
    if (createdHealthPersonIds.size > 0) {
      await db.healthPerson.deleteMany({ where: { id: { in: [...createdHealthPersonIds] } } }).catch(() => undefined)
    }
    if (createdOrderIds.size > 0) {
      await db.paymentOrder.deleteMany({ where: { id: { in: [...createdOrderIds] } } }).catch(() => undefined)
    }
    if (createdOrgIds.size > 0) {
      await db.organization.deleteMany({ where: { id: { in: [...createdOrgIds] } } }).catch(() => undefined)
    }
    if (createdConfigIds.size > 0) {
      await db.systemConfigChange.deleteMany({ where: { configId: { in: [...createdConfigIds] } } }).catch(() => undefined)
      await db.systemConfig.deleteMany({ where: { id: { in: [...createdConfigIds] } } }).catch(() => undefined)
    }

    const trackedIds = [...createdUserIds, ...createdOrderIds]
    if (trackedIds.length > 0) {
      await db.auditLog
        .deleteMany({
          where: {
            createdAt: { gte: testStartTime },
            OR: [{ actorUserId: { in: [...createdUserIds] } }, { targetId: { in: trackedIds } }],
          },
        })
        .catch(() => undefined)
    }
    await db.auditLog
      .deleteMany({
        where: {
          createdAt: { gte: testStartTime },
          action: 'config.runtime.updated',
          message: { contains: '运行时配置已刷新' },
        },
      })
      .catch(() => undefined)

    if (createdUserIds.size > 0) {
      await db.user.deleteMany({ where: { id: { in: [...createdUserIds] } } }).catch(() => undefined)
    }

    await RuntimeConfigService.refresh().catch(() => undefined)
    await disconnectDb()
  })

  it('initializes IoC RBAC provider, creates user via Better Auth, audits creation, and cascades member deletion', async () => {
    const db = await getDb()
    const auth = await getAuth()

    const defaultRoles = await getDefaultNavigationRoleNames()
    expect(defaultRoles.length).toBeGreaterThan(0)

    const seededRole = await db.role.findFirst({ select: { id: true, name: true } })
    expect(seededRole).not.toBeNull()
    await expect(getRoleNameById(seededRole!.id)).resolves.toBe(seededRole!.name)

    const email = `smoke-${runId}@example.com`
    const password = `SmokePass!${runId}123`
    const signUpRes = await auth.api.signUpEmail({
      body: {
        email,
        password,
        name: `Smoke User ${runId}`,
      },
    })

    const createdUserId = signUpRes.user.id
    createdUserIds.add(createdUserId)

    const signInRes = await auth.api.signInEmail({
      body: {
        email,
        password,
      },
    })
    expect(signInRes.user.id).toBe(createdUserId)

    await flushLogs()
    const userAudit = await db.auditLog.findFirst({
      where: {
        action: 'auth.user.created',
        targetId: createdUserId,
        createdAt: { gte: testStartTime },
      },
    })
    expect(userAudit).not.toBeNull()
    expect(userAudit?.success).toBe(true)

    const orgId = `org_${runId}`
    createdOrgIds.add(orgId)
    await db.organization.create({
      data: {
        id: orgId,
        name: `Smoke Org ${runId}`,
        slug: `smoke-org-${runId}`,
        createdAt: new Date(),
      },
    })
    const memberId = `mem_${runId}`
    await db.member.create({
      data: {
        id: memberId,
        organizationId: orgId,
        userId: createdUserId,
        role: 'member',
        createdAt: new Date(),
      },
    })

    await UserService.delete(createdUserId)
    createdUserIds.delete(createdUserId)

    const [deletedUser, cascadedMember] = await Promise.all([
      db.user.findUnique({ where: { id: createdUserId } }),
      db.member.findUnique({ where: { id: memberId } }),
    ])
    expect(deletedUser).toBeNull()
    expect(cascadedMember).toBeNull()
  })

  it('masks secret configs, toggles module feature flags in PostgreSQL, and audits runtime refresh', async () => {
    const db = await getDb()
    const secretKey = `smoke.secret.${runId}`

    const createdSecret = await RuntimeConfigService.create({
      key: secretKey,
      value: 'super-secret-value',
      category: 'smoke',
      valueType: 'STRING',
      isSecret: true,
      isPublic: false,
      description: 'Integration smoke secret',
    })
    createdConfigIds.add(createdSecret.id)

    const [publicConfigs, adminConfigs] = await Promise.all([
      RuntimeConfigService.listPublic(),
      RuntimeConfigService.list(),
    ])
    expect(publicConfigs.some((item) => item.key === secretKey)).toBe(false)
    expect(adminConfigs.find((item) => item.key === secretKey)?.value).toBe(SECRET_MASK)

    const existingHealthFlag = await db.systemConfig.findUnique({
      where: { key: 'module.health.enabled' },
    })

    if (existingHealthFlag) {
      originalHealthFlagConfig = {
        id: existingHealthFlag.id,
        value: existingHealthFlag.value,
        valueType: existingHealthFlag.valueType,
        isEnabled: existingHealthFlag.isEnabled,
      }
      await RuntimeConfigService.update({
        id: existingHealthFlag.id,
        value: 'false',
        valueType: 'BOOLEAN',
        isEnabled: true,
        note: `smoke toggle off ${runId}`,
      })
    } else {
      const createdHealthFlag = await RuntimeConfigService.create({
        key: 'module.health.enabled',
        value: 'false',
        category: 'module',
        valueType: 'BOOLEAN',
        isSecret: false,
        isPublic: false,
        isEnabled: true,
        description: 'Smoke toggle health flag',
      })
      createdConfigIds.add(createdHealthFlag.id)
    }

    await RuntimeConfigService.refresh(null, `smoke-${runId}`)
    expect(isModuleEnabled('health')).toBe(false)
    expect(() => assertModuleEnabled('health')).toThrowError('模块 "health" 当前已禁用')

    await flushLogs()
    const refreshAudit = await db.auditLog.findFirst({
      where: {
        action: 'config.runtime.updated',
        createdAt: { gte: testStartTime },
      },
      orderBy: { createdAt: 'desc' },
    })
    expect(refreshAudit).not.toBeNull()

    if (originalHealthFlagConfig) {
      await RuntimeConfigService.update({
        id: originalHealthFlagConfig.id,
        value: originalHealthFlagConfig.value,
        valueType: originalHealthFlagConfig.valueType,
        isEnabled: originalHealthFlagConfig.isEnabled,
      })
      originalHealthFlagConfig = null
    } else {
      const createdFlag = await db.systemConfig.findUnique({ where: { key: 'module.health.enabled' } })
      if (createdFlag) {
        createdConfigIds.delete(createdFlag.id)
        await RuntimeConfigService.delete({ id: createdFlag.id })
      }
    }

    await RuntimeConfigService.refresh(null, `smoke-restore-${runId}`)
    expect(isModuleEnabled('health')).toBe(true)
  })

  it('syncs and closes payment orders idempotently and persists event-driven audit logs', async () => {
    const db = await getDb()
    const userId = `pay_user_${runId}`
    createdUserIds.add(userId)

    await db.user.create({
      data: {
        id: userId,
        name: `Pay User ${runId}`,
        email: `pay-${runId}@example.com`,
      },
    })

    const order1 = await db.paymentOrder.create({
      data: {
        userId,
        outTradeNo: `smoke_pay_${runId}_1`,
        amount: 1990,
        status: 'PENDING',
        description: 'Integration smoke payment 1',
        paymentMethod: 'WECHAT_NATIVE',
      },
    })
    const order2 = await db.paymentOrder.create({
      data: {
        userId,
        outTradeNo: `smoke_pay_${runId}_2`,
        amount: 2990,
        status: 'PENDING',
        description: 'Integration smoke payment 2',
        paymentMethod: 'WECHAT_NATIVE',
      },
    })
    createdOrderIds.add(order1.id)
    createdOrderIds.add(order2.id)

    const queryOrderByOutTradeNo = vi.fn().mockResolvedValue({
      trade_state: 'SUCCESS',
      transaction_id: `wx_tx_${runId}`,
      success_time: new Date().toISOString(),
      amount: { total: 1990, payer_total: 1990, currency: 'CNY', payer_currency: 'CNY' },
    })

    const firstSync = await syncPaymentOrderStatus({
      orderId: order1.id,
      sessionUserId: userId,
      prisma: db,
      wechatPayClient: { queryOrderByOutTradeNo },
      onPaymentSuccess,
    })
    expect(firstSync).toEqual({ status: 'SUCCESS', transactionId: `wx_tx_${runId}` })

    const secondSync = await syncPaymentOrderStatus({
      orderId: order1.id,
      sessionUserId: userId,
      prisma: db,
      wechatPayClient: { queryOrderByOutTradeNo },
      onPaymentSuccess,
    })
    expect(secondSync).toEqual({ status: 'SUCCESS', transactionId: `wx_tx_${runId}` })

    await flushLogs()
    const paidAudits = await db.auditLog.findMany({
      where: {
        action: 'payment.order.paid',
        targetId: order1.id,
        createdAt: { gte: testStartTime },
      },
    })
    expect(paidAudits).toHaveLength(1)

    const closeRes = await closePaymentOrder({
      orderId: order2.id,
      sessionUserId: userId,
      prisma: db,
      wechatPayClient: { closeOrder: vi.fn().mockResolvedValue(undefined) },
    })
    expect(closeRes).toEqual({ success: true })

    await flushLogs()
    const [closedOrder, closedAudit] = await Promise.all([
      db.paymentOrder.findUnique({ where: { id: order2.id }, select: { status: true } }),
      db.auditLog.findFirst({
        where: {
          action: 'payment.order.closed',
          targetId: order2.id,
          createdAt: { gte: testStartTime },
        },
      }),
    ])
    expect(closedOrder?.status).toBe('CLOSED')
    expect(closedAudit).not.toBeNull()
  })

  it('persists and queries health persons and personal question banks in PostgreSQL', async () => {
    const db = await getDb()
    const userId = `biz_user_${runId}`
    createdUserIds.add(userId)

    await db.user.create({
      data: {
        id: userId,
        name: `Biz User ${runId}`,
        email: `biz-${runId}@example.com`,
      },
    })

    const personName = `体检人-${runId}`
    const person = await HealthPersonService.createForUser(userId, {
      name: personName,
      relationLabel: '本人',
      birthDate: '1995-06-15',
    })
    createdHealthPersonIds.add(person.id)

    const persons = await HealthPersonService.listForUser(userId)
    expect(persons.some((item) => item.id === person.id && item.name === personName)).toBe(true)

    const bankName = `个人题库-${runId}`
    const bankSaveResult = await QuestionBankService.command(
      { id: userId, role: 'user' },
      {
        action: 'saveBank',
        name: bankName,
        description: 'Integration smoke bank',
        scope: 'PERSONAL',
      }
    )
    expect(bankSaveResult.id).toBeTruthy()
    if (bankSaveResult.id) {
      createdBankIds.add(bankSaveResult.id)
    }

    const bootstrapData = await QuestionBankService.bootstrap({ id: userId, role: 'user' })
    expect(bootstrapData.banks.some((bank) => bank.id === bankSaveResult.id && bank.name === bankName)).toBe(true)
  })

  it('persists user preferences and supports full health report CRUD, metric correction, and trends', async () => {
    const db = await getDb()
    const userId = `pref_health_user_${runId}`
    createdUserIds.add(userId)

    await db.user.create({
      data: {
        id: userId,
        name: `Pref Health User ${runId}`,
        email: `pref-health-${runId}@example.com`,
      },
    })

    const defaults = await UserPreferenceService.getForUser(userId)
    expect(defaults.notificationType).toBe('all')

    const updatedPref = await UserPreferenceService.updateForUser(userId, {
      birthDate: '1992-08-18',
      language: 'zh',
      notificationType: 'mentions',
      communicationEmails: true,
      sidebarItems: ['recents', 'home', 'documents'],
    })
    expect(updatedPref).toMatchObject({
      birthDate: '1992-08-18',
      language: 'zh',
      notificationType: 'mentions',
      communicationEmails: true,
      sidebarItems: ['recents', 'home', 'documents'],
    })

    const person = await HealthPersonService.createForUser(userId, {
      name: `档案人-${runId}`,
      relationLabel: '本人',
    })
    createdHealthPersonIds.add(person.id)

    const updatedPerson = await HealthPersonService.updateForUser(userId, person.id, {
      note: '烟雾测试备注',
    })
    expect(updatedPerson.note).toBe('烟雾测试备注')

    const report1 = await HealthReportService.createFromManualText(userId, {
      title: `2025 体检-${runId}`,
      personId: person.id,
      examDate: '2025-05-01',
      ocrText: '空腹血糖,5.1,mmol/L,3.9-6.1,正常',
    })
    const report2 = await HealthReportService.createFromManualText(userId, {
      title: `2026 体检-${runId}`,
      personId: person.id,
      examDate: '2026-05-01',
      ocrText: '空腹血糖,6.5,mmol/L,3.9-6.1,偏高',
    })

    const metricId = report2.metrics[0]?.id
    expect(metricId).toBeTruthy()
    await HealthReportService.updateMetricForUser(userId, report2.id, metricId!, {
      valueText: '5.8',
    })

    const trend = await HealthReportService.getMetricTrendForUser(userId, { personId: person.id })
    expect(trend.points).toHaveLength(2)
    expect(trend.points[1]).toMatchObject({ reportId: report2.id, numericValue: 5.8, flag: 'NORMAL' })

    await HealthReportService.deleteForUser(userId, report1.id)
    await HealthReportService.deleteForUser(userId, report2.id)
    await HealthPersonService.deleteForUser(userId, person.id)
    createdHealthPersonIds.delete(person.id)
  })
})
