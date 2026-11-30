import { Link } from '@tanstack/react-router'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { AuthLayout } from '../auth-layout'
import { ForgotPasswordForm } from './components/forgot-password-form'

export default function ForgotPassword() {
  return (
    <AuthLayout>
      <Card className='gap-4'>
        <CardHeader>
          <CardTitle className='text-lg tracking-tight'>重置密码</CardTitle>
          <CardDescription>如需重置账号密码，请联系管理员处理。</CardDescription>
        </CardHeader>
        <CardContent>
          <ForgotPasswordForm />
        </CardContent>
        <CardFooter>
          <p className='mx-auto px-8 text-center text-sm text-balance text-muted-foreground'>
            还没有账号？{' '}
            <Link to='/sign-up' className='underline underline-offset-4 hover:text-primary'>
              立即注册
            </Link>
          </p>
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}
