import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/components/ui/button'

export function ForgotPasswordForm({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('grid gap-4', className)} {...props}>
      <p className='text-sm text-muted-foreground'>
        当前系统未开启自助邮件重置密码功能，请联系管理员在后台为您重置登录密码。
      </p>
      <Button asChild className='w-full'>
        <Link to='/sign-in'>
          <ArrowLeft className='h-4 w-4' />
          返回登录
        </Link>
      </Button>
    </div>
  )
}
