import { Outlet, useLocation } from '@tanstack/react-router'
import { MobileBottomNav } from './mobile-bottom-nav'

export function MobileLayout({ children }: { children?: React.ReactNode }) {
  const pathname = useLocation({ select: (location) => location.pathname })
  const hideBottomNav = pathname.startsWith('/m/login')

  return (
    <div className='flex min-h-svh flex-col bg-background text-foreground'>
      <main className={hideBottomNav ? 'flex-1' : 'flex-1 pb-20'}>{children || <Outlet />}</main>

      {!hideBottomNav && <MobileBottomNav />}
    </div>
  )
}
