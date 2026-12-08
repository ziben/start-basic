import type { ReactElement } from 'react'
import { iconResolver } from '@/shared/utils/icon-resolver'
import { Activity, BookOpen, LayoutDashboard, Settings, Users } from 'lucide-react'
import { useSidebar } from '~/modules/admin/shared/sidebar'
import { useLayout } from '~/shared/context/layout-provider'
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail } from '@/components/ui/sidebar'
import { env } from '@/shared/lib/env'
import { NavGroup as NavGroupComponent } from '@/components/layout/nav-group'
import { NavUser } from '@/components/layout/nav-user'
import { AppTitle } from './app-title'
import { ShellBrand } from './shell-brand'
import { SidebarSkeleton } from './sidebar-skeleton'
import type { NavGroup as NavGroupType } from './types'

function createDefaultAppSidebarData(): { navGroups: NavGroupType[] } {
  return {
    navGroups: [
      {
        title: '常规',
        items: [
          {
            title: '控制台',
            url: '/dashboard',
            icon: LayoutDashboard,
          },
          {
            title: '体检报告',
            url: '/health/reports',
            icon: Activity,
          },
          {
            title: '人员档案',
            url: '/health/persons',
            icon: Users,
          },
          {
            title: '题库与组卷',
            url: '/question-bank',
            icon: BookOpen,
          },
          {
            title: '个人设置',
            url: '/settings',
            icon: Settings,
          },
        ],
      },
    ] as NavGroupType[],
  }
}

export function AppSidebar(): ReactElement {
  const { collapsible, variant } = useLayout()

  const { data: sidebarData, isLoading } = useSidebar(iconResolver, 'APP')

  if (isLoading) {
    return <SidebarSkeleton collapsible={collapsible} variant={variant} />
  }

  const fallbackData = createDefaultAppSidebarData()
  const navGroups = sidebarData?.navGroups?.length > 0 ? sidebarData.navGroups : fallbackData.navGroups
  const hasQuestionBank = navGroups.some((group: NavGroupType) =>
    group.items.some(
      (item) =>
        ('url' in item && item.url?.startsWith('/question-bank')) ||
        ('items' in item && item.items?.some((child) => child.url?.startsWith('/question-bank')))
    )
  )
  const appNavGroups: NavGroupType[] = hasQuestionBank
    ? navGroups
    : [...navGroups, { title: '学习与备课', items: [{ title: '题库与组卷', url: '/question-bank', icon: BookOpen }] }]

  return (
    <Sidebar collapsible={collapsible} variant={variant}>
      <SidebarHeader>
        <AppTitle />
      </SidebarHeader>
      <SidebarContent>
        {appNavGroups.map((props: NavGroupType) => (
          <NavGroupComponent key={props.title} {...props} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={sidebarData?.user} />
        <ShellBrand name={env.VITE_APP_NAME || '拾册'} plan='工作台' />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
