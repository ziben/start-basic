import { z } from 'zod'
import { createServerFn, createServerOnlyFn } from '@tanstack/react-start'
import type { SerializableSidebarData } from '~/components/layout/types'
import { requireAdmin } from '~/modules/admin/shared/server-fns/auth'
import { requireUser } from '~/modules/auth/shared/lib/require-auth'
import type { SidebarScope } from './sidebar-data-loader'

export const loadSidebarData = createServerOnlyFn(async (scope: SidebarScope): Promise<SerializableSidebarData> => {
  const server = await import('./sidebar-data-loader')
  return server.loadSidebarData(scope)
})

export const getSidebarDataFn = createServerFn({ method: 'GET' })
  .validator(z.enum(['APP', 'ADMIN']).optional())
  .handler(async ({ data }): Promise<SerializableSidebarData> => {
    const scope: SidebarScope = data === 'ADMIN' ? 'ADMIN' : 'APP'
    if (scope === 'ADMIN') {
      await requireAdmin('LoadAdminSidebar')
    } else {
      await requireUser()
    }
    return loadSidebarData(scope)
  })
