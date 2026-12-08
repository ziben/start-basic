import { cn } from '@/shared/lib/utils'

type MainProps = React.HTMLAttributes<HTMLElement> & {
  fixed?: boolean
  fluid?: boolean
  ref?: React.Ref<HTMLElement>
}

export function Main({ fixed, className, fluid, ...props }: MainProps) {
  return (
    <main
      id='content'
      data-layout={fixed ? 'fixed' : 'auto'}
      className={cn(
        'px-5 py-6 sm:px-7 lg:px-9 lg:py-7',
        fixed && 'flex grow flex-col overflow-hidden',
        !fixed && 'flex-1 overflow-auto',
        !fluid && 'mx-auto w-full max-w-[1440px]',
        className
      )}
      {...props}
    />
  )
}
