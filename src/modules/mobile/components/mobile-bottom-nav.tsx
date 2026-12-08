import { Activity, Home, User } from 'lucide-react'
import { Link, useLocation } from '@tanstack/react-router'
import { cn } from '@/shared/lib/utils'

const navItems = [
  {
    label: '首页',
    icon: Home,
    to: '/m',
    exact: true,
  },
  {
    label: '健康',
    icon: Activity,
    to: '/m/health',
    exact: false,
  },
  {
    label: '我的',
    icon: User,
    to: '/m/profile',
    exact: false,
  },
] as const

export function MobileBottomNav() {
  const pathname = useLocation({ select: (location) => location.pathname })

  return (
    <nav className='fixed right-0 bottom-0 left-0 z-50 flex h-16 items-center justify-around border-t border-border bg-background/90 pb-safe backdrop-blur-md'>
      {navItems.map((item) => {
        const isActive = item.exact ? pathname === item.to : pathname.startsWith(item.to)
        const Icon = item.icon

        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center justify-center gap-1 transition-colors',
              isActive ? 'text-primary' : 'text-muted-foreground hover:text-primary'
            )}
          >
            <Icon className={cn('h-5 w-5', isActive && 'animate-in zoom-in-75 duration-200')} />
            <span className='text-xs font-medium'>{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
