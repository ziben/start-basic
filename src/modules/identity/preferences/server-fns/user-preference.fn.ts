import { z } from 'zod'
import { createServerFn } from '@tanstack/react-start'
import { requireUser } from '~/modules/auth/shared/lib/require-auth'

const GetUserPreferenceSchema = z.object({}).strict()

const UpdateUserPreferenceSchema = z.object({
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, '出生日期格式不正确')
    .nullable()
    .optional(),
  language: z.enum(['zh', 'en']).nullable().optional(),
  notificationType: z.enum(['all', 'mentions', 'none']).optional(),
  communicationEmails: z.boolean().optional(),
  socialEmails: z.boolean().optional(),
  marketingEmails: z.boolean().optional(),
  securityEmails: z.boolean().optional(),
  sidebarItems: z
    .array(z.enum(['recents', 'home', 'applications', 'desktop', 'downloads', 'documents']))
    .optional(),
})

export const getUserPreferenceFn = createServerFn({ method: 'GET' })
  .validator(GetUserPreferenceSchema.optional().default({}))
  .handler(async () => {
    const user = await requireUser()
    const { UserPreferenceService } = await import('../services/user-preference.service')
    return UserPreferenceService.getForUser(user.id)
  })

export const updateUserPreferenceFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof UpdateUserPreferenceSchema>) => UpdateUserPreferenceSchema.parse(data))
  .handler(async ({ data }) => {
    const user = await requireUser()
    const { UserPreferenceService } = await import('../services/user-preference.service')
    return UserPreferenceService.updateForUser(user.id, data)
  })
