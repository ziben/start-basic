import { Link, useSearch } from '@tanstack/react-router'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { AuthLayout } from '../auth-layout'
import { SignUpForm } from './components/sign-up-form'
import { sanitizeRedirectTarget } from '~/modules/auth/shared/lib/safe-redirect'

export default function SignUp() {
  const { redirect } = useSearch({ from: '/(auth)/sign-up' })
  const safeRedirect = sanitizeRedirectTarget(redirect)

  return (
    <AuthLayout>
      <Card className='gap-4'>
        <CardHeader>
          <CardTitle className='text-lg tracking-tight'>注册账户</CardTitle>
          <CardDescription>
            请输入您的邮箱和密码以创建新账户。已有账号？{' '}
            <Link
              to='/sign-in'
              search={{ redirect: safeRedirect }}
              className='underline underline-offset-4 hover:text-primary'
            >
              立即登录
            </Link>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SignUpForm redirectTo={safeRedirect} />
        </CardContent>
        <CardFooter>
          <p className='px-4 text-center text-sm text-muted-foreground'>
            创建账户即表示您同意我们的{' '}
            <Link to='/terms' className='underline underline-offset-4 hover:text-primary'>
              服务条款
            </Link>{' '}
            和{' '}
            <Link to='/privacy' className='underline underline-offset-4 hover:text-primary'>
              隐私政策
            </Link>
            。
          </p>
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}
