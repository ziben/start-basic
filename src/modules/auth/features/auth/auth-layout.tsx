import { Logo } from '@/assets/logo'

type AuthLayoutProps = {
  children: React.ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className='grid min-h-svh items-center justify-center bg-sidebar px-5 py-10'>
      <div className='mx-auto flex w-full flex-col justify-center gap-5 sm:w-[480px]'>
        <div className='flex items-center justify-center gap-2'>
          <Logo className='text-primary' />
          <h1 className='text-xl font-extrabold'>Start Basic</h1>
        </div>
        {children}
      </div>
    </div>
  )
}

