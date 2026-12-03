import { z } from 'zod'
import { createServerFn } from '@tanstack/react-start'
import { requireUser } from '~/modules/auth/shared/lib/require-auth'

const ListHealthPersonsSchema = z.object({}).strict()
const ListDeletedHealthPersonsSchema = z.object({}).strict()

const CreateHealthPersonSchema = z.object({
  name: z.string().trim().min(1, '健康档案人员姓名不能为空').max(50),
  gender: z.string().trim().max(20).optional(),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, '出生日期格式不正确')
    .optional(),
  relationLabel: z.string().trim().max(30).optional(),
  heightCm: z.number().positive().max(300).optional(),
  bloodType: z.string().trim().max(10).optional(),
  allergies: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  chronicConditions: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  note: z.string().trim().max(500).optional(),
})

const UpdateHealthPersonSchema = z.object({
  personId: z.string().trim().min(1),
  name: z.string().trim().min(1, '健康档案人员姓名不能为空').max(50).optional(),
  gender: z.string().trim().max(20).nullable().optional(),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, '出生日期格式不正确')
    .nullable()
    .optional(),
  relationLabel: z.string().trim().max(30).nullable().optional(),
  heightCm: z.number().positive().max(300).nullable().optional(),
  bloodType: z.string().trim().max(10).nullable().optional(),
  allergies: z.array(z.string().trim().min(1).max(40)).max(30).nullable().optional(),
  chronicConditions: z.array(z.string().trim().min(1).max(40)).max(30).nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
})

const DeleteHealthPersonSchema = z.object({
  personId: z.string().trim().min(1),
})

const RestoreHealthPersonSchema = z.object({
  personId: z.string().trim().min(1),
})

async function requireUserId(): Promise<string> {
  const { assertModuleEnabled } = await import('~/modules/module-flags')
  assertModuleEnabled('health')
  return (await requireUser()).id
}

export const listHealthPersonsFn = createServerFn({ method: 'GET' })
  .validator(ListHealthPersonsSchema.optional().default({}))
  .handler(async () => {
    const userId = await requireUserId()
    const { HealthPersonService } = await import('../services/health-person.service')
    return HealthPersonService.listForUser(userId)
  })

export const listDeletedHealthPersonsFn = createServerFn({ method: 'GET' })
  .validator(ListDeletedHealthPersonsSchema.optional().default({}))
  .handler(async () => {
    const userId = await requireUserId()
    const { HealthPersonService } = await import('../services/health-person.service')
    return HealthPersonService.listDeletedForUser(userId)
  })

export const createHealthPersonFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof CreateHealthPersonSchema>) => CreateHealthPersonSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthPersonService } = await import('../services/health-person.service')
    return HealthPersonService.createForUser(userId, data)
  })

export const updateHealthPersonFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof UpdateHealthPersonSchema>) => UpdateHealthPersonSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthPersonService } = await import('../services/health-person.service')
    const { personId, ...patch } = data
    return HealthPersonService.updateForUser(userId, personId, patch)
  })

export const deleteHealthPersonFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof DeleteHealthPersonSchema>) => DeleteHealthPersonSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthPersonService } = await import('../services/health-person.service')
    return HealthPersonService.deleteForUser(userId, data.personId)
  })

export const restoreHealthPersonFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof RestoreHealthPersonSchema>) => RestoreHealthPersonSchema.parse(data))
  .handler(async ({ data }) => {
    const userId = await requireUserId()
    const { HealthPersonService } = await import('../services/health-person.service')
    return HealthPersonService.restoreForUser(userId, data.personId)
  })
