import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Outlet } from '@tanstack/react-router'
import { Bookmark, Menu } from 'lucide-react'
import { ThemeSwitch } from '@/components/theme-switch'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { useAuth } from '@/shared/context/auth-context'
import { env } from '@/shared/lib/env'

type PublicLayoutProps = {
  children?: React.ReactNode
}

function hasAdminRole(role?: string | null): boolean {
  if (!role) return false
  return role
    .split(',')
    .map((item) => item.trim())
    .some((item) => item === 'admin' || item === 'superadmin')
}

export function PublicLayout({ children }: PublicLayoutProps) {
  const { user } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const year = new Date().getFullYear()
  const appName = env.VITE_APP_NAME || 'Zi Start'
  const showAdmin = hasAdminRole(user?.role)
  const userLabel = user?.name?.trim() || user?.email?.trim() || '账户'
  const userInitial = userLabel.slice(0, 1).toUpperCase()

  const closeMenu = () => setMobileMenuOpen(false)

  const navLinkClass =
    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'

  const drawerLinkClass =
    'flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'

  return (
    <div className='flex min-h-svh flex-col bg-background text-foreground'>
      <header className='sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur-xs'>
        <div className='mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-7 lg:px-10'>
          <div className='flex min-w-0 items-center gap-6'>
            <Link
              to='/'
              className='flex shrink-0 items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
            >
              <span className='flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground'>
                <Bookmark className='size-3.5' fill='currentColor' aria-hidden='true' />
              </span>
              <span className='truncate text-[15px] font-semibold tracking-tight'>{appName}</span>
            </Link>

            <nav aria-label='主导航' className='hidden items-center gap-1 md:flex'>
              <Link
                to='/'
                activeOptions={{ exact: true }}
                activeProps={{ className: 'bg-accent/70 text-foreground' }}
                inactiveProps={{ className: 'text-muted-foreground hover:bg-secondary hover:text-foreground' }}
                className={navLinkClass}
              >
                首页
              </Link>
              <Link
                to='/about'
                activeProps={{ className: 'bg-accent/70 text-foreground' }}
                inactiveProps={{ className: 'text-muted-foreground hover:bg-secondary hover:text-foreground' }}
                className={navLinkClass}
              >
                关于
              </Link>
              {user && (
                <Link
                  to='/dashboard'
                  activeProps={{ className: 'bg-accent/70 text-foreground' }}
                  inactiveProps={{ className: 'text-muted-foreground hover:bg-secondary hover:text-foreground' }}
                  className={navLinkClass}
                >
                  工作台
                </Link>
              )}
            </nav>
          </div>

          <div className='flex items-center gap-1.5 sm:gap-2'>
            <ThemeSwitch />

            <div className='hidden items-center gap-2 md:flex'>
              {user ? (
                <>
                  {showAdmin && (
                    <Button asChild variant='ghost' size='sm'>
                      <Link to='/admin'>管理后台</Link>
                    </Button>
                  )}
                  <Button asChild size='sm'>
                    <Link to='/dashboard'>进入工作台</Link>
                  </Button>
                  <Link
                    to='/settings'
                    aria-label='个人设置'
                    title={userLabel}
                    className='rounded-full ring-offset-background transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none'
                  >
                    <Avatar className='border border-border'>
                      {user.image ? <AvatarImage src={user.image} alt={userLabel} /> : null}
                      <AvatarFallback className='bg-secondary text-xs font-semibold text-foreground'>
                        {userInitial}
                      </AvatarFallback>
                    </Avatar>
                  </Link>
                </>
              ) : (
                <>
                  <Button asChild variant='ghost' size='sm'>
                    <Link to='/sign-in'>登录</Link>
                  </Button>
                  <Button asChild size='sm'>
                    <Link to='/sign-up'>立即注册</Link>
                  </Button>
                </>
              )}
            </div>

            <div className='flex items-center gap-1.5 md:hidden'>
              {user ? (
                <Button asChild size='sm'>
                  <Link to='/dashboard'>工作台</Link>
                </Button>
              ) : (
                <Button asChild size='sm'>
                  <Link to='/sign-in'>登录</Link>
                </Button>
              )}

              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button variant='ghost' size='icon' aria-label='打开导航菜单'>
                    <Menu className='size-5' />
                  </Button>
                </SheetTrigger>
                <SheetContent side='right' className='flex w-[280px] flex-col gap-0 p-0 sm:w-[320px]'>
                  <SheetHeader className='border-b border-border px-5 py-4 text-left'>
                    <SheetTitle className='flex items-center gap-2.5 text-base font-semibold'>
                      <span className='flex size-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground'>
                        <Bookmark className='size-3.5' fill='currentColor' aria-hidden='true' />
                      </span>
                      <span>{appName}</span>
                    </SheetTitle>
                    <SheetDescription className='sr-only'>站点主导航菜单</SheetDescription>
                  </SheetHeader>

                  <nav aria-label='移动端导航' className='flex flex-1 flex-col gap-6 overflow-y-auto px-4 py-5'>
                    <div className='flex flex-col gap-1'>
                      <div className='px-3 pb-1 text-xs font-medium text-muted-foreground'>页面</div>
                      <Link
                        to='/'
                        onClick={closeMenu}
                        activeOptions={{ exact: true }}
                        activeProps={{ className: 'bg-accent/70 text-foreground' }}
                        className={drawerLinkClass}
                      >
                        首页
                      </Link>
                      <Link
                        to='/about'
                        onClick={closeMenu}
                        activeProps={{ className: 'bg-accent/70 text-foreground' }}
                        className={drawerLinkClass}
                      >
                        关于
                      </Link>
                    </div>

                    <div className='flex flex-col gap-1'>
                      <div className='px-3 pb-1 text-xs font-medium text-muted-foreground'>
                        {user ? '工作区' : '账号'}
                      </div>
                      {user ? (
                        <>
                          <Link to='/dashboard' onClick={closeMenu} className={drawerLinkClass}>
                            进入工作台
                          </Link>
                          <Link to='/m/health' onClick={closeMenu} className={drawerLinkClass}>
                            慢病随手记
                          </Link>
                          <Link to='/settings' onClick={closeMenu} className={drawerLinkClass}>
                            个人设置
                          </Link>
                          {showAdmin && (
                            <Link to='/admin' onClick={closeMenu} className={drawerLinkClass}>
                              管理后台
                            </Link>
                          )}
                        </>
                      ) : (
                        <>
                          <Link to='/sign-in' onClick={closeMenu} className={drawerLinkClass}>
                            登录
                          </Link>
                          <Link to='/sign-up' onClick={closeMenu} className={drawerLinkClass}>
                            立即注册
                          </Link>
                          <Link to='/m' onClick={closeMenu} className={drawerLinkClass}>
                            移动端入口
                          </Link>
                        </>
                      )}
                    </div>
                  </nav>

                  <SheetFooter className='border-t border-border bg-sidebar px-5 py-4'>
                    <div className='flex items-center gap-4 text-xs text-muted-foreground'>
                      <Link to='/privacy' onClick={closeMenu} className='hover:text-foreground'>
                        隐私政策
                      </Link>
                      <Link to='/terms' onClick={closeMenu} className='hover:text-foreground'>
                        服务条款
                      </Link>
                    </div>
                  </SheetFooter>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </header>

      <main className='flex-1'>{children ?? <Outlet />}</main>

      <footer className='border-t border-border bg-sidebar'>
        <div className='mx-auto flex max-w-6xl flex-col gap-4 px-5 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-10'>
          <div className='flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3'>
            <span className='text-sm font-semibold text-foreground'>{appName}</span>
            <span className='text-xs text-muted-foreground'>家庭健康档案与个人题库工作台</span>
          </div>
          <div className='flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground'>
            <Link to='/about' className='transition-colors hover:text-foreground'>
              关于
            </Link>
            <Link to='/privacy' className='transition-colors hover:text-foreground'>
              隐私政策
            </Link>
            <Link to='/terms' className='transition-colors hover:text-foreground'>
              服务条款
            </Link>
            <span className='tabular-nums'>
              © {year} {appName}
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}
