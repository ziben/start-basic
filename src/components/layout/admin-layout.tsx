import { getCookie } from '@/shared/lib/cookies'
import { cn } from '@/shared/lib/utils'
import { LayoutProvider } from '@/shared/context/layout-provider'
import { SearchProvider } from '@/shared/context/search-provider'
import { SeoConfigProvider } from '@/shared/context/seo-config-context'
import { env } from '@/shared/lib/env'
import { TabProvider } from '@/shared/context/tab-context'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AdminSidebar } from '@/components/layout/admin-sidebar'
import { TabBar } from '@/components/layout/tab-bar'
import { TabContent } from '@/components/layout/tab-content'
import { SkipToMain } from '@/components/skip-to-main'
import { AppHeader } from '@/components/layout/app-header'

const ADMIN_SEO_CONFIG = {
  appName: env.VITE_ADMIN_APP_NAME ?? env.VITE_APP_NAME ?? 'Zi Start',
  appDesc: env.VITE_ADMIN_APP_DESC ?? env.VITE_APP_DESC ?? 'Zi Start.',
  titleTemplate: '{{pageTitle}} | {{appName}}',
  descriptionTemplate: '{{pageDesc}} · {{appName}}',
} as const

export function AdminLayout(): React.ReactElement {
  const defaultOpen = getCookie('sidebar_state') !== 'false'
  return (
    <SeoConfigProvider config={ADMIN_SEO_CONFIG}>
      <LayoutProvider>
        <TabProvider>
          <SearchProvider>
            <SidebarProvider defaultOpen={defaultOpen}>
              <SkipToMain />
              <AdminSidebar />
              <SidebarInset
                className={cn(
                  '@container/content',
                  'h-svh overflow-hidden',
                  'flex flex-col'
                )}
              >
                <AppHeader />
                <TabBar />
                <div className='min-h-0 flex-1 overflow-auto'>
                  <TabContent />
                </div>
              </SidebarInset>
            </SidebarProvider>
          </SearchProvider>
        </TabProvider>
      </LayoutProvider>
    </SeoConfigProvider>
  )
}
