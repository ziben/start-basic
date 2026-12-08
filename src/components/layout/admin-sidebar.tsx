import type { ReactElement } from 'react'
import { useRouteContext } from '@tanstack/react-router'
import { iconResolver } from '@/shared/utils/icon-resolver'
import { useSidebar as useDynamicSidebar } from '~/modules/admin/shared/sidebar'
import { mergeRequiredAdminGroups } from '~/modules/admin/shared/sidebar/required-groups'
import { useLayout } from '~/shared/context/layout-provider'
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail } from '@/components/ui/sidebar'
import { env } from '@/shared/lib/env'
import { createAdminSidebarData } from '@/components/layout/data/sidebar-data'
import { NavGroup as NavGroupComponent } from '@/components/layout/nav-group'
import { NavUser } from '@/components/layout/nav-user'
import { AdminTitle } from './admin-title'
import { ShellBrand } from './shell-brand'
import { SidebarSkeleton } from './sidebar-skeleton'
import type { NavGroup as NavGroupType } from './types'

export function AdminSidebar(): ReactElement {
  const { collapsible, variant } = useLayout()
  const { user } = useRouteContext({ from: '__root__' })

  const { data: sidebarData, isLoading } = useDynamicSidebar(iconResolver, 'ADMIN')

  if (isLoading) {
    return <SidebarSkeleton collapsible={collapsible} variant={variant} />
  }

  const fallbackData = createAdminSidebarData((key) => key)

  const userData = {
    name: user?.name || '管理员',
    email: user?.email || '',
    avatar: user?.image || undefined,
  }

  const baseGroups = sidebarData.navGroups.length === 0 ? fallbackData.navGroups : sidebarData.navGroups
  const groupsWithLogs: NavGroupType[] = mergeRequiredAdminGroups(baseGroups, fallbackData.navGroups, 'ADMIN')

  return (
    <Sidebar collapsible={collapsible} variant={variant}>
      <SidebarHeader>
        <AdminTitle />
      </SidebarHeader>
      <SidebarContent>
        {groupsWithLogs.map((props: NavGroupType) => (
          <NavGroupComponent key={props.title} {...props} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={userData} />
        <ShellBrand name={env.VITE_ADMIN_APP_NAME || env.VITE_APP_NAME || '拾册'} plan='管理端' />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
