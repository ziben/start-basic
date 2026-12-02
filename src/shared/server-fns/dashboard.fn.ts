import { z } from 'zod'
import { createServerFn } from '@tanstack/react-start'
import { requireUser } from '~/modules/auth/shared/lib/require-auth'
import { requireAdmin } from '~/shared/server-fns/require-admin'

const MainDashboardSchema = z.object({}).strict()
const AdminDashboardSchema = z.object({}).strict()

export const getMainDashboardSummaryFn = createServerFn({ method: 'GET' })
  .validator(MainDashboardSchema.optional().default({}))
  .handler(async () => {
    const user = await requireUser()
    const { getMainDashboardSummary } = await import('../services/dashboard.service')
    return getMainDashboardSummary(user.id)
  })

export const getAdminDashboardSummaryFn = createServerFn({ method: 'GET' })
  .validator(AdminDashboardSchema.optional().default({}))
  .handler(async () => {
    await requireAdmin('ViewAdminDashboard')
    const { getAdminDashboardSummary } = await import('../services/dashboard.service')
    return getAdminDashboardSummary()
  })
