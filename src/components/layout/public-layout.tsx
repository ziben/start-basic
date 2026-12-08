import { Link, Outlet } from '@tanstack/react-router'

type PublicLayoutProps = {
  children?: React.ReactNode
}

export function PublicLayout({ children }: PublicLayoutProps) {
  const year = new Date().getFullYear()

  return (
    <div className='flex min-h-svh flex-col'>
      <header className='sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur-xs'>
        <div className='flex h-16 items-center px-5 sm:px-7 lg:px-10'>
          <div className='mr-4 flex'>
            <Link to='/' className='mr-6 flex items-center space-x-2'>
              <span className='font-bold'>Start Basic</span>
            </Link>
            <nav className='flex items-center space-x-4 text-sm font-medium'>
              <Link
                to='/'
                className='rounded-md px-2.5 py-2 font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground'
              >
                首页
              </Link>
              <Link
                to='/about'
                className='rounded-md px-2.5 py-2 font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground'
              >
                关于
              </Link>
            </nav>
          </div>
          <div className='flex flex-1 items-center justify-end space-x-2'>
            <Link
              to='/sign-in'
              className='inline-flex h-9 items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
            >
              登录
            </Link>
            <Link
              to='/sign-up'
              className='inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none'
            >
              注册
            </Link>
          </div>
        </div>
      </header>

      <main className='flex-1'>{children ?? <Outlet />}</main>

      <footer className='border-t border-border bg-sidebar py-6 md:py-0'>
        <div className='flex flex-col items-center justify-between gap-4 px-5 sm:px-7 md:h-16 md:flex-row lg:px-10'>
          <p className='text-center text-sm leading-loose text-muted-foreground md:text-left'>
            © {year} Start Basic. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}
