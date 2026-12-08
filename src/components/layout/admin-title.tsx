import { Link } from '@tanstack/react-router'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar'

export function AdminTitle() {
  const { setOpenMobile } = useSidebar()
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size='lg'
          className='h-11 gap-2.5 rounded-xl border border-sidebar-border bg-background px-3 py-2 hover:bg-background active:bg-background group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:rounded-md group-data-[collapsible=icon]:px-0'
          asChild
        >
          <Link to='/admin/dashboard' onClick={() => setOpenMobile(false)}>
            <span
              className='size-6 shrink-0 rounded-full bg-[linear-gradient(135deg,#f6b23c,#ef7f2b_55%,#2e3140_55%)]'
              aria-hidden='true'
            />
            <span className='min-w-0 flex-1 truncate text-start text-[14.5px] font-semibold group-data-[collapsible=icon]:hidden'>
              管理后台
            </span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
