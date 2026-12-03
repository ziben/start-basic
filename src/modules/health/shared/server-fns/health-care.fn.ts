import { z } from 'zod'
import { createServerFn } from '@tanstack/react-start'
import { requireUser } from '~/modules/auth/shared/lib/require-auth'

const PersonProfileSchema = z.object({
  personId: z.string().trim().min(1),
})

const AddFindingSchema = z.object({
  reportId: z.string().trim().min(1),
  bodyPart: z.string().trim().min(1, '检查部位不能为空').max(60),
  title: z.string().trim().min(1, '发现标题不能为空').max(120),
  detail: z.string().trim().min(1, '描述不能为空').max(2000),
  severity: z.enum(['NORMAL', 'WATCH', 'FOLLOW_UP', 'URGENT']).optional(),
  followUpMonths: z.number().int().positive().max(120).optional(),
})

const DeleteFindingSchema = z.object({
  reportId: z.string().trim().min(1),
  findingId: z.string().trim().min(1),
})

const CreateMedicationSchema = z.object({
  personId: z.string().trim().min(1),
  name: z.string().trim().min(1, '药品名称不能为空').max(120),
  dosage: z.string().trim().max(60).optional(),
  frequency: z.string().trim().max(60).optional(),
  purpose: z.string().trim().max(120).optional(),
  startDate: z.string().trim().min(1),
  endDate: z.string().trim().optional(),
  status: z.enum(['ACTIVE', 'PAUSED', 'STOPPED']).optional(),
  note: z.string().trim().max(500).optional(),
})

const UpdateMedicationSchema = z.object({
  medicationId: z.string().trim().min(1),
  name: z.string().trim().min(1, '药品名称不能为空').max(120).optional(),
  dosage: z.string().trim().max(60).nullable().optional(),
  frequency: z.string().trim().max(60).nullable().optional(),
  purpose: z.string().trim().max(120).nullable().optional(),
  startDate: z.string().trim().min(1).optional(),
  endDate: z.string().trim().nullable().optional(),
  status: z.enum(['ACTIVE', 'PAUSED', 'STOPPED']).optional(),
  note: z.string().trim().max(500).nullable().optional(),
})

const DeleteMedicationSchema = z.object({
  medicationId: z.string().trim().min(1),
})

const ListVitalsSchema = z.object({
  personId: z.string().trim().min(1),
  type: z.enum(['BLOOD_PRESSURE', 'BLOOD_GLUCOSE', 'WEIGHT', 'HEART_RATE', 'SPO2']).optional(),
  days: z.number().int().positive().max(365).optional(),
})

const CreateVitalSchema = z.object({
  personId: z.string().trim().min(1),
  type: z.enum(['BLOOD_PRESSURE', 'BLOOD_GLUCOSE', 'WEIGHT', 'HEART_RATE', 'SPO2']),
  measuredAt: z.string().trim().optional(),
  context: z.string().trim().max(40).optional(),
  valuePrimary: z.number().positive().max(1000),
  valueSecondary: z.number().positive().max(500).optional(),
  heartRate: z.number().int().positive().max(300).optional(),
  unit: z.string().trim().max(20).optional(),
  note: z.string().trim().max(300).optional(),
})

const DeleteVitalSchema = z.object({
  vitalId: z.string().trim().min(1),
})

const ListFollowUpsSchema = z.object({
  personId: z.string().trim().min(1).optional(),
})

const CreateFollowUpSchema = z.object({
  personId: z.string().trim().min(1),
  reportId: z.string().trim().min(1).optional(),
  findingId: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1, '复查标题不能为空').max(160),
  dueDate: z.string().trim().min(1),
  note: z.string().trim().max(500).optional(),
})

const UpdateFollowUpStatusSchema = z.object({
  followUpId: z.string().trim().min(1),
  status: z.enum(['PENDING', 'COMPLETED', 'DISMISSED']),
  completedReportId: z.string().trim().min(1).nullable().optional(),
})

const DeleteFollowUpSchema = z.object({
  followUpId: z.string().trim().min(1),
})

async function requireUserId(): Promise<string> {
  const { assertModuleEnabled } = await import('~/modules/module-flags')
  assertModuleEnabled('health')
  return (await requireUser()).id
}

export const getHealthPersonProfileFn = createServerFn({ method: 'GET' })
  .validator((data: z.infer<typeof PersonProfileSchema>) => PersonProfileSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthPersonService } = await import('../services/health-person.service')
    return HealthPersonService.getProfileForUser(userId, data.personId)
  })

export const addHealthFindingFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof AddFindingSchema>) => AddFindingSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    const { reportId, ...findingInput } = data
    return HealthReportService.addFindingForUser(userId, reportId, findingInput)
  })

export const deleteHealthFindingFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof DeleteFindingSchema>) => DeleteFindingSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthReportService } = await import('../services/health-report.service')
    return HealthReportService.deleteFindingForUser(userId, data.reportId, data.findingId)
  })

export const createHealthMedicationFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof CreateMedicationSchema>) => CreateMedicationSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthCareService } = await import('../services/health-care.service')
    return HealthCareService.createMedicationForUser(userId, data)
  })

export const updateHealthMedicationFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof UpdateMedicationSchema>) => UpdateMedicationSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthCareService } = await import('../services/health-care.service')
    const { medicationId, ...patch } = data
    return HealthCareService.updateMedicationForUser(userId, medicationId, patch)
  })

export const deleteHealthMedicationFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof DeleteMedicationSchema>) => DeleteMedicationSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthCareService } = await import('../services/health-care.service')
    return HealthCareService.deleteMedicationForUser(userId, data.medicationId)
  })

export const listHealthVitalsFn = createServerFn({ method: 'GET' })
  .validator((data: z.infer<typeof ListVitalsSchema>) => ListVitalsSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthCareService } = await import('../services/health-care.service')
    return HealthCareService.listVitalsForUser(userId, data)
  })

export const createHealthVitalFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof CreateVitalSchema>) => CreateVitalSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthCareService } = await import('../services/health-care.service')
    return HealthCareService.createVitalForUser(userId, data)
  })

export const deleteHealthVitalFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof DeleteVitalSchema>) => DeleteVitalSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthCareService } = await import('../services/health-care.service')
    return HealthCareService.deleteVitalForUser(userId, data.vitalId)
  })

export const listHealthFollowUpsFn = createServerFn({ method: 'GET' })
  .validator(ListFollowUpsSchema.optional().default({}))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthCareService } = await import('../services/health-care.service')
    return HealthCareService.listFollowUpsForUser(userId, data.personId)
  })

export const createHealthFollowUpFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof CreateFollowUpSchema>) => CreateFollowUpSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthCareService } = await import('../services/health-care.service')
    return HealthCareService.createFollowUpForUser(userId, data)
  })

export const updateHealthFollowUpStatusFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof UpdateFollowUpStatusSchema>) => UpdateFollowUpStatusSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthCareService } = await import('../services/health-care.service')
    const { followUpId, ...patch } = data
    return HealthCareService.updateFollowUpStatusForUser(userId, followUpId, patch)
  })

export const deleteHealthFollowUpFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof DeleteFollowUpSchema>) => DeleteFollowUpSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthCareService } = await import('../services/health-care.service')
    return HealthCareService.deleteFollowUpForUser(userId, data.followUpId)
  })
