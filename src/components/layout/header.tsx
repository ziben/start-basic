import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/utils'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'

type HeaderProps = React.HTMLAttributes<HTMLElement> & {
  fixed?: boolean
  ref?: React.Ref<HTMLElement>
}

export function Header({ className, fixed, children, ...props }: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    if (!fixed) return
    const onScroll = () => {
      const scrolled = (document.body.scrollTop || document.documentElement.scrollTop) > 10
      setIsScrolled((prev) => (prev === scrolled ? prev : scrolled))
    }

    document.addEventListener('scroll', onScroll, { passive: true })
    return () => document.removeEventListener('scroll', onScroll)
  }, [fixed])

  return (
    <header
      className={cn(
        'z-50 h-14 border-b border-border bg-background/95 backdrop-blur-xs transition-shadow duration-200',
        fixed && 'header-fixed peer/header sticky top-0 w-[inherit]',
        isScrolled && fixed ? 'shadow-xs' : 'shadow-none',
        className
      )}
      {...props}
    >
      <div className='relative flex h-full items-center gap-3 px-5 sm:gap-4 sm:px-7 lg:px-9'>
        <SidebarTrigger
          variant='ghost'
          size='icon'
          className='size-8 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground max-md:scale-110'
        />
        <Separator orientation='vertical' className='h-4 bg-border/60' />
        {children}
      </div>
    </header>
  )
}
