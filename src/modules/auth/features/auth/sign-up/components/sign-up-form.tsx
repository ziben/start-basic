import { useState } from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'
import { authClient } from '~/modules/auth/shared/lib/auth-client'
import { sanitizeRedirectTarget } from '~/modules/auth/shared/lib/safe-redirect'

const formSchema = z
  .object({
    email: z.email({
      error: (iss) => (iss.input === '' ? '请输入您的邮箱' : '请输入有效的邮箱地址'),
    }),
    password: z
      .string()
      .min(1, { message: '请输入密码' })
      .min(8, { message: '密码长度至少为 8 个字符' }),
    confirmPassword: z
      .string()
      .min(1, '请再次输入密码'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: '两次输入的密码不一致',
    path: ['confirmPassword'],
  })

interface SignUpFormProps extends React.HTMLAttributes<HTMLFormElement> {
  redirectTo?: string
}

export function SignUpForm({ className, redirectTo, ...props }: SignUpFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const safeRedirect = sanitizeRedirectTarget(redirectTo)

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
      password: '',
      confirmPassword: '',
    },
  })

  const navigate = useNavigate()

  async function onSubmit(data: z.infer<typeof formSchema>) {
    setIsLoading(true)
    try {
      const result = await authClient.signUp.email({
        email: data.email,
        name: data.email.split('@')[0] || '用户',
        password: data.password,
      })

      if (result && typeof result === 'object' && 'error' in result && result.error) {
        const errObj = result.error as { message?: string }
        toast.error(errObj.message || '注册失败，请检查输入信息')
        return
      }

      toast.success('注册成功，请登录')
      void navigate({
        to: '/sign-in',
        search: { redirect: safeRedirect },
        replace: true,
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '注册失败，请稍后重试')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className={cn('grid gap-3', className)} {...props}>
        <FormField
          control={form.control}
          name='email'
          render={({ field }) => (
            <FormItem>
              <FormLabel>邮箱</FormLabel>
              <FormControl>
                <Input type='email' autoComplete='email' placeholder='name@example.com' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='password'
          render={({ field }) => (
            <FormItem>
              <FormLabel>密码</FormLabel>
              <FormControl>
                <PasswordInput autoComplete='new-password' placeholder='至少 8 位字符' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='confirmPassword'
          render={({ field }) => (
            <FormItem>
              <FormLabel>确认密码</FormLabel>
              <FormControl>
                <PasswordInput autoComplete='new-password' placeholder='请再次输入密码' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button className='mt-2' disabled={isLoading}>
          {isLoading ? <Loader2 className='animate-spin' /> : null}
          {isLoading ? '创建中...' : '创建账户'}
        </Button>
      </form>
    </Form>
  )
}
