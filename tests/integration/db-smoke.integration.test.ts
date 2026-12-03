import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { initRuntimeConfig } from '~/infrastructure/config/runtime-config'
import { loadLocalEnv } from '~/infrastructure/env/load-local-env'
import { flushLogs } from '~/modules/audit/shared/services/server-log-writer'
import { getAuth } from '~/modules/auth/shared/lib/auth'
import { getDefaultNavigationRoleNames, getRoleNameById } from '~/modules/auth/shared/services/role.service'
import { HealthCareService } from '~/modules/health/shared/services/health-care.service'
import { HealthCatalogService } from '~/modules/health/shared/services/health-catalog.service'
import { HealthPersonService } from '~/modules/health/shared/services/health-person.service'
import { HealthReportService } from '~/modules/health/shared/services/health-report.service'
import { getMainDashboardSummary } from '~/shared/services/dashboard.service'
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
  const createdHealthCatalogIds = new Set<string>()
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
    if (createdHealthCatalogIds.size > 0) {
      await db.healthMetricCatalog
        .deleteMany({ where: { id: { in: [...createdHealthCatalogIds] } } })
        .catch(() => undefined)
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

  it('aligns synonyms, converts units across reports, merges catalogs per user, and supports soft-delete restore', async () => {
    const db = await getDb()
    const userId = `m1_health_user_${runId}`
    const otherUserId = `m1_health_other_${runId}`
    createdUserIds.add(userId)
    createdUserIds.add(otherUserId)

    await db.user.createMany({
      data: [
        { id: userId, name: `M1 User ${runId}`, email: `m1-${runId}@example.com` },
        { id: otherUserId, name: `M1 Other ${runId}`, email: `m1-other-${runId}@example.com` },
      ],
    })

    const person = await HealthPersonService.createForUser(userId, {
      name: `M1成员-${runId}`,
      relationLabel: '本人',
    })
    createdHealthPersonIds.add(person.id)

    const report1 = await HealthReportService.createFromManualText(userId, {
      title: `2025体检-${runId}`,
      personId: person.id,
      examDate: '2025-05-01',
      ocrText: '空腹血糖,5.1,mmol/L,3.9-6.1,正常\n谷丙转氨酶,35,U/L,0-40,正常',
    })
    const report2 = await HealthReportService.createFromManualText(userId, {
      title: `2026体检-${runId}`,
      personId: person.id,
      examDate: '2026-05-01',
      ocrText: 'GLU,108.1092,mg/dL,70-110,偏高\nALT,58,U/L,0-40,偏高',
    })

    const detail2 = await HealthReportService.getByIdForUser(report2.id, userId)
    expect(detail2.previousReport?.id).toBe(report1.id)

    const compared = await HealthReportService.compareForUser(userId, {
      leftReportId: report1.id,
      rightReportId: report2.id,
    })
    expect(compared.summary).toMatchObject({
      total: 2,
      newAbnormal: 2,
      persistentAbnormal: 0,
      resolved: 0,
    })
    expect(compared.metrics.find((m) => m.code === 'fpg')).toMatchObject({
      comparable: true,
      unitConverted: true,
      comparisonUnit: 'mmol/L',
    })
    expect(compared.metrics.find((m) => m.code === 'alt')).toMatchObject({
      comparable: true,
      changeStatus: 'NEW_ABNORMAL',
    })

    const trend = await HealthReportService.getMetricTrendForUser(userId, {
      personId: person.id,
      metricCode: 'fpg',
    })
    expect(trend.referenceBand).toEqual({ min: 70, max: 110, unit: 'mg/dL' })
    expect(trend.points).toHaveLength(2)
    expect(trend.points[0]?.unitConverted).toBe(true)
    expect(trend.points[0]?.normalizedValue).toBeCloseTo(91.8928, 2)

    const customName = `自定义归并项_${runId}`
    const addedMetric = await HealthReportService.addMetricForUser(userId, report2.id, {
      rawName: customName,
      valueText: '12.5',
      unit: 'U/L',
      referenceRange: '0-20',
    })
    expect(addedMetric.metricId).toBeTruthy()
    if (addedMetric.metricId) {
      createdHealthCatalogIds.add(addedMetric.metricId)
    }

    const otherPerson = await HealthPersonService.createForUser(otherUserId, { name: `他人-${runId}` })
    createdHealthPersonIds.add(otherPerson.id)
    const otherReport = await HealthReportService.createFromManualText(otherUserId, {
      title: `他人体检-${runId}`,
      personId: otherPerson.id,
      examDate: '2026-05-02',
      ocrText: `${customName},14.0,U/L,0-20,正常`,
    })

    const tempTargetCode = `smoke_target_${runId}`
    const tempTargetCatalog = await db.healthMetricCatalog.create({
      data: {
        code: tempTargetCode,
        name: `临时标准目标-${runId}`,
        category: '肝功能',
        defaultUnit: 'U/L',
        aliases: [`临时标准目标-${runId}`],
      },
    })
    createdHealthCatalogIds.add(tempTargetCatalog.id)

    const userCatalog = await HealthCatalogService.listForUser(userId)
    expect(userCatalog.items.some((item) => item.id === addedMetric.metricId)).toBe(true)

    const mergeRes = await HealthCatalogService.mergeMetricForUser(userId, {
      sourceCatalogId: addedMetric.metricId!,
      targetCode: tempTargetCode,
    })
    expect(mergeRes.mergedCount).toBe(1)

    const otherMetricAfterMerge = await db.healthMetricResult.findUnique({
      where: { id: otherReport.metrics[0]!.id },
      select: { metricId: true },
    })
    expect(otherMetricAfterMerge?.metricId).toBe(addedMetric.metricId)

    await HealthReportService.deleteMetricForUser(userId, report2.id, addedMetric.id)
    const detailAfterDeleteMetric = await HealthReportService.getByIdForUser(report2.id, userId)
    expect(detailAfterDeleteMetric.metrics.some((m) => m.id === addedMetric.id)).toBe(false)

    await HealthReportService.deleteForUser(userId, report2.id)
    const activeReports = await HealthReportService.listForUser(userId, { personId: person.id })
    expect(activeReports.items.some((r) => r.id === report2.id)).toBe(false)
    const deletedReports = await HealthReportService.listDeletedForUser(userId)
    expect(deletedReports.some((r) => r.id === report2.id)).toBe(true)

    await HealthReportService.restoreForUser(userId, report2.id)
    const restoredReports = await HealthReportService.listForUser(userId, { personId: person.id })
    expect(restoredReports.items.some((r) => r.id === report2.id)).toBe(true)

    await HealthPersonService.deleteForUser(userId, person.id)
    expect((await HealthPersonService.listForUser(userId)).some((p) => p.id === person.id)).toBe(false)
    expect((await HealthPersonService.listDeletedForUser(userId)).some((p) => p.id === person.id)).toBe(true)
    await HealthPersonService.restoreForUser(userId, person.id)
    expect((await HealthPersonService.listForUser(userId)).some((p) => p.id === person.id)).toBe(true)
  })

  it('persists M2-M4 person profile, findings, medications, vitals, follow-ups, dashboard reminders, and health audits', async () => {
    const db = await getDb()
    const userId = `m2_m4_user_${runId}`
    createdUserIds.add(userId)

    await db.user.create({
      data: {
        id: userId,
        name: `M2M4 User ${runId}`,
        email: `m2m4-${runId}@example.com`,
      },
    })

    const person = await HealthPersonService.createForUser(userId, {
      name: `父亲-${runId}`,
      gender: '男',
      birthDate: '1962-03-15',
      relationLabel: '父亲',
      heightCm: 170,
      bloodType: 'A',
      allergies: ['青霉素'],
      chronicConditions: ['高血压'],
    })
    createdHealthPersonIds.add(person.id)

    const report = await HealthReportService.createFromManualText(userId, {
      title: `2026门诊-${runId}`,
      personId: person.id,
      examDate: '2026-05-01',
      institution: '协和医院',
      reportType: 'OUTPATIENT_LAB',
      summaryText: '建议低盐饮食，半年后复查甲状腺',
      ocrText: '空腹血糖,6.8,mmol/L,3.9-6.1,偏高',
    })

    const finding = await HealthReportService.addFindingForUser(userId, report.id, {
      bodyPart: '甲状腺',
      title: '右叶结节',
      detail: 'TI-RADS 3类',
      severity: 'FOLLOW_UP',
      followUpMonths: 6,
    })

    const med = await HealthCareService.createMedicationForUser(userId, {
      personId: person.id,
      name: '氨氯地平',
      dosage: '5mg',
      frequency: '每日一次',
      purpose: '降压',
      startDate: '2026-05-01',
    })

    await HealthCareService.createVitalForUser(userId, {
      personId: person.id,
      type: 'BLOOD_PRESSURE',
      context: '晨起',
      valuePrimary: 132,
      valueSecondary: 84,
      heartRate: 72,
    })
    await HealthCareService.createVitalForUser(userId, {
      personId: person.id,
      type: 'WEIGHT',
      valuePrimary: 70,
    })

    const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const followUp = await HealthCareService.createFollowUpForUser(userId, {
      personId: person.id,
      reportId: report.id,
      findingId: finding.id,
      title: `复查甲状腺-${runId}`,
      dueDate,
    })

    const profile = await HealthPersonService.getProfileForUser(userId, person.id)
    expect(profile.person.bmi).toBe(24.2)
    expect(profile.person.allergies).toEqual(['青霉素'])
    expect(profile.findings).toHaveLength(1)
    expect(profile.medications).toHaveLength(1)
    expect(profile.vitalLogs).toHaveLength(2)
    expect(profile.followUps).toHaveLength(1)

    const trend = await HealthReportService.getMetricTrendForUser(userId, {
      personId: person.id,
      metricCode: 'fpg',
    })
    expect(trend.medicationEvents).toHaveLength(1)
    expect(trend.medicationEvents[0]?.id).toBe(med.id)

    const dashboard = await getMainDashboardSummary(userId)
    expect(dashboard.upcomingFollowUps?.some((item) => item.id === followUp.id)).toBe(true)

    await HealthCareService.updateFollowUpStatusForUser(userId, followUp.id, { status: 'COMPLETED' })
    await HealthReportService.deleteFindingForUser(userId, report.id, finding.id)

    await flushLogs()
    const healthAudit = await db.auditLog.findFirst({
      where: {
        actorUserId: userId,
        action: 'health.report.created',
        targetId: report.id,
        createdAt: { gte: testStartTime },
      },
    })
    expect(healthAudit).not.toBeNull()
  })
})
