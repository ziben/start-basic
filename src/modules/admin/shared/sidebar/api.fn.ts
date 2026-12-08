import { z } from 'zod'
import { createServerFn, createServerOnlyFn } from '@tanstack/react-start'
import type { SerializableSidebarData } from '~/components/layout/types'
import { requireAdmin } from '~/shared/server-fns/require-admin'
import { requireUser } from '~/modules/auth/shared/lib/require-auth'
import type { AuthSessionUser } from '~/modules/auth/shared/lib/request-session'
import type { SidebarScope } from './sidebar-data-loader'

const loadSidebarDataWithUser = createServerOnlyFn(
  async (scope: SidebarScope, user?: AuthSessionUser | null): Promise<SerializableSidebarData> => {
    const server = await import('./sidebar-data-loader')
    return server.loadSidebarData(scope, user)
  }
)

export const loadSidebarData = createServerOnlyFn(async (scope: SidebarScope) => {
  return loadSidebarDataWithUser(scope)
})

export const getSidebarDataFn = createServerFn({ method: 'GET' })
  .validator(z.enum(['APP', 'ADMIN']).optional())
  .handler(async ({ data }): Promise<SerializableSidebarData> => {
    const scope: SidebarScope = data === 'ADMIN' ? 'ADMIN' : 'APP'
    const user = scope === 'ADMIN' ? await requireAdmin('LoadAdminSidebar') : await requireUser()
    return loadSidebarDataWithUser(scope, user)
  })
