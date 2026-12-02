import { z } from 'zod'
import { createServerFn } from '@tanstack/react-start'
import { requireUser } from '~/modules/auth/shared/lib/require-auth'

const CreateHealthReportSchema = z.object({
  title: z.string().trim().min(1, '报告标题不能为空').max(200, '报告标题过长'),
  personId: z.string().trim().min(1, '请选择健康档案人员'),
  examDate: z.string().optional(),
  sourceFileName: z.string().max(255).optional(),
  ocrText: z.string().trim().min(1, 'OCR 文本不能为空').max(20000, 'OCR 文本过长，请分批录入'),
})

const UpdateHealthReportSchema = z.object({
  reportId: z.string().trim().min(1),
  title: z.string().trim().min(1, '报告标题不能为空').max(200, '报告标题过长').optional(),
  personId: z.string().trim().min(1).nullable().optional(),
  examDate: z.string().nullable().optional(),
})

const DeleteHealthReportSchema = z.object({
  reportId: z.string().trim().min(1),
})

const UpdateHealthMetricSchema = z.object({
  reportId: z.string().trim().min(1),
  metricId: z.string().trim().min(1),
  valueText: z.string().trim().min(1, '指标结果不能为空').max(64).optional(),
  unit: z.string().trim().max(40).nullable().optional(),
  referenceRange: z.string().trim().max(80).nullable().optional(),
  flag: z.enum(['LOW', 'NORMAL', 'HIGH', 'ABNORMAL', 'UNKNOWN']).optional(),
})

const ExtractHealthFileTextSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().max(120).optional(),
  textContent: z.string().max(200000).optional(),
  fileBase64: z.string().max(7_000_000).optional(),
})

const PreviewHealthReportSchema = z.object({
  ocrText: z.string().trim().min(1, 'OCR 文本不能为空').max(20000, 'OCR 文本过长，请分批录入'),
  sourceFileName: z.string().optional(),
  personId: z.string().trim().min(1).optional(),
  examDate: z.string().optional(),
})

const ListHealthReportsSchema = z.object({
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().positive().max(50).optional(),
  filter: z.string().optional(),
  personId: z.string().trim().min(1).optional(),
})

const CompareHealthReportsSchema = z.object({
  leftReportId: z.string().min(1),
  rightReportId: z.string().min(1),
})

const HealthMetricTrendSchema = z.object({
  personId: z.string().trim().min(1),
  metricCode: z.string().trim().min(1).optional(),
})

async function requireUserId(): Promise<string> {
  const { assertModuleEnabled } = await import('~/modules/module-flags')
  assertModuleEnabled('health')
  return (await requireUser()).id
}

export const createHealthReportFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof CreateHealthReportSchema>) => CreateHealthReportSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    return HealthReportService.createFromManualText(userId, data)
  })

export const updateHealthReportFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof UpdateHealthReportSchema>) => UpdateHealthReportSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    const { reportId, ...patch } = data
    return HealthReportService.updateForUser(userId, reportId, patch)
  })

export const deleteHealthReportFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof DeleteHealthReportSchema>) => DeleteHealthReportSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    return HealthReportService.deleteForUser(userId, data.reportId)
  })

export const updateHealthMetricFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof UpdateHealthMetricSchema>) => UpdateHealthMetricSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    const { reportId, metricId, ...patch } = data
    return HealthReportService.updateMetricForUser(userId, reportId, metricId, patch)
  })

export const extractHealthFileTextFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof ExtractHealthFileTextSchema>) => ExtractHealthFileTextSchema.parse(data))
  .handler(async ({ data }) => {
    await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    return HealthReportService.extractTextFromFile(data)
  })

export const previewHealthReportFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof PreviewHealthReportSchema>) => PreviewHealthReportSchema.parse(data))
  .handler(async ({ data }) => {
    await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    return HealthReportService.previewForUser(data)
  })

export const listHealthReportsFn = createServerFn({ method: 'GET' })
  .validator(ListHealthReportsSchema.optional().default({}))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    return HealthReportService.listForUser(userId, data)
  })

export const getHealthReportFn = createServerFn({ method: 'GET' })
  .validator(z.object({ reportId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    return HealthReportService.getByIdForUser(data.reportId, userId)
  })

export const compareHealthReportsFn = createServerFn({ method: 'GET' })
  .validator((data: z.infer<typeof CompareHealthReportsSchema>) => CompareHealthReportsSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    return HealthReportService.compareForUser(userId, data)
  })

export const getHealthMetricTrendFn = createServerFn({ method: 'GET' })
  .validator((data: z.infer<typeof HealthMetricTrendSchema>) => HealthMetricTrendSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    return HealthReportService.getMetricTrendForUser(userId, data)
  })
